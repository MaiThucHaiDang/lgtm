"""Nhân Sư Ba Cửa: tượng đá sống dậy, khăn vàng lam, giữa hai chân là ba cửa 401, 403, 404."""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403

random.seed(13)
CX = 240
s = scene(samples=128, env=0.3, tint="#C9C6FF", look="AgX - High Contrast")
# Trăng sau lưng viền hai bên, đèn chính lạnh từ trên trái, hắt ấm từ dưới lên.
area(20, -160, 420, (CX, 200, 0), 110, 62, "#E6E9FF")
area(-160, 60, -160, (CX, 220, 0), 200, 95, "#A86BFF")
area(650, 40, -160, (CX, 220, 0), 200, 130, "#FF7FC4")
area(CX, 470, 330, (CX, 260, 0), 200, 9, "#FFB070")

stone = surface("stone", "rock_boulder_cracked", 0.5, "#A79BD0", 0.7, bump=(0.9, 4), edge="#E9E0FF", edge_amount=0.55, dirt="#120A22", dirt_amount=0.9, rough=0.62, gain=1.0)
stone.cracks(2.1, 0.012, "#FF3FB4", 5, 0.6)
au = gold()
au2 = gold("gold-dull", "#B9772A", "#F5C873", "#2A1206", 0.36)
lapis = metal("lapis", "#1D2C8F", 0.32, "#04051A")
turq = metal("turq", "#17A3A0", 0.28, "#021A1C")
carn = metal("carn", "#C2331F", 0.3, "#1E0403")
parts = {}


def both(fn):
    """Dựng hai bên thật chứ không lật ảnh: ánh sáng mỗi bên một khác."""
    return fn(-1), fn(1)


# ── Thân và chân ─────────────────────────────────────────────────────
chest = blob([
    (CX, 262, -10, 74, 66, 50), (CX, 318, -14, 62, 80, 46), (CX - 46, 250, -14, 42, 40, 44), (CX + 46, 250, -14, 42, 40, 44),
    (CX, 380, -30, 78, 46, 46), (CX, 216, -14, 34, 44, 30),
], stone, rough=2.2, freq=0.03, smooth=16)
haunch = [blob([(CX + k * 112, 352, -40, 46, 60, 52, k * 14), (CX + k * 122, 396, -16, 46, 24, 58)], stone, rough=2, freq=0.03, smooth=14) for k in (-1, 1)]


def leg(k):
    x = CX + k * 102
    o = [
        (CX + k * 70, 270, 6, 32, 50, 34, -k * 18), (CX + k * 84, 316, 14, 27, 54, 30, -k * 12), (CX + k * 94, 366, 24, 24, 44, 28, -k * 4),
        (x, 398, 46, 37, 21, 44), (CX + k * 88, 296, 20, 15, 34, 26, -k * 20),
    ]
    o += [(x + (i - 1.5) * 18, 405 - (1.5 - abs(i - 1.5)) * 2, 82, 11, 14, 20) for i in range(4)]
    o += [(x + (i - 1.5) * 15, 388, 62, 6, 12, 24, 0) for i in range(4)]
    b = blob(o, stone, voxel=1.7, smooth=7, rough=1.4, freq=0.05)
    claws = [tube([(x + (i - 1.5) * 18, 403, 99), (x + (i - 1.5) * 18.4, 408, 108), (x + (i - 1.5) * 18.8, 417, 111)], [4.2, 3.2, 0.5], au) for i in range(4)]
    # vòng chân
    cuff = [ring(CX + k * 93, 352, 24, 27, 3, au, squash=0.32), ring(CX + k * 94, 364, 26, 27, 3, au, squash=0.32)]
    cuff += [sheet(lambda u, v: (CX + k * (93 + v) + math.cos(u * math.pi) * 27, 352 + v * 12 + math.sin(u * math.pi) * 9, 24 + math.sin(u * math.pi) * 29), 40, 3, lapis)]
    return [b, *claws, *cuff]


