"""Đồ nghề dựng hình 3D cho game bằng Blender (Cycles).

Toạ độ: mọi hàm nhận toạ độ của bản vẽ rig (px, y xuống dưới) và chiều sâu `d` (px, dương là gần người xem).
Mỗi mảnh rig được chụp riêng bằng máy quay song song, nền trong suốt, các mảnh khác vẫn đổ bóng lên nó.
"""
import json
import math
import os
import pathlib
import sys

import bpy
import numpy as np
from mathutils import Vector, noise

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ASSETS = pathlib.Path(os.environ["ART_ASSETS"])
OUT = pathlib.Path(__file__).resolve().parents[2] / "src/arena/art"
DRAFT = os.environ.get("ART_DRAFT")  # thư mục nháp: chỉ chụp nhanh cả con để soi
U = 0.01


def P(x, y, d=0.0):
    return Vector((x * U, -d * U, -y * U))


def rgb(h, a=1.0):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c], a)


# ── Cảnh ─────────────────────────────────────────────────────────────

import time

T0 = time.time()


def lap(msg):
    if os.environ.get("ART_TIME"):
        print(f"{time.time() - T0:6.1f}s {msg}", flush=True)


def scene(samples=96, hdri="brown_photostudio_02", env=0.35, tint="#ffffff", look="AgX - Medium High Contrast", exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for dev in prefs.devices:
        dev.use = dev.type == "OPTIX"
    s.cycles.device = "GPU"
    s.cycles.samples = 40 if DRAFT else samples
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPTIX" if DRAFT else "OPENIMAGEDENOISE"
    s.cycles.max_bounces = 8
    s.cycles.transparent_max_bounces = 16
    s.cycles.sample_clamp_indirect = 6
    s.render.film_transparent = True
    s.render.use_persistent_data = True
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = look
    s.view_settings.exposure = exposure
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    e = n.new("ShaderNodeTexEnvironment")
    e.image = bpy.data.images.load(str(ASSETS / "hdri" / f"{hdri}.hdr"))
    m = n.new("ShaderNodeMix")
    m.data_type = "RGBA"
    m.blend_type = "MULTIPLY"
    m.inputs[0].default_value = 1
    l.new(e.outputs[0], m.inputs[6])
    m.inputs[7].default_value = rgb(tint)
    bg = n["Background"] if "Background" in n else n.new("ShaderNodeBackground")
    l.new(m.outputs[2], bg.inputs[0])
    bg.inputs[1].default_value = env
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.clip_end = 1000
    s.collection.objects.link(cam)
    s.camera = cam
    return s


def area(x, y, d, target, size, power, color="#ffffff", spread=180):
    li = bpy.data.lights.new("a", "AREA")
    li.size = size * U
    li.energy = power
    li.color = rgb(color)[:3]
    li.spread = math.radians(spread)
    o = bpy.data.objects.new("a", li)
    o.location = P(x, y, d)
    o.rotation_euler = (P(*target) - o.location).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = o.visible_transmission = False
    bpy.context.collection.objects.link(o)
    return o


def point(x, y, d, power, color, r=6):
    li = bpy.data.lights.new("p", "POINT")
    li.energy = power
    li.color = rgb(color)[:3]
    li.shadow_soft_size = r * U
    o = bpy.data.objects.new("p", li)
    o.location = P(x, y, d)
    bpy.context.collection.objects.link(o)
    return o


# ── Chất liệu ────────────────────────────────────────────────────────

class Mat:
    """Vỏ mỏng quanh cây node: đủ để viết chất liệu trong vài dòng."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.n, self.l = self.m.node_tree.nodes, self.m.node_tree.links
        self.n.clear()
        self.out = self.n.new("ShaderNodeOutputMaterial")
        self.b = self.n.new("ShaderNodeBsdfPrincipled")
        self.l.new(self.b.outputs[0], self.out.inputs[0])
        self.co = self.n.new("ShaderNodeTexCoord").outputs["Object"]

    def node(self, kind, **props):
        x = self.n.new(kind)
        for k, v in props.items():
            setattr(x, k, v)
        return x

    def put(self, socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            self.l.new(value, socket)
        else:
            socket.default_value = value
        return self

    def set(self, **kw):
        for k, v in kw.items():
            self.put(self.b.inputs[k.replace("_", " ")], v)
        return self

    def scaled(self, k, src=None):
        x = self.node("ShaderNodeVectorMath", operation="SCALE")
        self.put(x.inputs[0], src or self.co)
        x.inputs[3].default_value = k
        return x.outputs[0]

    def img(self, tex, kind, k, data=True):
        x = self.node("ShaderNodeTexImage", projection="BOX", projection_blend=0.35)
        x.image = bpy.data.images.load(str(ASSETS / "tex" / tex / f"{kind}.jpg"), check_existing=True)
        if data:
            x.image.colorspace_settings.name = "Non-Color"
        self.put(x.inputs[0], self.scaled(k))
        return x.outputs[0]

    def noise(self, k, detail=6, rough=0.6):
        x = self.node("ShaderNodeTexNoise")
        self.put(x.inputs["Vector"], self.co)
        x.inputs["Scale"].default_value = k
        x.inputs["Detail"].default_value = detail
        x.inputs["Roughness"].default_value = rough
        return x.outputs[0]

    def ramp(self, fac, *stops):
        x = self.node("ShaderNodeValToRGB")
        self.put(x.inputs[0], fac)
        e = x.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for el, (pos, c) in zip(e, stops):
            el.position = pos
            el.color = rgb(c) if isinstance(c, str) else (c, c, c, 1)
        return x.outputs[0]

    def mix(self, fac, a, b, blend="MIX"):
        x = self.node("ShaderNodeMix", data_type="RGBA", blend_type=blend, clamp_factor=True)
        self.put(x.inputs[0], fac)
        self.put(x.inputs[6], rgb(a) if isinstance(a, str) else a)
        self.put(x.inputs[7], rgb(b) if isinstance(b, str) else b)
        return x.outputs[2]

    def math(self, op, a, b=0.0):
        x = self.node("ShaderNodeMath", operation=op)
        self.put(x.inputs[0], a)
        self.put(x.inputs[1], b)
        return x.outputs[0]

    def edges(self, lo=0.5, hi=0.56):
        """Mép lồi bị mài sáng, lấy từ độ cong của lưới."""
        g = self.node("ShaderNodeNewGeometry")
        return self.ramp(g.outputs["Pointiness"], (lo, 0.0), (hi, 1.0))

    def grime(self, dist=12):
        """Khe lõm đọng bụi."""
        a = self.node("ShaderNodeAmbientOcclusion", samples=8)
        a.inputs["Distance"].default_value = dist * U
        return a.outputs["AO"]

    def bump(self, *layers):
        """Chồng nhiều lớp gồ ghề: (độ cao, lực, độ sâu theo px)."""
        prev = None
        for h, strength, px in layers:
            x = self.node("ShaderNodeBump")
            x.inputs["Strength"].default_value = strength
            x.inputs["Distance"].default_value = px * U
            self.put(x.inputs["Height"], h)
            if prev:
                self.put(x.inputs["Normal"], prev)
            prev = x.outputs[0]
        self.put(self.b.inputs["Normal"], prev)
        return self

    def cracks(self, k, width, color, power, cover=0.5):
        """Vết nứt phát sáng chạy trong khối."""
        warp = self.mix(0.12, self.scaled(1), self.node_noise_color(k * 1.4))
        v = self.node("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE")
        self.put(v.inputs["Vector"], warp)
        v.inputs["Scale"].default_value = k
        line = self.ramp(v.outputs[0], (0.0, 1.0), (width, 0.0))
        gate = self.ramp(self.noise(k * 0.45, 2), (cover, 0.0), (cover + 0.08, 1.0))
        f = self.math("MULTIPLY", line, gate)
        self.set(Emission_Color=rgb(color), Emission_Strength=self.math("MULTIPLY", f, power))
        return f

    def node_noise_color(self, k):
        x = self.node("ShaderNodeTexNoise")
        self.put(x.inputs["Vector"], self.co)
        x.inputs["Scale"].default_value = k
        return x.outputs[1]


def surface(name, tex, k=0.5, tint="#ffffff", amount=0.0, metallic=0.0, rough=None, bump=(0.6, 3), edge=None, edge_amount=0.6, dirt="#0a0710", dirt_amount=0.75, gain=1.0):
    """Chất liệu ảnh chụp thật, nhuộm màu, mép mòn, khe đọng bụi."""
    m = Mat(name)
    c = m.img(tex, "col", k, data=False)
    if amount:
        c = m.mix(amount, c, tint, "MULTIPLY")
    if gain != 1:
        c = m.mix(1.0, c, (gain, gain, gain, 1), "MULTIPLY")
    if edge:
        c = m.mix(m.math("MULTIPLY", m.edges(), edge_amount), c, edge)
    if dirt_amount:
        ao = m.ramp(m.grime(), (0.25, 0.0), (0.85, 1.0))
        c = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1.0, ao), dirt_amount), c, dirt)
    m.set(Base_Color=c, Metallic=metallic, Roughness=rough if rough is not None else m.img(tex, "rough", k))
    m.bump((m.img(tex, "disp", k), *bump), (m.noise(9), 0.25, 2))
    return m


def gold(name="gold", base="#E8A33A", worn="#FFE3A0", dark="#3B1B08", rough=0.28):
    m = Mat(name)
    n = m.noise(5, 8)
    c = m.mix(m.ramp(n, (0.35, 0.0), (0.7, 1.0)), base, worn)
    c = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1.0, m.ramp(m.grime(7), (0.3, 0.0), (0.9, 1.0))), 0.85), c, dark)
    m.set(Base_Color=c, Metallic=1.0, Roughness=m.ramp(n, (0.3, rough), (0.75, rough + 0.22)))
    return m.bump((m.noise(26, 4), 0.18, 1.2))


def metal(name, color, rough=0.35, dark="#050308"):
    return gold(name, color, color, dark, rough)


def glow(name, color, power, core=None):
    m = Mat(name)
    c = rgb(color)
    if core:
        lw = m.node("ShaderNodeLayerWeight")
        lw.inputs[0].default_value = 0.4
        c = m.mix(lw.outputs["Facing"], core, color)
    m.set(Base_Color=(0, 0, 0, 1), Emission_Color=c, Emission_Strength=power, Roughness=1.0)
    return m


def gem(name, color, power=0.6, rough=0.05):
    m = Mat(name)
    m.set(Base_Color=rgb(color), Roughness=rough, Transmission_Weight=0.55, IOR=1.6, Coat_Weight=1.0, Emission_Color=rgb(color), Emission_Strength=power)
    return m


# ── Khối ─────────────────────────────────────────────────────────────

def add(name, verts, faces, mat=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if smooth:
        me.shade_smooth()
    if mat:
        me.materials.append(mat.m if isinstance(mat, Mat) else mat)
    fix_normals(o)
    return o


def fix_normals(o):
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6)  # khâu mép của mặt cong khép kín
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()


def mod(o, kind, **kw):
    m = o.modifiers.new(kind, kind)
    for k, v in kw.items():
        setattr(m, k, v)
    return m


def apply(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me
    return o


def join(objs, name=None):
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs, object=objs[0]):
        bpy.ops.object.join()
    if name:
        objs[0].name = name
    return objs[0]


def ellipsoid(x, y, d, rx, ry, rd, rot=0.0, mat=None, seg=32, tilt=0.0):
    """Khối trứng. `rot` xoay trong mặt phẳng hình, `tilt` ngả ra trước sau."""
    vs, fs = [], []
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    ct, st = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    rings = seg // 2
    for i in range(rings + 1):
        a = math.pi * i / rings
        for j in range(seg):
            b = 2 * math.pi * j / seg
            px, py, pd = rx * math.sin(a) * math.cos(b), -ry * math.cos(a), rd * math.sin(a) * math.sin(b)
            py, pd = py * ct - pd * st, py * st + pd * ct
            vs.append(P(x + px * c - py * s, y + px * s + py * c, d + pd))
    for i in range(rings):
        for j in range(seg):
            k = (j + 1) % seg
            fs.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
    o = add("e", vs, fs, mat)
    o.data.remove_doubles() if hasattr(o.data, "remove_doubles") else None
    return o


def blob(balls, mat, voxel=2.2, smooth=8, name="blob", rough=0.0, freq=0.05, detail=0):
    """Nặn khối liền từ nhiều khối trứng, rồi làm mượt chỗ nối như đất sét. Kết quả được nhớ lại vì nặn lâu."""
    import hashlib
    key = hashlib.sha1(repr((balls, voxel, smooth, rough, freq, detail)).encode()).hexdigest()[:16]
    hit = ASSETS / "cache" / f"{key}.npz"
    if hit.exists():
        z = np.load(hit)
        o = add(name, z["v"], [tuple(q) for q in z["f"].tolist()], mat)
        return o
    o = join([ellipsoid(*b[:6], *(b[6:] or ())) for b in balls], name)
    mod(o, "REMESH", mode="VOXEL", voxel_size=voxel * U, use_smooth_shade=True)
    mod(o, "SMOOTH", factor=0.5, iterations=smooth)
    apply(o)
    if detail:
        mod(o, "SUBSURF", levels=detail, render_levels=detail)
        apply(o)
    if rough:
        roughen(o, rough, freq)
    o.data.shade_smooth()
    o.data.materials.clear()
    o.data.materials.append(mat.m)
    me = o.data
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", v)
    if all(len(q.vertices) == 4 for q in me.polygons):
        hit.parent.mkdir(exist_ok=True)
        np.savez(hit, v=v.reshape(-1, 3), f=np.array([list(q.vertices) for q in me.polygons], np.int32))
    lap(f"nặn {name}: {len(me.vertices)} đỉnh")
    return o


def roughen(o, amount, freq, octaves=4, seed=0.0):
    """Đẩy đỉnh theo nhiễu để bề mặt không phẳng lì."""
    for v in o.data.vertices:
        p = v.co / U * freq + Vector((seed, seed * 1.7, 0))
        v.co += v.normal * noise.fractal(p, 1.0, 2.1, octaves) * amount * U
    o.data.update()
    return o


def prism(pts, d0, d1, mat, bevel=1.5, seg=3, name="prism"):
    """Tấm dày cắt theo đa giác trong mặt phẳng hình, mép vát."""
    n = len(pts)
    vs = [P(x, y, d0) for x, y in pts] + [P(x, y, d1) for x, y in pts]
    fs = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = add(name, vs, fs, mat, smooth=False)
    if bevel:
        mod(o, "BEVEL", width=bevel * U, segments=seg, limit_method="ANGLE", harden_normals=False)
        apply(o)
        o.data.shade_smooth()
        mod(o, "WEIGHTED_NORMAL", keep_sharp=True)
    return o


def tube(pts, radii, mat, seg=20, name="tube", flat=1.0, cap=True, res=8):
    """Ống chạy qua các điểm (x, y, d), bán kính đổi dần, đường cong trơn."""
    ps = [Vector(p) for p in pts]
    rs = radii if isinstance(radii, (list, tuple)) else [radii] * len(ps)
    path, rad = [], []
    for i in range(len(ps) - 1):
        a, b, c, e = ps[max(0, i - 1)], ps[i], ps[i + 1], ps[min(len(ps) - 1, i + 2)]
        for k in range(res):
            t = k / res
            path.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3))
            rad.append(rs[i] + (rs[i + 1] - rs[i]) * t)
    path.append(ps[-1])
    rad.append(rs[-1])
    vs, fs = [], []
    up = Vector((0.13, 0.21, 1)).normalized()
    for i, p in enumerate(path):
        tan = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        side = tan.cross(up).normalized()
        nor = side.cross(tan).normalized()
        for j in range(seg):
            a = 2 * math.pi * j / seg
            q = p + (side * math.cos(a) + nor * math.sin(a) * flat) * rad[i]
            vs.append(P(*q))
    for i in range(len(path) - 1):
        for j in range(seg):
            k = (j + 1) % seg
            fs.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
    if cap:
        fs += [tuple(range(seg)), tuple(range((len(path) - 1) * seg, len(path) * seg))]
    return add(name, vs, fs, mat)


def ring(x, y, d, r, thick, mat, a0=0.0, a1=360.0, squash=1.0, n=72, sect=12, bulge=None):
    """Vành tròn hoặc cung tròn nằm trong mặt phẳng hình."""
    closed = abs(a1 - a0) >= 360
    vs, fs = [], []
    m = n if closed else n + 1
    for i in range(m):
        a = math.radians(a0 + (a1 - a0) * i / n)
        for j in range(sect):
            b = 2 * math.pi * j / sect
            rr = r + math.cos(b) * thick
            px, py = math.cos(a) * rr, math.sin(a) * rr * squash
            vs.append(P(x + px, y + py, d + math.sin(b) * thick + (bulge(px, py) if bulge else 0)))
    for i in range(n):
        ii = (i + 1) % m
        for j in range(sect):
            k = (j + 1) % sect
            fs.append((i * sect + j, i * sect + k, ii * sect + k, ii * sect + j))
    return add("ring", vs, fs, mat)


def sheet(fn, nu, nv, mat, name="sheet", thick=0.0):
    """Mặt cong tham số: fn(u, v) → (x, y, d), u và v trong 0..1."""
    vs = [P(*fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
    w = nu + 1
    fs = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    o = add(name, vs, fs, mat)
    if thick:
        mod(o, "SOLIDIFY", thickness=thick * U, offset=0)
        apply(o)
        o.data.shade_smooth()
    return o


def text(body, x, y, d, size, mat, depth=2.0, bevel=0.4, font="mono", rot=0.0, align="CENTER"):
    c = bpy.data.curves.new("t", "FONT")
    c.body = body
    path = {"mono": "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-800-normal.woff2"}[font]
    c.font = bpy.data.fonts.load(str(pathlib.Path(__file__).resolve().parents[2] / path), check_existing=True)
    c.size = size * U
    c.extrude = depth * U
    c.bevel_depth = bevel * U
    if os.environ.get("ART_GLB"):
        # Bản thời gian thực: nét ít cạnh sẵn từ đầu, khỏi phải giảm lưới làm mất nét chữ.
        c.resolution_u, c.bevel_depth = 2, 0
    c.align_x = align
    c.align_y = "CENTER"
    o = bpy.data.objects.new("t", c)
    o.location = P(x, y, d)
    o.rotation_euler = (math.radians(90), -math.radians(rot), 0)
    bpy.context.collection.objects.link(o)
    c.materials.append(mat.m)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    me.transform(o.matrix_world if o.matrix_world != o.matrix_basis else o.matrix_basis)
    m = bpy.data.objects.new("text", me)
    bpy.data.objects.remove(o)
    bpy.context.collection.objects.link(m)
    return m


def model(name):
    """Nạp mô hình CC0, gộp thành một vật, bỏ mọi phép biến đổi."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ASSETS / "models" / name / f"{name}.gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    out = []
    for o in new:
        if o.type == "MESH":
            me = o.data
            me.transform(o.matrix_world)
            o.parent = None
            o.matrix_world.identity()
            out.append(o)
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    return out


def copy(o, x=0, y=0, d=0, s=1.0, rot=0.0, about=(0, 0, 0), flip=False, yaw=0.0):
    """Nhân bản quanh một điểm neo, dời, xoay, phóng."""
    from mathutils import Matrix
    c = bpy.data.objects.new(o.name, o.data.copy())
    bpy.context.collection.objects.link(c)
    a = P(*about)
    m = Matrix.Translation(a + P(x, y, d)) @ Matrix.Rotation(math.radians(rot), 4, "Y") @ Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Scale(s, 4)
    if flip:
        m = m @ Matrix.Diagonal((-1, 1, 1, 1))
    c.data.transform(m @ Matrix.Translation(-a))
    if flip:
        c.data.flip_normals()
    return c


# ── Vải ──

def cloth(name, a, b, trim, y0, y1, sheen="#7FFFE0"):
    """Vải nhung có viền thêu kim tuyến ở gấu."""
    m = Mat(name)
    weave = m.img("velour_velvet", "disp", 2.2)
    n = m.noise(6, 7)
    c = m.mix(m.ramp(n, (0.3, 0.0), (0.7, 1.0)), a, b)
    v = m.node("ShaderNodeAttribute", attribute_name="along").outputs[2]
    band = m.ramp(v, (0.0, 0.0), (y0, 0.0), (y0 + 0.004, 1.0), (y1, 1.0), (y1 + 0.004, 0.0))
    c = m.mix(band, c, trim)
    ao = m.ramp(m.grime(10), (0.2, 0.0), (0.85, 1.0))
    c = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1.0, ao), 0.85), c, "#010609")
    m.set(Base_Color=c, Roughness=m.math("SUBTRACT", 0.85, m.math("MULTIPLY", band, 0.5)), Metallic=band, Sheen_Weight=0.7, Sheen_Tint=rgb(sheen), Sheen_Roughness=0.35)
    return m.bump((weave, 0.35, 1.2), (n, 0.25, 1.5))


