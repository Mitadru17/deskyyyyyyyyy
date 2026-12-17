"""Stage 1 Blender normalization & optimization for new glbs/ (rigid props + UniRig pre-cleaned character meshes)."""
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

RAW_DIR = Path(r"d:\code\deskkkkky\new glbs")
PRE_RIG_DIR = Path(r"d:\code\deskkkkky\assets\optimized\pre_rig")
OPT_DIR = Path(r"d:\code\deskkkkky\assets\optimized")
PRE_RIG_DIR.mkdir(parents=True, exist_ok=True)
OPT_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def resize_packed_images(max_dim: int = 1024):
    """Downscale oversized embedded textures (e.g. 4K PNGs) to <= max_dim for web Three.js budgets."""
    seen_names = set()
    for img in bpy.data.images:
        if img.size[0] == 0 or img.size[1] == 0:
            continue
        w, h = img.size[0], img.size[1]
        if max(w, h) > max_dim:
            scale = max_dim / max(w, h)
            nw = max(64, int(round(w * scale)))
            nh = max(64, int(round(h * scale)))
            img.scale(nw, nh)
            img.pack()
        seen_names.add(img.name)


def clean_mesh_obj(obj, target_faces: int | None = None):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    if target_faces is not None and len(obj.data.polygons) > target_faces:
        ratio = max(0.05, min(1.0, target_faces / len(obj.data.polygons)))
        mod = obj.modifiers.new(name="Decimate", type="DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_smooth()


def get_world_bounds(objs):
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type != "MESH":
            continue
        for c in o.bound_box:
            wc = o.matrix_world @ Vector(c)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)
    return mins, maxs


def apply_all_transforms(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def center_and_scale_uniform(objs, *, target_height: float | None = None, target_width: float | None = None, target_depth: float | None = None, anchor: str = "bottom"):
    apply_all_transforms(objs)
    mins, maxs = get_world_bounds(objs)
    size = maxs - mins
    if target_height is not None:
        s = target_height / max(size.z, 1e-6)
    elif target_width is not None:
        s = target_width / max(size.x, 1e-6)
    elif target_depth is not None:
        s = target_depth / max(size.y, 1e-6)
    else:
        s = 1.0

    for o in objs:
        o.scale = (s, s, s)
    apply_all_transforms(objs)
    mins, maxs = get_world_bounds(objs)
    cx = (mins.x + maxs.x) * 0.5
    cy = (mins.y + maxs.y) * 0.5
    if anchor == "bottom":
        tz = mins.z
    elif anchor == "top":
        tz = maxs.z
    else:
        tz = (mins.z + maxs.z) * 0.5

    for o in objs:
        o.location.x -= cx
        o.location.y -= cy
        o.location.z -= tz
    apply_all_transforms(objs)


def export_glb(filepath: Path, *, img_format: str = "JPEG"):
    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format=img_format,
        export_jpeg_quality=88,
        export_yup=True,
    )
    print(f"EXPORTED: {filepath} ({filepath.stat().st_size / 1024:.1f} KB)")


def process_pre_rig_character(src_name: str, out_name: str, target_faces: int = 18000):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / src_name))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for m in meshes:
        clean_mesh_obj(m, target_faces=target_faces)
    resize_packed_images(1024)
    # Normalize to unit height (~1.0m) grounded at z=0 so UniRig works cleanly, will scale to exact meters after rigging
    center_and_scale_uniform(meshes, target_height=1.0, anchor="bottom")
    export_glb(PRE_RIG_DIR / out_name, img_format="AUTO")


def unparent_and_flatten(meshes):
    """Clear parent Empty hierarchies while preserving world transforms, then remove non-mesh Empties."""
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    if meshes:
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    apply_all_transforms(meshes)


def process_monster_can():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "blender_monster_energy_ultra_white_can.glb"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    unparent_and_flatten(meshes)
    # Find principal axis of main body cylinder via SVD
    body = max(meshes, key=lambda o: len(o.data.vertices))
    pts = np.array([body.matrix_world @ v.co for v in body.data.vertices])
    centered = pts - pts.mean(axis=0)
    _, _, vh = np.linalg.svd(centered, full_matrices=False)
    axis = Vector(vh[0]).normalized()
    # Ensure axis points toward the pull-tab (Cylinder_Material.002_0)
    tab = min(meshes, key=lambda o: len(o.data.vertices))
    tab_center = sum((tab.matrix_world @ v.co for v in tab.data.vertices), Vector()) / max(1, len(tab.data.vertices))
    body_center = Vector(pts.mean(axis=0))
    if (tab_center - body_center).dot(axis) < 0:
        axis = -axis
    rot_q = axis.rotation_difference(Vector((0, 0, 1)))
    rot_mat = rot_q.to_matrix().to_4x4()
    for m in meshes:
        m.matrix_world = rot_mat @ m.matrix_world
    apply_all_transforms(meshes)
    for m in meshes:
        clean_mesh_obj(m, target_faces=None)
    resize_packed_images(1024)
    center_and_scale_uniform(meshes, target_height=0.168, anchor="bottom")
    export_glb(OPT_DIR / "monster_can.glb", img_format="JPEG")


def process_controller():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "controller.glb"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for m in meshes:
        clean_mesh_obj(m, target_faces=18000)
    resize_packed_images(1024)
    center_and_scale_uniform(meshes, target_width=0.186, anchor="bottom")
    export_glb(OPT_DIR / "controller.glb", img_format="JPEG")


