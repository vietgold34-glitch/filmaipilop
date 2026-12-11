"""Dựng nhân vật chibi SAC bằng Blender (bpy) rồi xuất GLB có xương + động tác.
Chạy: python build_character.py <thư mục ra>   (cần `pip install bpy`)
Quy ước: Blender Z lên, mặt nhìn -Y  ->  glTF Y lên, mặt nhìn +Z.
Vật liệu "Shirt" màu trắng để Three.js tô màu theo phòng; "HairLong" ẩn với nhân vật nam; "Mouth" được co giãn khi nói.
Động tác: Idle, Sit (ngồi gõ phím), Walk, Wave, Talk.
"""
import math
import sys
from pathlib import Path

import bpy

OUT = Path(sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith(".py") else ".").resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24


def mat(name, color, rough=0.6, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


M = {
    "Skin": mat("Skin", srgb("f5cfa8"), 0.5),
    "Shirt": mat("Shirt", srgb("ffffff"), 0.55),
    "Pants": mat("Pants", srgb("2b3550"), 0.7),
    "Shoe": mat("Shoe", srgb("1a1a1a"), 0.4),
    "Hair": mat("Hair", srgb("2a1f1a"), 0.75),
    "Eye": mat("Eye", srgb("15151a"), 0.15),
    "White": mat("White", srgb("ffffff"), 0.2),
    "Cheek": mat("Cheek", srgb("f29b9b"), 0.6),
    "MouthM": mat("MouthM", srgb("b4483c"), 0.5),
    "Collar": mat("Collar", srgb("f8fafc"), 0.5),
    "Badge": mat("Badge", srgb("ee4d2d"), 0.4),
}


def smooth(o, sub=2, bevel=0.0):
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL"); b.width = bevel; b.segments = 3
    if sub:
        s = o.modifiers.new("sub", "SUBSURF"); s.levels = sub; s.render_levels = sub
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def add(kind, name, loc, scale=(1, 1, 1), m="Skin", sub=1, bevel=0.0, **kw):
    if kind == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, location=loc, **kw)
    elif kind == "cube":
        bpy.ops.mesh.primitive_cube_add(location=loc, **kw)
    elif kind == "cyl":
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, location=loc, **kw)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    o.data.materials.append(M[m])
    return smooth(o, sub, bevel)


# ---------- Hình khối ----------
parts = {}
# Thân: khối bo tròn
parts["Body"] = add("cube", "Body", (0, 0, 0.88), (0.36, 0.24, 0.34), "Shirt", sub=1, bevel=0.12)
parts["Collar"] = add("cube", "Collar", (0, -0.2, 1.17), (0.16, 0.05, 0.04), "Collar", sub=1, bevel=0.02)
parts["Badge"] = add("cube", "Badge", (0.18, -0.245, 0.98), (0.06, 0.01, 0.04), "Badge", sub=0, bevel=0.01)
# Đầu to (chibi)
parts["Head"] = add("sphere", "Head", (0, 0, 1.68), (0.52, 0.5, 0.49), "Skin", sub=1)
for sx in (-1, 1):
    parts[f"Eye{sx}"] = add("sphere", f"Eye{sx}", (0.17 * sx, -0.44, 1.69), (0.075, 0.04, 0.095), "Eye", sub=1)
    parts[f"Shine{sx}"] = add("sphere", f"Shine{sx}", (0.17 * sx + 0.025, -0.48, 1.72), (0.022, 0.01, 0.022), "White", sub=0)
    parts[f"Brow{sx}"] = add("cube", f"Brow{sx}", (0.17 * sx, -0.455, 1.83), (0.07, 0.015, 0.014), "Hair", sub=0, bevel=0.01)
    parts[f"Cheek{sx}"] = add("sphere", f"Cheek{sx}", (0.31 * sx, -0.38, 1.57), (0.07, 0.03, 0.045), "Cheek", sub=1)