legs = [o for g in both(leg) for o in g]

lap("tới Cửa")
# ── Cửa ──────────────────────────────────────────────────────────────
GATES = ("#FF0A2E", "#FF8A00", "#0A5CFF")
gates = []
for i, c in enumerate(GATES):
    x = 188 + i * 52
    arch = lambda w, top, bot: [(x - w, bot), (x - w, top + w)] + [(x - w * math.cos(math.pi * t / 14), top + w - w * math.sin(math.pi * t / 14)) for t in range(1, 14)] + [(x + w, top + w), (x + w, bot)]
    m = Mat(f"portal{i}")
    n = m.noise(4.5, 5, 0.7)
    grad = m.node("ShaderNodeSeparateXYZ")
    m.put(grad.inputs[0], m.co)
    up = m.ramp(m.math("MULTIPLY", m.math("ADD", grad.outputs[2], 4.2), 0.95), (0.0, 1.0), (0.95, 0.16))
    m.set(Base_Color=(0, 0, 0, 1), Emission_Color=rgb(c), Emission_Strength=m.math("MULTIPLY", m.math("MULTIPLY", up, m.ramp(n, (0.35, 0.12), (0.7, 1.0))), 1.5))
    pane = prism(arch(17, 322, 416), 58, 60, m, 0)
    path = arch(18.5, 320, 417)
    frame = [tube([(px, py, 62) for px, py in path], 3.4, au2, seg=14, res=3)]
    frame += [tube([(px, py, 66) for px, py in arch(14.6, 325, 417)], 0.9, glow(f"line{i}", c, 4), seg=8, res=3)]
    frame += [prism([(x - 24, 412), (x + 24, 412), (x + 25, 420), (x - 25, 420)], 52, 76, stone, 1.2), prism([(x - 5, 314), (x + 5, 314), (x + 3.4, 326), (x - 3.4, 326)], 60, 71, au, 0.8)]
    num = text(("401", "403", "404")[i], x, 366, 68, 17.5, glow(f"num{i}", "#FFFFFF", 2.6), 1.2, 0.35)
    gates.append([pane, *frame, num])

# ── Vòng cổ ──────────────────────────────────────────────────────────
bulge = lambda px, py: 58 - (px * px) / 150 - py * 0.12
collar = [ring(CX, 210, 0, r, t, m, 4, 176, 0.9, bulge=bulge) for r, t, m in ((84, 2.2, au), (71, 1.8, au), (58, 1.8, au), (45, 2.2, au))]
collar += [sheet(lambda u, v: (CX + math.cos(math.radians(4 + 172 * u)) * (43 + 42 * v), 210 + math.sin(math.radians(4 + 172 * u)) * (43 + 42 * v) * 0.9, bulge(math.cos(math.radians(4 + 172 * u)) * (43 + 42 * v), math.sin(math.radians(4 + 172 * u)) * (43 + 42 * v) * 0.9) - 2), 80, 6, lapis)]
for r, n, m, ln in ((78, 33, turq, 6.2), (65, 29, carn, 5.8), (52, 25, turq, 5.6)):
    for i in range(n):
        a = math.radians(9 + 162 * i / (n - 1))
        px, py = math.cos(a) * r, math.sin(a) * r * 0.9
        collar.append(ellipsoid(CX + px, 210 + py, bulge(px, py) + 1, 2.7, ln, 3, math.degrees(a) - 90, m if i % 2 else au, seg=14))
for i in range(35):
    a = math.radians(7 + 166 * i / 34)
    px, py = math.cos(a) * 89, math.sin(a) * 89 * 0.9
    collar.append(ellipsoid(CX + px, 210 + py, bulge(px, py), 2.4, 3.6, 2.4, math.degrees(a) - 90, au, seg=12))
