"""Bộ boss dáng người: chung khung xương, mỗi con một đầu, một áo, một vũ khí. Chạy: humans.py -- knight [mảnh …]

Khung 480 × 420, chân ở (240, 420). Mảnh: back, body, head, hat, armR, armL, padL, padR.
"""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403
from mathutils import Matrix  # noqa: E402

WHO = ARGS[0]
random.seed(sum(map(ord, WHO)))
CX = 240
RIM = {  # viền trái, viền phải theo màu cảnh
    "merchant": ("#FFB45A", "#FF7A2A"), "knight": ("#5AB4FF", "#FF7A2A"), "keymaster": ("#FF9A3C", "#38D9FF"),
    "squatter": ("#48F0DC", "#FF4FA8"), "forger": ("#A86BFF", "#FF7FC4"), "thief": ("#7A5CFF", "#FF5F9A"),
    "counter": ("#5CC8FF", "#C77BFF"), "courier": ("#3CF2B0", "#FFC857"), "octopus": ("#48F0DC", "#FF4FA8"),
    "clock": ("#FFC857", "#6FA8FF"), "mimic": ("#FFB45A", "#4FE3D0"), "ice": ("#7FE8FF", "#FF7A2A"), "judge": ("#C77BFF", "#FF5F6A"), "scribe": ("#6FA8FF", "#FFB454"),
    "king": ("#3CF2B0", "#FF4D6D"), "lamp": ("#FF4D6D", "#3CF2B0"), "ghost": ("#FF7A2A", "#A86BFF"), "tailor": ("#3CF2B0", "#FF7BD5"), "bat": ("#C77BFF", "#FF4FA8"), "echo": ("#3CF2B0", "#A78BFF"),
}[WHO]
scene(samples=110, env=0.45, tint="#E4DEFF", look="AgX - High Contrast")
area(10, -180, 430, (CX, 200, 0), 120, 72, "#FFF1E2")
area(-190, 90, -170, (CX, 220, 0), 200, 120, RIM[0])
area(670, 60, -170, (CX, 220, 0), 200, 140, RIM[1])
area(CX, 480, 330, (CX, 280, 0), 200, 8, "#FFB070")

au, au2 = gold(), gold("gold-dull", "#B9772A", "#F5C873", "#2A1206", 0.36)
steel = surface("steel", "metal_plate_02", 0.6, "#A8B0C8", 0.6, metallic=0.95, bump=(0.4, 1.8), edge="#FFFFFF", edge_amount=0.7, dirt="#05060C", rough=0.32, gain=1.1)
black = surface("black", "metal_plate_02", 0.6, "#3A3F55", 0.85, metallic=0.9, bump=(0.4, 1.8), edge="#B8C4E8", edge_amount=0.7, dirt="#030308", rough=0.3)
rust = surface("rust", "rusty_metal_02", 0.7, "#D08A5A", 0.4, metallic=0.5, bump=(0.7, 2.4), edge="#FFD0A0", dirt="#0A0403", rough=0.5)
rock = surface("rock", "rock_boulder_cracked", 0.45, "#A79BD0", 0.55, bump=(1.0, 6), edge="#F2E8FF", edge_amount=0.55, dirt="#0E0820", dirt_amount=0.9, rough=0.65)
wood = metal("wood", "#5A2C12", 0.45)
wood.set(Metallic=0.0, Coat_Weight=0.4)
leather = metal("leather", "#4A2412", 0.5)
leather.set(Metallic=0.0)
paper = Mat("paper")
pn = paper.noise(5, 8)
paper.set(Base_Color=paper.mix(pn, "#C9A66A", "#FFF0CC"), Roughness=0.8)
paper.bump((pn, 0.4, 2))
wax = Mat("wax")
wax.set(Base_Color=rgb("#B0101E"), Roughness=0.25, Subsurface_Weight=0.4, Subsurface_Radius=(0.12, 0.02, 0.02), Coat_Weight=0.8)
bone = Mat("bone")
bn = bone.noise(7, 8)
bone.set(Base_Color=bone.mix(bn, "#8A7458", "#F4E6C8"), Roughness=0.5)
bone.bump((bn, 0.4, 2))

parts = {k: [] for k in ("back", "body", "head", "hat", "armR", "armL", "padL", "padR")}
put = lambda k, *objs: parts[k].extend(o for x in objs for o in (x if isinstance(x, list) else [x]))
sides = ((-1, "armL", "padL"), (1, "armR", "padR"))


# ── Mảnh dùng chung ──────────────────────────────────────────────────

def robe(mat, top=170, r0=58, r1=128, deep=0.62, folds=11):
    def fn(u, v):
        a = u * 2 * math.pi
        r = r0 + (r1 - r0) * v ** 1.25 + (math.sin(a * folds + 0.6) * 2.4 + math.sin(a * 5 + 2 + v) * 4 + math.sin(a * 17 + v * 3) * 1.2) * (0.15 + v * 1.6)
        shoulder = math.sin(min(1, v / 0.16) * math.pi / 2)
        return CX + math.cos(a) * r * (0.45 + 0.55 * shoulder), top + v * (418 - top) + math.sin(a * folds) * 2.5 * v, math.sin(a) * r * deep * (0.45 + 0.55 * shoulder)
    return draped(fn, 260, 110, mat, 3)


def belt(y, r, mat, buckle=au, w=8):
    o = [sheet(lambda u, v: (CX + math.cos(u * 6.2832) * (r + 2.4 * math.sin(v * math.pi)), y + v * w * 2 - w + math.sin(u * 6.2832) * 7, math.sin(u * 6.2832) * r * 0.64), 80, 8, mat, thick=2)]
    return o + [ring(CX, y + 7, r * 0.66, 13, 3, buckle), ellipsoid(CX, y + 7, r * 0.66, 7, 7, 4, 0, buckle, 20)]


def sleeve(k, mat, hand, to=(-52, 122), wide=30, trim=None):
    """Tay áo thụng từ vai tới cổ tay, và bàn tay năm ngón nắm lại."""
    sx, sy = CX + k * 74, 192
    ex, ey = sx + k * -to[0] * 0.62, sy + to[1] * 0.52
    wx, wy = sx - k * to[0], sy + to[1]
    pts = [(sx - k * 6, sy - 10, 6), (sx + k * 10, sy + 16, 16), (ex, ey, 26), (wx, wy, 40)]
    def fn(u, v):
        i = min(2, int(v * 3))
        t = v * 3 - i
        a, b = pts[i], pts[i + 1]
        t2 = t * t * (3 - 2 * t)
        x, y, d = (a[j] + (b[j] - a[j]) * t2 for j in range(3))
        r = 20 + (wide - 20) * v ** 2 + math.sin(u * 6.2832 * 7 + v * 4) * 1.4 * v + math.sin(u * 6.2832 * 3) * 1.6
        ang = math.atan2(wy - sy, wx - sx) + math.pi / 2
        q = u * 6.2832
        return x + math.cos(q) * math.cos(ang) * r, y + math.cos(q) * math.sin(ang) * r, d + math.sin(q) * r * 0.9
    o = [draped(fn, 90, 60, mat, 2.4)]
    return o + fist(wx, wy + 14, 46, k, hand), (wx, wy + 16)


def fist(x, y, d, k, mat, s=1.0):
    o = [ellipsoid(x, y, d, 13 * s, 14 * s, 12 * s, 0, mat, 28)]
    for i in range(4):
        fy = y - 9 * s + i * 6.4 * s
        o.append(tube([(x + k * 11 * s, fy, d + 3), (x + k * 5 * s, fy + 0.5, d + 14 * s), (x - k * 7 * s, fy + 1, d + 15 * s), (x - k * 11 * s, fy + 1, d + 7 * s)], 3.7 * s, mat, seg=14))
    return o + [tube([(x - k * 9 * s, y - 10 * s, d + 6), (x - k * 5 * s, y - 13 * s, d + 15 * s), (x + k * 4 * s, y - 12 * s, d + 16 * s)], 4 * s, mat, seg=14)]


def pauldron(k, mat, trim=au, spikes=0, r=34):
    x, y = CX + k * 78, 186
    o = []
    for i in range(3):
        rr = r - i * 3
        o.append(sheet(lambda u, v, rr=rr, i=i: (x + k * i * 7 + math.cos(u * 6.2832) * rr * math.sin(v * 1.62), y + i * 15 - math.cos(v * 1.62) * rr * 0.86, 12 + math.sin(u * 6.2832) * rr * math.sin(v * 1.62)), 60, 26, mat, thick=2.4))
        o.append(sheet(lambda u, v, rr=rr, i=i: (x + k * i * 7 + math.cos(u * 6.2832) * (rr + 1.6 * math.cos(v * 6.2832)), y + i * 15 + 1 + 1.8 * math.sin(v * 6.2832), 12 + math.sin(u * 6.2832) * (rr + 1.6 * math.cos(v * 6.2832))), 60, 10, trim))
    for i in range(spikes):
        a = -0.5 + i * 0.5
        o.append(tube([(x + math.sin(a) * r * 0.6, y - r * 0.7, 14), (x + math.sin(a) * r + k * 5, y - r * 1.25, 16)], [6, 0.4], trim, res=4))
    return o


def eyes(color, y, gap=14, w=9, h=3, d=40, slant=0.35, power=7):
    m = glow("eyes", color, power)
    return [prism([(CX + k * (gap - w), y + 2), (CX + k * gap, y - h + slant * -2), (CX + k * (gap + w), y - h - slant * 9), (CX + k * (gap + w * 0.6), y + h * 0.6)], d, d + 4, m, 0.8) for k in (-1, 1)]


def hood(mat, trim, rim_r=40, void="#04020A"):
    def fn(u, v):
        a = u * 2 * math.pi
        ang = (0.02 + v) * math.pi * 0.64
        tip = math.exp(-((v / 0.25) ** 2)) * 26
        flare = 1 + 0.14 * max(0, v - 0.84) / 0.16
        r = math.sin(ang) * 46 * flare + math.sin(a * 6 + v * 4) * 1.2 * v
        return CX + math.cos(a) * r, 118 + math.sin(a) * r * 1.16 - tip * 0.7 + max(0, math.sin(a)) * v * 9, -math.cos(ang) * 46 - tip * 0.5 + 6
    o = [draped(fn, 160, 80, mat, 4), tube([fn(i / 60, 1.0) for i in range(61)], 3, trim, seg=12, res=2)]
    o += [ellipsoid(CX, 120, 2, 37, 43, 26, 0, metal("void", void, 0.9), 40)]
    o += [draped(lambda u, v: (CX + math.cos(u * 6.2832) * (30 + 34 * v), 152 + v * 28 + math.sin(u * 6.2832 * 5) * 1.6 * v, math.sin(u * 6.2832) * (26 + 24 * v)), 120, 24, mat, 3)]
    return o


def bust_face(mat, k=5.4, yaw=13, top=48, d=0, cut=True):
    b = model("marble_bust_01")[0]
    b.data.transform(Matrix.Rotation(math.radians(yaw), 4, "Z"))
    b.data.transform(Matrix.Rotation(math.radians(2.5), 4, "Y"))
    t = max(v.co.z for v in b.data.vertices)
    b.data.transform(Matrix.Translation(P(CX + 3, top, d)) @ Matrix.Scale(k, 4) @ Matrix.Translation((0, 0, -t)))
    mod(b, "SUBSURF", levels=1, render_levels=1)
    apply(b)
    if cut:
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(b.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=P(CX, 196), plane_no=(0, 0, -1), clear_outer=True)
        bm.to_mesh(b.data)
        bm.free()
    b.data.materials.clear()
    b.data.materials.append(mat.m)
    b.data.shade_smooth()
    return b


def torso(mat, trim, y0=170):
    """Giáp ngực, váy giáp và hai chân thép."""
    o = [blob([(CX, 222, 4, 66, 52, 44), (CX - 28, 208, 22, 34, 32, 26), (CX + 28, 208, 22, 34, 32, 26), (CX, 274, 2, 48, 36, 36)], mat, voxel=2.6, smooth=8, rough=0.5)]
    o += [tube([(CX, 178, 44), (CX, 216, 58), (CX, 262, 42)], [2.4, 3.4, 2], trim), tube([(CX - 60, 190, 26), (CX - 30, 240, 50), (CX, 250, 50), (CX + 30, 240, 50), (CX + 60, 190, 26)], 2.6, trim)]
    for i in range(3):
        o.append(sheet(lambda u, v, i=i: (CX + math.cos(u * 6.2832) * (50 + i * 9 + v * 13), 284 + i * 15 + v * 22, math.sin(u * 6.2832) * (38 + i * 6 + v * 9)), 90, 8, mat, thick=2.4))
        o.append(sheet(lambda u, v, i=i: (CX + math.cos(u * 6.2832) * (63 + i * 9 + 1.6 * math.cos(v * 6.28)), 306 + i * 15 + 1.8 * math.sin(v * 6.28), math.sin(u * 6.2832) * (47 + i * 6 + 1.6 * math.cos(v * 6.28))), 90, 8, trim))
    for k in (-1, 1):
        o += [tube([(CX + k * 34, 318, 6), (CX + k * 42, 356, 14), (CX + k * 46, 398, 8)], [27, 22, 19], mat, seg=28), ellipsoid(CX + k * 42, 354, 26, 17, 18, 14, 0, trim, 28)]
        o += [blob([(CX + k * 48, 406, 26, 25, 13, 40), (CX + k * 47, 396, 6, 20, 18, 22)], mat, voxel=2.4, smooth=5), tube([(CX + k * 24, 412, 50), (CX + k * 48, 410, 66), (CX + k * 72, 412, 50)], 2, trim)]
    return o


