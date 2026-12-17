"""Mesh metadata inspection and multi-asset comparison using trimesh + GLB parsing."""
from __future__ import annotations

import io
import json
import struct
from pathlib import Path
from typing import Any

import numpy as np
import trimesh
from PIL import Image


def _read_glb_metadata(path: Path) -> dict[str, Any]:
    """Parse GLB JSON chunk for material names, embedded texture metadata, skins, and animations."""
    info: dict[str, Any] = {
        "is_glb": False,
        "materials": [],
        "textures": [],
        "skins_count": 0,
        "animations_count": 0,
    }
    if path.suffix.lower() != ".glb":
        return info
    with path.open("rb") as f:
        header = f.read(12)
        if len(header) < 12:
            return info
        magic, version, _ = struct.unpack("<4sII", header)
        if magic != b"glTF":
            return info
        info["is_glb"] = True
        info["glb_version"] = version
        chunk_hdr = f.read(8)
        if len(chunk_hdr) < 8:
            return info
        chunk_len, chunk_type = struct.unpack("<I4s", chunk_hdr)
        if chunk_type != b"JSON":
            return info
        gltf = json.loads(f.read(chunk_len).decode("utf-8"))

        # Check optional BIN chunk for texture decoding
        bin_data = b""
        bin_hdr = f.read(8)
        if len(bin_hdr) == 8:
            bin_len, bin_type = struct.unpack("<I4s", bin_hdr)
            if bin_type == b"BIN\x00":
                bin_data = f.read(bin_len)

    info["materials"] = [m.get("name") or f"material_{idx}" for idx, m in enumerate(gltf.get("materials", []))]
    info["skins_count"] = len(gltf.get("skins", []))
    info["animations_count"] = len(gltf.get("animations", []))

    bvs = gltf.get("bufferViews", [])
    textures_out: list[dict[str, Any]] = []
    for idx, img in enumerate(gltf.get("images", [])):
        t_entry: dict[str, Any] = {
            "index": idx,
            "name": img.get("name") or f"image_{idx}",
            "mime_type": img.get("mimeType"),
            "byte_length": None,
            "width": None,
            "height": None,
        }
        bv_idx = img.get("bufferView")
        if bv_idx is not None and 0 <= bv_idx < len(bvs):
            bv = bvs[bv_idx]
            offset = bv.get("byteOffset", 0)
            length = bv.get("byteLength", 0)
            t_entry["byte_length"] = length
            if bin_data and offset + length <= len(bin_data):
                try:
                    with Image.open(io.BytesIO(bin_data[offset : offset + length])) as pil_img:
                        t_entry["width"], t_entry["height"] = pil_img.size
                        if not t_entry["mime_type"] and pil_img.format:
                            t_entry["mime_type"] = f"image/{pil_img.format.lower()}"
                except Exception:
                    pass
        textures_out.append(t_entry)
    info["textures"] = textures_out
    return info


def inspect_mesh_file(path: Path) -> dict[str, Any]:
    """Inspect geometry, bounding box, materials, textures, watertightness, and defects."""
    if not path.exists():
        raise FileNotFoundError(f"Mesh file not found: {path}")
    file_size = path.stat().st_size
    if file_size == 0:
        raise ValueError(f"Mesh file is empty (0 bytes): {path}")

    glb_meta = _read_glb_metadata(path)
    loaded = trimesh.load(str(path), force="scene")

    if isinstance(loaded, trimesh.Trimesh):
        geometries = {"mesh_0": loaded}
    elif isinstance(loaded, trimesh.Scene):
        geometries = {
            name: g for name, g in loaded.geometry.items() if isinstance(g, trimesh.Trimesh)
        }
    else:
        raise ValueError(f"Unsupported mesh object type loaded from {path}: {type(loaded)}")

    if not geometries:
        raise ValueError(f"No triangle mesh geometry found in {path}")

    total_vertices = 0
    total_faces = 0
    total_components = 0
    degenerate_faces = 0
    watertight_parts = 0

    for g in geometries.values():
        total_vertices += int(len(g.vertices))
        total_faces += int(len(g.faces))
        if g.is_watertight:
            watertight_parts += 1
        try:
            parts = g.split(only_watertight=False)
            total_components += max(1, len(parts))
        except Exception:
            total_components += 1
        try:
            areas = g.area_faces
            degenerate_faces += int(np.sum(areas <= 1e-10))
        except Exception:
            pass

    bounds = loaded.bounds
    extents = loaded.extents
    bbox = {
        "min": [round(float(x), 6) for x in bounds[0]],
        "max": [round(float(x), 6) for x in bounds[1]],
    }
    dimensions = {
        "x": round(float(extents[0]), 6),
        "y": round(float(extents[1]), 6),
        "z": round(float(extents[2]), 6),
    }

    materials = glb_meta["materials"]
    if not materials:
        seen_mats: list[str] = []
        for g in geometries.values():
            vis = getattr(g, "visual", None)
            mat = getattr(vis, "material", None)
            if mat is not None:
                mname = getattr(mat, "name", None) or type(mat).__name__
                seen_mats.append(str(mname))
        materials = seen_mats

    return {
        "path": str(path),
        "file_name": path.name,
        "file_size_bytes": file_size,
        "file_size_mb": round(file_size / (1024 * 1024), 4),
        "mesh_node_count": len(geometries),
        "vertex_count": total_vertices,
        "face_count": total_faces,
        "dimensions_m": dimensions,
        "bounding_box": bbox,
        "materials": materials,
        "material_count": len(materials),
        "textures": glb_meta["textures"],
        "texture_count": len(glb_meta["textures"]),
        "watertight": watertight_parts == len(geometries),
        "watertight_parts": f"{watertight_parts}/{len(geometries)}",
        "disconnected_components": total_components,
        "degenerate_faces": degenerate_faces,
        "skins_count": glb_meta["skins_count"],
        "animations_count": glb_meta["animations_count"],
    }


def compare_mesh_files(paths: list[Path]) -> dict[str, Any]:
    """Compare measurable properties of two or more mesh files without conflating poly count with quality."""
    if len(paths) < 2:
        raise ValueError("At least two mesh paths are required for comparison.")
    inspections = [inspect_mesh_file(p) for p in paths]
    summary = []
    for item in inspections:
        summary.append(
            {
                "file_name": item["file_name"],
                "path": item["path"],
                "file_size_mb": item["file_size_mb"],
                "vertex_count": item["vertex_count"],
                "face_count": item["face_count"],
                "dimensions_m": item["dimensions_m"],
                "material_count": item["material_count"],
                "texture_count": item["texture_count"],
                "watertight": item["watertight"],
                "disconnected_components": item["disconnected_components"],
                "degenerate_faces": item["degenerate_faces"],
                "skins_count": item["skins_count"],
            }
        )
    return {
        "compared_count": len(summary),
        "assets": summary,
        "quality_note": (
            "Geometric metrics (vertex/face counts, watertightness, file size, textures) are objective "
            "measurements only. Higher polygon count does NOT automatically indicate better visual quality "
            "or portfolio readiness; visual silhouette, PBR shading, clean topology, and Three.js budget fit "
            "must be evaluated separately via rendered previews."
        ),
    }