def draped(fn, nu, nv, mat, thick=1.4):
    o = sheet(fn, nu, nv, mat)
    al = [0.0] * len(o.data.vertices)
    lo = min(-v.co.z / U for v in o.data.vertices)
    hi = max(-v.co.z / U for v in o.data.vertices)
    for v in o.data.vertices:
        al[v.index] = (-v.co.z / U - lo) / (hi - lo)
    o.data.attributes.new("along", "FLOAT", "POINT").data.foreach_set("value", al)
    mod(o, "SOLIDIFY", thickness=thick * U, offset=0)
    apply(o)
    o.data.shade_smooth()
    return o


# ── Da thịt ──

def flesh(name, a="#5E0A33", b="#C62A63", c="#FF9DB8", rough=0.22, k=1.0):
    m = Mat(name)
    n = m.noise(3.4 * k, 8, 0.62)
    col = m.ramp(n, (0.3, a), (0.52, b), (0.74, c))
    veins = m.node("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE")
    m.put(veins.inputs["Vector"], m.mix(0.2, m.scaled(1), m.node_noise_color(5 * k)))
    veins.inputs["Scale"].default_value = 4.2 * k
    line = m.ramp(veins.outputs[0], (0.0, 1.0), (0.05, 0.0))
    col = m.mix(m.math("MULTIPLY", line, 0.55), col, "#2B0320")
    ao = m.ramp(m.grime(14), (0.2, 0.0), (0.85, 1.0))
    col = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1.0, ao), 0.85), col, "#1B0215")
    pores = m.node("ShaderNodeTexVoronoi")
    m.put(pores.inputs["Vector"], m.co)
    pores.inputs["Scale"].default_value = 17 * k
    m.set(Base_Color=col, Roughness=m.ramp(n, (0.35, rough), (0.7, rough + 0.25)), Subsurface_Weight=0.35, Subsurface_Radius=(0.16, 0.04, 0.05), Coat_Weight=0.8, Coat_Roughness=0.08)
    return m.bump((pores.outputs[0], 0.35, 1.6), (n, 0.6, 5), (m.math("MULTIPLY", line, -1.0), 0.35, 1.6))