def steel_arm(k, mat, trim, to=(46, 110)):
    sx, sy = CX + k * 80, 194
    ex, ey = sx + k * to[0] * 0.75, sy + to[1] * 0.5
    wx, wy = sx + k * to[0], sy + to[1]
    o = [tube([(sx, sy, 8), (ex, ey, 14)], [19, 16], mat, seg=26), ellipsoid(ex, ey, 20, 18, 18, 17, 0, trim, 28), tube([(ex, ey, 16), (wx, wy, 40)], [15, 20], mat, seg=26)]
    o += [sheet(lambda u, v: (wx + math.cos(u * 6.2832) * (21 + v * 4), wy - 10 + v * 12, 38 + math.sin(u * 6.2832) * (20 + v * 4)), 40, 6, trim, thick=2)]
    return o + fist(wx, wy + 16, 46, k, mat, 1.15), (wx, wy + 16)


def pole(x, y, up, down, mat, r=5.5, lean=0, d=52):
    return tube([(x + lean * up / 200, y - up, d), (x, y, d), (x - lean * down / 200, y + down, d)], r, mat, seg=20)


# ── Từng boss ────────────────────────────────────────────────────────
EYES = None

if WHO == "knight":
    put("body", torso(steel, au2), [ellipsoid(CX + k * 74, 196, 6, 25, 25, 24, 0, black, 32) for k in (-1, 1)])
    put("back", [draped(lambda u, v: (CX + (u - 0.5) * (120 + 150 * v), 178 + v * 226 + math.sin(u * 21) * 3 * v, -46 + math.sin(u * 19 + v * 2) * 8 * v - v * 20), 160, 70, cloth("cape", "#4A0A12", "#A81C2C", "#E8B45A", 0.94, 0.975, "#FF9A8A"), 3)])
    # Mũ trụ, khe mắt tối, mí sắt sụp xuống vì buồn ngủ
    put("head", [blob([(CX, 116, 0, 38, 44, 40), (CX, 138, 10, 30, 26, 32)], steel, voxel=2.0, smooth=8), prism([(CX - 32, 112), (CX + 32, 112), (CX + 30, 126), (CX, 130), (CX - 30, 126)], 28, 41, metal("slit", "#020204", 0.8), 2)])
    put("body", [tube([(CX, 200, 0), (CX, 160, 0)], [30, 24], black, res=3), sheet(lambda u, v: (CX + math.cos(u * 6.2832) * (30 + 22 * v), 160 + v * 26, math.sin(u * 6.2832) * (28 + 18 * v)), 60, 8, steel, thick=3)])
    put("head", eyes("#38D9FF", 122, 13, 10, 2.2, 41, 0.1, 6))
    put("head", [sheet(lambda u, v: (CX + math.sin((u - 0.5) * 2.6) * 41, 92 + v * 26 + math.cos((u - 0.5) * 2.6) * 3, math.cos((u - 0.5) * 2.6) * 45), 50, 10, black, thick=4), tube([(CX, 74, 40), (CX, 128, 48), (CX, 160, 40)], [3, 4, 3], au2)])
    put("head", [tube([(CX + k * i * 7, 140, 43 - abs(i) * 1.6), (CX + k * i * 7, 154, 41 - abs(i) * 1.6)], 1.7, metal("hole", "#020204", 0.8), seg=8, res=2) for i in range(1, 4) for k in (-1, 1)])
    plume = cloth("plume", "#5A0A14", "#E0283C", "#FFB0A0", 2, 2.1, "#FFB0A0")
    put("hat", [tube([(CX, 78, 0), (CX + random.uniform(-3, 3), 40 + random.uniform(-6, 6), -4), (CX + 20 + i * 5, 26 + i * 6, -10 - i), (CX + 46 + i * 6, 44 + i * 9, -14 - i)], [5, 7, 6, 1], plume, seg=12) for i in range(8)], [ellipsoid(CX, 76, 2, 9, 7, 9, 0, au2)])
    a, h = steel_arm(-1, steel, au2)
    put("armL", a, [pole(h[0], h[1], 250, 110, wood, 5, -14)])
    hx = h[0] - 17
    put("armL", [prism([(hx - 6, 46), (hx + 8, 20), (hx + 14, 46), (hx + 8, 78), (hx - 4, 78)], 48, 56, steel, 2.4), prism([(hx - 4, 60), (hx - 34, 40), (hx - 46, 70), (hx - 38, 104), (hx - 4, 90)], 47, 57, steel, 3), prism([(hx + 8, 66), (hx + 34, 74), (hx + 8, 84)], 48, 56, steel, 2), ring(hx + 2, 92, 52, 8, 3, au2)])
    a, h = steel_arm(1, steel, au2, (40, 84))
    put("armR", a)
    sx, sy = 372, 300
    shield = [(sx - 50, sy - 66), (sx, sy - 78), (sx + 50, sy - 66), (sx + 48, sy + 10), (sx, sy + 76), (sx - 48, sy + 10)]
    put("armR", [prism(shield, 62, 74, black, 5), tube([(x, y, 74) for x, y in shield + shield[:1]], 4.4, au2, res=1), text("next()", sx, sy - 14, 76, 27, glow("nx", "#FF3A4E", 2.6), 1.6, 0.3), tube([(sx - 30, sy + 14, 76), (sx + 30, sy - 42, 77)], 2.4, glow("strike", "#FF3A4E", 3), res=1)])
    for k, _, pad in sides:
        put(pad, pauldron(k, steel, au2, 0, 38))
    EYES = ("#38D9FF", 122, 13)

elif WHO == "merchant":
    silk = cloth("silk", "#3A0A3E", "#8E1F6A", "#FFC857", 0.93, 0.975, "#FFA0E0")
    put("body", [robe(silk, 168, 66, 132, 0.7)], belt(300, 98, leather))
    # Túi tiền: đáy phệ, cổ thắt dây, vải xếp nếp dồn về chỗ thắt, xu tràn ra miệng túi
    sack = cloth("sack", "#7A4A12", "#E8B45A", "#FFF0C0", 2, 2.1, "#FFE2A0")
    def pouch(u, v):
        q = u * 6.2832
        w = 20 + 44 * math.sin(min(1, v / 0.72) * 1.5708) ** 1.3 * (1 if v < 0.72 else math.cos((v - 0.72) / 0.28 * 1.5) ** 0.7) if v > 0.12 else 20 + (0.12 - v) * 95
        w += math.sin(q * 13) * 2.6 * max(0, 1 - v * 1.5)
        return CX + math.cos(q) * w, 232 + v * 104, 58 + math.sin(q) * w * 0.74
    put("body", [draped(pouch, 160, 60, sack, 2.4)], [tube([(CX + math.cos(i / 24 * 6.2832) * 21, 245 + math.sin(i / 24 * 6.2832) * 2, 58 + math.sin(i / 24 * 6.2832) * 16) for i in range(25)], 3, leather, seg=10, res=2)], [text("$", CX, 296, 106, 40, glow("cash", "#FFE07A", 1.8), 1.4, 0.2)])
    put("body", [ellipsoid(CX + x, 229 - h, 58 + z, 10, 4, 9, t, au, 18) for x, h, z, t in ((-14, 0, 8, 20), (12, 1, 10, -18), (0, 5, 12, 6), (-6, 4, -4, -30), (18, -2, -2, 34), (-22, -3, 0, -12), (4, 10, 4, 40))])
    put("body", [tube([(CX - 40, 204, 60), (CX - 16, 236, 88), (CX + 16, 236, 88), (CX + 40, 204, 60)], 3, au), ellipsoid(CX, 240, 92, 10, 12, 6, 0, gem("ruby", "#FF1F5A", 1.6))])
    for i in range(46):
        a, r = random.uniform(0, 6.28), random.uniform(60, 150)
        x = CX + math.cos(a) * r
        put("body", [ellipsoid(x, 414 - random.uniform(0, 14) * (1 - abs(x - CX) / 170), 60 + math.sin(a) * 40, 10, 3.4, 10, random.uniform(-24, 24), au, 20)])
    fmat = gold("mask", "#D9912A", "#FFE0A0", "#2A1004", 0.3)
    put("head", [bust_face(fmat, 5.2, 13, 52)])
    put("head", eyes("#FFF0B0", 119, 15, 8, 2.8, 74, 0.5, 6), [tube([(CX + k * 3, 149, 86), (CX + k * 20, 147, 84), (CX + k * 38, 138, 72), (CX + k * 46, 124, 66)], [4, 5, 3, 0.5], metal("hair", "#140A06", 0.6)) for k in (-1, 1)])
    turban = cloth("turban", "#6A1048", "#D93A8A", "#FFC857", 0.42, 0.52, "#FFB0E0")
    put("hat", [draped(lambda u, v, i=i: (CX + math.cos(u * 6.2832) * (46 - i * 5 + 11 * math.cos(v * 6.2832)), 78 - i * 13 + 10 * math.sin(v * 6.2832) + math.sin(u * 6.2832 + i * 2) * 7, math.sin(u * 6.2832) * (44 - i * 5 + 11 * math.cos(v * 6.2832)) + 4), 90, 20, turban, 1) for i in range(4)], [ellipsoid(CX, 66, 56, 11, 15, 7, 0, gem("em", "#12E08A", 1.4)), ring(CX, 66, 55, 13, 3, au, squash=1.3), tube([(CX, 52, 54), (CX + 8, 24, 50), (CX + 26, 4, 44)], [2, 6, 0.6], cloth("feather", "#0A3A50", "#2AA8C8", "#FFFFFF", 2, 2.1))])
    a, h = sleeve(-1, silk, fmat)
    put("armL", a)
    x, y = h[0] - 12, h[1] - 52
    put("armL", [prism([(x + math.cos(i / 40 * 6.2832) * 46, y + math.sin(i / 40 * 6.2832) * 46) for i in range(40)], 62, 74, au, 3), ring(x, y, 75, 38, 2.4, au2), text("1", x, y, 76, 62, glow("num", "#FFF2B8", 2.4), 3, 0.2)])
    a, h = sleeve(1, silk, fmat)
    put("armR", a, [tube([(h[0], h[1] - 22, 60), (h[0], h[1] - 66, 60)], 3, au), tube([(h[0] - 48, h[1] - 60, 60), (h[0], h[1] - 72, 60), (h[0] + 48, h[1] - 48, 60)], 3.4, au)])
    for dx, dy in ((-48, -60), (48, -48)):
        put("armR", [tube([(h[0] + dx, h[1] + dy, 60), (h[0] + dx + e, h[1] + dy + 46, 60)], 0.9, au, res=1, seg=8) for e in (-17, 17)], [sheet(lambda u, v, dx=dx, dy=dy: (h[0] + dx + math.cos(u * 6.28) * 20 * v, h[1] + dy + 46 + (1 - v * v) * 9, 60 + math.sin(u * 6.28) * 20 * v), 30, 8, au2, thick=1.6)])
    for k, _, pad in sides:
        put(pad, [draped(lambda u, v, k=k: (CX + k * 76 + math.cos(u * 6.28) * 38 * math.sin(v * 1.6) + math.sin(u * 40) * 1.6 * v, 182 - math.cos(v * 1.6) * 28 + v * 8, 10 + math.sin(u * 6.28) * 36 * math.sin(v * 1.6)), 90, 24, cloth("fur", "#5A3A20", "#E8D0B0", "#FFC857", 0.86, 0.95), 3)])
    EYES = ("#FFE08A", 118, 14)