core = gem("heart", "#FF1F9A", 1.6)
collar += [ellipsoid(CX, 270, 58, 12, 14, 8, 0, core), ring(CX, 270, 56, 13.5, 2.6, au, squash=1.14)]
collar += [tube([(CX + k * 14, 266, 56), (CX + k * 30, 256, 54), (CX + k * 42, 262, 48), (CX + k * 36, 272, 50)], [4, 3.4, 2.4, 0.6], au) for k in (-1, 1)]

lap("tới Khăn nemes")
# ── Khăn nemes ───────────────────────────────────────────────────────
prof = [(38, 6), (43, 24), (52, 41), (66, 54), (84, 63), (112, 73), (140, 81), (170, 88), (196, 91), (222, 84), (252, 66)]


def width(y):
    for (y0, w0), (y1, w1) in zip(prof, prof[1:]):
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            return w0 + (w1 - w0) * t
    return prof[-1][1]


def cloth(y, a):
    """`a` −1..1 chạy ngang mặt trước của khăn."""
    w = width(y)
    x = a * w
    dome = math.sqrt(max(0, 1 - a * a))
    front = 16 + min(1, (y - 36) / 60) * 34
    band = (y + abs(x) * 0.34) / 9.5
    rib = abs(math.sin(band * math.pi)) ** 0.6 * 2.2
    return CX + x * (1 + 0.012 * rib), y, dome * front + rib * 0.9 - 12


stripes = Mat("nemes")
sep = stripes.node("ShaderNodeSeparateXYZ")
stripes.put(sep.inputs[0], stripes.co)
absx = stripes.math("ABSOLUTE", stripes.math("SUBTRACT", sep.outputs[0], CX * U))
band = stripes.math("ADD", stripes.math("MULTIPLY", sep.outputs[2], -100 / 19), stripes.math("MULTIPLY", absx, 34 / 19))
even = stripes.ramp(stripes.math("FRACT", band), (0.485, 0.0), (0.515, 1.0))
grain = stripes.noise(7, 8)
goldc = stripes.mix(grain, "#C27A1E", "#FFD27A")
blue = stripes.mix(grain, "#0D1660", "#2B45C8")
ao = stripes.ramp(stripes.grime(9), (0.25, 0.0), (0.9, 1.0))
stripes.set(Base_Color=stripes.mix(stripes.math("MULTIPLY", stripes.math("SUBTRACT", 1.0, ao), 0.85), stripes.mix(even, goldc, blue), "#07030F"), Metallic=0.95, Roughness=stripes.ramp(grain, (0.3, 0.26), (0.75, 0.5)))
stripes.bump((grain, 0.2, 1.4))
hood = sheet(lambda u, v: cloth(38 + v * 162, u * 2 - 1), 120, 200, stripes)
laps = [sheet(lambda u, v, k=k: (lambda q: (q[0], q[1], q[2] + 10))(cloth(196 + v * 58, k * (0.40 + 0.6 * u))), 50, 70, stripes, thick=3) for k in (-1, 1)]
hem = [tube([(CX + k * width(y), y, -4) for y in range(44, 252, 12)], 2.4, au, res=3) for k in (-1, 1)]
hem += [tube([(cloth(252, k * a)[0], 253, cloth(252, k * a)[2] + 11) for a in (0.40, 0.55, 0.7, 0.85, 1.0)], 2.6, au, res=4) for k in (-1, 1)]
void = ellipsoid(CX, 176, 44, 26, 30, 8, 0, glow("void", "#FF3FB0", 1.6))
nemes = [hood, *laps, *hem, void]

lap("tới Mặt:")
# ── Mặt: tượng bán thân cẩm thạch, đội khăn ──────────────────────────
from mathutils import Matrix  # noqa: E402

