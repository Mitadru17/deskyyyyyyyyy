"""Discover and save the live Hunyuan3D 2.1 Gradio API schema (redacting the live URL)."""
from __future__ import annotations

import contextlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import httpx
from gradio_client import Client

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config import API_SCHEMA_PATH, Settings, mask_url, redact_url


def discover_schema(settings: Settings) -> dict:
    if not settings.hunyuan_url:
        raise RuntimeError("HUNYUAN3D_URL is not configured in .env.")

    with contextlib.redirect_stdout(sys.stderr):
        client = Client(
            settings.hunyuan_url,
            verbose=False,
            analytics_enabled=False,
            httpx_kwargs={"timeout": httpx.Timeout(30.0, read=60.0)},
        )
        raw_api = client.view_api(all_endpoints=True, print_info=False, return_format="dict")

    cfg_resp = httpx.get(f"{settings.hunyuan_url}/config", timeout=20.0)
    cfg_resp.raise_for_status()
    cfg = cfg_resp.json()

    bounds: dict[str, dict] = {}
    for comp in cfg.get("components", []):
        props = comp.get("props") or {}
        label = props.get("label")
        if not label:
            continue
        bounds[label] = {
            "component_type": comp.get("type"),
            "default": props.get("value"),
            "minimum": props.get("minimum"),
            "maximum": props.get("maximum"),
            "step": props.get("step"),
            "choices": props.get("choices"),
        }

    schema = {
        "discovered_at": datetime.now(timezone.utc).isoformat(),
        "endpoint_masked": mask_url(settings.hunyuan_url),
        "title": cfg.get("title", "Hunyuan-3D-2.1"),
        "gradio_version": cfg.get("version"),
        "named_endpoints": raw_api.get("named_endpoints", {}),
        "unnamed_endpoints": raw_api.get("unnamed_endpoints", {}),
        "component_bounds": bounds,
    }
    # Ensure no live Gradio URL leaks into the saved JSON file.
    serialized = redact_url(json.dumps(schema, indent=2, default=str))
    return json.loads(serialized)


def main() -> int:
    settings = Settings.load()
    schema = discover_schema(settings)
    API_SCHEMA_PATH.write_text(json.dumps(schema, indent=2), encoding="utf-8")
    named = list(schema.get("named_endpoints", {}).keys())
    print(f"Saved redacted API schema to {API_SCHEMA_PATH}")
    print(f"Title: {schema.get('title')} | Gradio: {schema.get('gradio_version')} | Named endpoints ({len(named)}): {named}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