elif WHO == "keymaster":
    c = cloth("cloak", "#0A1420", "#24405E", "#D98A3A", 0.93, 0.97, "#9AC8FF")
    put("body", [robe(c, 168, 60, 124)], belt(280, 84, leather))
    put("head", hood(c, copper := gold("copper", "#C4622A", "#FFC08A", "#1E0803", 0.26)))
    # Mặt là ổ khoá
    put("head", [prism([(CX + math.cos(i / 30 * 6.2832) * 29, 120 + math.sin(i / 30 * 6.2832) * 35) for i in range(30)], 20, 34, rust, 3), ring(CX, 120, 34, 27, 3, copper, squash=1.2)])
    hole = glow("hole", "#FF7A10", 4)
    put("head", [ellipsoid(CX, 112, 34, 9, 9, 3, 0, hole, 28), prism([(CX - 4, 116), (CX + 4, 116), (CX + 8, 142), (CX - 8, 142)], 33, 37, hole, 0.8)])

    def key(x, y, s, m, d=60, rot=0, teeth=3):
        g = [ring(x, y, d, 20 * s, 5 * s, m), ring(x, y, d, 11 * s, 2 * s, m), tube([(x, y + 22 * s, d), (x, y + 120 * s, d)], 5 * s, m, res=2), ring(x, y + 28 * s, d, 6 * s, 2.4 * s, m, squash=0.4)]
        g += [prism([(x, y + (92 + i * 11) * s), (x + (24 - i % 2 * 8) * s, y + (92 + i * 11) * s), (x + (24 - i % 2 * 8) * s, y + (99 + i * 11) * s), (x, y + (99 + i * 11) * s)], d - 4 * s, d + 4 * s, m, 1) for i in range(teeth)]
        o = join(g, "key")
        return copy_rot(o, x, y, d, rot)

    def copy_rot(o, x, y, d, rot):
        m = Matrix.Translation(P(x, y, d)) @ Matrix.Rotation(math.radians(rot), 4, "Y") @ Matrix.Translation(-P(x, y, d))
        o.data.transform(m)
        return o
    a, h = sleeve(-1, c, black)
    put("armL", a, [key(h[0] + 6, h[1] - 216, 2.1, au2, 62, 0, 4)])
    a, h = sleeve(1, c, black)
    put("armR", a, [ring(h[0] + 2, h[1] + 14, 56, 24, 3, copper)])
    for i, (rot, m, s) in enumerate(((38, au, 0.4), (18, steel, 0.44), (0, rust, 0.48), (-18, au2, 0.42), (-38, steel, 0.4))):
        an = math.radians(90 + rot)
        put("armR", [key(h[0] + 2 + math.cos(an) * 25, h[1] + 14 + math.sin(an) * 25, s, m, 58 + i, rot)])
    put("body", [key(CX + dx, 296, 0.4, m, 74, dx * 0.5) for dx, m in ((-46, au), (-26, steel), (28, copper), (48, au2))])
    for k, _, pad in sides:
        put(pad, pauldron(k, rust, copper, 0, 34))
    EYES = ("#FF8A2C", 114, 0)

elif WHO == "squatter":
    rock.cracks(1.9, 0.014, "#2FFFE0", 4, 0.56)
    put("body", [blob([(CX, 236, 0, 92, 72, 60), (CX, 312, 6, 78, 62, 56), (CX - 66, 372, 34, 44, 40, 50), (CX + 66, 372, 34, 44, 40, 50), (CX - 78, 404, 66, 36, 16, 34), (CX + 78, 404, 66, 36, 16, 34), (CX, 190, -10, 74, 40, 40)], rock, voxel=4, smooth=5, rough=8, freq=0.035)])
    # Bụng là đồng hồ treo tường
    put("body", [prism([(CX + math.cos(i / 48 * 6.2832) * 46, 272 + math.sin(i / 48 * 6.2832) * 46) for i in range(48)], 62, 72, metal("face", "#0B1A22", 0.3), 2), ring(CX, 272, 72, 46, 5, au2)])
    lit = glow("tick", "#5CFFE4", 3)
    put("body", [tube([(CX + math.cos(a) * 34, 272 + math.sin(a) * 34, 74), (CX + math.cos(a) * 40, 272 + math.sin(a) * 40, 74)], 1.8, lit, res=1, seg=8) for a in [i * math.pi / 6 for i in range(12)]])
    red = glow("slotA", "#FF2F6A", 2.4)
    put("body", [prism([(CX, 272)] + [(CX + math.cos(math.radians(a)) * 30, 272 + math.sin(math.radians(a)) * 30) for a in range(90, 151, 6)], 72.5, 74, red, 0), prism([(CX, 272)] + [(CX + math.cos(math.radians(a)) * 24, 272 + math.sin(math.radians(a)) * 24) for a in range(120, 181, 6)], 74, 75.5, glow("slotB", "#FFB020", 2.4), 0), tube([(CX, 272, 77), (CX, 300, 77)], 2.4, au, res=1), tube([(CX, 272, 77), (CX - 32, 256, 77)], 1.8, au, res=1), ellipsoid(CX, 272, 77, 5, 5, 4, 0, au, 18)])
    put("head", [blob([(CX, 124, 14, 48, 38, 40), (CX, 150, 26, 40, 22, 32), (CX, 104, 40, 44, 10, 14)], rock, voxel=2.8, smooth=4, rough=5, freq=0.05)], eyes("#5CFFE4", 124, 18, 10, 4, 56, 0.6, 6))
    put("head", [tube([(CX + x, 156, 54), (CX + x * 1.02, 142 + abs(x) * 0.1, 60)], [5, 1], bone, res=3) for x in (-24, -12, 12, 24)])
    moss = cloth("moss", "#0E3A1A", "#3FA04A", "#9AFF9A", 2, 2.1, "#C0FFB0")
    put("hat", [tube([(CX + x, 94 + abs(x) * 0.2, 14), (CX + x + random.uniform(-6, 6), 78 + random.uniform(-14, 6), 16), (CX + x + random.uniform(-14, 14), 70 + random.uniform(-12, 10), 18)], [3, 2, 0.3], moss, seg=8) for x in range(-40, 41, 5)], [prism([(CX + 14, 20), (CX + 74, 30), (CX + 70, 62), (CX + 10, 52)], 6, 12, wood, 2), tube([(CX + 30, 92, 6), (CX + 36, 40, 6)], 4, wood, res=2), text("18:00", CX + 42, 41, 13, 17, paper, 1, 0.2, rot=9)])
    for k, arm, pad in sides:
        x = CX + k * 96
        put(arm, [blob([(x, 204, 6, 38, 38, 34), (x + k * 26, 254, 16, 28, 44, 28, k * -24), (x + k * 36, 312, 40, 40, 36, 40), (x + k * 14, 330, 62, 15, 17, 15), (x + k * 34, 338, 68, 15, 17, 15), (x + k * 54, 332, 60, 15, 17, 15)], rock, voxel=3.2, smooth=4, rough=6, freq=0.04 + k * 0.002)])
        put(pad, [blob([(x, 182, 6, 44, 22, 38), (x + k * 16, 168, 8, 20, 18, 20)], rock, voxel=3, smooth=3, rough=7, freq=0.05)], [tube([(x + j * 9, 172, 20), (x + j * 11 + random.uniform(-4, 4), 156 + random.uniform(-6, 6), 24)], [2.6, 0.3], moss, seg=8, res=3) for j in range(-4, 5)])
    EYES = ("#5CFFE4", 124, 18)

elif WHO == "forger":
    c = cloth("robe", "#1E0A34", "#54248A", "#D9A04A", 0.93, 0.97, "#D0A0FF")
    put("body", [robe(c, 168, 60, 120)], [draped(lambda u, v: (CX + (u - 0.5) * (74 + 26 * v), 214 + v * 180, 52 + v * 44 - abs(u - 0.5) * 30 + math.sin(u * 16) * 2), 60, 60, leather, 3)], belt(262, 74, leather))
    put("body", [ellipsoid(CX + x, 330 + y, 92, 7 + r, 6 + r, 3, 0, wax, 18) for x, y, r in ((-20, 0, 3), (14, 26, 0), (-8, 44, 2), (26, -14, 1), (4, -30, 0))])
    put("head", hood(c, au2))
    put("head", eyes("#FF3A5A", 122, 15, 10, 3.4, 30, 0.6, 7), [tube([(CX, 122, 30), (CX - 3, 140, 44), (CX - 2, 152, 40)], [6, 7, 3], bone), ring(CX + 15, 121, 34, 14, 2.2, au), tube([(CX + 29, 121, 34), (CX + 40, 132, 26)], 1.4, au, res=2)])
    put("head", [tube([(CX + x, 156, 30), (CX + x, 163 + abs(x) * -0.2, 32)], [3, 0.6], bone, res=2) for x in (-14, -8, -2, 4, 10)])
    a, h = sleeve(-1, c, bone)
    x, y = h
    put("armL", a, [pole(x, y, 60, 58, wood, 6, 0, 58), ellipsoid(x, y - 72, 58, 17, 20, 17, 0, au), ring(x, y - 52, 58, 8, 3, au, squash=0.4)])
    put("armL", [sheet(lambda u, v: (x + math.cos(u * 6.2832) * (18 + 28 * min(1, v * 1.4)), y + 54 + v * 30, 58 + math.sin(u * 6.2832) * (18 + 28 * min(1, v * 1.4))), 60, 12, au2), sheet(lambda u, v: (x + math.cos(u * 6.2832) * 44 * v, y + 84, 58 + math.sin(u * 6.2832) * 44 * v), 60, 4, wax)])
    put("armL", [tube([(x + dx, y + 82, 58 + dd), (x + dx, y + 82 + ln * 0.5, 59 + dd), (x + dx, y + 82 + ln * 0.8, 60 + dd)], [4.4, 3.2, 4.2], wax, seg=14) for dx, dd, ln in ((-32, 24, 16), (-14, 38, 26), (6, 42, 12), (26, 30, 22))])
    a, h = sleeve(1, c, bone)
    x, y = h
    put("armR", a, [sheet(lambda u, v: (x - 48 + u * 98, y - 168 + v * 172 + math.sin(u * 5) * 3, 72 + math.sin(v * 7) * 4), 30, 40, paper, thick=1.2), tube([(x - 53, y - 168, 72), (x + 55, y - 168, 72)], 7, paper), tube([(x - 53, y + 4, 72), (x + 55, y + 4, 72)], 7, paper)])
    ink = metal("ink", "#1A0A20", 0.7)
    put("armR", [text(t, x + 1, y - 138 + i * 33, 81, 22, ink if i != 1 else glow("fake", "#FF1F3A", 0.9), 0.8, 0) for i, t in enumerate(("header", "admin", "????"))], [ellipsoid(x + 28, y - 24, 82, 16, 16, 5, 0, wax, 24), ring(x + 28, y - 24, 86, 9, 1.8, wax)])
    for k, _, pad in sides:
        cd = [tube([(CX + k * (70 + j * 13), 178, 14), (CX + k * (70 + j * 13), 178 - ln, 14)], 5.4, bone, seg=18, res=2) for j, ln in ((0, 24), (1, 14))]
        put(pad, pauldron(k, leather, au2, 0, 32), cd, [ellipsoid(CX + k * (70 + j * 13), 170 - ln, 14, 2.6, 6.6, 2.6, 0, glow("flame", "#FF8A1E", 7), 16) for j, ln in ((0, 24), (1, 14))])
    EYES = ("#FF4D6D", 122, 15)

elif WHO == "thief":
    c = cloth("cloak", "#120E28", "#46398A", "#A98CFF", 0.94, 0.97, "#B8A8FF")
    edge = glow("edge", "#8A5CFF", 1.1)
    put("back", [draped(lambda u, v: (CX + (u - 0.5) * (130 + 190 * v), 172 + v * (226 + 18 * math.sin(u * 31)), -50 + math.sin(u * 23 + v * 3) * 9 * v), 200, 70, c, 3)])
    put("body", [robe(c, 168, 54, 104, 0.6, 13)], belt(262, 66, leather, steel), [tube([(CX - 52, 196, 40), (CX, 250, 66), (CX + 46, 296, 50)], 6, leather)], [tube([(CX - 30 + i * 20, 226 + i * 18, 64), (CX - 24 + i * 20, 250 + i * 18, 66)], [4, 0.6], steel, res=2) for i in range(4)])
    put("body", [tube([(CX + k * 20, 176, 40), (CX + k * 17, 240, 72), (CX + k * 24, 330, 84), (CX + k * 30, 414, 80)], 2, edge, seg=8) for k in (-1, 1)])
    put("head", hood(c, edge), [draped(lambda u, v: (CX + math.sin((u - 0.5) * 2.4) * 37, 128 + v * 34, math.cos((u - 0.5) * 2.4) * 36 - v * 6 + math.sin(v * 12) * 1.4), 40, 24, cloth("mask", "#200A18", "#7A1A3A", "#FFFFFF", 2, 2.1, "#FF9AB0"), 2)])
    put("head", eyes("#FF2F5A", 118, 16, 11, 3, 36, 0.7, 8))
    a, h = sleeve(-1, c, leather)
    x, y = h[0] - 4, h[1] - 44
    put("armL", a, [prism([(x - 62, y - 40), (x, y - 32), (x + 62, y - 40), (x + 62, y + 44), (x, y + 52), (x - 62, y + 44)], 60, 66, surface("cover", "velour_velvet", 1.6, "#7A1030", 0.95, bump=(0.4, 1), gain=2, rough=0.7), 3)])
    for k in (-1, 1):
        put("armL", [sheet(lambda u, v, k=k: (x + k * u * 57, y - 34 + v * 76 + (1 - u) * 7, 68 + math.sin(u * 2.9) * 9), 24, 8, paper, thick=3)])
    # Sổ chép trộm: tên bên trái, mật khẩu bên phải
    ink = metal("inkl", "#241018", 0.8)
    put("armL", [text(t, x - 30, y - 12 + i * 24, 80, 17, ink, 0.8, 0) for i, t in enumerate(("user", "pass"))])
    put("armL", [text(t, x + 30, y - 12 + i * 24, 80, 17, m, 0.8, 0) for i, (t, m) in enumerate((("minh", ink), ("****", glow("pw", "#FF2F5A", 1))))])
    a, h = sleeve(1, c, leather)
    x, y = h
    put("armR", a, [pole(x, y, 26, 22, leather, 5, 0, 58), prism([(x - 8, y - 26), (x + 8, y - 26), (x + 10, y - 100), (x - 2, y - 146), (x - 11, y - 96)], 55, 61, steel, 2.4), tube([(x - 22, y - 24, 58), (x + 22, y - 28, 58)], [3, 4], au2, res=2), ellipsoid(x, y + 26, 58, 7, 7, 7, 0, gem("pom", "#FF1F5A", 1.4))])
    for k, _, pad in sides:
        put(pad, pauldron(k, black, metal("trim2", "#9A7AFF", 0.3), 2, 30))
    EYES = ("#FF4D6D", 118, 16)

