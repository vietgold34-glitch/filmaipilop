"""Bộ nội thất văn phòng SAC dựng bằng Blender, xuất 1 GLB; mỗi món là một đối tượng gốc có tên để Three.js nhân bản và đặt chỗ.
Chạy: python build_furniture.py <thư mục ra>
Món: Desk, Chair, Sofa, Armchair, CoffeeTable, Rug, TV, Fridge, CoffeeBar, PlantBig, PlantSmall, Railing, MeetingTable, Partition, WaterCooler.
Mặt trước mỗi món nhìn -Y (Blender) = +Z (Three). Đơn vị: mét quy ước của cảnh.
"""
import math
import sys
from pathlib import Path

import bpy

OUT = Path(sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith(".py") else ".").resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


MATS = {}


def mat(name, hexc, rough=0.6, metal=0.0, alpha=1.0, emit=None):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(hexc), 1)
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else None
    if emit:
        b.inputs["Emission Color"].default_value = (*srgb(emit), 1); b.inputs["Emission Strength"].default_value = 1.0
    MATS[name] = m
    return m


def part(parent, kind, loc, scale, m, bevel=0.0, sub=0, rot=(0, 0, 0), verts=24):
    if kind == "cube":
        bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    elif kind == "cyl":
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, location=loc, rotation=rot)
    elif kind == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=verts, ring_count=max(8, verts // 2), location=loc, rotation=rot)
    elif kind == "ico":
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, location=loc, rotation=rot)
    elif kind == "torus":
        bpy.ops.mesh.primitive_torus_add(location=loc, rotation=rot, major_radius=1, minor_radius=0.25)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3
    if sub:
        s = o.modifiers.new("s", "SUBSURF"); s.levels = sub
    for p in o.data.polygons:
        p.use_smooth = kind != "cube" or bevel > 0 or sub > 0
    o.parent = parent
    return o


def root(name, x):
    bpy.ops.object.empty_add(location=(x, 0, 0)); e = bpy.context.active_object; e.name = name
    return e


def at(e, x, y, z):
    return (e.location.x + x, y, z)


WHITE, WOOD, DARK, METAL = mat("White", "fafafa", 0.35), mat("Wood", "b7895c", 0.55), mat("Dark", "20252f", 0.6), mat("Metal", "9aa3b2", 0.35, 0.6)
FABRIC, FABRIC2, CUSHION = mat("Fabric", "5b6b8c", 0.9), mat("Fabric2", "2f8f83", 0.9), mat("Cushion", "f0c75e", 0.9)
GLASS = mat("Glass", "bcd8f2", 0.05, 0.0, 0.3)
SCREEN = mat("Screen", "111827", 0.2, emit="1e3a8a")
LEAF, LEAF2, POT, SOIL = mat("Leaf", "2f9e44", 0.6), mat("Leaf2", "40c057", 0.6), mat("Pot", "f4f4f5", 0.4), mat("Soil", "4a3426", 0.9)
RED, CUP = mat("Red", "ee4d2d", 0.4), mat("Cup", "ffffff", 0.3)
RUG = mat("RugM", "d9cbb0", 1.0)

x = 0.0
STEP = 0.0  # mọi món đặt tại gốc toạ độ để Three.js đặt chỗ trực tiếp
items = []


def new(name):
    global x
    e = root(name, x); items.append(e); x += STEP
    return e


# Bàn làm việc
e = new("Desk")
part(e, "cube", at(e, 0, 0, 1.1), (1.3, 0.65, 0.05), WHITE, bevel=0.03)
for sx in (-1.15, 1.15):
    for sy in (-0.5, 0.5):
        part(e, "cyl", at(e, sx, sy, 0.53), (0.035, 0.035, 0.53), METAL, verts=12)
part(e, "cube", at(e, 0, 0.42, 1.68), (0.58, 0.035, 0.36), DARK, bevel=0.03)
part(e, "cube", at(e, 0, 0.4, 1.68), (0.54, 0.01, 0.32), SCREEN)
part(e, "cyl", at(e, 0, 0.45, 1.3), (0.035, 0.035, 0.18), METAL, verts=12)
part(e, "cube", at(e, 0, 0.45, 1.16), (0.16, 0.11, 0.012), METAL, bevel=0.01)
part(e, "cube", at(e, 0, 0.0, 1.17), (0.45, 0.14, 0.015), DARK, bevel=0.01)
part(e, "sphere", at(e, 0.72, -0.02, 1.17), (0.07, 0.11, 0.035), CUP, verts=16)
part(e, "cyl", at(e, -0.95, 0.25, 1.22), (0.07, 0.07, 0.1), RED, verts=16)  # cốc

