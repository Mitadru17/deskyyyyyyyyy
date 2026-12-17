"""Official MCP Server (stdio transport) bridging Antigravity to remote Hunyuan3D 2.1 on Colab."""
from __future__ import annotations

import json
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

from mcp.server.mcpserver import MCPServer

from asset_manager import AssetManager
from config import Settings, configure_logging, mask_url, redact_url
from hunyuan_client import HunyuanGradioClient
from job_manager import JobManager
from mesh_inspector import compare_mesh_files, inspect_mesh_file
from presets import PRESETS, resolve_generation_params

logger = configure_logging()
settings = Settings.load()
asset_mgr = AssetManager(settings)
job_mgr = JobManager(settings)
gradio_cli = HunyuanGradioClient(settings)

mcp = MCPServer(
    name="hunyuan3d",
    instructions=(
        "Remote Hunyuan3D 2.1 (Google Colab A100) MCP server. "
        "Generates 3D meshes and PBR textured GLBs from allowed workspace reference images, "
        "manages sequential GPU jobs, and inspects local mesh assets."
    ),
)


def _json(data: Any) -> str:
    return redact_url(json.dumps(data, indent=2, default=str))


def _resolve_mv_images(
    front: str | None,
    back: str | None,
    left: str | None,
    right: str | None,
) -> dict[str, Path | None]:
    out: dict[str, Path | None] = {}
    for key, val in (("front", front), ("back", back), ("left", left), ("right", right)):
        out[key] = settings.ensure_allowed_path(val, must_exist=True) if val else None
    return out


def _run_generation_pipeline(
    *,
    image_path: str,
    endpoint: str,
    preset: str,
    asset_name: str | None,
    category: str,
    textured_override: bool | None,
    inference_steps: int | None,
    octree_resolution: int | None,
    guidance_scale: float | None,
    num_chunks: int | None,
    remove_background: bool | None,
    simplify_mesh: bool | None,
    export_format: str | None,
    target_face_num: int | None,
    seed: int,
    randomize_seed: bool,
    mv_front: str | None,
    mv_back: str | None,
    mv_left: str | None,
    mv_right: str | None,
    force: bool,
    overwrite: bool,
) -> dict[str, Any]:
    img = settings.ensure_allowed_path(image_path, must_exist=True)
    mv = _resolve_mv_images(mv_front, mv_back, mv_left, mv_right)
    params = resolve_generation_params(
        preset,
        textured_override=textured_override,
        inference_steps=inference_steps,
        octree_resolution=octree_resolution,
        guidance_scale=guidance_scale,
        num_chunks=num_chunks,
        remove_background=remove_background,
        simplify_mesh=simplify_mesh,
        export_format=export_format,
        target_face_num=target_face_num,
        seed=seed,
        randomize_seed=randomize_seed,
    )

    mv_str = {k: str(v) if v else None for k, v in mv.items()}
    req_hash = job_mgr.compute_request_hash(img, endpoint, params, mv_str)
    if not force and not randomize_seed:
        cached = job_mgr.find_duplicate_completed(req_hash)
        if cached:
            return {
                "status": "duplicate_cached",
                "message": "Matching completed generation already exists; returning cached result (pass force=True to regenerate).",
                "cached_job": cached,
            }

    job_mgr.check_session_budget()
    job_rec = job_mgr.create_job(
        endpoint=endpoint,
        image_path=str(img),
        params=params,
        request_hash=req_hash,
    )
    job_id = job_rec["job_id"]
    base_stem = asset_name or f"{img.stem}_{'tex' if endpoint == '/generation_all' else 'shape'}"

    with job_mgr.execution_lock:
        job_mgr.mark_running(job_id)
        t0 = time.monotonic()
        try:
            remote_res = gradio_cli.generate(
                endpoint=endpoint,
                image_path=img,
                params=params,
                mv_images=mv,
                on_job_submitted=lambda rjob: job_mgr.register_remote_handle(job_id, rjob),
            )
            duration = time.monotonic() - t0

            raw_temp = remote_res.get("raw_model_temp_path")
            tex_temp = remote_res.get("textured_model_temp_path")
            exp_temp = remote_res.get("exported_temp_path")

            saved_outputs: dict[str, Any] = {}
            primary_path: Path | None = None
            primary_inspection: dict[str, Any] | None = None

            if raw_temp:
                raw_dest, raw_insp = asset_mgr.save_generated_file(
                    Path(raw_temp),
                    asset_name=f"{base_stem}_raw" if tex_temp else base_stem,
                    category="raw" if category != "variants" else "variants",
                    overwrite=overwrite,
                )
                saved_outputs["raw_model_path"] = str(raw_dest)
                saved_outputs["raw_inspection"] = raw_insp
                primary_path = raw_dest
                primary_inspection = raw_insp

            if tex_temp:
                tex_dest, tex_insp = asset_mgr.save_generated_file(
                    Path(tex_temp),
                    asset_name=base_stem,
                    category="textured" if category != "variants" else "variants",
                    overwrite=overwrite,
                )
                saved_outputs["textured_model_path"] = str(tex_dest)
                saved_outputs["textured_inspection"] = tex_insp
                primary_path = tex_dest
                primary_inspection = tex_insp

            if exp_temp:
                exp_dest, exp_insp = asset_mgr.save_generated_file(
                    Path(exp_temp),
                    asset_name=f"{base_stem}_exported",
                    category=category,
                    overwrite=overwrite,
                )
                saved_outputs["exported_model_path"] = str(exp_dest)
                saved_outputs["exported_inspection"] = exp_insp
                primary_path = exp_dest
                primary_inspection = exp_insp

            if primary_path is None or primary_inspection is None:
                raise RuntimeError(f"Remote endpoint {endpoint} returned no downloadable model files.")

            saved_outputs["primary_model_path"] = str(primary_path)
            saved_outputs["seed_used"] = remote_res.get("seed_used")
            saved_outputs["remote_mesh_stats"] = remote_res.get("mesh_stats")

            done_rec = job_mgr.mark_completed(job_id, duration_sec=duration, outputs=saved_outputs)
            asset_entry = asset_mgr.record_asset(
                asset_id=base_stem if overwrite else primary_path.stem,
                name=base_stem,
                source_type="hunyuan3d_remote",
                original_model_path=primary_path,
                inspection=primary_inspection,
                reference_image=str(img),
                generation_settings=params,
                seed=remote_res.get("seed_used") or params["seed"],
                generation_duration_sec=done_rec["duration_sec"],
                estimated_compute_units=done_rec["estimated_compute_units"],
            )
            return {
                "status": "completed",
                "job_id": job_id,
                "duration_sec": done_rec["duration_sec"],
                "estimated_compute_units": done_rec["estimated_compute_units"],
                "primary_model_path": str(primary_path),
                "outputs": saved_outputs,
                "manifest_entry": asset_entry,
            }
        except Exception as exc:
            duration = time.monotonic() - t0
            err = redact_url(str(exc))
            logger.error("Job %s failed after %.2fs: %s", job_id, duration, err)
            job_mgr.mark_failed(job_id, err, duration_sec=duration)
            raise RuntimeError(f"Job {job_id} failed: {err}") from exc
        finally:
            job_mgr.clear_remote_handle(job_id)


