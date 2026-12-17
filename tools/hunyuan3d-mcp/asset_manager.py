"""Persistent asset storage, download validation, overwrite protection, and manifest tracking."""
from __future__ import annotations

import hashlib
import json
import shutil
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from config import Settings
from mesh_inspector import inspect_mesh_file


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class AssetManager:
    """Manages local generated assets and assets/asset-manifest.json without touching existing assets/manifest.json."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.assets_root = settings.workspace_root / "assets"
        self.raw_dir = self.assets_root / "generated" / "raw"
        self.textured_dir = self.assets_root / "generated" / "textured"
        self.variants_dir = self.assets_root / "generated" / "variants"
        self.masters_dir = self.assets_root / "masters"
        self.optimized_dir = self.assets_root / "optimized"
        self.renders_dir = self.assets_root / "renders"
        self.manifest_path = self.assets_root / "asset-manifest.json"
        self._lock = threading.Lock()
        self._ensure_dirs()

    def _ensure_dirs(self) -> None:
        for d in (
            self.raw_dir,
            self.textured_dir,
            self.variants_dir,
            self.masters_dir,
            self.optimized_dir,
            self.renders_dir,
        ):
            d.mkdir(parents=True, exist_ok=True)
        if not self.manifest_path.exists():
            self._write_manifest(
                {
                    "version": "1.0.0",
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                    "notes": "Persistent Hunyuan3D MCP & Xhanium 3D Studio asset pipeline manifest.",
                    "assets": [],
                }
            )

    def _read_manifest(self) -> dict[str, Any]:
        if not self.manifest_path.exists():
            return {"version": "1.0.0", "updated_at": "", "assets": []}
        return json.loads(self.manifest_path.read_text(encoding="utf-8"))

    def _write_manifest(self, data: dict[str, Any]) -> None:
        data["updated_at"] = datetime.now(timezone.utc).isoformat()
        tmp = self.manifest_path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
        tmp.replace(self.manifest_path)

    def target_dir_for_category(self, category: str) -> Path:
        mapping = {
            "raw": self.raw_dir,
            "textured": self.textured_dir,
            "variants": self.variants_dir,
            "masters": self.masters_dir,
            "optimized": self.optimized_dir,
        }
        if category not in mapping:
            raise ValueError(f"Invalid asset category '{category}'. Expected one of {list(mapping.keys())}.")
        return mapping[category]

    def resolve_non_overwriting_path(
        self,
        directory: Path,
        stem: str,
        ext: str,
        *,
        overwrite: bool = False,
    ) -> Path:
        """Protect against accidental overwrites by versioning filenames when overwrite=False."""
        clean_stem = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in stem).strip("_") or "asset"
        clean_ext = ext if ext.startswith(".") else f".{ext}"
        candidate = directory / f"{clean_stem}{clean_ext}"
        if overwrite or not candidate.exists():
            return candidate
        idx = 2
        while True:
            versioned = directory / f"{clean_stem}_v{idx:02d}{clean_ext}"
            if not versioned.exists():
                return versioned
            idx += 1

    def save_generated_file(
        self,
        source_temp_path: Path,
        *,
        asset_name: str,
        category: str,
        overwrite: bool = False,
    ) -> tuple[Path, dict[str, Any]]:
        """Copy a Gradio downloaded file into persistent project storage, validate it, and inspect it."""
        if not source_temp_path.exists() or source_temp_path.stat().st_size == 0:
            raise ValueError(f"Downloaded model file is missing or empty: {source_temp_path}")

        target_dir = self.target_dir_for_category(category)
        ext = source_temp_path.suffix or ".glb"
        dest = self.resolve_non_overwriting_path(target_dir, asset_name, ext, overwrite=overwrite)
        self.settings.ensure_allowed_path(dest)

        shutil.copy2(source_temp_path, dest)
        try:
            inspection = inspect_mesh_file(dest)
        except Exception as exc:
            dest.unlink(missing_ok=True)
            raise ValueError(f"Downloaded mesh failed validation ({exc}); temporary copy removed.") from exc

        return dest, inspection

    def record_asset(
        self,
        *,
        asset_id: str,
        name: str,
        source_type: str,
        original_model_path: Path,
        inspection: dict[str, Any],
        reference_image: str | None = None,
        generation_settings: dict[str, Any] | None = None,
        seed: int | None = None,
        generation_duration_sec: float | None = None,
        estimated_compute_units: float | None = None,
        refined_model_path: str | None = None,
        optimized_model_path: str | None = None,
        rigged_model_path: str | None = None,
        production_model_path: str | None = None,
        rigging_info: dict[str, Any] | None = None,
        visual_validation_status: str = "pending_visual_review",
    ) -> dict[str, Any]:
        """Insert or update an asset entry in assets/asset-manifest.json."""
        rel_orig = self._rel_or_str(original_model_path)
        rel_ref = self._rel_or_str(Path(reference_image)) if reference_image else None
        entry = {
            "id": asset_id,
            "name": name,
            "source_type": source_type,
            "reference_image": rel_ref,
            "generation_settings": generation_settings or {},
            "seed": seed,
            "generation_duration_sec": generation_duration_sec,
            "original_model_path": rel_orig,
            "refined_model_path": refined_model_path,
            "optimized_model_path": optimized_model_path,
            "rigged_model_path": rigged_model_path,
            "production_model_path": production_model_path,
            "face_count": inspection.get("face_count"),
            "vertex_count": inspection.get("vertex_count"),
            "dimensions_m": inspection.get("dimensions_m"),
            "file_size_mb": inspection.get("file_size_mb"),
            "texture_info": inspection.get("textures", []),
            "materials": inspection.get("materials", []),
            "rigging_info": rigging_info,
            "visual_validation_status": visual_validation_status,
            "estimated_compute_units": estimated_compute_units,
            "sha256": sha256_file(original_model_path),
            "recorded_at": datetime.now(timezone.utc).isoformat(),
        }
        with self._lock:
            manifest = self._read_manifest()
            assets = manifest.setdefault("assets", [])
            replaced = False
            for idx, existing in enumerate(assets):
                if existing.get("id") == asset_id:
                    assets[idx] = entry
                    replaced = True
                    break
            if not replaced:
                assets.append(entry)
            self._write_manifest(manifest)
        return entry

    def list_assets(self, category: str | None = None) -> dict[str, Any]:
        """List manifest entries plus any tracked mesh files under assets/generated, masters, optimized."""
        manifest = self._read_manifest()
        dirs_to_scan = (
            [self.target_dir_for_category(category)]
            if category
            else [self.raw_dir, self.textured_dir, self.variants_dir, self.masters_dir, self.optimized_dir]
        )
        files: list[dict[str, Any]] = []
        for d in dirs_to_scan:
            if not d.exists():
                continue
            for p in sorted(d.rglob("*")):
                if p.is_file() and p.suffix.lower() in (".glb", ".gltf", ".obj", ".ply", ".stl"):
                    files.append(
                        {
                            "category": d.name,
                            "name": p.name,
                            "path": self._rel_or_str(p),
                            "file_size_bytes": p.stat().st_size,
                        }
                    )
        return {
            "manifest_path": self._rel_or_str(self.manifest_path),
            "manifest_entries": manifest.get("assets", []),
            "files_on_disk": files,
        }

    def _rel_or_str(self, path: Path) -> str:
        try:
            return path.resolve().relative_to(self.settings.workspace_root).as_posix()
        except Exception:
            return str(path)