parts["Mouth"] = add("sphere", "Mouth", (0, -0.47, 1.5), (0.07, 0.02, 0.025), "MouthM", sub=1)
# Tóc: chỏm + mái
parts["HairCap"] = add("sphere", "HairCap", (0, 0.03, 1.78), (0.55, 0.53, 0.47), "Hair", sub=1)
bpy.context.view_layer.objects.active = parts["HairCap"]
# cắt nửa dưới phía trước của chỏm tóc để lộ mặt
import bmesh  # noqa: E402
bm = bmesh.new(); bm.from_mesh(parts["HairCap"].data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.05 or (v.co.y < -0.2 and v.co.z < 0.2)], context="VERTS")
bm.to_mesh(parts["HairCap"].data); bm.free()
s = parts["HairCap"].modifiers.new("solid", "SOLIDIFY"); s.thickness = 0.04
parts["HairCap"].modifiers.move(len(parts["HairCap"].modifiers) - 1, 0)
parts["Fringe"] = add("sphere", "Fringe", (-0.1, -0.37, 1.92), (0.26, 0.12, 0.09), "Hair", sub=1, rotation=(0.45, 0, 0.25))
parts["Fringe2"] = add("sphere", "Fringe2", (0.16, -0.36, 1.94), (0.2, 0.11, 0.08), "Hair", sub=1, rotation=(0.45, 0, -0.3))
parts["HairLong"] = add("cube", "HairLong", (0, 0.18, 1.5), (0.5, 0.2, 0.42), "Hair", sub=1, bevel=0.15)
parts["Bun"] = add("sphere", "Bun", (0, 0.36, 1.98), (0.16, 0.16, 0.16), "Hair", sub=1)
# Tay, chân
for sx, side in ((1, "L"), (-1, "R")):
    parts[f"Arm.{side}"] = add("cube", f"Arm.{side}", (0.44 * sx, 0, 0.92), (0.09, 0.1, 0.21), "Shirt", sub=1, bevel=0.07)
    parts[f"Hand.{side}"] = add("sphere", f"Hand.{side}", (0.44 * sx, 0, 0.66), (0.1, 0.1, 0.1), "Skin", sub=1)
    parts[f"Leg.{side}"] = add("cube", f"Leg.{side}", (0.15 * sx, 0, 0.31), (0.11, 0.12, 0.24), "Pants", sub=1, bevel=0.07)
    parts[f"Shoe.{side}"] = add("cube", f"Shoe.{side}", (0.15 * sx, -0.05, 0.06), (0.12, 0.17, 0.06), "Shoe", sub=1, bevel=0.05)

# ---------- Xương ----------
bpy.ops.object.armature_add(location=(0, 0, 0))
arm = bpy.context.active_object
arm.name = "Rig"
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
eb.remove(eb[0])


def bone(name, head, tail, parent=None):
    b = eb.new(name); b.head = head; b.tail = tail; b.roll = 0
    if parent:
        b.parent = eb[parent]
    return b


bone("root", (0, 0, 0), (0, 0.3, 0))
bone("hips", (0, 0, 0.55), (0, 0, 0.75), "root")
bone("spine", (0, 0, 0.75), (0, 0, 1.2), "hips")
bone("head", (0, 0, 1.2), (0, 0, 1.75), "spine")
for sx, side in ((1, "L"), (-1, "R")):
    bone(f"arm.{side}", (0.44 * sx, 0, 1.12), (0.44 * sx, 0, 0.7), "spine")
    bone(f"leg.{side}", (0.15 * sx, 0, 0.55), (0.15 * sx, 0, 0.08), "hips")
bpy.ops.object.mode_set(mode="OBJECT")