skin = Mat("skin")
c = skin.mix(skin.ramp(skin.noise(3.2, 9, 0.7), (0.36, 0.0), (0.62, 1.0)), "#6F6390", "#CDBFE6")
c = skin.mix(skin.math("MULTIPLY", skin.edges(0.51, 0.57), 0.5), c, "#FFF6FF")
ao = skin.ramp(skin.grime(9), (0.2, 0.0), (0.8, 1.0))
c = skin.mix(skin.math("MULTIPLY", skin.math("SUBTRACT", 1.0, ao), 0.9), c, "#1D0E33")
skin.set(Base_Color=c, Roughness=0.42, Subsurface_Weight=0.15, Subsurface_Radius=(0.06, 0.03, 0.05))
skin.bump((skin.noise(6, 9, 0.7), 0.3, 2.0), (skin.noise(30), 0.2, 0.8))

bust = model("marble_bust_01")[0]
bust.data.transform(Matrix.Rotation(math.radians(13), 4, "Z"))
bust.data.transform(Matrix.Rotation(math.radians(2.5), 4, "Y"))
zs = [v.co.z for v in bust.data.vertices]
top = max(zs)
K = 6.3  # cỡ: mặt rộng khoảng 84 px
bust.data.transform(Matrix.Translation(P(CX + 3, 50, 34)) @ Matrix.Scale(K, 4) @ Matrix.Translation((-0.0, 0.0, -top)))
mod(bust, "SUBSURF", levels=1, render_levels=1)
apply(bust)
import bmesh  # noqa: E402

bm = bmesh.new()
bm.from_mesh(bust.data)
# Cắt lấy khuôn mặt: mỗi nhát là (điểm, hướng bỏ đi) trong mặt phẳng hình.
for (x, y), (nx, ny) in (((42, 0), (1, 0)), ((-42, 0), (-1, 0)), ((0, 88), (0.12, -1)), ((0, 88), (-0.12, -1)), ((42, 172), (1, 0.75)), ((-42, 172), (-1, 0.75)), ((0, 236), (0, 1))):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=P(CX + x, y), plane_no=(nx, 0, -ny), clear_outer=True)
bm.to_mesh(bust.data)
bm.free()
bust.data.materials.clear()
bust.data.materials.append(skin.m)
bust.data.shade_smooth()
ys = [v.co.y for v in bust.data.vertices]
print("mặt trước ở d =", -min(ys) / U)

if DRAFT:
    brow = []
FRONT = -min(ys) / U
browd = lambda x: FRONT - 12 - (x / 40) ** 2 * 26
brow = [tube([(CX + x, 90 - (1 - (x / 42) ** 2) * 7, browd(x) + 6) for x in range(-42, 43, 7)], 3.4, au, res=4)]
brow += [tube([(CX + x, 97 - (1 - (x / 42) ** 2) * 7, browd(x) + 5) for x in range(-42, 43, 7)], 1.5, au, res=4)]
side = [tube([(CX + k * 41, 90, FRONT - 34), (CX + k * 42, 120, FRONT - 40), (CX + k * 41, 160, FRONT - 40), (CX + k * 36, 196, FRONT - 34)], 2.2, au) for k in (-1, 1)]


# Mắt kẻ kiểu Ai Cập: nét vàng bám theo mặt tượng, chân mày cau lại.
def on_face(x, y, lift=0.6):
    ok, hit, *_ = bust.ray_cast(P(x, y, 900), Vector((0, 1, 0)))
    return (x, y, (-hit.y / U if ok else FRONT - 30) + lift)


def liner(pts, r, mat):
    return tube([on_face(CX + x, y) for x, y in pts], r, mat, seg=10, res=6)


kohl = metal("kohl", "#0B0716", 0.3)
EY = 133
marks = []
for k in (-1, 1):
    marks += [
        liner([(k * 6, EY + 2), (k * 13, EY - 5), (k * 22, EY - 6), (k * 31, EY - 1), (k * 40, EY + 1)], [0.6, 1.7, 2.0, 1.7, 0.6], kohl),
        liner([(k * 6, EY + 2), (k * 14, EY + 6), (k * 23, EY + 6), (k * 31, EY - 1)], [0.6, 1.2, 1.4, 0.8], kohl),
        liner([(k * 5, EY - 9), (k * 14, EY - 15), (k * 26, EY - 18), (k * 39, EY - 12)], [2.6, 2.4, 2.0, 0.6], au),
        liner([(k * 20, EY + 8), (k * 21, EY + 19), (k * 26, EY + 26), (k * 31, EY + 23), (k * 29, EY + 19)], [1.1, 1.0, 0.9, 0.8, 0.4], au),
    ]
