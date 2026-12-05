"""
Thử nghiệm Blender: phố mô hình 3D "đồ chơi" + nhân vật 2D từ Character Engine (sprite PNG nền trong suốt).

Chạy:
  blender -b -P blender/toy_street.py -- --frames <thư mục PNG Kit> --out <thư mục ra> [--scale 1] [--samples 24] [--engine CYCLES|EEVEE]

Đầu vào: chuỗi PNG từ `npx tsx scripts/frames.tsx blender/kit-sprite.json <thư mục>` (600x1000, 30 fps).
Đầu ra:  <out>/frame_####.png (1080x1920 khi --scale 1) → ghép mp4 bằng FFmpeg.
"""
import argparse
import glob
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--frames", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--scale", type=float, default=1.0, help="1 = 1080x1920; 0.5 = 540x960 để thử nhanh")
ap.add_argument("--samples", type=int, default=24)
ap.add_argument("--engine", default="CYCLES")
ap.add_argument("--still", type=int, default=-1, help="chỉ render 1 khung (số khung)")
ap.add_argument("--range", default="", help="vd 42-120: chỉ render đoạn khung này (bỏ qua khung đã có)")
ap.add_argument("--video", action="store_true", help="xuất thẳng MP4 bằng FFmpeg có sẵn trong Blender")
args = ap.parse_args(argv)

FPS = 30
SPRITE_W, SPRITE_H = 600, 1000
CHAR_H = 2.0  # chiều cao tấm sprite (m) ~ nhân vật cao 1.7 m
# tốc độ đi tại chỗ của engine: 1.7 bước/giây × 296 px/chu kỳ × scale 1.5 → px/giây trên sprite
WALK_PX_PER_S = 1.7 * 296.1 * 1.5
WALK_SPEED = WALK_PX_PER_S * CHAR_H / SPRITE_H  # m/giây
WALK_END = 2.6  # giây (khớp kit-sprite.json)

# ---------------------------------------------------------------- dọn cảnh
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
frames = sorted(glob.glob(os.path.join(args.frames, "*.png")))
assert frames, f"Không thấy PNG trong {args.frames}"
scn.frame_start, scn.frame_end = 1, len(frames)
scn.render.fps = FPS
scn.render.resolution_x = int(1080 * args.scale)
scn.render.resolution_y = int(1920 * args.scale)
scn.render.film_transparent = False
scn.view_settings.view_transform = "AgX"
scn.view_settings.look = "AgX - Medium High Contrast"


def mat(name, color, rough=0.6, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


def hexc(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92 for c in srgb)


def box(name, loc, size, m, bevel=0.06, seg=3):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new("bevel", "BEVEL")
        bv.width, bv.segments = bevel, seg
        o.modifiers.new("wn", "WEIGHTED_NORMAL")
        bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return o


def roof(name, loc, w, d, h, m):
    """Mái nhà hình lăng trụ (mesh tự dựng) + vát cạnh."""
    x, y, z = loc
    verts = [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, d / 2, 0), (-w / 2, d / 2, 0), (-w / 2, 0, h), (w / 2, 0, h)]
    faces = [(0, 1, 5, 4), (3, 4, 5, 2), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, me)
    scn.collection.objects.link(o)
    o.location = (x, y, z)
    bv = o.modifiers.new("bevel", "BEVEL")
    bv.width, bv.segments = 0.05, 3
    o.data.materials.append(m)
    return o


# ---------------------------------------------------------------- vật liệu (bảng màu pastel đồ chơi)
M = {
    "road": mat("road", hexc("#5b5e6e"), 0.8),
    "line": mat("line", hexc("#f5e9c9"), 0.6),
    "walk": mat("walk", hexc("#e9dcc6"), 0.7),
    "curb": mat("curb", hexc("#cbbba2"), 0.7),
    "grass": mat("grass", hexc("#8cc56b"), 0.9),
    "win": mat("win", hexc("#2b3550"), 0.15),
    "winlit": mat("winlit", hexc("#ffd98a"), 0.3, emit=2.0),
    "door": mat("door", hexc("#7a4a2a"), 0.5),
    "trunk": mat("trunk", hexc("#8a5a3a"), 0.8),
    "leaf": mat("leaf", hexc("#5fae5a"), 0.7),
    "leaf2": mat("leaf2", hexc("#7cc46a"), 0.7),
    "pole": mat("pole", hexc("#3b3f52"), 0.4),
    "lamp": mat("lamp", hexc("#fff1c4"), 0.3, emit=4.0),
}
WALLS = ["#f2b5a0", "#f6d38a", "#a7d3e6", "#c9b6e4", "#f4e1c1", "#b8e0b0", "#f2a6b8"]
ROOFS = ["#c8504a", "#5b7fb8", "#d9894a", "#7a5aa8", "#4f8f6f"]