# ---------------------------------------------------------------------------
# Connection tools
# ---------------------------------------------------------------------------


@mcp.tool()
def hunyuan_check_status() -> str:
    """Verify remote Hunyuan3D 2.1 Gradio connectivity, endpoint health, and available endpoints."""
    status = gradio_cli.check_status()
    status["session_generations"] = job_mgr.list_jobs(limit=5)["session_generations"]
    status["max_session_generations"] = settings.max_session_generations
    status["default_preset"] = settings.default_preset
    status["presets_available"] = list(PRESETS.keys())
    return _json(status)


@mcp.tool()
def hunyuan_discover_api(refresh: bool = True) -> str:
    """Return the remote Hunyuan3D 2.1 Gradio endpoints, parameter signatures, bounds, and output types."""
    schema = gradio_cli.discover_api(refresh=refresh)
    return _json(schema)


@mcp.tool()
def hunyuan_update_endpoint(gradio_url: str) -> str:
    """Update the temporary Colab Gradio URL in .env without reinstalling or restarting the MCP server."""
    normalized = settings.update_env_url(gradio_url)
    gradio_cli.invalidate_client()
    status = gradio_cli.check_status()
    return _json(
        {
            "updated": True,
            "endpoint_masked": mask_url(normalized),
            "connection_check": status,
        }
    )


# ---------------------------------------------------------------------------
# Generation tools
# ---------------------------------------------------------------------------


