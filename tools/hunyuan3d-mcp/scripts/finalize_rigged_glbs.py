"""Stage 2 Blender rigging/normalization & texture compression for gojo and cat_plush GLBs."""
from pathlib import Path

import bpy
from mathutils import Vector


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def resize_packed_images(max_dim: int = 1024):
    for img in bpy.data.images:
        if img.size[0] == 0 or img.size[1] == 0:
            continue
        w, h = img.size[0], img.size[1]
        if max(w, h) > max_dim:
            scale = max_dim / max(w, h)
            img.scale(max(64, int(round(w * scale))), max(64, int(round(h * scale))))
            img.pack()


def remove_unirig_gizmos():
    """Remove UniRig bone-visualization Icosphere meshes left by merge.py."""
    for o in list(bpy.data.objects):
        if o.type == "MESH" and (o.name.startswith("Icosphere") or (o.parent is None and len(o.data.vertices) <= 60)):
            bpy.data.objects.remove(o, do_unlink=True)


def world_bounds_meshes():
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for o in bpy.context.scene.objects:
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


def bake_armature_and_mesh_scale(arm_obj, mesh_obj, target_height: float):
    """Apply scale & grounding directly into mesh vertices and armature edit bones so all GLB nodes have scale=(1,1,1)."""
    # Clear any Empty wrapper above arm_obj while keeping world transform
    if arm_obj.parent is not None:
        bpy.ops.object.select_all(action="DESELECT")
        arm_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    for o in list(bpy.data.objects):
        if o.type == "EMPTY":
            bpy.data.objects.remove(o, do_unlink=True)

    # Apply existing transforms to arm_obj and mesh_obj cleanly
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    mins, maxs = world_bounds_meshes()
    size = maxs - mins
    s = target_height / max(size.z, 1e-6)
    cx = (mins.x + maxs.x) * 0.5
    cy = (mins.y + maxs.y) * 0.5
    tz = mins.z

    # Scale & center mesh vertices directly
    for v in mesh_obj.data.vertices:
        v.co.x = (v.co.x - cx) * s
        v.co.y = (v.co.y - cy) * s
        v.co.z = (v.co.z - tz) * s
    mesh_obj.data.update()

    # Scale & center armature edit bones directly
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    for eb in arm_obj.data.edit_bones:
        eb.head = Vector(((eb.head.x - cx) * s, (eb.head.y - cy) * s, (eb.head.z - tz) * s))
        eb.tail = Vector(((eb.tail.x - cx) * s, (eb.tail.y - cy) * s, (eb.tail.z - tz) * s))
        eb.head_radius *= s
        eb.tail_radius *= s
    bpy.ops.object.mode_set(mode="OBJECT")

    arm_obj.location = (0.0, 0.0, 0.0)
    arm_obj.scale = (1.0, 1.0, 1.0)
    mesh_obj.location = (0.0, 0.0, 0.0)
    mesh_obj.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.update()


def normalize_rigged(src_glb: Path, dst_glb: Path, target_height: float):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(src_glb))
    remove_unirig_gizmos()
    resize_packed_images(1024)

    arm_obj = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"][0]
    mesh_obj = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
    bake_armature_and_mesh_scale(arm_obj, mesh_obj, target_height)

    bpy.ops.export_scene.gltf(
        filepath=str(dst_glb),
        export_format="GLB",
        export_skins=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_jpeg_quality=88,
        export_yup=True,
    )
    print(f"FINAL_RIGGED_EXPORT: {dst_glb} ({dst_glb.stat().st_size / 1024:.1f} KB)")


def rig_gojo_blender(pre_rig_glb: Path, dst_glb: Path, target_height: float = 0.176):
    """Build a 12-bone seated-chibi armature for Gojo and bind via automatic/envelope weights."""
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(pre_rig_glb))
    resize_packed_images(1024)

    mesh_obj = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
    mins, maxs = world_bounds_meshes()
    h = maxs.z - mins.z
    cx = (mins.x + maxs.x) * 0.5
    cy = (mins.y + maxs.y) * 0.5

    bpy.ops.object.armature_add(enter_editmode=True, location=(cx, cy, mins.z))
    arm_obj = bpy.context.active_object
    arm_obj.name = "GojoArmature"
    eb = arm_obj.data.edit_bones
    eb.remove(eb[0])

    def add_bone(name, head, tail, parent=None, radius=0.06):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.head_radius = radius
        b.tail_radius = radius * 0.8
        if parent:
            b.parent = parent
        return b

    root_base = add_bone("Root_Base", (0.0, 0.0, 0.02 * h), (0.0, 0.0, 0.16 * h), radius=0.22)
    hips = add_bone("Hips", (0.0, 0.0, 0.18 * h), (0.0, 0.0, 0.28 * h), root_base, radius=0.10)
    spine = add_bone("Spine", (0.0, 0.0, 0.28 * h), (0.0, 0.0, 0.40 * h), hips, radius=0.09)
    chest = add_bone("Chest", (0.0, 0.0, 0.40 * h), (0.0, 0.0, 0.52 * h), spine, radius=0.09)
    neck = add_bone("Neck", (0.0, 0.0, 0.52 * h), (0.0, 0.0, 0.58 * h), chest, radius=0.07)
    add_bone("Head", (0.0, 0.0, 0.58 * h), (0.0, 0.0, 0.94 * h), neck, radius=0.18)

    uarm_l = add_bone("UpperArm_L", (-0.09 * h, 0.0, 0.45 * h), (-0.15 * h, -0.04 * h, 0.36 * h), chest, radius=0.05)
    add_bone("LowerArm_L", (-0.15 * h, -0.04 * h, 0.36 * h), (-0.08 * h, -0.11 * h, 0.28 * h), uarm_l, radius=0.05)

    uarm_r = add_bone("UpperArm_R", (0.09 * h, 0.0, 0.45 * h), (0.15 * h, -0.04 * h, 0.36 * h), chest, radius=0.05)
    add_bone("LowerArm_R", (0.15 * h, -0.04 * h, 0.36 * h), (0.08 * h, -0.11 * h, 0.28 * h), uarm_r, radius=0.05)

    add_bone("Leg_L", (-0.07 * h, -0.02 * h, 0.22 * h), (-0.14 * h, -0.14 * h, 0.17 * h), hips, radius=0.07)
    add_bone("Leg_R", (0.07 * h, -0.02 * h, 0.22 * h), (0.14 * h, -0.14 * h, 0.17 * h), hips, radius=0.07)

    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    bake_armature_and_mesh_scale(arm_obj, mesh_obj, target_height)

    bpy.ops.export_scene.gltf(
        filepath=str(dst_glb),
        export_format="GLB",
        export_skins=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_jpeg_quality=88,
        export_yup=True,
    )
    print(f"FINAL_GOJO_RIGGED_EXPORT: {dst_glb} ({dst_glb.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    out_dir = Path(r"d:\code\deskkkkky\assets\optimized")
    rig_gojo_blender(out_dir / "pre_rig" / "gojo_pre_rig.glb", out_dir / "gojo.glb", 0.176)
    cat_in = out_dir / "cat_plush_rigged" / "rigged_humanoid.glb"
    if cat_in.exists():
        normalize_rigged(cat_in, out_dir / "cat_plush.glb", 0.114)