# Ghế xoay
e = new("Chair")
part(e, "cube", at(e, 0, 0, 0.6), (0.37, 0.36, 0.06), DARK, bevel=0.05)
part(e, "cube", at(e, 0, 0.36, 1.05), (0.36, 0.06, 0.42), DARK, bevel=0.06)
part(e, "cyl", at(e, 0, 0, 0.3), (0.04, 0.04, 0.27), METAL, verts=12)
for i in range(5):
    a = i * 2 * math.pi / 5
    part(e, "cube", at(e, 0.18 * math.cos(a), 0.18 * math.sin(a), 0.05), (0.2, 0.03, 0.02), METAL, rot=(0, 0, a))

# Sofa
e = new("Sofa")
part(e, "cube", at(e, 0, 0, 0.3), (1.2, 0.45, 0.2), FABRIC, bevel=0.08)
part(e, "cube", at(e, 0, 0.36, 0.72), (1.2, 0.12, 0.32), FABRIC, bevel=0.1)
for sx in (-1, 1):
    part(e, "cube", at(e, 1.12 * sx, 0, 0.5), (0.12, 0.45, 0.3), FABRIC, bevel=0.08)
for sx in (-0.58, 0.58):
    part(e, "cube", at(e, sx, -0.05, 0.56), (0.56, 0.38, 0.09), FABRIC, bevel=0.07)
part(e, "cube", at(e, -0.7, 0.18, 0.8), (0.2, 0.08, 0.2), CUSHION, bevel=0.07)

# Ghế bành
e = new("Armchair")
part(e, "cube", at(e, 0, 0, 0.3), (0.5, 0.45, 0.2), FABRIC2, bevel=0.08)
part(e, "cube", at(e, 0, 0.36, 0.7), (0.5, 0.12, 0.3), FABRIC2, bevel=0.1)
for sx in (-1, 1):
    part(e, "cube", at(e, 0.5 * sx, 0, 0.48), (0.1, 0.45, 0.25), FABRIC2, bevel=0.07)

# Bàn nước
e = new("CoffeeTable")
part(e, "cyl", at(e, 0, 0, 0.42), (0.6, 0.6, 0.03), WOOD, verts=32)
part(e, "cyl", at(e, 0, 0, 0.2), (0.06, 0.06, 0.2), METAL, verts=12)
part(e, "cyl", at(e, 0, 0, 0.02), (0.35, 0.35, 0.02), METAL, verts=24)
part(e, "cyl", at(e, 0.2, 0.1, 0.5), (0.06, 0.06, 0.06), CUP, verts=16)

# Thảm
e = new("Rug")
part(e, "cyl", at(e, 0, 0, 0.01), (1.8, 1.4, 0.01), RUG, verts=48)

# Tivi trên kệ
e = new("TV")
part(e, "cube", at(e, 0, 0, 0.25), (1.1, 0.25, 0.25), WOOD, bevel=0.03)
part(e, "cube", at(e, 0, 0.05, 1.25), (1.0, 0.04, 0.58), DARK, bevel=0.02)
part(e, "cube", at(e, 0, 0.005, 1.25), (0.96, 0.005, 0.54), SCREEN)
part(e, "cube", at(e, 0, 0.05, 0.6), (0.06, 0.04, 0.12), METAL)

# Tủ lạnh
e = new("Fridge")
part(e, "cube", at(e, 0, 0, 1.0), (0.42, 0.38, 1.0), mat("FridgeM", "dfe6ee", 0.3, 0.2), bevel=0.06)
part(e, "cube", at(e, 0, -0.385, 1.35), (0.4, 0.01, 0.005), METAL)
for z in (1.55, 0.95):
    part(e, "cube", at(e, -0.33, -0.4, z), (0.02, 0.02, 0.15), METAL, bevel=0.01)