# ---------------------------------------------------------------- mặt đất & đường
box("grass", (0, 8, -0.17), (80, 24, 0.3), M["grass"], bevel=0)
box("road", (0, -1.2, -0.04), (80, 4.4, 0.08), M["road"], bevel=0)
for i in range(-20, 21):
    box(f"lane{i}", (i * 2.0, -1.2, 0.005), (1.0, 0.12, 0.02), M["line"], bevel=0.01, seg=1)
box("curb", (0, 1.05, 0.06), (80, 0.18, 0.24), M["curb"], bevel=0.04)
box("sidewalk", (0, 2.2, 0.05), (80, 2.2, 0.16), M["walk"], bevel=0.03)
for i in range(-20, 21):  # gạch lát
    box(f"tile{i}", (i * 1.0 + 0.5, 2.2, 0.135), (0.04, 2.1, 0.01), M["curb"], bevel=0)

# ---------------------------------------------------------------- nhà
x = -14.0
k = 0
while x < 20:
    w = 2.6 + (k * 0.7) % 1.4
    h = 2.6 + (k * 1.3) % 1.8
    d = 3.0
    wall = mat(f"wall{k}", hexc(WALLS[k % len(WALLS)]), 0.75)
    cx = x + w / 2
    box(f"house{k}", (cx, 5.0, h / 2), (w, d, h), wall, bevel=0.08)
    roof(f"roof{k}", (cx, 5.0, h), w + 0.3, d + 0.4, 0.9 + 0.2 * (k % 3), mat(f"roofm{k}", hexc(ROOFS[k % len(ROOFS)]), 0.6))
    box(f"door{k}", (cx - w * 0.22, 3.48, 0.6), (0.6, 0.08, 1.15), M["door"], bevel=0.03)
    for wx in (cx + w * 0.18,):
        for wz in (1.0, 2.0) if h > 2.4 else (1.0,):
            if wz + 0.4 < h:
                box(f"win{k}{wz}", (wx, 3.48, wz), (0.55, 0.08, 0.55), M["winlit" if (k + int(wz)) % 3 == 0 else "win"], bevel=0.03)
    x += w + 0.25
    k += 1

# ---------------------------------------------------------------- cây & đèn đường
for i, tx in enumerate([-11, -6.5, -1.5, 3.5, 8.5, 13.5, 18]):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.09, depth=1.2, location=(tx, 2.9, 0.7))
    bpy.context.object.data.materials.append(M["trunk"])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.62 + 0.1 * (i % 2), location=(tx, 2.9, 1.65))
    o = bpy.context.object
    o.scale.z = 1.15
    bpy.ops.object.shade_smooth()
    o.data.materials.append(M["leaf" if i % 2 else "leaf2"])
for lx in [-9, -4, 1, 6, 11, 16]:
    bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=2.4, location=(lx, 1.45, 1.3))
    bpy.context.object.data.materials.append(M["pole"])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16, location=(lx, 1.45, 2.55))
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(M["lamp"])

# ---------------------------------------------------------------- nhân vật 2D (tấm sprite có kênh alpha)
img = bpy.data.images.load(frames[0])
img.source = "SEQUENCE"
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
kit = bpy.context.object
kit.name = "Kit_sprite"
kit.scale = (CHAR_H * SPRITE_W / SPRITE_H, CHAR_H, 1)
kit.rotation_euler = (math.radians(90), 0, 0)
bpy.ops.object.transform_apply(scale=True, rotation=True)
# gốc tấm = chân nhân vật (sprite: chân ở y=960/1000)
foot = 0.5 - 960 / SPRITE_H
for v in kit.data.vertices:
    v.co.z -= foot * CHAR_H
m = bpy.data.materials.new("kit_sprite")
m.use_nodes = True
nt = m.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = img
tex.image_user.frame_duration = len(frames)
tex.image_user.use_auto_refresh = True
tex.interpolation = "Cubic"
em = nt.nodes.new("ShaderNodeEmission")
em.inputs["Strength"].default_value = 1.0
tr = nt.nodes.new("ShaderNodeBsdfTransparent")
mix = nt.nodes.new("ShaderNodeMixShader")
out = nt.nodes.new("ShaderNodeOutputMaterial")
nt.links.new(tex.outputs["Color"], em.inputs["Color"])
nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
nt.links.new(tr.outputs[0], mix.inputs[1])
nt.links.new(em.outputs[0], mix.inputs[2])
nt.links.new(mix.outputs[0], out.inputs["Surface"])
m.blend_method = "HASHED" if hasattr(m, "blend_method") else None
kit.data.materials.append(m)

