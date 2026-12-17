"""Unit tests for Hunyuan3D MCP config, presets, asset protection, mesh inspection, and job manager."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest
import trimesh

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from asset_manager import AssetManager
from config import Settings, mask_url, normalize_gradio_url, redact_url
from hunyuan_client import HunyuanGradioClient
from job_manager import JobManager
from mesh_inspector import compare_mesh_files, inspect_mesh_file
from presets import resolve_generation_params


def test_url_normalization_and_redaction():
    assert normalize_gradio_url("https://abc123.gradio.live//?__theme=dark") == "https://abc123.gradio.live"
    assert redact_url("Error connecting to https://abc12345.gradio.live/info") == "Error connecting to https://[REDACTED_GRADIO_URL]"
    assert "abc12345" not in mask_url("https://abc12345.gradio.live")
    with pytest.raises(ValueError):
        normalize_gradio_url("ftp://example.com")


def test_presets_and_bounds():
    fast = resolve_generation_params("fast_preview")
    assert fast["inference_steps"] == 20
    assert fast["octree_resolution"] == 256
    assert fast["textured"] is False

    hi = resolve_generation_params("high_fidelity", guidance_scale=6.5)
    assert hi["inference_steps"] == 60
    assert hi["octree_resolution"] == 512
    assert hi["guidance_scale"] == 6.5

    with pytest.raises(ValueError):
        resolve_generation_params("fast_preview", octree_resolution=1024)


def test_path_sandboxing(tmp_path: Path):
    ws = tmp_path / "ws"
    (ws / "references").mkdir(parents=True)
    (ws / "assets").mkdir(parents=True)
    (ws / "new glbs").mkdir(parents=True)
    (ws / "tools" / "hunyuan3d-mcp").mkdir(parents=True)
    outside = tmp_path / "secret.txt"
    outside.write_text("nope", encoding="utf-8")

    env_file = ws / "tools" / "hunyuan3d-mcp" / ".env"
    env_file.write_text(f"HUNYUAN3D_URL=https://test123.gradio.live\nHUNYUAN3D_WORKSPACE_ROOT={ws}\n", encoding="utf-8")
    settings = Settings.load(env_file)

    allowed_ref = ws / "references" / "img.png"
    allowed_ref.write_bytes(b"123")
    assert settings.ensure_allowed_path(allowed_ref, must_exist=True) == allowed_ref.resolve()

    with pytest.raises(PermissionError):
        settings.ensure_allowed_path(outside)


def test_mesh_inspector_and_overwrite_protection(tmp_path: Path):
    ws = tmp_path / "ws"
    for d in ("references", "assets", "new glbs", "tools/hunyuan3d-mcp"):
        (ws / d).mkdir(parents=True)
    env_file = ws / "tools" / "hunyuan3d-mcp" / ".env"
    env_file.write_text(f"HUNYUAN3D_URL=https://test123.gradio.live\nHUNYUAN3D_WORKSPACE_ROOT={ws}\n", encoding="utf-8")
    settings = Settings.load(env_file)
    mgr = AssetManager(settings)

    box_a = tmp_path / "box_a.glb"
    box_b = tmp_path / "box_b.glb"
    trimesh.creation.box(extents=(0.1, 0.2, 0.3)).export(box_a)
    trimesh.creation.icosphere(subdivisions=2, radius=0.1).export(box_b)

    saved1, insp1 = mgr.save_generated_file(box_a, asset_name="unit_box", category="raw", overwrite=False)
    saved2, insp2 = mgr.save_generated_file(box_b, asset_name="unit_box", category="raw", overwrite=False)
    assert saved1.name == "unit_box.glb"
    assert saved2.name == "unit_box_v02.glb"
    assert insp1["watertight"] is True
    assert insp1["face_count"] == 12
    assert insp2["face_count"] > insp1["face_count"]

    cmp_res = compare_mesh_files([saved1, saved2])
    assert cmp_res["compared_count"] == 2
    assert "does NOT automatically indicate better visual quality" in cmp_res["quality_note"]


def test_job_manager_dedup_and_cancel(tmp_path: Path):
    ws = tmp_path / "ws"
    for d in ("references", "assets", "new glbs", "tools/hunyuan3d-mcp"):
        (ws / d).mkdir(parents=True)
    env_file = ws / "tools" / "hunyuan3d-mcp" / ".env"
    env_file.write_text(f"HUNYUAN3D_URL=https://test123.gradio.live\nHUNYUAN3D_WORKSPACE_ROOT={ws}\n", encoding="utf-8")
    settings = Settings.load(env_file)
    jm = JobManager(settings, jobs_path=tmp_path / "jobs.json")

    img = ws / "references" / "ref.png"
    img.write_bytes(b"pngbytes")
    out_model = ws / "assets" / "out.glb"
    trimesh.creation.box().export(out_model)

    h = jm.compute_request_hash(img, "/shape_generation", {"steps": 20})
    j1 = jm.create_job(endpoint="/shape_generation", image_path=str(img), params={"steps": 20}, request_hash=h)
    jm.mark_running(j1["job_id"])
    jm.mark_completed(j1["job_id"], duration_sec=12.0, outputs={"primary_model_path": str(out_model)})

    dup = jm.find_duplicate_completed(h)
    assert dup is not None and dup["job_id"] == j1["job_id"]

    j2 = jm.create_job(endpoint="/shape_generation", image_path=str(img), params={"steps": 30}, request_hash="other")
    cancel_res = jm.cancel_job(j2["job_id"])
    assert cancel_res["local_cancelled"] is True
    assert cancel_res["remote_cancellation_confirmed"] is False


def test_parse_gradio5_update_payloads():
    shape_res = (
        {"value": r"C:\temp\white_mesh.glb", "__type__": "update"},
        "<iframe></iframe>",
        {"number_of_faces": 12000},
        1234,
    )
    parsed_shape = HunyuanGradioClient._parse_generation_result("/shape_generation", shape_res)
    assert parsed_shape["raw_model_temp_path"] == r"C:\temp\white_mesh.glb"
    assert parsed_shape["textured_model_temp_path"] is None
    assert parsed_shape["seed_used"] == 1234

    tex_res = (
        {"value": {"path": r"C:\temp\shape.glb"}, "__type__": "update"},
        {"value": r"C:\temp\textured.glb", "__type__": "update"},
        "<iframe></iframe>",
        {"number_of_faces": 40000},
        5678,
    )
    parsed_tex = HunyuanGradioClient._parse_generation_result("/generation_all", tex_res)
    assert parsed_tex["raw_model_temp_path"] == r"C:\temp\shape.glb"
    assert parsed_tex["textured_model_temp_path"] == r"C:\temp\textured.glb"
    assert parsed_tex["seed_used"] == 5678