scar = glow("scar", "#FF3FB4", 6)
marks += [liner(p, w, scar) for p, w in (
    ([(34, 97), (27, 104), (30, 111), (24, 117)], [0.9, 1.2, 1.0, 0.3]), ([(30, 111), (37, 116)], [0.7, 0.2]),
    ([(33, 148), (27, 156), (31, 164), (22, 172), (25, 181)], [0.4, 1.2, 1.3, 1.0, 0.2]), ([(31, 164), (38, 168)], [0.8, 0.2]), ([(27, 156), (19, 157)], [0.8, 0.2]),
    ([(-36, 164), (-31, 172), (-33, 181)], [0.3, 1.0, 0.2]),
)]
face = [bust, *brow, *side, *marks]

beard = [tube([(CX, 206, FRONT - 26), (CX, 230, FRONT - 16), (CX, 250, FRONT - 8), (CX, 262, FRONT + 4)], [8.5, 9.5, 11, 7.5], au2, seg=28)]
beard += [ring(CX, y, FRONT - 22 + (y - 212) * 0.32, 9.6 + (y - 212) * 0.04, 1.3, lapis, squash=0.25) for y in range(216, 252, 6)]

lap("tới Rắn thần")
# ── Rắn thần trên trán ───────────────────────────────────────────────
crest = [
    tube([(CX, 88, 66), (CX, 72, 76), (CX, 56, 74), (CX, 42, 72), (CX, 32, 78), (CX, 29, 88)], [6, 7, 7, 6, 6, 3], au),
    blob([(CX, 58, 72, 15, 20, 5), (CX, 46, 73, 11, 14, 5), (CX, 30, 82, 6.5, 6, 11)], au, voxel=1.2, smooth=5),
    ellipsoid(CX, 60, 78, 6, 10, 4, 0, gem("ruby", "#FF2F86", 4)),
    ellipsoid(CX - 4, 28, 88, 1.6, 1.6, 1.6, 0, glow("snake-eye", "#FFF0B0", 10), 12), ellipsoid(CX + 4, 28, 88, 1.6, 1.6, 1.6, 0, glow("snake-eye2", "#FFF0B0", 10), 12),
]
crest += [tube([(CX + k * 8, 84, 60), (CX + k * 22, 82, 56), (CX + k * 24, 72, 58), (CX + k * 14, 70, 62)], [4, 3.6, 2.8, 0.8], au) for k in (-1, 1)]

lap("tới Cánh")
# ── Cánh ─────────────────────────────────────────────────────────────

def plume(name, root, mid, tip, line):
    m = Mat(name)
    a = m.node("ShaderNodeAttribute", attribute_name="along").outputs[2]
    e = m.node("ShaderNodeAttribute", attribute_name="across").outputs[2]
    c = m.ramp(a, (0.0, root), (0.55, mid), (1.0, tip))
    barb = m.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="X")
    co = m.node("ShaderNodeCombineXYZ")
    m.put(co.inputs[0], m.math("ADD", m.math("MULTIPLY", a, 26.0), m.math("MULTIPLY", e, -5.0)))
    m.put(barb.inputs[0], co.outputs[0])
    barb.inputs["Scale"].default_value = 1.0
    c = m.mix(m.math("MULTIPLY", barb.outputs[1], 0.35), c, "#05020F", "MULTIPLY")
    c = m.mix(m.ramp(e, (0.9, 0.0), (0.97, 1.0)), c, line)
    c = m.mix(m.ramp(e, (0.05, 1.0), (0.1, 0.0)), c, line)
    ao = m.ramp(m.grime(10), (0.2, 0.0), (0.8, 1.0))
    c = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1.0, ao), 0.8), c, "#070312")
    wear = m.noise(6, 8, 0.7)
    c = m.mix(m.ramp(wear, (0.5, 0.0), (0.8, 0.45)), c, "#0A0618")
    m.set(Base_Color=c, Metallic=0.9, Roughness=m.ramp(wear, (0.3, 0.24), (0.7, 0.55)))
    return m.bump((barb.outputs[1], 0.8, 1.6), (wear, 0.35, 2.0))