elif WHO == "counter":
    c = cloth("robe", "#081C34", "#1F5A8E", "#D9C07A", 0.93, 0.97, "#A0E0FF")
    put("body", [robe(c, 168, 58, 122)], belt(236, 70, au2))
    drum = metal("drum", "#F0E8D8", 0.4)
    drum.set(Metallic=0.0)
    # Ngực là máy đếm: id = 0 0 7
    put("body", [prism([(CX - 62, 258), (CX + 62, 258), (CX + 62, 316), (CX - 62, 316)], 64, 90, black, 5), tube([(CX - 62, 254, 88), (CX + 62, 254, 88)], 3, au, res=1), tube([(CX - 62, 320, 88), (CX + 62, 320, 88)], 3, au, res=1)])
    for i, n in enumerate("007"):
        x = CX - 38 + i * 38
        put("body", [sheet(lambda u, v, x=x: (x - 16 + v * 32, 287 + math.sin((u - 0.5) * 2.6) * 25, 88 + math.cos((u - 0.5) * 2.6) * 9), 30, 4, drum), text(n, x, 287, 98, 40, metal("dig", "#101020", 0.5) if n == "0" else glow("seven", "#FF2F4E", 1.8), 1, 0.2)])
    fm = metal("mask", "#C8D4E8", 0.25)
    put("head", [bust_face(fm, 4.4, 13, 72, -4), *[o for o in hood(c, au2) if o.name != "e"]])
    put("head", eyes("#5CD0FF", 127, 13, 7, 2.8, 62, 0.3, 7), [ring(CX - 13, 127, 70, 12, 2.2, au), ring(CX + 13, 127, 70, 12, 2.2, au), tube([(CX - 3, 126, 71), (CX + 3, 126, 71)], 1.8, au, res=2)])
    a, h = sleeve(-1, c, fm)
    x, y = h[0] - 8, h[1] - 70
    put("armL", a, [tube([(px, py, 60) for px, py in ((x - 54, y - 62), (x + 54, y - 62), (x + 54, y + 62), (x - 54, y + 62), (x - 54, y - 62))], 5, wood, res=1)])
    for i in range(5):
        yy = y - 42 + i * 21
        put("armL", [tube([(x - 52, yy, 60), (x + 52, yy, 60)], 1.4, steel, res=1, seg=8)])
        n = 6
        left = (i * 3 + 2) % n
        put("armL", [sheet(lambda u, v, bx=(x - 44 + j * 10.5 if j < left else x + 44 - (n - 1 - j) * 10.5), yy=yy: (bx + 4.8 * math.cos(v * math.pi), yy + math.sin(v * math.pi) ** 0.8 * 8.6 * math.cos(u * 6.2832), 60 + math.sin(v * math.pi) ** 0.8 * 8.6 * math.sin(u * 6.2832)), 20, 12, [au, gem("b1", "#FF2F6A", 0.4), gem("b2", "#1FB4FF", 0.4)][(i + j // 2) % 3]) for j in range(n)])
    a, h = sleeve(1, c, fm)
    x, y = h
    put("armR", a, [tube([(x - 4, y - 24, 60), (x - 4, y + 30, 60)], 5, wood), ring(x - 4, y - 66, 60, 40, 5, au), ellipsoid(x - 4, y - 66, 60, 37, 37, 3, 0, gem("lens", "#4AB8FF", 0.25, 0.02), 40), text("id?", x - 4, y - 66, 66, 26, glow("idq", "#D8F4FF", 2), 0.6, 0)])
    for k, _, pad in sides:
        put(pad, pauldron(k, black, au2, 0, 32), [text(str(5 + k), CX + k * 78, 176, 48, 20, glow(f"n{k}", "#5CD0FF", 2), 0.8, 0)])
    EYES = ("#5CD0FF", 127, 13)

elif WHO == "courier":
    c = cloth("coat", "#0A1A14", "#1F5A44", "#E8B45A", 0.93, 0.97, "#A0FFD8")
    fe = cloth("feathers", "#0A0A12", "#2A2F4A", "#FFFFFF", 2, 2.1, "#7A90FF")
    for k in (-1, 1):
        put("back", [draped(lambda u, v, k=k, i=i: (CX + k * (40 + (30 + u * (150 - abs(i - 4) * 9)) * math.cos(math.radians(-58 + i * 15))) + math.sin(v * 3.14) * 3, 216 + (30 + u * (150 - abs(i - 4) * 9)) * math.sin(math.radians(-58 + i * 15)) + (v - 0.5) * 30 * math.sin(min(1, u * 1.1 + 0.12) * 3.0) ** 0.6, -40 - i * 3 + math.sin(v * 3.14) * 5), 40, 12, fe, 1.6) for i in range(9)])
    put("body", [robe(c, 168, 58, 116)], belt(270, 78, leather), [tube([(CX + 56, 190, 40), (CX + 10, 236, 74), (CX - 46, 292, 70)], 7, leather)])
    put("body", [prism([(CX - 92, 290), (CX - 22, 290), (CX - 18, 350), (CX - 96, 350)], 62, 92, leather, 7), prism([(CX - 94, 286), (CX - 20, 286), (CX - 30, 322), (CX - 84, 322)], 90, 96, wood, 4), ellipsoid(CX - 57, 320, 98, 7, 7, 4, 0, au, 20)])
    put("body", [prism([(CX - 84 + i * 16, 268 - i % 2 * 8), (CX - 60 + i * 16, 264 - i % 2 * 8), (CX - 58 + i * 16, 296), (CX - 82 + i * 16, 298)], 70 + i * 4, 72 + i * 4, paper, 0.6) for i in range(3)])
    # Mặt nạ mỏ quạ
    put("head", hood(c, au2), [blob([(CX, 116, 8, 33, 34, 30), (CX - 4, 134, 32, 17, 16, 22)], bone, voxel=1.9, smooth=8), tube([(CX - 2, 128, 40), (CX - 16, 140, 66), (CX - 36, 162, 76), (CX - 46, 186, 70)], [17, 13, 8, 0.8], bone, seg=28), tube([(CX + 6, 136, 40), (CX - 10, 148, 66), (CX - 34, 170, 77), (CX - 45, 186, 71)], [1.6, 1.4, 1.2, 0.4], leather)])
    for k in (-1, 1):
        put("head", [ring(CX + k * 16, 112, 37, 11, 3.2, au2), ellipsoid(CX + k * 16, 112, 36, 9.5, 9.5, 4, 0, glow(f"lens{k}", "#2FFFA8", 2.4), 28)])
    put("hat", [sheet(lambda u, v: (CX + math.cos(u * 6.2832) * (30 + 44 * v), 74 + v * 5 + math.cos(u * 12.566) * 4 * v, math.sin(u * 6.2832) * (30 + 40 * v) + 4), 80, 14, leather, thick=4), sheet(lambda u, v: (CX + math.cos(u * 6.2832) * (33 - 8 * v), 76 - v * 48, math.sin(u * 6.2832) * (33 - 8 * v) + 4), 60, 14, leather, thick=2), ellipsoid(CX, 30, 4, 25, 6, 25, 0, leather), sheet(lambda u, v: (CX + math.cos(u * 6.2832) * (34.5 - v), 72 - v * 10, 4 + math.sin(u * 6.2832) * (34.5 - v)), 60, 4, au2, thick=2)], [tube([(CX + 24, 66, 26), (CX + 52, 34, 20), (CX + 70, 0, 10)], [3, 8, 0.6], fe)])
    a, h = sleeve(-1, c, leather)
    x, y = h[0] - 10, h[1] - 58
    put("armL", a, [prism([(x - 56, y - 38), (x + 56, y - 38), (x + 56, y + 38), (x - 56, y + 38)], 62, 70, paper, 3), tube([(x - 54, y - 36, 72), (x, y + 8, 74), (x + 54, y - 36, 72)], 1.6, leather, res=1), ellipsoid(x, y + 8, 74, 17, 17, 6, 0, wax, 30), ring(x, y + 8, 79, 10, 1.8, wax), text("$", x, y + 8, 79, 17, au, 0.8, 0.1)])
    a, h = sleeve(1, c, leather)
    x, y = h
    put("armR", a, [pole(x, y, 190, 90, wood, 5, 16, 58), ring(x + 18, y - 208, 58, 20, 4, au), ellipsoid(x + 18, y - 208, 58, 13, 13, 13, 0, glow("lamp", "#5CFFC0", 2.6), 28), tube([(x + 18, y - 228, 58), (x + 18, y - 246, 58)], [4, 0.6], au, res=2)])
    for k, _, pad in sides:
        put(pad, pauldron(k, leather, au2, 0, 32), [tube([(CX + k * (56 + i * 11), 176, 30), (CX + k * (60 + i * 13), 206 + i % 2 * 6, 40)], [7, 0.8], fe, seg=10, res=4) for i in range(6)])
    EYES = ("#3CF2B0", 112, 16)

elif WHO == "clock":
    c = cloth("coat", "#1A0E06", "#5A3216", "#FFC857", 0.93, 0.97, "#FFD9A0")
    put("body", [robe(c, 168, 62, 120)], belt(268, 78, leather), [tube([(CX - 34, 196, 48), (CX - 8, 250, 72), (CX + 34, 246, 66)], 1.8, au), ellipsoid(CX + 34, 252, 70, 12, 12, 5, 0, au, 24)])

    def dial(x, y, d, r, hh, mm, face, lit):
        o = [prism([(x + math.cos(i / 48 * 6.2832) * r, y + math.sin(i / 48 * 6.2832) * r) for i in range(48)], d - 10, d, face, 2), ring(x, y, d, r, r * 0.11, au), ring(x, y, d + 1, r * 0.86, r * 0.02, au2)]
        o += [tube([(x + math.sin(a) * r * 0.68, y - math.cos(a) * r * 0.68, d + 2), (x + math.sin(a) * r * (0.8 if i % 3 else 0.84), y - math.cos(a) * r * (0.8 if i % 3 else 0.84), d + 2)], r * (0.03 if i % 3 else 0.05), lit, res=1, seg=8) for i, a in enumerate(k * math.pi / 6 for k in range(12))]
        for turn, ln, w in ((hh / 12 + mm / 720, 0.42, 0.07), (mm / 60, 0.66, 0.045)):
            a = turn * 6.2832
            o.append(tube([(x - math.sin(a) * r * 0.12, y + math.cos(a) * r * 0.12, d + 4), (x + math.sin(a) * r * ln, y - math.cos(a) * r * ln, d + 4)], [r * w, r * w * 0.3], lit, res=2, seg=10))
        return o + [ellipsoid(x, y, d + 4, r * 0.08, r * 0.08, r * 0.05, 0, au, 16)]
    ivory = metal("ivory", "#F4E8CC", 0.45)
    ivory.set(Metallic=0.0)
    ink = metal("ink", "#1A0E08", 0.4)
    # Đầu là đồng hồ Việt Nam, tay cầm đồng hồ UTC, lệch nhau bảy tiếng
    put("head", [ellipsoid(CX, 116, -6, 56, 56, 26, 0, au2, 48)], dial(CX, 116, 26, 50, 7, 0, ivory, ink), eyes("#FF4A2A", 104, 17, 9, 3, 32, 0.6, 6), [tube([(CX, 166, 0), (CX, 186, 0)], [16, 26], au2, res=3)])
    for k in (-1, 1):
        put("head", [sheet(lambda u, v, k=k: (CX + k * 36 + math.cos(u * 6.2832) * 22 * math.sin(v * 1.6), 60 - math.cos(v * 1.6) * 20, 4 + math.sin(u * 6.2832) * 22 * math.sin(v * 1.6)), 40, 14, au, thick=3), tube([(CX + k * 36, 40, 4), (CX + k * 38, 28, 4)], [3, 5], au, res=2)])
    put("hat", [tube([(CX, 58, 6), (CX, 22, 8)], 4, au2, res=2), ellipsoid(CX, 18, 8, 12, 9, 9, 0, black, 24)])
    a, h = sleeve(-1, c, au2)
    put("armL", a, dial(h[0] - 14, h[1] - 50, 66, 44, 12, 0, black, glow("utc", "#6FD0FF", 2.6)), [text("UTC", h[0] - 14, h[1] - 32, 70, 15, glow("utct", "#6FD0FF", 2.2), 0.6, 0)])
    a, h = sleeve(1, c, au2)
    put("armR", a, [pole(h[0], h[1], 120, 70, wood, 5, 0, 58), sheet(lambda u, v: (h[0] + math.cos(u * 6.2832) * (10 + 24 * v ** 1.6), h[1] - 160 + v * 44, 58 + math.sin(u * 6.2832) * (10 + 24 * v ** 1.6)), 50, 20, au, thick=3), ellipsoid(h[0], h[1] - 114, 58, 7, 9, 7, 0, au2, 20)])
    for k, _, pad in sides:
        put(pad, pauldron(k, au2, au, 0, 32))
    EYES = ("#FF5A3A", 104, 17)

elif WHO == "mimic":
    plank = surface("plank", "rusty_metal_02", 0.5, "#8A4A1E", 0.95, metallic=0.0, bump=(0.9, 4), edge="#E8A868", edge_amount=0.5, dirt="#120602", rough=0.55, gain=1.3)
    tongue = flesh("tongue", "#5E0A23", "#D03058", "#FF9DB0", 0.16, 1.2)

    def box(x0, y0, x1, y1, d0, d1, m, b=3):
        return prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], d0, d1, m, b)
    put("body", [box(CX - 116, 262 + i * 26, CX + 116, 286 + i * 26, -50, 66, plank) for i in range(5)])
    put("body", [box(x - 10, 256, x + 10, 396, -54, 72, au2, 3) for x in (CX - 104, CX, CX + 104)], [box(CX - 122, 254, CX + 122, 270, -54, 72, au2, 3), box(CX - 122, 384, CX + 122, 398, -54, 72, au2, 3)])
    put("body", [ellipsoid(x, y, 74, 4, 4, 3, 0, au, 14) for x in (CX - 104, CX, CX + 104) for y in (284, 306, 328, 350, 372)])
    put("body", [box(CX - 22, 292, CX + 22, 340, 70, 82, au, 4), ellipsoid(CX, 310, 83, 6, 6, 3, 0, black, 18), prism([(CX - 3, 312), (CX + 3, 312), (CX + 6, 328), (CX - 6, 328)], 82, 85, black, 0.6)])
    for k in (-1, 1):
        put("body", [blob([(CX + k * 78, 404, 40, 30, 15, 38), (CX + k * 84, 392, 10, 22, 18, 24)], tongue, voxel=2.2, smooth=6)], [tube([(CX + k * 78 + (i - 1) * 17, 402, 72), (CX + k * 78 + (i - 1) * 18, 414, 88)], [5, 0.4], bone, res=3) for i in range(3)])
    # Lòng rương tối, vàng ngập miệng, răng dưới và lưỡi thè
    put("body", [box(CX - 110, 214, CX + 110, 264, -46, 30, metal("dark", "#050106", 0.9), 2)], [ellipsoid(CX + random.uniform(-98, 98), 256 - random.uniform(0, 16), random.uniform(0, 52), 10, 3.4, 10, random.uniform(-30, 30), au, 18) for _ in range(60)])
    put("body", [tube([(CX + x, 262, 66), (CX + x * 1.01, 226 + abs(x) * 0.09, 74)], [9, 0.6], bone, res=4) for x in range(-100, 101, 25)])
    put("body", [tube([(CX + 6, 246, 20), (CX + 8, 254, 70), (CX + 26, 300, 96), (CX + 44, 344, 98), (CX + 34, 372, 104)], [24, 22, 18, 13, 5], tongue, seg=28, flat=0.5)])
    # Nắp rương là đầu
    lid = lambda u, v: (CX - 118 + v * 236, 196 - math.sin(u * math.pi) * 78, -46 + (1 - math.cos(u * math.pi)) / 2 * 114)
    put("head", [sheet(lid, 40, 30, plank, thick=9)], [sheet(lambda u, v, x=x: (x - 11 + v * 22, 196 - math.sin(u * math.pi) * 84, -50 + (1 - math.cos(u * math.pi)) / 2 * 122), 40, 6, au2, thick=5) for x in (CX - 104, CX, CX + 104)])
    put("head", [box(CX - 122, 188, CX + 122, 204, -50, 72, au2, 3)], [tube([(CX + x, 200, 66), (CX + x * 0.99, 240 - abs(x) * 0.08, 74)], [9.5, 0.6], bone, res=4) for x in range(-88, 89, 22)])
    for k in (-1, 1):
        put("head", [ellipsoid(CX + k * 50, 152, 62, 21, 19, 14, 0, glow(f"ey{k}", "#FFC21E", 1.7), 32), prism([(CX + k * 50 - 4, 138), (CX + k * 50 + 4, 138), (CX + k * 50 + 4, 166), (CX + k * 50 - 4, 166)], 75, 78, black, 1.6), tube([(CX + k * 22, 142, 70), (CX + k * 50, 128, 78), (CX + k * 78, 130, 64)], [4, 8, 4], tongue)])
    for k, arm, _ in sides:
        put(arm, [tube([(CX + k * 112, 312, 10), (CX + k * 158, 300, 30), (CX + k * 176, 250, 44), (CX + k * 158, 214, 52)], [18, 16, 13, 12], tongue, seg=24)], fist(CX + k * 156, 204, 54, k, tongue, 1.15), [tube([(CX + k * 156 - k * (8 - i * 6), 194 - i * 2, 66), (CX + k * 156 - k * (16 - i * 8), 176 - i * 3, 74)], [4, 0.4], bone, res=3) for i in range(3)])
    EYES = ("#FFC21E", 152, 50)

elif WHO == "ice":
    ice = Mat("ice")
    lw = ice.node("ShaderNodeLayerWeight")
    lw.inputs[0].default_value = 0.35
    n = ice.noise(1.6, 9)
    ice.set(Base_Color=ice.mix(n, "#0A3A5A", "#BFF2FF"), Roughness=ice.ramp(n, (0.35, 0.05), (0.7, 0.35)), Coat_Weight=1.0, Transmission_Weight=0.25, Emission_Color=ice.mix(lw.outputs["Facing"], "#5FD8FF", "#04486A"), Emission_Strength=0.38)
    ice.bump((n, 0.6, 5), (ice.noise(6), 0.3, 2))

    def shard(x, y, d, ang, ln, r):
        a = math.radians(ang)
        tip = (x + math.sin(a) * ln, y - math.cos(a) * ln, d + random.uniform(-8, 14))
        mid = tuple(p + (q - p) * 0.62 for p, q in zip((x, y, d), tip))
        o = tube([(x, y, d), mid, tip], [r * 0.9, r, 0.4], ice, seg=6, res=1)
        for p in o.data.polygons:
            p.use_smooth = False
        return o
    put("body", [blob([(CX, 236, 0, 84, 66, 54), (CX, 306, 4, 74, 58, 52), (CX - 52, 372, 14, 34, 48, 36), (CX + 52, 372, 14, 34, 48, 36), (CX - 58, 406, 40, 38, 15, 40), (CX + 58, 406, 40, 38, 15, 40)], ice, voxel=4.5, smooth=2, rough=9, freq=0.03)])
    put("body", [shard(CX + x, 220 + abs(x) * 0.5, -20, x * 0.7, 90 - abs(x) * 0.4, 16) for x in range(-84, 85, 24)], [shard(CX + x, 412, 30, x * 0.4, 46, 11) for x in range(-110, 111, 22)])
    # Một người phục vụ duy nhất bị đóng băng giữa ngực
    put("body", [prism([(CX - 30, 236), (CX + 30, 236), (CX + 34, 300), (CX - 34, 300)], 50, 62, black, 5), ring(CX, 268, 63, 20, 2.4, glow("spin", "#FFB454", 3), 20, 300), text("1", CX, 268, 64, 24, glow("one", "#FFFFFF", 2.6), 0.8, 0)])
    put("head", [blob([(CX, 124, 10, 44, 42, 40), (CX, 154, 24, 34, 18, 28)], ice, voxel=3, smooth=2, rough=6, freq=0.05)], eyes("#FF8A2C", 122, 17, 11, 4, 52, 0.6, 7), [tube([(CX + x, 160, 48), (CX + x, 174 - abs(x) * 0.2, 52)], [4, 0.4], ice, res=3, seg=6) for x in range(-20, 21, 10)])
    put("hat", [shard(CX + x, 96 + abs(x) * 0.3, 4, x * 0.9, 58 - abs(x) * 0.5, 12) for x in (-36, -22, -8, 8, 22, 36)])
    for k, arm, pad in sides:
        x = CX + k * 90
        put(arm, [blob([(x, 206, 4, 34, 36, 32), (x + k * 24, 258, 14, 25, 42, 26, k * -22), (x + k * 34, 312, 34, 38, 34, 36)], ice, voxel=3.6, smooth=2, rough=7, freq=0.04 + k * 0.002)], [shard(x + k * (20 + i * 14), 334, 52, 180 - k * (i - 1) * 16, 34, 9) for i in range(3)])
        put(pad, [shard(x + i * 13, 190, 10, i * 20 + k * 14, 60 - abs(i) * 10, 13) for i in (-2, -1, 0, 1, 2)])
    EYES = ("#FF8A2C", 121, 18)

elif WHO == "judge":
    c = cloth("robe", "#08060C", "#2A1C38", "#C9202E", 0.94, 0.975, "#B09AD0")
    put("body", [robe(c, 168, 66, 132, 0.64, 15)], [sheet(lambda u, v, k=k: (CX + k * (12 + u * 16), 186 + v * 74, 56 + v * 20), 6, 20, paper, thick=2) for k in (-1, 1)], [tube([(CX + k * 40, 180, 44), (CX + k * 26, 280, 88), (CX + k * 30, 404, 92)], 8, cloth("stole", "#6A0A16", "#C9202E", "#FFFFFF", 2, 2.1)) for k in (-1, 1)])
    fm = metal("mask", "#D8CDBE", 0.4)
    fm.set(Metallic=0.0, Subsurface_Weight=0.2)
    put("head", [bust_face(fm, 4.7, 13, 64, -2)], eyes("#FF5F6A", 123, 14, 8, 2.8, 66, 0.7, 6), [ring(CX - 14, 124, 74, 12, 1.8, au), ring(CX + 14, 124, 74, 12, 1.8, au), tube([(CX - 3, 122, 76), (CX + 3, 122, 76)], 1.6, au, res=2)])
    wig = Mat("wig")
    wn = wig.noise(9, 7)
    wig.set(Base_Color=wig.mix(wn, "#A8A096", "#FFFFFF"), Roughness=0.85)
    wig.bump((wn, 0.7, 3))
    put("hat", [ellipsoid(CX, 82, 6, 50, 30, 42, 0, wig, 40)], [ellipsoid(CX + k * (44 + (i % 2) * 7), 84 + i * 17, 20 - i * 2, 13, 10, 16, 0, wig, 24) for k in (-1, 1) for i in range(7)], [ellipsoid(CX + x, 72 + abs(x) * 0.3, 40, 9, 9, 9, 0, wig, 20) for x in range(-36, 37, 12)])
    a, h = sleeve(-1, c, fm, trim=None)
    x, y = h
    put("armL", a, [pole(x, y, 90, 60, wood, 6, 0, 58), tube([(x - 44, y - 104, 58), (x + 44, y - 104, 58)], 25, wood, seg=36, res=2), tube([(x - 47, y - 104, 58), (x - 36, y - 104, 58)], 28, au2, seg=36, res=1), tube([(x + 36, y - 104, 58), (x + 47, y - 104, 58)], 28, au2, seg=36, res=1)])
    a, h = sleeve(1, c, fm)
    x, y = h
    put("armR", a, [sheet(lambda u, v: (x - 42 + u * 86, y - 146 + v * 152 + math.sin(u * 4) * 3, 72 + math.sin(v * 6) * 5), 24, 40, paper, thick=1.4), tube([(x - 47, y - 146, 72), (x + 49, y - 146, 72)], 6.5, wood)])
    ink = metal("ink", "#241018", 0.8)
    for i, (w, m) in enumerate((("what?", ink), ("why?", ink), ("test?", glow("red", "#FF1F3A", 0.9)))):
        put("armR", [text(w, x + 1, y - 112 + i * 37, 82, 23, m, 0.8, 0)])
    for k, _, pad in sides:
        put(pad, [draped(lambda u, v, k=k: (CX + k * 74 + math.cos(u * 6.28) * 42 * math.sin(v * 1.6) + math.sin(u * 44) * 1.6 * v, 182 - math.cos(v * 1.6) * 26 + v * 10, 8 + math.sin(u * 6.28) * 38 * math.sin(v * 1.6)), 90, 24, cloth(f"ermine{k}", "#B8B0A4", "#FFFFFF", "#1A1010", 0.8, 0.86), 3)])
    EYES = ("#FF5F6A", 122, 15)

elif WHO == "scribe":
    c = cloth("robe", "#1A1208", "#6A5230", "#4A2A8E", 0.93, 0.97, "#FFE0A0")
    put("body", [robe(c, 168, 62, 116)], belt(258, 74, wood), [tube([(CX - 26 + i * 26, 262, 74), (CX - 26 + i * 26, 300, 82)], [9, 9], paper, seg=20, res=2) for i in range(3)])
    put("body", [sheet(lambda u, v: (CX - 34 + u * 68, 300 + v * 116, 92 + v * 26 + math.sin(v * 9) * 5), 20, 50, paper, thick=1.4)], [tube([(CX - 24, 314 + i * 13, 98 + i * 3 + math.sin((14 + i * 13) / 116 * 9) * 5), (CX + (10 + i * 7 % 16), 314 + i * 13, 98 + i * 3 + math.sin((14 + i * 13) / 116 * 9) * 5)], 1.5, metal("inkb", "#241018", 0.8), res=2, seg=8) for i in range(7)])
    put("head", hood(c, au2), eyes("#6FC8FF", 118, 15, 9, 3, 30, 0.2, 6), [tube([(CX + x, 148, 28), (CX + x * 1.2, 190 + 14 * math.cos(x * 0.1), 40), (CX + x * 0.7, 226 - abs(x) * 0.8, 46)], [6, 6, 0.6], cloth(f"beard{x}", "#8A8078", "#E8E0D8", "#FFFFFF", 2, 2.1), seg=12) for x in range(-24, 25, 6)])
    a, h = sleeve(-1, c, bone)
    x, y = h
    put("armL", a, [tube([(x + 8, y + 40, 62), (x - 4, y - 20, 60), (x - 22, y - 90, 58)], [1, 3, 2], bone)], [draped(lambda u, v: (x - 4 - u * 34 + (v - 0.5) * 44 * math.sin(min(1, u * 0.9 + 0.1) * 3) ** 0.6, y - 20 - u * 150 + (v - 0.5) * 16, 60 + math.sin(v * 3.1) * 5), 40, 14, cloth("quill", "#2A4A8E", "#9AD0FF", "#FFFFFF", 2, 2.1), 1.6)])
    a, h = sleeve(1, c, bone)
    x, y = h
    put("armR", a, [prism([(x - 46, y - 50), (x + 40, y - 50), (x + 40, y + 34), (x - 46, y + 34)], 58, 74, surface("cover", "velour_velvet", 1.6, "#4A2A8E", 0.95, bump=(0.4, 1), gain=2, rough=0.7), 4), prism([(x - 42, y - 46), (x + 44, y - 46), (x + 44, y + 30), (x - 42, y + 30)], 61, 71, paper, 1), text("COPY", x - 3, y - 8, 77, 24, glow("copy", "#FFE08A", 2), 1, 0.2), *[ellipsoid(x + sx, y + sy, 74, 7, 7, 4, 0, au2, 16) for sx in (-38, 32) for sy in (-42, 26)]])
    for k, _, pad in sides:
        put(pad, pauldron(k, leather, au2, 0, 31), [tube([(CX + k * (66 + i * 12), 176, 18), (CX + k * (68 + i * 14), 142 - i * 6, 20)], [7, 7], paper, seg=18, res=2) for i in range(3)])
    EYES = ("#6FC8FF", 117, 16)

elif WHO == "king":
    c = cloth("mantle", "#3A0610", "#B0182E", "#FFC857", 0.93, 0.975, "#FFA0B0")
    put("back", [draped(lambda u, v: (CX + (u - 0.5) * (140 + 200 * v), 176 + v * 236 + math.sin(u * 25) * 4 * v, -48 + math.sin(u * 21 + v * 2) * 9 * v), 200, 70, c, 4)])
    put("body", torso(royal := surface("royal", "metal_plate_02", 0.6, "#8E0F22", 0.97, metallic=0.35, bump=(0.35, 1.6), edge="#FFC48A", edge_amount=0.75, dirt="#120206", rough=0.26, gain=1.6), au), [ellipsoid(CX, 224, 62, 14, 14, 7, 0, glow("fake", "#2FFF8A", 1.8), 28), ring(CX, 224, 63, 16, 3, au), text("OK", CX, 224, 70, 14, metal("okk", "#04200E", 0.5), 0.6, 0)])
    fm = flesh("skin", "#4A2416", "#8A4E32", "#C98A62", 0.55, 0.8)
    beard = [cloth(f"beard{i}", a, b, "#FFFFFF", 2, 2.1) for i, (a, b) in enumerate((("#2A1008", "#7A3A16"), ("#3A180A", "#9A5220"), ("#20100A", "#5E2C12")))]
    put("head", [bust_face(fm, 4.7, 13, 70, -2)], eyes("#3CF2B0", 128, 14, 8, 2.8, 66, 0.6, 6))
    # Râu quai nón ba lớp từ mang tai xuống ngực, thêm ria vểnh và lông mày
    for layer, (n, y0, ln, d0, w) in enumerate(((15, 146, 58, 40, 45), (13, 152, 66, 52, 38), (11, 156, 58, 62, 29))):
        put("head", [tube([(CX + w * t, y0 - 22 * abs(t) ** 2, d0 - 30 * abs(t) ** 2), (CX + w * t * 1.16 + math.sin(i * 2.4) * 2, y0 + ln * 0.45 - 12 * t * t, d0 + 7 - 24 * t * t), (CX + w * t * 0.72 + math.sin(i * 1.7) * 4, y0 + ln * (1 - 0.5 * t * t), d0 + 2 - 18 * t * t)], [6.4, 7.6, 0.6], beard[(i + layer) % 3], seg=12) for i, t in enumerate((j / (n - 1) * 2 - 1) for j in range(n))])
    put("head", [tube([(CX + k * 2, 150, 72), (CX + k * 15, 153, 72), (CX + k * 29, 147, 64), (CX + k * 38, 134, 56)], [4.5, 6, 3.6, 0.5], beard[1], seg=12) for k in (-1, 1)], [tube([(CX + k * 6, 119, 66), (CX + k * 17, 113, 66), (CX + k * 28, 118, 58)], [2.6, 3.6, 0.8], beard[0], seg=10) for k in (-1, 1)])
    put("body", [ellipsoid(CX + k * 74, 196, 6, 25, 25, 24, 0, au2, 32) for k in (-1, 1)])
    # Vương miện tự cắt bằng giấy bìa, dán băng keo
    tape = metal("tape", "#C8D8E8", 0.2)
    put("hat", [sheet(lambda u, v: (CX + math.cos(u * 6.2832) * (43 + v * 6), 92 - v * (22 + 26 * abs(math.sin(u * 6.2832 * 3.5))), 6 + math.sin(u * 6.2832) * (39 + v * 6)), 140, 14, gold("card", "#D9A02A", "#FFE9A0", "#4A2A06", 0.5), thick=3), prism([(CX - 12, 70), (CX + 16, 64), (CX + 18, 76), (CX - 10, 82)], 47, 51, tape, 1), text("BOSS", CX, 82, 50, 13, metal("mk", "#7A0A16", 0.6), 0.6, 0)], [ellipsoid(CX + math.cos(a) * 49, 46, 6 + math.sin(a) * 45, 5, 5, 5, 0, gem(f"g{i}", ("#FF2F5A", "#2FFFA0", "#4A9AFF")[i % 3], 1.0), 16) for i, a in enumerate(k * 0.9 + 0.45 for k in range(7))])
    a, h = steel_arm(-1, royal, au)
    x, y = h
    put("armL", a, [pole(x, y, 170, 80, au2, 5, 0, 56), ellipsoid(x, y - 186, 56, 22, 22, 22, 0, glow("orb", "#2FFF8A", 1.5), 36), ring(x, y - 186, 56, 24, 3, au), ring(x, y - 186, 56, 24, 3, au, squash=0.3), tube([(x, y - 208, 56), (x, y - 230, 56)], [4, 1], au, res=2), tube([(x - 9, y - 220, 56), (x + 9, y - 220, 56)], 2.4, au, res=1)])
    a, h = steel_arm(1, royal, au, (44, 90))
    x, y = h
    # Tờ giấy đứng trước bàn tay, tay chỉ giữ mép dưới nên không ngón nào xuyên qua chữ
    put("armR", a, [prism([(x - 44, y - 104), (x + 44, y - 104), (x + 44, y - 6), (x - 44, y - 6)], 70, 77, paper, 3), text("role:", x, y - 80, 79, 21, metal("i1", "#241018", 0.8), 0.8, 0), text("king", x, y - 49, 79, 27, glow("i2", "#FF1F3A", 0.9), 0.9, 0), tube([(x - 30, y - 24, 79), (x + 28, y - 28, 79)], 1.9, metal("i3", "#241018", 0.8), res=2, seg=8)])
    for k, _, pad in sides:
        put(pad, pauldron(k, royal, au, 3, 40))
    EYES = ("#3CF2B0", 127, 15)

elif WHO == "lamp":
    c = cloth("coat", "#0A0E12", "#2A3A44", "#FFC857", 0.93, 0.97, "#A0C8D8")
    put("body", [robe(c, 168, 60, 112)], belt(262, 72, leather), [prism([(CX - 30, 196), (CX + 30, 196), (CX + 26, 244), (CX - 26, 244)], 56, 68, black, 3), text("TEST", CX, 220, 70, 17, glow("test", "#FFC857", 2), 0.6, 0)])
    put("head", [prism([(CX - 36, 40), (CX + 36, 40), (CX + 40, 176), (CX - 40, 176)], -26, 34, black, 9), prism([(CX - 29, 48), (CX + 29, 48), (CX + 32, 168), (CX - 32, 168)], 33, 38, rust, 4)])
    for i, (col, p) in enumerate((("#FF1F3A", 2.6), ("#FFB020", 0.25), ("#2FFF7A", 0.25))):
        y = 68 + i * 40
        put("head", [ellipsoid(CX, y, 38, 16, 16, 7, 0, glow(f"lens{i}", col, p), 36), ring(CX, y, 39, 17.5, 2.6, steel), sheet(lambda u, v, y=y: (CX + math.cos(math.pi + u * math.pi) * 20, y + math.sin(math.pi + u * math.pi) * 20, 38 + v * 20), 24, 4, black, thick=2.4)])
    put("head", eyes("#FFFFFF", 68, 7, 4, 1.8, 46, 0.6, 7), [tube([(CX - 12, 156, 42), (CX, 150, 44), (CX + 12, 156, 42)], 1.8, glow("mou", "#FF1F3A", 3), res=4)])
    put("hat", [sheet(lambda u, v: (CX + math.cos(u * 6.2832) * (16 + 10 * v), 24 + v * 18, 4 + math.sin(u * 6.2832) * (16 + 10 * v)), 40, 6, steel, thick=2), ellipsoid(CX, 22, 4, 15, 15, 15, 0, glow("siren", "#FF1F3A", 2.4), 32)])
    a, h = sleeve(-1, c, steel)
    x, y = h
    put("armL", a, [pole(x, y, 30, 40, wood, 5, 0, 58), ring(x, y - 78, 58, 44, 5, steel), prism([(x + math.cos(i / 8 * 6.2832 + 0.39) * 43, y - 78 + math.sin(i / 8 * 6.2832 + 0.39) * 43) for i in range(8)], 54, 62, metal("stop", "#B0101E", 0.35), 2), text("FAIL", x, y - 78, 64, 25, glow("fail", "#FFFFFF", 1.8), 0.8, 0)])
    a, h = sleeve(1, c, steel)
    x, y = h
    put("armR", a, [tube([(x, y - 10, 58), (x, y - 40, 58)], 6, steel, res=2), sheet(lambda u, v: (x + math.cos(u * 6.2832) * (8 + 26 * v ** 1.5), y - 40 - v * 52, 58 + math.sin(u * 6.2832) * (8 + 26 * v ** 1.5)), 50, 20, rust, thick=3), ellipsoid(x, y - 92, 58, 12, 7, 12, 0, glow("pass", "#2FFF7A", 1.4), 24)])
    for k, _, pad in sides:
        put(pad, pauldron(k, black, metal("haz", "#F0A012", 0.4), 0, 32))
    EYES = ("#FF6A7A", 68, 7)

elif WHO == "ghost":
    burn = cloth("shroud", "#1A0A24", "#5A3A7E", "#FF6A1A", 0.9, 1.0, "#FFB080")
    burn.b.inputs["Emission Color"].default_value = rgb("#FF4A0A")
    al = burn.node("ShaderNodeAttribute", attribute_name="along").outputs[2]
    fl = burn.math("MULTIPLY", burn.ramp(al, (0.72, 0.0), (1.0, 1.0)), burn.ramp(burn.noise(4, 8, 0.75), (0.48, 0.0), (0.62, 1.0)))
    burn.set(Emission_Strength=burn.math("MULTIPLY", fl, 6.0))
    put("back", [draped(lambda u, v: (CX + (u - 0.5) * (120 + 210 * v), 176 + v * (190 + 34 * math.sin(u * 27) + 14 * math.sin(u * 61)), -46 + math.sin(u * 17 + v * 4) * 14 * v), 220, 80, burn, 2.4)])
    put("body", [draped(lambda u, v: (CX + math.cos(u * 6.2832) * (60 + 46 * v - 60 * v ** 5) + math.sin(v * 6) * 9 * v, 168 + v * (226 + 18 * math.sin(u * 6.2832 * 9)), math.sin(u * 6.2832) * (38 + 24 * v - 34 * v ** 5) + math.sin(u * 60) * 1.4), 240, 100, burn, 3)])
    # Đồng hồ cát giữa ngực, cát gần hết
    sand = gold("sand", "#E8A33A", "#FFE3A0")
    put("body", [sheet(lambda u, v: (CX + math.cos(u * 6.2832) * (3 + 19 * abs(v * 2 - 1) ** 0.8), 206 + v * 72, 62 + math.sin(u * 6.2832) * (3 + 19 * abs(v * 2 - 1) ** 0.8)), 50, 40, gem("glass", "#BFE8FF", 0.12, 0.02)), ellipsoid(CX, 270, 64, 17, 8, 14, 0, sand, 24), tube([(CX, 240, 66), (CX, 266, 66)], 1.2, glow("grain", "#FFC857", 3), res=1), prism([(CX - 26, 198), (CX + 26, 198), (CX + 26, 207), (CX - 26, 207)], 44, 80, au2, 2), prism([(CX - 26, 277), (CX + 26, 277), (CX + 26, 286), (CX - 26, 286)], 44, 80, au2, 2)])
    put("head", hood(burn, metal("trimg", "#FF7A2A", 0.3)), [blob([(CX, 114, 12, 25, 27, 22), (CX, 138, 20, 17, 12, 15)], bone, voxel=1.6, smooth=6)], [ellipsoid(CX + k * 11, 114, 31, 8, 8.6, 6, 0, metal(f"soc{k}", "#030104", 0.9), 24) for k in (-1, 1)], [ellipsoid(CX + k * 11, 115, 36, 3.6, 3.6, 2, 0, glow(f"ge{k}", "#FF6A1A", 7), 16) for k in (-1, 1)], [prism([(CX - 3, 125), (CX + 3, 125), (CX, 131)], 32, 36, black, 0.4)], [tube([(CX + x, 137, 33), (CX + x, 145, 33)], 2.1, bone, res=1, seg=8) for x in (-9, -4.5, 0, 4.5, 9)])
    a, h = sleeve(-1, burn, bone)
    x, y = h
    put("armL", a, [prism([(x - 58, y - 78), (x + 34, y - 78), (x + 34, y - 18), (x - 58, y - 18)], 60, 66, burn, 3), text("token", x - 12, y - 58, 68, 17, glow("tk", "#FFD9A0", 1.6), 0.6, 0), text("exp: 0", x - 12, y - 34, 68, 15, glow("ex", "#FF3A1A", 2.6), 0.6, 0)])
    a, h = sleeve(1, burn, bone)
    x, y = h
    put("armR", a, [pole(x, y, 190, 90, wood, 5, 10, 56)], [tube([(x + 9, y - 186, 56), (x - 34, y - 206, 58), (x - 86, y - 182, 60), (x - 116, y - 132, 58)], [6, 13, 11, 0.6], steel, seg=20, flat=0.35)])
    for k, _, pad in sides:
        put(pad, pauldron(k, black, metal("trimp", "#FF7A2A", 0.3), 2, 30))
    EYES = ("#FF7A2A", 115, 11)

elif WHO == "tailor":
    c = cloth("suit", "#0A2018", "#1F6A50", "#FF7BD5", 0.93, 0.97, "#A0FFD8")
    ruler = metal("tape", "#FFD23A", 0.4)
    ruler.set(Metallic=0.0)
    inkm = metal("tick", "#1A1008", 0.6)
    put("body", [robe(c, 168, 58, 108)], belt(250, 68, leather), [tube([(CX - 20, 196, 54), (CX - 6, 250, 70)], 2, au), *[ellipsoid(CX + 10, 206 + i * 22, 62 + i * 5, 4.4, 4.4, 3, 0, au, 16) for i in range(4)]])
    # Thước dây quấn người, vạch giãn rộng dần: cây thước đã bị nới
    band = lambda u, v: (CX + math.cos(u * 6.2832 * 1.4 + 0.6) * (76 + 34 * u), 196 + u * 190 + v * 17, math.sin(u * 6.2832 * 1.4 + 0.6) * (54 + 22 * u) + 4)
    put("body", [sheet(band, 160, 4, ruler, thick=1.6)], [tube([band(u, 0.05), band(u, 0.55 if i % 3 else 0.95)], 1.2, inkm, res=1, seg=6) for i, u in enumerate((k / 46) ** 1.5 for k in range(46)) if band(u, 0)[2] > 0])
    fm = metal("mask", "#E8D8C8", 0.4)
    fm.set(Metallic=0.0, Subsurface_Weight=0.25)
    put("head", [bust_face(fm, 4.7, 13, 64, -2)], eyes("#FF7BD5", 123, 14, 8, 2.8, 66, 0.6, 6), [ring(CX + 14, 124, 74, 12, 2, au), tube([(CX + 26, 124, 72), (CX + 40, 150, 40)], 1.2, au, res=3), tube([(CX - 26, 148, 78), (CX, 145, 86), (CX + 26, 148, 78)], [0.6, 4, 0.6], inkm)])
    put("hat", [sheet(lambda u, v: (CX + 6 + math.cos(u * 6.2832) * (32 - 3 * v), 78 - v * 62, 2 + math.sin(u * 6.2832) * (32 - 3 * v)), 50, 14, c, thick=3), ellipsoid(CX + 6, 16, 2, 29, 5, 29, 0, c), sheet(lambda u, v: (CX + 4 + math.cos(u * 6.2832) * (30 + 26 * v), 80 + math.cos(u * 12.566) * 3 * v, 2 + math.sin(u * 6.2832) * (30 + 26 * v)), 60, 8, c, thick=3), sheet(lambda u, v: (CX + 6 + math.cos(u * 6.2832) * 33.5, 76 - v * 12, 2 + math.sin(u * 6.2832) * 33.5), 50, 3, ruler, thick=2)], [tube([(CX + 30 + i * 6, 70, 26 - i * 4), (CX + 38 + i * 9, 44 - i * 5, 28 - i * 4)], [1.2, 0.8], steel, res=1, seg=8) for i in range(3)])
    a, h = sleeve(-1, c, fm)
    x, y = h
    for k in (-1, 1):
        put("armL", [tube([(x + k * 4, y - 30, 58 + k * 3), (x - k * 16, y - 90, 58 + k * 3), (x - k * 34, y - 176, 58 + k * 3)], [5, 9, 0.6], steel, flat=0.4), ring(x + k * 13, y - 4, 60 + k * 3, 14, 4.4, rust)])
    put("armL", a, [ellipsoid(x - 2, y - 58, 64, 5, 5, 5, 0, au, 16)])
    a, h = sleeve(1, c, fm)
    x, y = h
    put("armR", a, [sheet(lambda u, v: (x - 12 + v * 24, y - 150 + u * 190, 62), 60, 3, ruler, thick=3)], [tube([(x - 12, y - 146 + 186 * (i / 20) ** 1.35, 65), (x - (0 if i % 5 else -8), y - 146 + 186 * (i / 20) ** 1.35, 65)], 1.3, inkm, res=1, seg=6) for i in range(20)])
    for k, _, pad in sides:
        put(pad, pauldron(k, leather, au2, 0, 30), [ellipsoid(CX + k * 78, 160, 14, 15, 12, 15, 0, cloth(f"pin{k}", "#6A0A3A", "#E0408A", "#FFFFFF", 2, 2.1), 24)], [tube([(CX + k * 78 + math.cos(a) * 8, 152, 14 + math.sin(a) * 8), (CX + k * 78 + math.cos(a) * 18, 132, 14 + math.sin(a) * 18)], [0.9, 0.7], steel, res=1, seg=6) for a in (0.4, 1.6, 2.8, 4.2, 5.4)])
    EYES = ("#FF7BD5", 122, 15)

elif WHO == "bat":
    fur = flesh("fur", "#140A1E", "#4A2A5E", "#9A6AB0", 0.5, 1.4)
    skin = flesh("wing", "#2A0618", "#8A1F4A", "#E86A8A", 0.3, 0.7)
    for k in (-1, 1):
        tips = [(CX + k * 150, 40), (CX + k * 262, 96), (CX + k * 268, 208), (CX + k * 206, 300), (CX + k * 118, 338)]
        root = (CX + k * 46, 206)
        for a, b in zip(tips, tips[1:]):
            put("back", [sheet(lambda u, v, a=a, b=b: (root[0] + ((a[0] + (b[0] - a[0]) * v) - root[0]) * u * (1 - 0.2 * math.sin(v * math.pi)), root[1] + ((a[1] + (b[1] - a[1]) * v) - root[1]) * u * (1 - 0.2 * math.sin(v * math.pi)), -40 + math.sin(v * math.pi) * 14 * u), 24, 24, skin, thick=2)])
        put("back", [tube([(*root, -36), ((root[0] + x) / 2 + k * 6, (root[1] + y) / 2 - 16, -26), (x, y, -38)], [8, 6, 1], fur, seg=14) for x, y in tips], [tube([(x, y, -36), (x + k * 8, y + 16, -30)], [3.4, 0.3], bone, res=3) for x, y in tips])
    put("body", [blob([(CX, 236, 4, 66, 62, 50), (CX, 306, 0, 54, 60, 44), (CX - 34, 368, 10, 22, 34, 24), (CX + 34, 368, 10, 22, 34, 24)], fur, voxel=3, smooth=5, rough=6, freq=0.09)])
    put("body", [tube([(CX + k * 34 + (i - 1) * 14, 396, 24), (CX + k * 34 + (i - 1) * 17, 410, 44), (CX + k * 34 + (i - 1) * 18, 420, 42)], [7, 5, 0.6], bone, res=4) for k in (-1, 1) for i in range(3)])
    # Cổ lông nối đầu vào thân, bờm tua tủa phủ chỗ nối
    put("body", [blob([(CX, 176, 4, 40, 34, 34), (CX, 200, 8, 54, 26, 42)], fur, voxel=2.6, smooth=4, rough=4, freq=0.09)])
    put("body", [tube([(CX + math.cos(a) * 34, 172 + (i % 3) * 6, 8 + math.sin(a) * 32), (CX + math.cos(a) * (50 + i % 2 * 8), 196 + (i % 3) * 8, 10 + math.sin(a) * (46 + i % 2 * 6)), (CX + math.cos(a) * (56 + i % 2 * 10), 216 + (i % 4) * 7, 8 + math.sin(a) * 50)], [9, 6, 0.5], fur, seg=10, res=4) for i, a in enumerate(k * 0.262 for k in range(24))])
    # Đàn dơi con: mỗi con một số, bay chưa theo hàng nào
    for j, (x, y, sc, ro, t) in enumerate(((118, 26, 1.0, -12, "3"), (366, 14, 0.86, 14, "1"), (250, -8, 0.7, 4, "2"))):
        put("hat", [ellipsoid(x, y, 20, 13 * sc, 12 * sc, 11 * sc, 0, fur, 20)], [ellipsoid(x + k * 5 * sc, y - 3 * sc, 30 * sc + 1, 2.4 * sc, 2.8 * sc, 2, 0, glow(f"be{j}{k}", "#FF4FA8", 6), 12) for k in (-1, 1)], [tube([(x + k * 6 * sc, y - 9 * sc, 20), (x + k * 9 * sc, y - 21 * sc, 18)], [4 * sc, 0.4], skin, seg=8, res=3) for k in (-1, 1)])
        put("hat", [sheet(lambda u, v, x=x, y=y, sc=sc, k=k, ro=ro: (x + k * (9 + u * 34) * sc, y + (-12 * math.sin(u * 2.7) + (v - 0.3) * 24 * (1 - u * 0.75) + abs(math.sin(u * 9.4)) * 5 * v + k * u * ro * 0.5) * sc, 16 - u * 6), 20, 8, skin, thick=1.4) for k in (-1, 1)], [text(t, x, y + 5 * sc, 33 * sc, 15 * sc, glow(f"bn{t}", "#FFC857", 2), 0.8, 0)])
    # Số áo lộn xộn trên ngực: chưa ai xếp hàng
    put("body", [text(t, CX + x, 226 + y, 60 - abs(x) * 0.3, 27, glow(f"no{t}", "#FFC857", 1.8), 1, 0, rot=ro) for t, x, y, ro in (("7", -26, 0, -14), ("2", 4, 12, 8), ("9", 30, -4, 20))])
    put("head", [blob([(CX, 122, 8, 45, 41, 38), (CX, 140, 32, 24, 17, 20)], fur, voxel=2.4, smooth=5, rough=3, freq=0.09), ellipsoid(CX, 130, 54, 9, 7, 7, 0, skin, 20)], eyes("#FF4FA8", 114, 19, 10, 4.4, 44, 0.6, 7), [tube([(CX + k * 9, 148, 48), (CX + k * 9.6, 170, 52)], [4.4, 0.4], bone, res=3) for k in (-1, 1)], [tube([(CX + x, 149, 48), (CX + x, 157, 50)], [2.4, 0.4], bone, res=2) for x in (-3, 3, -17, 17)])
    for k in (-1, 1):
        put("head", [sheet(lambda u, v, k=k: (CX + k * (24 + u * 24 + (v - 0.5) * 34 * math.sin(min(1, u * 0.9 + 0.1) * 3.0)), 92 - u * 74 + abs(v - 0.5) * 8, 4 + math.cos((v - 0.5) * 3) * 10), 24, 16, skin, thick=5)])
    for k, arm, _ in sides:
        put(arm, [tube([(CX + k * 58, 206, 14), (CX + k * 108, 246, 28), (CX + k * 118, 290, 46)], [18, 14, 11], fur, seg=22)], [tube([(CX + k * 118 + (i - 1.5) * 9, 296, 48), (CX + k * 120 + (i - 1.5) * 15, 322, 58), (CX + k * 116 + (i - 1.5) * 15, 338, 52)], [6, 4.4, 0.4], bone, res=4) for i in range(4)])
    EYES = ("#FF4FA8", 112, 20)

elif WHO == "octopus":
    skin = flesh("skin", "#12062E", "#4A1F8E", "#B07AF0", 0.18, 0.8)
    pale = flesh("pale", "#7A2A3A", "#E88A6A", "#FFE0C0", 0.25, 1.6)

    def tentacle(pts, r0=26, tag=None):
        """Xúc tu thuôn dần, một hàng giác hút; đầu xúc tu quấn một kết nối đang mượn."""
        n = len(pts)
        o = [tube(pts, [r0 * (1 - i / (n - 1)) ** 0.8 + 2.4 for i in range(n)], skin, seg=26, res=12)]
        for i in range((n - 1) * 5):
            t = i / 5
            a = int(t)
            q = t - a
            p = [pts[a][j] + (pts[a + 1][j] - pts[a][j]) * q for j in range(3)]
            r = r0 * (1 - t / (n - 1)) ** 0.8 + 2.4
            if r > 5:
                o.append(ellipsoid(p[0] + (-1) ** i * r * 0.32, p[1] + r * 0.1, p[2] + r * 0.86, r * 0.27, r * 0.27, r * 0.2, 0, pale, 14))
        if tag:
            x, y, d = pts[-2]
            o += [ellipsoid(x, y, d + 8, 17, 17, 15, 0, black, 28), ring(x, y, d + 16, 16, 2.4, au2), text(tag, x, y, d + 24, 15, glow(f"t{tag}", "#5CFFE4", 2.6), 0.8, 0)]
        return o
    for i, k in enumerate((-1, 1, -1, 1)):
        w = 1 if i < 2 else 1.5
        put("back", tentacle([(CX + k * 40, 290, -40), (CX + k * 90 * w, 250, -46), (CX + k * 128 * w, 190 - i * 8, -50), (CX + k * 118 * w, 110 - i * 14, -48), (CX + k * 84 * w, 78 - i * 6, -44), (CX + k * 76 * w, 104 - i * 6, -40)], 30, str(i + 1)))
    put("body", [blob([(CX, 330, 0, 96, 66, 60), (CX, 376, 10, 120, 40, 66)], skin, voxel=4, smooth=6, rough=5, freq=0.04)])
    for i, x in enumerate((-96, -34, 34, 96)):
        put("body", tentacle([(CX + x * 0.5, 340, 40), (CX + x * 0.9, 384, 66), (CX + x * 1.35, 408, 78), (CX + x * 1.7, 398, 84), (CX + x * 1.75, 374, 84)], 27, None))
    put("head", [blob([(CX, 150, -6, 86, 98, 70), (CX, 90, -20, 66, 66, 56), (CX, 232, 6, 78, 46, 60), (CX - 38, 196, 40, 26, 22, 24), (CX + 38, 196, 40, 26, 22, 24)], skin, voxel=3.4, smooth=10, rough=3, freq=0.05)])
    for k in (-1, 1):
        put("head", [ellipsoid(CX + k * 38, 194, 56, 18, 15, 12, k * -10, glow(f"ball{k}", "#FFB020", 1.6), 32), prism([(CX + k * 38 - 13, 190), (CX + k * 38 + 13, 190), (CX + k * 38 + 13, 197), (CX + k * 38 - 13, 197)], 67, 70, metal("pup", "#050208", 0.2), 2)])
        put("head", [tube([(CX + k * 10, 184, 62), (CX + k * 34, 172, 72), (CX + k * 62, 178, 58)], [5, 8, 3], skin)])
    put("head", [tube([(CX, 226, 62), (CX, 242, 78), (CX - 2, 256, 76)], [15, 11, 0.6], bone, seg=24), tube([(CX, 262, 56), (CX, 254, 72)], [11, 1], bone)])
    put("hat", [tube([(CX - 62, 104, 46), (CX - 30, 92, 62), (CX + 30, 92, 62), (CX + 62, 104, 46)], 7, au2), prism([(CX - 44, 60), (CX + 44, 60), (CX + 40, 96), (CX - 40, 96)], 56, 66, black, 4), text("10/10", CX, 78, 68, 26, glow("full", "#FF2F4E", 2.4), 1, 0)])
    put("armL", tentacle([(CX - 74, 262, 30), (CX - 130, 270, 50), (CX - 176, 222, 60), (CX - 186, 160, 62), (CX - 150, 134, 64), (CX - 130, 160, 64)], 28, "9"))
    put("armR", tentacle([(CX + 74, 262, 30), (CX + 130, 280, 50), (CX + 182, 250, 60), (CX + 200, 190, 62), (CX + 168, 158, 64), (CX + 146, 182, 64)], 28, "10"))
    EYES = ("#FFB020", 194, 38)

else:  # echo
    c = cloth("shroud", "#0E0A2A", "#3E358A", "#7FFFD8", 0.95, 0.97, "#B0A8FF")
    ringm = [glow(f"wave{i}", col, p) for i, (col, p) in enumerate((("#3CF2B0", 2.6), ("#7A8BFF", 1.8), ("#B07AFF", 1.2)))]
    put("back", [ring(CX, 190, -80 - i * 10, 104 + i * 42, 2.6 - i * 0.5, ringm[i], n=140) for i in range(3)], [ring(CX, 190, -84 - i * 10, 112 + i * 42, 5 - i, au2, n=140) for i in range(3)])
    put("body", [robe(c, 168, 56, 118, 0.6, 15)])
    put("body", [ring(CX, 280, 60 + i * 4, 34 - i * 11, 2.4, ringm[i]) for i in range(3)], [text("txn", CX, 280, 74, 15, glow("txn", "#E8FFF8", 2.4), 0.8, 0)], belt(232, 66, au2))
    # Đầu là quả chuông đồng, bên trong có mắt
    bell = gold("bronze", "#9A5A22", "#F0C070", "#1E0A04", 0.3)
    prof = [(0.0, 8), (0.1, 24), (0.3, 34), (0.6, 40), (0.85, 48), (1.0, 60)]

    def bw(v):
        for (a, r), (b, q) in zip(prof, prof[1:]):
            if v <= b:
                t = (v - a) / (b - a)
                return r + (q - r) * t * t * (3 - 2 * t)
        return 60
    put("head", [sheet(lambda u, v: (CX + math.cos(u * 6.2832) * bw(v), 62 + v * 98, 6 + math.sin(u * 6.2832) * bw(v) * 0.86), 100, 50, bell, thick=4)])
    put("head", [sheet(lambda u, v, y=y, r=r: (CX + math.cos(u * 6.2832) * (r + 2.4 * math.cos(v * 6.28)), y + 2.4 * math.sin(v * 6.28), 6 + math.sin(u * 6.2832) * (r * 0.86 + 2.4 * math.cos(v * 6.28))), 90, 10, au) for y, r in ((88, 34), (142, 47.5), (160, 61))])
    put("head", [prism([(CX - 30, 106), (CX + 30, 106), (CX + 34, 134), (CX - 34, 134)], 34, 44, metal("dark", "#040208", 0.8), 3)], eyes("#5CFFD0", 120, 16, 11, 4, 45, 0.4, 7), [ellipsoid(CX, 172, 8, 11, 14, 11, 0, au), ring(CX, 52, 6, 10, 4, au)])
    put("hat", [ring(CX, 40, 6, 14, 2.4, ringm[0], squash=0.4), ring(CX, 28, 6, 22, 1.8, ringm[1], squash=0.4), ring(CX, 14, 6, 30, 1.4, ringm[2], squash=0.4)])
    a, h = sleeve(-1, c, bone)
    x, y = h
    put("armL", a, [pole(x, y, 92, 78, wood, 5.4, 0, 58), blob([(x, y - 106, 58, 26, 20, 20), (x - 20, y - 106, 58, 12, 16, 16), (x + 20, y - 106, 58, 12, 16, 16)], leather, voxel=1.8, smooth=6), ring(x - 22, y - 106, 58, 3, 14, au2, squash=1.0) if False else ellipsoid(x, y - 86, 58, 8, 5, 8, 0, au2, 20)])
    a, h = sleeve(1, c, bone)
    x, y = h
    put("armR", a, [prism([(x + math.cos(i / 48 * 6.2832) * 48, y + 26 + math.sin(i / 48 * 6.2832) * 48) for i in range(48)], 56, 63, bell, 3), ring(x, y + 26, 63, 47, 4, au), ring(x, y + 26, 64, 30, 1.6, au), ellipsoid(x, y + 26, 62, 13, 13, 6, 0, au, 28), text("x1", x, y + 26, 69, 14, metal("x1", "#3A1A06", 0.5), 0.8, 0)])
    for k, _, pad in sides:
        put(pad, pauldron(k, bell, au, 0, 32))
    EYES = ("#5CFFD0", 120, 16)

lap("dựng xong")
BOX = {"back": (-10, -30, 500, 460), "body": (0, 120, 480, 312), "head": (130, 10, 220, 260), "hat": (130, -40, 230, 160), "armL": (-60, -50, 280, 460), "armR": (260, -50, 280, 470), "padL": (90, 110, 160, 130), "padR": (230, 110, 160, 130)}
PIV = {"back": (240, 200), "body": (240, 418), "head": (240, 172), "hat": (240, 172), "armL": (164, 194), "armR": (316, 194), "padL": (170, 190), "padR": (310, 190)}
if WHO == "octopus":
    PIV |= {"head": (240, 270), "hat": (240, 270), "armL": (166, 262), "armR": (314, 262), "back": (240, 290)}
if WHO == "mimic":
    BOX |= {"body": (90, 180, 300, 250), "head": (90, 80, 300, 180), "armL": (20, 140, 150, 220), "armR": (310, 140, 150, 220)}
    PIV |= {"head": (240, 200), "armL": (134, 312), "armR": (346, 312)}
if WHO == "bat":
    BOX |= {"back": (-70, -10, 620, 400), "hat": (60, -50, 370, 120)}
if not DRAFT and EYES:
    OUT.mkdir(parents=True, exist_ok=True)
if DRAFT:
    draft((-60, -60, 600, 500), 1.6, name=WHO)
else:
    export(WHO, {k: (v, BOX[k], PIV[k]) for k, v in parts.items() if v}, only=ARGS[1:], behind={"hat": parts["head"]})
lap("xong")