# ── Chụp ─────────────────────────────────────────────────────────────

def blur(a, r):
    """Nhoè hộp ba lượt, gần bằng nhoè Gauss."""
    for _ in range(3):
        for ax in (0, 1):
            k = max(1, int(r))
            pad = [(k + 1, k) if i == ax else (0, 0) for i in range(a.ndim)]
            c = np.cumsum(np.pad(a, pad), axis=ax)
            n = a.shape[ax]
            hi = np.take(c, range(2 * k + 1, 2 * k + 1 + n), axis=ax)
            lo = np.take(c, range(0, n), axis=ax)
            a = (hi - lo) / (2 * k + 1)
    return a


def bloom(px, scale, amount, threshold=0.78):
    """Quầng sáng quanh chỗ rực, ghi cả vào kênh trong suốt để đặt lên nền nào cũng toả."""
    col, a = px[..., :3] * px[..., 3:], px[..., 3:]
    lum = col.max(-1, keepdims=True)
    hot = col * np.clip((lum - threshold) / (1 - threshold), 0, 1)
    halo = sum(blur(hot, r * scale) * w for r, w in ((2, 0.5), (6, 0.5), (14, 0.45)))
    halo = np.clip(halo * amount, 0, 1)
    out = 1 - (1 - np.clip(col, 0, 1)) * (1 - halo)
    a2 = np.maximum(a, np.clip(halo.max(-1, keepdims=True), 0, 1))
    return np.concatenate([np.where(a2 > 1e-4, out / np.maximum(a2, 1e-4), 0), a2], -1).clip(0, 1)