far = plume("plume-far", "#0B0830", "#2A1C8C", "#A05CF0", "#E8A33A")
near = plume("plume-near", "#3A1A05", "#B8701C", "#FFD98A", "#FFE9B0")


def feather(x, y, d, ang, length, wide, mat, curl=0.0, tilt=0.0):
    ang += random.uniform(-2, 2)
    length *= random.uniform(0.95, 1.04)
    tilt += random.uniform(-0.12, 0.12)
    nu, nv = 14, 40
    ang = math.radians(ang)
    vs, along, across = [], [], []
    for j in range(nv + 1):
        v = j / nv
        prof = min(1, (v / 0.16) ** 0.6) * (1 - max(0, (v - 0.72) / 0.28) ** 2.4) ** 0.6 * (0.72 + 0.28 * math.sin(v * 2.6))
        bend = curl * v * v
        cx = math.cos(ang + bend * 0.5) * length * v
        cy = math.sin(ang + bend * 0.5) * length * v
        nx, ny = -math.sin(ang + bend), math.cos(ang + bend)
        for i in range(nu + 1):
            q = i / nu * 2 - 1
            w = q * wide / 2 * prof
            vs.append(P(x + cx + nx * w, y + cy + ny * w, d + (1 - abs(q)) * 5.5 + tilt * q * wide / 2 + math.sin(v * 3.1) * 8))
            along.append(v)
            across.append(abs(q))
    w = nu + 1
    fs = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    o = add("feather", vs, fs, mat)
    for name, data in (("along", along), ("across", across)):
        o.data.attributes.new(name, "FLOAT", "POINT").data.foreach_set("value", data)
    return o


def mirror(a, k):
    return a if k < 0 else 180 - a


def wing_back(k):
    x0 = CX + k * 66
    out = []
    for i in range(14):
        t = i / 13
        a = 182 + t * 74
        out.append(feather(x0 + k * t * -4, 236 - t * 8, -86 - i * 2.4, mirror(a, k), 172 + math.sin(t * 2.5) * 84 + t * 12, 37, far, -k * 0.16, 0.12 * k))
    for i in range(9):
        t = i / 8
        a = 186 + t * 70
        out.append(feather(x0, 236 - t * 8, -72 - i * 1.6, mirror(a, k), 118 + math.sin(t * 2.5) * 52, 32, near, -k * 0.12, 0.12 * k))
    out.append(tube([(x0 + k * -6, 252, -60), (x0 + k * 16, 214, -60), (x0 + k * 34, 176, -64), (x0 + k * 30, 140, -70), (x0 + k * 14, 118, -76)], [13, 12, 10, 7, 2.5], au2))
    return out


def wing_front(k):
    x0 = CX + k * 62
    out = []
    for i in range(9):
        t = i / 8
        out.append(feather(x0, 244 - t * 10, -50 - i * 1.6, mirror(174 + t * 66, k), 96 + math.sin(t * 2.6) * 50, 27, far, -k * 0.14, 0.12 * k))
    for i in range(7):
        t = i / 6
        out.append(feather(x0, 244 - t * 10, -40 - i * 1.4, mirror(178 + t * 62, k), 62 + math.sin(t * 2.6) * 30, 23, near, -k * 0.1, 0.12 * k))
    out.append(tube([(x0 - k * 4, 258, -30), (x0 + k * 12, 230, -30), (x0 + k * 20, 206, -34), (x0 + k * 14, 180, -40)], [11, 10, 8, 2.5], au))
    return out