def process_clock():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "digital_clock_low_poly.glb"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    unparent_and_flatten(meshes)
    # Keep only the second clock (.2, cyan/blue theme) and remove the duplicate left clock (.1)
    keep = None
    for m in meshes:
        if ".2" in m.name:
            keep = m
    if keep is None:
        keep = meshes[-1]
    for m in list(meshes):
        if m != keep:
            bpy.data.objects.remove(m, do_unlink=True)
    # Remove unused image datablocks from deleted clock .1
    for img in list(bpy.data.images):
        if img.users == 0:
            bpy.data.images.remove(img)
    clean_mesh_obj(keep, target_faces=None)
    resize_packed_images(512)
    apply_all_transforms([keep])
    mins, maxs = get_world_bounds([keep])
    size = maxs - mins
    # Scale to match clock slot (width 0.154, depth 0.052 so front z <= +0.026 < 0.0286, height 0.076)
    sx = 0.154 / max(size.x, 1e-6)
    sy = 0.052 / max(size.y, 1e-6)
    sz = 0.076 / max(size.z, 1e-6)
    keep.scale = (sx, sy, sz)
    apply_all_transforms([keep])
    mins, maxs = get_world_bounds([keep])
    keep.location.x -= (mins.x + maxs.x) * 0.5
    keep.location.y -= (mins.y + maxs.y) * 0.5
    keep.location.z -= mins.z
    apply_all_transforms([keep])
    export_glb(OPT_DIR / "clock.glb", img_format="JPEG")


def process_headphones():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "headphones.glb"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    # Pitch forward ~38 degrees around X so the earcups hang vertically straight down from the headband
    rot = Euler((math.radians(38.0), 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    for m in meshes:
        m.matrix_world = rot @ m.matrix_world
    apply_all_transforms(meshes)
    for m in meshes:
        clean_mesh_obj(m, target_faces=18000)
    resize_packed_images(1024)
    # Match production headphone dimensions (~0.268m wide x 0.253m tall) so earcup hit-target [0.09, -0.178, 0.031] hits cleanly
    apply_all_transforms(meshes)
    mins, maxs = get_world_bounds(meshes)
    size = maxs - mins
    sx = 0.268 / max(size.x, 1e-6)
    sy = 0.110 / max(size.y, 1e-6)
    sz = 0.253 / max(size.z, 1e-6)
    for m in meshes:
        m.scale = (sx, sy, sz)
    apply_all_transforms(meshes)
    mins, maxs = get_world_bounds(meshes)
    cx = (mins.x + maxs.x) * 0.5
    cy = (mins.y + maxs.y) * 0.5
    for m in meshes:
        m.location.x -= cx
        m.location.y -= cy
        m.location.z -= (maxs.z - 0.024)
    apply_all_transforms(meshes)
    export_glb(OPT_DIR / "headphones.glb", img_format="JPEG")


def process_mouse():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "mouse.glb"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    # Rotate 180 degrees around Z (Blender up) so mouse buttons/scroll wheel face -Z in Three.js (+Y in Blender)
    rot = Euler((0.0, 0.0, math.pi), "XYZ").to_matrix().to_4x4()
    for m in meshes:
        m.matrix_world = rot @ m.matrix_world
    apply_all_transforms(meshes)
    for m in meshes:
        clean_mesh_obj(m, target_faces=16000)
    resize_packed_images(1024)
    center_and_scale_uniform(meshes, target_depth=0.126, anchor="bottom")
    export_glb(OPT_DIR / "mouse.glb", img_format="JPEG")


def process_perfume():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "perfume.glb"))
    obj = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    # Separate loose islands and remove the giant flat square floor artifact (extent > 1.2 in X or Y)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="LOOSE")
    bpy.ops.object.mode_set(mode="OBJECT")
    kept = []
    for o in list(bpy.context.scene.objects):
        if o.type != "MESH":
            continue
        verts = [o.matrix_world @ v.co for v in o.data.vertices]
        xs = [v.x for v in verts]; ys = [v.y for v in verts]; zs = [v.z for v in verts]
        span_x = max(xs) - min(xs)
        span_y = max(ys) - min(ys)
        if span_x > 1.1 or span_y > 1.1 or len(o.data.polygons) < 5:
            bpy.data.objects.remove(o, do_unlink=True)
        else:
            kept.append(o)
    # Join remaining bottle islands
    bpy.ops.object.select_all(action="DESELECT")
    for o in kept:
        o.select_set(True)
    bpy.context.view_layer.objects.active = kept[0]
    if len(kept) > 1:
        bpy.ops.object.join()
    bottle = bpy.context.view_layer.objects.active
    clean_mesh_obj(bottle, target_faces=18000)
    resize_packed_images(1024)
    center_and_scale_uniform([bottle], target_height=0.126, anchor="bottom")
    export_glb(OPT_DIR / "perfume.glb", img_format="JPEG")


if __name__ == "__main__":
    process_pre_rig_character("gojo moel.glb", "gojo_pre_rig.glb", target_faces=18000)
    process_pre_rig_character("black pus.glb", "cat_plush_pre_rig.glb", target_faces=18000)
    process_monster_can()
    process_controller()
    process_clock()
    process_headphones()
    process_mouse()
    process_perfume()
    print("STAGE1_DONE")
