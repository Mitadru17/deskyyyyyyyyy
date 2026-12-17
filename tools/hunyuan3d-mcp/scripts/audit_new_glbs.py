"""Render front (+Z), right (+X), and 3/4 views of each raw GLB in new glbs/ using Blender EEVEE."""
import math
import os
from pathlib import Path

import bpy
from mathutils import Vector

NEW_GLBS_DIR = Path(r"d:\code\deskkkkky\new glbs")
OUT_DIR = Path(r"d:\code\deskkkkky\assets\renders\new_glbs_audit")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_world_and_lights():
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.image_settings.file_format = "PNG"
    world = bpy.data.worlds.new("AuditWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.14, 0.16, 0.2, 1.0)
        bg.inputs[1].default_value = 1.0

    for name, loc, energy in [
        ("Key", (3.0, -3.0, 4.0), 400.0),
        ("Fill", (-3.0, -2.0, 2.0), 180.0),
        ("Rim", (0.0, 3.5, 3.0), 220.0),
    ]:
        ldata = bpy.data.lights.new(name, type="AREA")
        ldata.energy = energy
        ldata.size = 3.0
        lobj = bpy.data.objects.new(name, ldata)
        lobj.location = loc
        direction = Vector((0, 0, 0)) - Vector(loc)
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        bpy.context.collection.objects.link(lobj)


def world_bounds(objs):
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for obj in objs:
        if obj.type != "MESH":
            continue
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)
    return mins, maxs


def render_views(glb_path: Path):
    clear_scene()
    setup_world_and_lights()
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    mins, maxs = world_bounds(meshes)
    center = (mins + maxs) * 0.5
    size = maxs - mins
    radius = max(size.x, size.y, size.z, 0.05)

    # Note: In Blender Z is up, -Y is Three.js +Z front!
    # Wait: Blender glTF importer rotates Y-up glTF into Z-up Blender:
    # Three.js +X -> Blender +X
    # Three.js +Y -> Blender +Z
    # Three.js +Z -> Blender -Y
    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam

    views = {
        "front_plusZ": center + Vector((0, -radius * 2.1, radius * 0.15)),
        "right_plusX": center + Vector((radius * 2.1, 0, radius * 0.15)),
        "three_quarter": center + Vector((radius * 1.5, -radius * 1.5, radius * 1.0)),
    }
    stem = glb_path.stem.replace(" ", "_")
    for vname, loc in views.items():
        cam.location = loc
        direction = center - loc
        cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        bpy.context.scene.render.filepath = str(OUT_DIR / f"{stem}__{vname}.png")
        bpy.ops.render.render(write_still=True)
    print(f"AUDIT {glb_path.name}: blender_size=({size.x:.3f}, {size.y:.3f}, {size.z:.3f}) meshes={len(meshes)}")


for p in sorted(NEW_GLBS_DIR.glob("*.glb")):
    render_views(p)