def shoot(box, scale, visible, front=()):
    """Chụp một vùng của bản vẽ, trả về mảng điểm ảnh 0..1 (hàng đầu ở trên)."""
    x, y, w, h = box
    s = bpy.context.scene
    for o in s.objects:
        if o.type not in ("LIGHT", "CAMERA"):
            # `front`: vật đứng trước, khoét mất phần bị nó che (mũ sau trán chẳng hạn).
            o.visible_camera = visible is None or o in visible or o in front
            o.is_holdout = o in front
    W, H = math.ceil(w * scale), math.ceil(h * scale)
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100
    s.camera.location = P(x + w / 2, y + h / 2, 3000)
    s.camera.rotation_euler = (math.radians(90), 0, 0)
    s.camera.data.ortho_scale = max(w, h) * U
    tmp = pathlib.Path(bpy.app.tempdir) / "shot.png"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.render.image_settings.color_depth = "16"
    s.render.filepath = str(tmp)
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(str(tmp))
    img.colorspace_settings.name = "Non-Color"
    a = np.empty(W * H * 4, np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(H, W, 4)[::-1]


def save(px, path, quality=88):
    H, W = px.shape[:2]
    img = bpy.data.images.new("o", W, H, alpha=True, float_buffer=False)
    img.alpha_mode = "STRAIGHT"
    img.pixels.foreach_set(px[::-1].astype(np.float32).ravel())
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    s = bpy.context.scene
    s.render.image_settings.file_format = "WEBP" if path.suffix == ".webp" else "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.render.image_settings.quality = quality
    img.file_format = s.render.image_settings.file_format
    img.filepath_raw = str(path)
    img.save(filepath=str(path), quality=quality)
    bpy.data.images.remove(img)


def crop(px, box, scale, pad=2):
    """Bỏ viền trống để file nhẹ; trả về ảnh và vùng mới."""
    a = px[..., 3] > 0.004
    rows, cols = np.where(a.any(1))[0], np.where(a.any(0))[0]
    if not len(rows):
        return px, box
    r0, r1 = max(0, rows[0] - pad), min(px.shape[0], rows[-1] + 1 + pad)
    c0, c1 = max(0, cols[0] - pad), min(px.shape[1], cols[-1] + 1 + pad)
    x, y, _, _ = box
    return px[r0:r1, c0:c1], [round(float(v), 3) for v in (x + c0 / scale, y + r0 / scale, (c1 - c0) / scale, (r1 - r0) / scale)]


def export(rig, parts, scale=2.4, only=None, glow_amount=0.9, behind=None):
    """`parts`: tên → (vật thể, hộp, điểm xoay[, hàm hậu kỳ]). Ghi ảnh webp và bảng kích thước."""
    if os.environ.get("ART_GLB"):
        import glb
        return glb.write(rig, parts)
    folder = OUT / rig
    meta = folder / "parts.json"
    info = {}
    for name, (objs, box, pivot, *post) in parts.items():
        if only and name not in only:
            continue
        px = bloom(shoot(box, scale, set(objs), set((behind or {}).get(name, ()))), scale, glow_amount)
        if post and post[0]:
            px = post[0](px, box, scale)
        px, b = crop(px, box, scale)
        save(px, folder / f"{name}.webp")
        info[name] = {"box": b, "pivot": list(pivot)}
    # Nhiều tiến trình có thể cùng chụp một con, mỗi bên vài mảnh.
    folder.mkdir(parents=True, exist_ok=True)
    with open(ASSETS / f"{rig}.lock", "w") as lock:
        import fcntl
        fcntl.flock(lock, fcntl.LOCK_EX)
        old = json.loads(meta.read_text()) if meta.exists() else {}
        meta.write_text(json.dumps(dict(sorted({**old, **info}.items())), indent=1) + "\n")


def draft(box, scale=1.6, visible=None, name="draft", bg="#141026"):
    px = bloom(shoot(box, scale, visible), scale, 0.9)
    save(px, pathlib.Path(DRAFT) / f"{name}-trong.png")  # nền trong suốt, để ghép tranh ở tháp
    b = np.array([int(bg[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    out = np.ones_like(px)
    out[..., :3] = px[..., :3] * px[..., 3:] + b * (1 - px[..., 3:])
    save(out, pathlib.Path(DRAFT) / f"{name}.png")
