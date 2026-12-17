"""Configurable generation presets and API parameter bounds validation."""
from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

VALID_EXPORT_FORMATS = ("glb", "obj", "ply", "stl")

API_BOUNDS = {
    "inference_steps": (1, 100),
    "octree_resolution": (16, 512),
    "guidance_scale": (0.1, 30.0),
    "num_chunks": (1000, 5_000_000),
    "seed": (0, 10_000_000),
    "target_face_num": (100, 1_000_000),
}


@dataclass(frozen=True)
class GenerationPreset:
    name: str
    inference_steps: int
    octree_resolution: int
    guidance_scale: float
    num_chunks: int
    remove_background: bool
    textured: bool
    simplify_mesh: bool = False
    export_format: str = "glb"
    target_face_num: int = 10000
    notes: str = ""


PRESETS: dict[str, GenerationPreset] = {
    "fast_preview": GenerationPreset(
        name="fast_preview",
        inference_steps=20,
        octree_resolution=256,
        guidance_scale=5.0,
        num_chunks=8000,
        remove_background=True,
        textured=False,
        simplify_mesh=False,
        export_format="glb",
        notes="Experimental fast connectivity and silhouette preview preset.",
    ),
    "high_fidelity": GenerationPreset(
        name="high_fidelity",
        inference_steps=60,
        octree_resolution=512,
        guidance_scale=6.0,
        num_chunks=200000,
        remove_background=True,
        textured=True,
        simplify_mesh=False,
        export_format="glb",
        notes="Experimental high-fidelity PBR preset for portfolio candidate assets.",
    ),
    "ultra_fidelity": GenerationPreset(
        name="ultra_fidelity",
        inference_steps=100,
        octree_resolution=512,
        guidance_scale=7.5,
        num_chunks=200000,
        remove_background=True,
        textured=True,
        simplify_mesh=False,
        export_format="glb",
        notes="Experimental maximum-step preset; higher steps and guidance may have diminishing returns or artifacts.",
    ),
}


def resolve_generation_params(
    preset_name: str,
    *,
    textured_override: bool | None = None,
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
) -> dict[str, Any]:
    """Merge a named preset with per-object overrides and validate against deployed API bounds."""
    key = (preset_name or "high_fidelity").strip().lower()
    if key not in PRESETS:
        raise ValueError(f"Unknown preset '{preset_name}'. Valid presets: {list(PRESETS.keys())}")

    base = asdict(PRESETS[key])
    overrides = {
        "textured": textured_override,
        "inference_steps": inference_steps,
        "octree_resolution": octree_resolution,
        "guidance_scale": guidance_scale,
        "num_chunks": num_chunks,
        "remove_background": remove_background,
        "simplify_mesh": simplify_mesh,
        "export_format": export_format,
        "target_face_num": target_face_num,
    }
    for field_name, val in overrides.items():
        if val is not None:
            base[field_name] = val

    base["seed"] = int(seed)
    base["randomize_seed"] = bool(randomize_seed)
    base["export_format"] = str(base["export_format"]).strip().lower()
    if base["export_format"] not in VALID_EXPORT_FORMATS:
        raise ValueError(
            f"Unsupported export_format '{base['export_format']}'. Valid: {VALID_EXPORT_FORMATS}"
        )

    for num_field, (lo, hi) in API_BOUNDS.items():
        val = base[num_field]
        if val < lo or val > hi:
            raise ValueError(
                f"Parameter '{num_field}'={val} is outside deployed Hunyuan3D API range [{lo}, {hi}]."
            )

    return base