@mcp.tool()
def hunyuan_generate_shape(
    image_path: str,
    preset: str = "fast_preview",
    asset_name: str | None = None,
    inference_steps: int | None = None,
    octree_resolution: int | None = None,
    guidance_scale: float | None = None,
    num_chunks: int | None = None,
    remove_background: bool | None = None,
    simplify_mesh: bool | None = None,
    export_format: str | None = None,
    target_face_num: int | None = None,
    seed: int = 1234,
    randomize_seed: bool = False,
    mv_front: str | None = None,
    mv_back: str | None = None,
    mv_left: str | None = None,
    mv_right: str | None = None,
    force: bool = False,
    overwrite: bool = False,
) -> str:
    """Generate an untextured 3D mesh via /shape_generation on remote Colab A100 from a local reference image."""
    res = _run_generation_pipeline(
        image_path=image_path,
        endpoint="/shape_generation",
        preset=preset,
        asset_name=asset_name,
        category="raw",
        textured_override=False,
        inference_steps=inference_steps,
        octree_resolution=octree_resolution,
        guidance_scale=guidance_scale,
        num_chunks=num_chunks,
        remove_background=remove_background,
        simplify_mesh=simplify_mesh,
        export_format=export_format,
        target_face_num=target_face_num,
        seed=seed,
        randomize_seed=randomize_seed,
        mv_front=mv_front,
        mv_back=mv_back,
        mv_left=mv_left,
        mv_right=mv_right,
        force=force,
        overwrite=overwrite,
    )
    return _json(res)


@mcp.tool()
def hunyuan_generate_textured(
    image_path: str,
    preset: str = "high_fidelity",
    asset_name: str | None = None,
    inference_steps: int | None = None,
    octree_resolution: int | None = None,
    guidance_scale: float | None = None,
    num_chunks: int | None = None,
    remove_background: bool | None = None,
    simplify_mesh: bool | None = None,
    export_format: str | None = None,
    target_face_num: int | None = None,
    seed: int = 1234,
    randomize_seed: bool = False,
    mv_front: str | None = None,
    mv_back: str | None = None,
    mv_left: str | None = None,
    mv_right: str | None = None,
    force: bool = False,
    overwrite: bool = False,
) -> str:
    """Generate a PBR-textured 3D GLB asset via /generation_all on remote Colab A100."""
    res = _run_generation_pipeline(
        image_path=image_path,
        endpoint="/generation_all",
        preset=preset,
        asset_name=asset_name,
        category="textured",
        textured_override=True,
        inference_steps=inference_steps,
        octree_resolution=octree_resolution,
        guidance_scale=guidance_scale,
        num_chunks=num_chunks,
        remove_background=remove_background,
        simplify_mesh=simplify_mesh,
        export_format=export_format,
        target_face_num=target_face_num,
        seed=seed,
        randomize_seed=randomize_seed,
        mv_front=mv_front,
        mv_back=mv_back,
        mv_left=mv_left,
        mv_right=mv_right,
        force=force,
        overwrite=overwrite,
    )
    return _json(res)


@mcp.tool()
def hunyuan_generate_variants(
    image_path: str,
    textured: bool = True,
    preset: str = "high_fidelity",
    seeds: list[int] | None = None,
    guidance_scales: list[float] | None = None,
    max_variants: int = 3,
    asset_prefix: str | None = None,
    force: bool = False,
) -> str:
    """Generate a bounded set (max 5) of candidate 3D variants across seeds or guidance scales."""
    bounded_max = max(1, min(int(max_variants), 5))
    seed_list = seeds or [1234, 2345, 3456][:bounded_max]
    gs_list = guidance_scales or [PRESETS[preset].guidance_scale]

    combos: list[tuple[int, float]] = []
    for s in seed_list:
        for g in gs_list:
            combos.append((int(s), float(g)))
            if len(combos) >= bounded_max:
                break
        if len(combos) >= bounded_max:
            break

    endpoint = "/generation_all" if textured else "/shape_generation"
    stem = asset_prefix or Path(image_path).stem
    results = []
    for idx, (s, g) in enumerate(combos, start=1):
        res = _run_generation_pipeline(
            image_path=image_path,
            endpoint=endpoint,
            preset=preset,
            asset_name=f"{stem}_var{idx:02d}_s{s}_g{g:.1f}".replace(".", "p"),
            category="variants",
            textured_override=textured,
            inference_steps=None,
            octree_resolution=None,
            guidance_scale=g,
            num_chunks=None,
            remove_background=None,
            simplify_mesh=None,
            export_format="glb",
            target_face_num=None,
            seed=s,
            randomize_seed=False,
            mv_front=None,
            mv_back=None,
            mv_left=None,
            mv_right=None,
            force=force,
            overwrite=False,
        )
        results.append(res)

    return _json({"variant_count": len(results), "variants": results})