# chuyển động: đi trên vỉa hè theo trục x, dừng lại vẫy tay
start_x = -WALK_SPEED * WALK_END * 0.55
kit.location = (start_x, 2.0, 0.13)
kit.keyframe_insert("location", frame=1)
kit.location.x = start_x + WALK_SPEED * WALK_END
kit.keyframe_insert("location", frame=int(WALK_END * FPS) + 1)
for fc in kit.animation_data.action.fcurves if hasattr(kit.animation_data.action, "fcurves") else []:
    for kp in fc.keyframe_points:
        kp.interpolation = "LINEAR"
try:  # Blender 4.4+: hành động phân lớp
    for layer in kit.animation_data.action.layers:
        for strip in layer.strips:
            for cb in strip.channelbags:
                for fc in cb.fcurves:
                    for kp in fc.keyframe_points:
                        kp.interpolation = "LINEAR"
except AttributeError:
    pass

# ---------------------------------------------------------------- camera dọc 9:16, bám theo nhân vật, xoá phông kiểu mô hình
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 30
cam_data.shift_y = 0.12
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 1.2
cam = bpy.data.objects.new("cam", cam_data)
scn.collection.objects.link(cam)
scn.camera = cam
target = bpy.data.objects.new("cam_target", None)
scn.collection.objects.link(target)
target.parent = kit
target.location = (0, 0, 1.0)
cam_data.dof.focus_object = target
cam.rotation_euler = (math.radians(84), 0, 0)
con = cam.constraints.new("COPY_LOCATION")
con.target = kit
con.use_y = con.use_z = False
con.use_offset = True
cam.location = (0.3, -4.4, 1.75)

# ---------------------------------------------------------------- ánh sáng
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
scn.collection.objects.link(sun)
sun.data.energy = 3.2
sun.data.color = (1.0, 0.93, 0.82)
sun.data.angle = math.radians(6)
sun.rotation_euler = (math.radians(50), math.radians(-12), math.radians(-35))
world = bpy.data.worlds.new("world")
scn.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (*hexc("#bfe3ff"), 1)
bg.inputs["Strength"].default_value = 0.9

# ---------------------------------------------------------------- render
if args.engine.upper().startswith("EEVEE"):
    scn.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
else:
    scn.render.engine = "CYCLES"
    scn.cycles.samples = args.samples
    scn.cycles.use_denoising = True
    scn.cycles.max_bounces = 4
    scn.cycles.device = "CPU"
    try:  # dùng GPU nếu máy có (NVIDIA/AMD/Intel)
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("OPTIX", "CUDA", "HIP", "ONEAPI", "METAL"):
            try:
                prefs.compute_device_type = backend
                prefs.get_devices()
                if any(d.type == backend for d in prefs.devices):
                    for d in prefs.devices:
                        d.use = True
                    scn.cycles.device = "GPU"
                    print("Cycles dùng GPU:", backend)
                    break
            except TypeError:
                continue
    except Exception as e:  # noqa: BLE001
        print("Không bật được GPU, dùng CPU:", e)

os.makedirs(args.out, exist_ok=True)
scn.render.image_settings.file_format = "PNG"
scn.render.filepath = os.path.join(args.out, "frame_")
if args.video and args.still < 0:
    try:
        scn.render.image_settings.media_type = "VIDEO"  # Blender 5.x
    except (AttributeError, TypeError):
        pass
    scn.render.image_settings.file_format = "FFMPEG"
    scn.render.ffmpeg.format = "MPEG4"
    scn.render.ffmpeg.codec = "H264"
    scn.render.ffmpeg.constant_rate_factor = "HIGH"
    scn.render.filepath = os.path.join(args.out, "toy_street.mp4")
if args.still >= 0:
    scn.frame_set(args.still)
    scn.render.filepath = os.path.join(args.out, f"still_{args.still:04d}.png")
    bpy.ops.render.render(write_still=True)
else:
    if args.range:
        a, b = map(int, args.range.split("-"))
        scn.frame_start, scn.frame_end = a, b
    scn.render.use_overwrite = False
    bpy.ops.render.render(animation=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.out, "toy_street.blend"))
print("XONG ->", args.out)