# Quầy cafe
e = new("CoffeeBar")
part(e, "cube", at(e, 0, 0, 0.5), (1.3, 0.38, 0.5), WOOD, bevel=0.03)
part(e, "cube", at(e, 0, 0, 1.02), (1.35, 0.42, 0.025), WHITE, bevel=0.015)
part(e, "cube", at(e, -0.6, 0.05, 1.3), (0.2, 0.2, 0.26), DARK, bevel=0.04)  # máy pha
part(e, "cube", at(e, -0.6, -0.12, 1.16), (0.08, 0.04, 0.02), METAL)
for i, cx in enumerate((-0.1, 0.15, 0.4)):
    part(e, "cyl", at(e, cx, -0.05, 1.11), (0.06, 0.06, 0.07), CUP if i != 1 else RED, verts=16)
part(e, "cube", at(e, 0.9, 0, 1.25), (0.15, 0.15, 0.22), mat("Jar", "c49a6c", 0.5))
for sx in (-0.6, 0.0, 0.6):  # ghế đẩu
    part(e, "cyl", at(e, sx, -0.7, 0.75), (0.2, 0.2, 0.04), RED, verts=24)
    part(e, "cyl", at(e, sx, -0.7, 0.37), (0.03, 0.03, 0.37), METAL, verts=12)

# Bình nước
e = new("WaterCooler")
part(e, "cube", at(e, 0, 0, 0.55), (0.22, 0.22, 0.55), WHITE, bevel=0.04)
part(e, "cyl", at(e, 0, 0, 1.35), (0.17, 0.17, 0.25), mat("Water", "7cc4fa", 0.1, 0, 0.7), verts=24, sub=0)

# Cây lớn và nhỏ
for name, h, n in (("PlantBig", 1.0, 6), ("PlantSmall", 0.55, 4)):
    e = new(name)
    part(e, "cyl", at(e, 0, 0, 0.3 * h + 0.05), (0.32 * h + 0.08, 0.32 * h + 0.08, 0.3 * h + 0.05), POT, verts=24, bevel=0.02)
    part(e, "cyl", at(e, 0, 0, 0.62 * h + 0.09), (0.3 * h + 0.07, 0.3 * h + 0.07, 0.01), SOIL, verts=24)
    part(e, "cyl", at(e, 0, 0, 1.0 * h + 0.1), (0.04, 0.04, 0.45 * h), WOOD, verts=10)
    for i in range(n):
        a = i * 2 * math.pi / n
        r = 0.3 * h
        part(e, "ico", at(e, r * math.cos(a), r * math.sin(a), (1.35 + 0.25 * (i % 2)) * h + 0.1), (0.42 * h, 0.42 * h, 0.36 * h), LEAF if i % 2 else LEAF2, sub=1)
    part(e, "ico", at(e, 0, 0, 1.85 * h + 0.1), (0.45 * h, 0.45 * h, 0.4 * h), LEAF2, sub=1)

# Lan can ban công (dài 4)
e = new("Railing")
part(e, "cube", at(e, 0, 0, 1.0), (2.0, 0.04, 0.03), METAL, bevel=0.01)
part(e, "cube", at(e, 0, 0, 0.55), (2.0, 0.015, 0.45), GLASS)
for i in range(5):
    part(e, "cyl", at(e, -2 + i, 0, 0.5), (0.03, 0.03, 0.5), METAL, verts=10)

# Bàn họp
e = new("MeetingTable")
part(e, "cube", at(e, 0, 0, 0.78), (1.8, 0.75, 0.04), WOOD, bevel=0.05)
for sx in (-1.3, 1.3):
    part(e, "cube", at(e, sx, 0, 0.38), (0.06, 0.55, 0.38), METAL)
part(e, "cube", at(e, 0, 0, 0.84), (0.3, 0.2, 0.02), DARK, bevel=0.01)

# Vách ngăn phòng: chân tường thấp + kính
e = new("Partition")
part(e, "cube", at(e, 0, 0, 0.35), (2.0, 0.06, 0.35), WHITE, bevel=0.02)
part(e, "cube", at(e, 0, 0, 1.3), (2.0, 0.02, 0.6), GLASS)
part(e, "cube", at(e, 0, 0, 1.92), (2.0, 0.04, 0.03), METAL)

OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=str(OUT / "sac-furniture.glb"), export_format="GLB", export_apply=True, export_yup=True)
print("OK", [i.name for i in items])
