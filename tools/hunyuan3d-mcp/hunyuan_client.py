"""Gradio Python Client wrapper for remote Hunyuan3D 2.1 on Google Colab."""
from __future__ import annotations

import contextlib
import json
import logging
import sys
import time
from pathlib import Path
from typing import Any, Callable

import httpx
from gradio_client import Client, handle_file

from config import API_SCHEMA_PATH, Settings, mask_url, redact_url

logger = logging.getLogger("hunyuan3d_mcp.client")


class RemoteEndpointError(RuntimeError):
    """Raised when the remote Gradio server is unreachable, expired, or misconfigured."""


def _extract_filepath(item: Any) -> str | None:
    if isinstance(item, str) and item:
        return item
    if isinstance(item, dict):
        if "value" in item:
            inner = _extract_filepath(item["value"])
            if inner:
                return inner
        return item.get("path") or item.get("url")
    return None


class HunyuanGradioClient:
    """Manages Gradio Client connections, retries, stdout-safe API calls, and schema inspection."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._client: Client | None = None
        self._client_url: str = ""

    def invalidate_client(self) -> None:
        self._client = None
        self._client_url = ""

    def _get_client(self) -> Client:
        if not self.settings.hunyuan_url:
            raise RemoteEndpointError("HUNYUAN3D_URL is empty. Call hunyuan_update_endpoint or set .env.")
        if self._client is not None and self._client_url == self.settings.hunyuan_url:
            return self._client
        try:
            with contextlib.redirect_stdout(sys.stderr):
                client = Client(
                    self.settings.hunyuan_url,
                    verbose=False,
                    analytics_enabled=False,
                    httpx_kwargs={
                        "timeout": httpx.Timeout(
                            connect=20.0,
                            read=float(self.settings.request_timeout_sec),
                            write=60.0,
                            pool=20.0,
                        )
                    },
                )
            self._client = client
            self._client_url = self.settings.hunyuan_url
            return client
        except Exception as exc:
            self.invalidate_client()
            msg = redact_url(str(exc))
            raise RemoteEndpointError(
                f"Failed to connect to remote Hunyuan3D Gradio endpoint ({mask_url(self.settings.hunyuan_url)}). "
                f"The Colab tunnel may have expired or stopped. Detail: {msg}"
            ) from exc

    def check_status(self) -> dict[str, Any]:
        """Check HTTP connectivity, /config metadata, and Gradio named endpoints."""
        if not self.settings.hunyuan_url:
            return {"connected": False, "error": "HUNYUAN3D_URL is not configured."}
        try:
            r = httpx.get(f"{self.settings.hunyuan_url}/config", timeout=15.0)
            if r.status_code in (404, 410, 502, 503):
                return {
                    "connected": False,
                    "http_status": r.status_code,
                    "endpoint_masked": mask_url(self.settings.hunyuan_url),
                    "error": "Remote Gradio tunnel returned an expired/unavailable HTTP status. Update HUNYUAN3D_URL with hunyuan_update_endpoint.",
                }
            r.raise_for_status()
            cfg = r.json()
            client = self._get_client()
            with contextlib.redirect_stdout(sys.stderr):
                api_dict = client.view_api(all_endpoints=True, print_info=False, return_format="dict")
            named = list((api_dict or {}).get("named_endpoints", {}).keys())
            return {
                "connected": True,
                "http_status": r.status_code,
                "endpoint_masked": mask_url(self.settings.hunyuan_url),
                "title": cfg.get("title"),
                "gradio_version": cfg.get("version"),
                "named_endpoints": named,
                "has_shape_generation": "/shape_generation" in named,
                "has_generation_all": "/generation_all" in named,
                "has_on_export_click": "/on_export_click" in named,
            }
        except Exception as exc:
            self.invalidate_client()
            return {
                "connected": False,
                "endpoint_masked": mask_url(self.settings.hunyuan_url),
                "error": redact_url(str(exc)),
            }

    def discover_api(self, *, refresh: bool = True) -> dict[str, Any]:
        """Return the live or cached Gradio API schema with URL redaction."""
        if not refresh and API_SCHEMA_PATH.exists():
            return json.loads(API_SCHEMA_PATH.read_text(encoding="utf-8"))

        client = self._get_client()
        with contextlib.redirect_stdout(sys.stderr):
            raw_api = client.view_api(all_endpoints=True, print_info=False, return_format="dict")
        cfg = httpx.get(f"{self.settings.hunyuan_url}/config", timeout=20.0).json()
        bounds: dict[str, Any] = {}
        for comp in cfg.get("components", []):
            props = comp.get("props") or {}
            label = props.get("label")
            if label:
                bounds[label] = {
                    "type": comp.get("type"),
                    "default": props.get("value"),
                    "minimum": props.get("minimum"),
                    "maximum": props.get("maximum"),
                    "step": props.get("step"),
                    "choices": props.get("choices"),
                }

        schema = {
            "endpoint_masked": mask_url(self.settings.hunyuan_url),
            "title": cfg.get("title"),
            "gradio_version": cfg.get("version"),
            "named_endpoints": raw_api.get("named_endpoints", {}),
            "component_bounds": bounds,
        }
        redacted = json.loads(redact_url(json.dumps(schema, indent=2, default=str)))
        API_SCHEMA_PATH.write_text(json.dumps(redacted, indent=2), encoding="utf-8")
        return redacted

    def generate(
        self,
        *,
        endpoint: str,
        image_path: Path,
        params: dict[str, Any],
        mv_images: dict[str, Path | None] | None = None,
        on_job_submitted: Callable[[Any], None] | None = None,
    ) -> dict[str, Any]:
        """Submit and wait for /shape_generation or /generation_all with bounded transient retries."""
        if endpoint not in ("/shape_generation", "/generation_all"):
            raise ValueError(f"Unsupported generation endpoint: {endpoint}")

        mv = mv_images or {}
        attempts = 1 + self.settings.max_retries
        last_exc: Exception | None = None

        for attempt in range(1, attempts + 1):
            try:
                client = self._get_client()
                with contextlib.redirect_stdout(sys.stderr):
                    job = client.submit(
                        image=handle_file(str(image_path)),
                        mv_image_front=handle_file(str(mv["front"])) if mv.get("front") else None,
                        mv_image_back=handle_file(str(mv["back"])) if mv.get("back") else None,
                        mv_image_left=handle_file(str(mv["left"])) if mv.get("left") else None,
                        mv_image_right=handle_file(str(mv["right"])) if mv.get("right") else None,
                        steps=int(params["inference_steps"]),
                        guidance_scale=float(params["guidance_scale"]),
                        seed=int(params["seed"]),
                        octree_resolution=int(params["octree_resolution"]),
                        check_box_rembg=bool(params["remove_background"]),
                        num_chunks=int(params["num_chunks"]),
                        randomize_seed=bool(params["randomize_seed"]),
                        api_name=endpoint,
                    )
                    if on_job_submitted:
                        on_job_submitted(job)
                    result = job.result(timeout=float(self.settings.request_timeout_sec))

                parsed = self._parse_generation_result(endpoint, result)

                # Optional post-export conversion or simplification via /on_export_click
                if params.get("simplify_mesh") or params.get("export_format", "glb") != "glb":
                    exported_path = self._export_mesh(
                        client=client,
                        raw_file=parsed.get("raw_model_temp_path"),
                        textured_file=parsed.get("textured_model_temp_path"),
                        export_format=params.get("export_format", "glb"),
                        simplify_mesh=bool(params.get("simplify_mesh", False)),
                        include_texture=bool(parsed.get("textured_model_temp_path")),
                        target_face_num=int(params.get("target_face_num", 10000)),
                    )
                    if exported_path:
                        parsed["exported_temp_path"] = exported_path

                return parsed
            except (httpx.TransportError, httpx.TimeoutException, RemoteEndpointError) as exc:
                last_exc = exc
                self.invalidate_client()
                if attempt < attempts:
                    time.sleep(min(3 * attempt, 8))
                    continue
            except Exception as exc:
                msg = redact_url(str(exc))
                if any(tok in msg for tok in ("404", "502", "503", "Connection", "expired", "tunnel")):
                    last_exc = RemoteEndpointError(
                        f"Remote Gradio call failed (URL may have expired): {msg}"
                    )
                    self.invalidate_client()
                    if attempt < attempts:
                        time.sleep(min(3 * attempt, 8))
                        continue
                raise RuntimeError(f"Hunyuan3D remote error on {endpoint}: {msg}") from exc

        raise RemoteEndpointError(
            f"Remote generation failed after {attempts} attempt(s): {redact_url(str(last_exc))}"
        )

    @staticmethod
    def _parse_generation_result(endpoint: str, result: Any) -> dict[str, Any]:
        if not isinstance(result, (list, tuple)):
            raise ValueError(f"Unexpected Gradio response type from {endpoint}: {type(result)}")

        if endpoint == "/shape_generation":
            # [File, Html, Mesh Stats Json, Seed]
            raw_path = _extract_filepath(result[0]) if len(result) > 0 else None
            mesh_stats = result[2] if len(result) > 2 else None
            seed_out = result[3] if len(result) > 3 else None
            return {
                "raw_model_temp_path": raw_path,
                "textured_model_temp_path": None,
                "mesh_stats": mesh_stats,
                "seed_used": int(seed_out) if seed_out is not None else None,
            }

        # /generation_all -> [File_shape, File_textured, Html, Mesh Stats Json, Seed]
        raw_path = _extract_filepath(result[0]) if len(result) > 0 else None
        tex_path = _extract_filepath(result[1]) if len(result) > 1 else None
        mesh_stats = result[3] if len(result) > 3 else None
        seed_out = result[4] if len(result) > 4 else None
        return {
            "raw_model_temp_path": raw_path,
            "textured_model_temp_path": tex_path,
            "mesh_stats": mesh_stats,
            "seed_used": int(seed_out) if seed_out is not None else None,
        }

    def _export_mesh(
        self,
        *,
        client: Client,
        raw_file: str | None,
        textured_file: str | None,
        export_format: str,
        simplify_mesh: bool,
        include_texture: bool,
        target_face_num: int,
    ) -> str | None:
        if not raw_file and not textured_file:
            return None
        with contextlib.redirect_stdout(sys.stderr):
            res = client.predict(
                file_out=handle_file(raw_file) if raw_file else None,
                file_out2=handle_file(textured_file) if textured_file else None,
                file_type=export_format,
                reduce_face=simplify_mesh,
                export_texture=include_texture,
                target_face_num=target_face_num,
                api_name="/on_export_click",
            )
        if isinstance(res, (list, tuple)) and len(res) > 1:
            return _extract_filepath(res[1])
        return None

    def download_from_remote_url(self, file_url_or_path: str, dest_dir: Path) -> Path:
        """Download a remote Gradio file URL or copy an already-downloaded local file into dest_dir."""
        dest_dir.mkdir(parents=True, exist_ok=True)
        local_candidate = Path(file_url_or_path)
        if local_candidate.exists() and local_candidate.is_file():
            return local_candidate

        if file_url_or_path.startswith(("http://", "https://")):
            name = Path(file_url_or_path.split("?")[0]).name or "downloaded_model.glb"
            out = dest_dir / name
            with httpx.stream("GET", file_url_or_path, timeout=120.0, follow_redirects=True) as resp:
                resp.raise_for_status()
                with out.open("wb") as f:
                    for chunk in resp.iter_bytes(65536):
                        f.write(chunk)
            return out

        raise FileNotFoundError(f"Cannot resolve model source for download: {redact_url(file_url_or_path)}")