BONE_OF = {"Body": "spine", "Collar": "spine", "Badge": "spine"}
for k in parts:
    if k.startswith(("Eye", "Shine", "Brow", "Cheek")) or k in ("Head", "Mouth", "HairCap", "Fringe", "Fringe2", "HairLong", "Bun"):
        BONE_OF[k] = "head"
    elif k.startswith(("Arm.", "Hand.")):
        BONE_OF[k] = "arm." + k.split(".")[1]
    elif k.startswith(("Leg.", "Shoe.")):
        BONE_OF[k] = "leg." + k.split(".")[1]

for k, o in parts.items():
    mw = o.matrix_world.copy()
    o.parent = arm
    o.parent_type = "BONE"
    o.parent_bone = BONE_OF[k]
    o.matrix_world = mw

# ---------- Động tác ----------
pb = arm.pose.bones
for b in pb:
    b.rotation_mode = "XYZ"


def key(t, **pose):
    """pose: bone=(rx, ry, rz) hoặc bone_loc=(x,y,z)."""
    for k, v in pose.items():
        if k.endswith("_loc"):
            b = pb[k[:-4]]; b.location = v; b.keyframe_insert("location", frame=t)
        else:
            b = pb[k.replace("_", ".")]; b.rotation_euler = v; b.keyframe_insert("rotation_euler", frame=t)


def action(name, frames):
    arm.animation_data_create()
    a = bpy.data.actions.new(name)
    a.use_fake_user = True
    arm.animation_data.action = a
    for b in pb:
        b.rotation_euler = (0, 0, 0); b.location = (0, 0, 0)
    frames()
    tr = arm.animation_data.nla_tracks.new(); tr.name = name
    tr.strips.new(name, int(a.frame_range[0]), a)
    arm.animation_data.action = None


Z = (0, 0, 0)


def idle():
    for t, s in ((1, 0), (24, 0.04), (48, 0)):
        key(t, spine=(s, 0, 0), head=(-s, 0, 0), arm_L=(0, 0, -0.08), arm_R=(0, 0, 0.08))


def sit():
    for t, k in ((1, 0), (4, 1), (7, 0), (10, 1), (13, 0)):
        d = 0.12 if k else -0.05
        key(t, leg_L=(-1.45, 0, 0), leg_R=(-1.45, 0, 0), arm_L=(-1.05 - d, 0, -0.1), arm_R=(-1.05 + d, 0, 0.1),
            spine=(-0.08, 0, 0), head=(0.1 + 0.03 * k, 0, 0))


def walk():
    for t, s in ((1, 1), (7, 0), (13, -1), (19, 0), (25, 1)):
        a = 0.55 * s
        key(t, leg_L=(a, 0, 0), leg_R=(-a, 0, 0), arm_L=(-a * 0.8, 0, -0.08), arm_R=(a * 0.8, 0, 0.08),
            hips_loc=(0, 0, 0.04 * abs(s) - 0.02), spine=(-0.05, 0, 0))


def wave():
    for t, s in ((1, 0), (6, 1), (11, -1), (16, 1), (21, -1), (26, 0)):
        key(t, arm_R=(0, 0, 2.6 + 0.35 * s) if t > 1 and t < 26 else (0, 0, 0.08), head=(0, 0, 0.12 * s * 0.3), arm_L=(0, 0, -0.08))


def talk():
    for t, s in ((1, 0), (8, 1), (16, -1), (24, 1), (32, 0)):
        key(t, head=(0.08 * s, 0.05 * s, 0), arm_R=(-0.6 - 0.25 * s, 0, 0.25), arm_L=(-0.3 + 0.15 * s, 0, -0.15), spine=(0.03 * s, 0, 0))


for n, f in (("Idle", idle), ("Sit", sit), ("Walk", walk), ("Wave", wave), ("Talk", talk)):
    action(n, f)

OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=str(OUT / "sac-character.glb"), export_format="GLB", export_apply=True,
                          export_animations=True, export_animation_mode="NLA_TRACKS", export_yup=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "sac-character.blend"))
print("OK", OUT / "sac-character.glb")