@mcp.tool()
def hunyuan_batch_generate(
    image_paths: list[str],
    textured: bool = True,
    preset: str = "high_fidelity",
    seed: int = 1234,
    force: bool = False,
) -> str:
    """Process multiple reference images sequentially while enforcing session generation budgets."""
    if not image_paths:
        raise ValueError("image_paths cannot be empty.")
    if len(image_paths) > settings.max_session_generations:
        raise ValueError(
            f"Batch size {len(image_paths)} exceeds HUNYUAN3D_MAX_SESSION_GENERATIONS={settings.max_session_generations}."
        )
    endpoint = "/generation_all" if textured else "/shape_generation"
    results = []
    for p in image_paths:
        try:
            r = _run_generation_pipeline(
                image_path=p,
                endpoint=endpoint,
                preset=preset,
                asset_name=None,
                category="textured" if textured else "raw",
                textured_override=textured,
                inference_steps=None,
                octree_resolution=None,
                guidance_scale=None,
                num_chunks=None,
                remove_background=None,
                simplify_mesh=None,
                export_format="glb",
                target_face_num=None,
                seed=seed,
                randomize_seed=False,
                mv_front=None,
                mv_back=None,
                mv_left=None,
                mv_right=None,
                force=force,
                overwrite=False,
            )
            results.append({"image_path": p, "ok": True, "result": r})
        except Exception as exc:
            results.append({"image_path": p, "ok": False, "error": redact_url(str(exc))})
    return _json({"total": len(results), "results": results})


# ---------------------------------------------------------------------------
# Job management tools
# ---------------------------------------------------------------------------


@mcp.tool()
def hunyuan_get_job_status(job_id: str) -> str:
    """Return status, timing, estimated CU cost, and output paths for a generation job."""
    return _json(job_mgr.get_job(job_id))


@mcp.tool()
def hunyuan_list_jobs(status_filter: str | None = None, limit: int = 50) -> str:
    """List pending, running, completed, cancelled, and failed jobs with session budget info."""
    return _json(job_mgr.list_jobs(status_filter=status_filter, limit=limit))


@mcp.tool()
def hunyuan_cancel_job(job_id: str) -> str:
    """Cancel a queued or running job, clearly distinguishing local cancellation from remote cancellation."""
    return _json(job_mgr.cancel_job(job_id))


# ---------------------------------------------------------------------------
# Asset management tools
# ---------------------------------------------------------------------------


@mcp.tool()
def hunyuan_download_model(
    source_path_or_url: str,
    asset_name: str,
    category: str = "textured",
    overwrite: bool = False,
) -> str:
    """Download or import a generated model into persistent project storage with validation."""
    with tempfile.TemporaryDirectory() as td:
        if source_path_or_url.startswith(("http://", "https://")):
            src = gradio_cli.download_from_remote_url(source_path_or_url, Path(td))
        else:
            src = Path(source_path_or_url)
            if not src.exists():
                raise FileNotFoundError(f"Source file not found: {src}")
        dest, insp = asset_mgr.save_generated_file(
            src, asset_name=asset_name, category=category, overwrite=overwrite
        )
    entry = asset_mgr.record_asset(
        asset_id=dest.stem,
        name=asset_name,
        source_type="hunyuan3d_remote",
        original_model_path=dest,
        inspection=insp,
    )
    return _json({"saved_path": str(dest), "inspection": insp, "manifest_entry": entry})


@mcp.tool()
def hunyuan_inspect_mesh(mesh_path: str) -> str:
    """Inspect a local mesh file (vertices, faces, dimensions, bbox, materials, textures, watertightness, defects)."""
    resolved = settings.ensure_allowed_path(mesh_path, must_exist=True)
    return _json(inspect_mesh_file(resolved))


@mcp.tool()
def hunyuan_list_assets(category: str | None = None) -> str:
    """List locally tracked assets in assets/asset-manifest.json and files in assets/generated, masters, optimized."""
    return _json(asset_mgr.list_assets(category=category))


@mcp.tool()
def hunyuan_compare_assets(mesh_paths: list[str]) -> str:
    """Compare measurable properties of two or more local mesh assets objectively."""
    resolved = [settings.ensure_allowed_path(p, must_exist=True) for p in mesh_paths]
    return _json(compare_mesh_files(resolved))


if __name__ == "__main__":
    logger.info("Starting Hunyuan3D MCP server (stdio) targeting %s", mask_url(settings.hunyuan_url))
    mcp.run(transport="stdio")