backs = both(wing_back)
fronts = both(wing_front)

lap("tới Đuôi")
# ── Đuôi và vầng thiên văn ───────────────────────────────────────────
tail = [tube([(338, 396, -60), (378, 398, -64), (410, 372, -66), (418, 336, -66), (404, 304, -64), (398, 276, -62), (412, 252, -60)], [10, 9, 8, 7, 6.4, 6, 6], stone, res=10)]
tail += [blob([(424, 232, -58, 11, 24, 11, 24), (418, 240, -56, 10, 18, 10, -4), (432, 238, -60, 8, 18, 9, 44)], au2, voxel=1.4, smooth=4, rough=2.2, freq=0.12)]
tail += [ring(411, 254, -59, 7.5, 2.2, au, squash=0.5)]

halo = [ring(CX, 160, -150, 157, 4.2, au2, n=160), ring(CX, 160, -150, 113, 2.4, au2, n=140), ring(CX, 160, -146, 149, 1.0, glow("halo-line", "#B98BFF", 5), n=160)]
halo += [sheet(lambda u, v: (CX + math.cos(u * 2 * math.pi) * (115 + 32 * v), 160 + math.sin(u * 2 * math.pi) * (115 + 32 * v), -153), 160, 2, metal("disc", "#1A0F45", 0.4))]
for i in range(48):
    a = math.radians(i * 7.5)
    r0 = 136 if i % 4 == 0 else 141
    halo.append(tube([(CX + math.cos(a) * r0, 160 + math.sin(a) * r0, -149), (CX + math.cos(a) * 146, 160 + math.sin(a) * 146, -149)], 1.4 if i % 4 == 0 else 0.8, au, seg=8, res=1))
runes = "401 · role ? · 403 · owner ? · 404 · if (!user) · "
rm = glow("rune", "#E9C8FF", 3.2)
for i, ch in enumerate(runes):
    if ch != " ":
        a = i / len(runes) * 360
        halo.append(text(ch, CX + math.sin(math.radians(a)) * 126, 160 - math.cos(math.radians(a)) * 126, -148, 14, rm, 0.8, 0.0, rot=a))
for i in range(12):
    a = math.radians(i * 30)
    halo.append(prism([(CX + math.cos(a + d) * r, 160 + math.sin(a + d) * r) for r, d in ((160, -0.035), (174, 0), (160, 0.035))], -154, -148, au, 0.8))

lap("tới ORIGIN")
ORIGIN = {
    "halo": (halo, (50, -30, 380, 380), (CX, 160)),
    "tail": (tail, (320, 195, 150, 225), (338, 392)),
    "wingBackL": (backs[0], (-60, -60, 270, 340), (172, 232)),
    "wingBackR": (backs[1], (270, -60, 270, 340), (308, 232)),
    "wingFrontL": (fronts[0], (10, 60, 200, 230), (176, 238)),
    "wingFrontR": (fronts[1], (270, 60, 200, 230), (304, 238)),
    "body": ([chest, *haunch], (60, 170, 360, 270), (CX, 400)),
    "legs": (legs, (70, 210, 340, 230), (CX, 420)),
    **{f"gate{i}": (g, (150 + i * 52, 300, 76, 130), (188 + i * 52, 416)) for i, g in enumerate(gates)},
    "collar": (collar, (140, 190, 200, 120), (CX, 215)),
    "nemes": (nemes, (130, 20, 220, 250), (CX, 210)),
    "jaw": (beard, (215, 195, 50, 80), (CX, 182)),
    "face": (face, (185, 66, 110, 170), (CX, 205)),
    "crest": (crest, (205, 6, 70, 95), (CX, 84)),
}

if DRAFT:
    lap("dựng xong")
    draft((-60, -60, 600, 500), 2, name="sphinx")
    lap("chụp xong")
else:
    export("sphinx", ORIGIN, only=ARGS)
