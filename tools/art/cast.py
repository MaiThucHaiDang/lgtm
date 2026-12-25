"""Người chơi và lính lác. Người chơi đứng ở (0, 0), cao khoảng 130; lính có tâm ở (0, 0)."""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403

random.seed(5)
scene(samples=128, env=0.55, tint="#DCE6FF", look="AgX - High Contrast")
area(170, -260, 420, (0, -60, 0), 90, 34, "#FFF4E6")
area(-230, -120, -160, (0, -60, 0), 140, 60, "#2FF5C0")
area(230, -60, -160, (0, -60, 0), 140, 50, "#A88BFF")


au = gold()
steel = metal("steel", "#5F7A86", 0.3)
wood = metal("wood", "#5A2C12", 0.45)
wood.set(Metallic=0.0, Coat_Weight=0.4)
mint = glow("mint", "#14F0A0", 4.5)
robe = cloth("robe", "#04292C", "#0E6A62", "#E8B45A", 0.925, 0.965)
cape = cloth("cape", "#063A3A", "#17897A", "#E8B45A", 0.86, 0.93)


def body(u, v):
    a = u * 2 * math.pi
    r = 13 + 21 * v ** 0.75 + 6 * v ** 5
    fold = (math.sin(a * 9 + 0.6) * 1.0 + math.sin(a * 5 + 2.1 + v) * 1.3 + math.sin(a * 14 + v * 2) * 0.5) * (0.25 + v * 1.7)
    r += fold
    return math.cos(a) * r - 3 - v * 3, -99 + v * 102 + math.sin(a * 5) * 1.6 * v, math.sin(a) * r * 0.85


def mantle(u, v):
    a = u * 2 * math.pi
    r = 9 + 17 * math.sin(v * 1.5) + (math.sin(a * 7) * 0.9 + math.sin(a * 11 + 1) * 0.5) * v
    return math.cos(a) * r * 1.08 - 1, -102 + v * 36 + math.sin(a * 7) * 1.4 * v - math.cos(a) * 2, math.sin(a) * r


cloak = [draped(body, 200, 90, robe), draped(mantle, 160, 50, cape)]
cloak += [ellipsoid(9, -92, 17, 4.4, 4.4, 3, 0, au, 24), ellipsoid(9, -92, 20, 2.2, 2.2, 1.6, 0, mint, 16)]
cloak += [ellipsoid(x, 4, 12, 9, 5, 14, 0, wood, 24) for x in (-8, 14)]

# Mũ trùm: mặt cầu mở về phía trước bên phải, bên trong tối om với hai mắt sáng.
from mathutils import Matrix  # noqa: E402

look = Vector((0.80, 0.60, -0.08)).normalized()  # x, chiều sâu, y
side = Vector((-look.y, look.x, 0)).normalized()
down = look.cross(side)
if down.z < 0:
    down = -down


def cowl(u, v):
    a = u * 2 * math.pi
    t = 0.02 + v * 1.0
    ang = t * math.pi * 0.70
    rx, r = 21.5, 19.5
    flare = 1 + 0.16 * max(0, v - 0.84) / 0.16
    tip = math.exp(-((v / 0.22) ** 2)) * 13
    wr = math.sin(a * 6 + v * 3) * 0.6 * v
    p = -look * (math.cos(ang) * rx + tip) + (side * math.cos(a) + down * math.sin(a) * 1.12) * (math.sin(ang) * r * flare + wr)
    drop = tip * 0.2 + max(0, math.sin(a)) * v * 4
    return p.x, -113 + p.z + drop, p.y


hood = [draped(cowl, 120, 70, cape, 2.2)]
rim = [cowl(u / 60, 1.0) for u in range(61)]
hood += [tube(rim, 1.5, au, seg=10, res=2)]
face = Vector((0, 0, 0)) + look * 4
hood += [ellipsoid(face.x, -112, face.y, 15, 16, 15, 0, metal("void", "#010305", 0.9), 32)]
for k in (-1, 1):
    e = look * 18.4 + side * k * 6.0
    hood.append(ellipsoid(e.x, -113, e.y, 2.9, 1.7, 2.9, k * 10, glow("eye", "#5CFFC8", 7), 20))
hood += [draped(lambda u, v: (math.cos(u * 6.2832) * (10 + 6 * v), -97 + v * 9 + math.sin(u * 6.2832 * 3), math.sin(u * 6.2832) * (10 + 6 * v)), 60, 12, cape)]

silk = cloth("silk", "#B23A08", "#FF8A1E", "#FFE2A0", 2.0, 2.1, "#FFD08A")


def ribbon(x0, y0, x1, y1, w0, w1, wave, ph, d):
    def fn(u, v):
        x = x0 + (x1 - x0) * u
        y = y0 + (y1 - y0) * u + math.sin(u * 7 + ph) * wave * u
        w = w0 + (w1 - w0) * u
        return x + math.sin(v * 3) * 2 * u, y + (v - 0.5) * w * (0.75 + 0.25 * math.cos(u * 9 + ph)), d + math.sin(u * 8 + ph + v * 1.4) * 7 * u + math.sin(v * 9) * 0.8
    return draped(fn, 80, 22, silk, 1.0)


scarf = [ribbon(2, -86, -66, -78, 9, 15, 6, 0.4, 2), ribbon(0, -83, -52, -62, 8, 12, 5, 2.4, 10)]
scarf += [tube([(-14, -86, 6), (-4, -80, 17), (9, -82, 18), (17, -88, 10)], [5, 6, 6, 4.6], silk)]

# Con dấu LGTM to như búa chiến, tay áo thò ra nắm cán.
stamp = [draped(lambda u, v: (-12 + v * 30, -5 + v * 13 + math.sin(u * 6.2832) * (7.5 + v * 3.4) + 0.5 * math.sin(u * 30), math.cos(u * 6.2832) * (7.5 + v * 3.4) + 4), 70, 30, cape)]
stamp += [ellipsoid(24, 9, 6, 8, 7, 8, 0, steel, 24), *[tube([(22 + i * 0.4, 2 + i * 4, 11), (29, 1.4 + i * 4, 15), (36, 3 + i * 4, 12)], 2.6, steel, seg=12) for i in range(4)]]
LX, LY = 34, 6
stamp += [tube([(LX, LY - 37, 6), (LX, LY - 33, 6), (LX, LY - 28, 6), (LX, LY - 14, 6), (LX, LY + 8, 6), (LX, LY + 14, 6)], [6, 9.5, 6, 5, 5.4, 11], wood, seg=28)]
stamp += [sheet(lambda u, v, y=y, r=r: (LX + math.cos(u * 6.2832) * (r + 1.4 * math.cos(v * 6.2832)), LY + y + 1.4 * math.sin(v * 6.2832), 6 + math.sin(u * 6.2832) * (r + 1.4 * math.cos(v * 6.2832))), 40, 10, au) for y, r in ((-26, 6.4), (-16, 5.4), (4, 5.8), (12, 9.4))]
stamp += [prism([(LX - 25, LY + 14), (LX + 25, LY + 14), (LX + 28, LY + 31), (LX - 28, LY + 31)], -10, 22, steel, 3, 4), prism([(LX - 28.5, LY + 26), (LX + 28.5, LY + 26), (LX + 28.5, LY + 30), (LX - 28.5, LY + 30)], -11, 23.5, au, 1)]
stamp += [prism([(LX - 26, LY + 31), (LX + 26, LY + 31), (LX + 25, LY + 34.5), (LX - 25, LY + 34.5)], -8, 20, mint, 0.6), text("LGTM", LX, LY + 20.5, 22.4, 12.5, mint, 0.5, 0.0)]

# ── Lính lác ─────────────────────────────────────────────────────────
rock = surface("rock", "rock_boulder_cracked", 0.9, "#8B6FC8", 0.75, bump=(0.9, 2.5), edge="#F0D8FF", edge_amount=0.6, gain=1.3, rough=0.6)
hide = Mat("hide")
hn = hide.noise(7, 8)
hide.set(Base_Color=hide.mix(hn, "#3A0F5A", "#B03A9A"), Roughness=0.45, Subsurface_Weight=0.4, Subsurface_Radius=(0.1, 0.03, 0.06), Coat_Weight=0.3)
hide.bump((hn, 0.4, 2))


def bat_wing(k, mat, bone, pts):
    """Màng da căng giữa các ngón xương. `pts` là đầu ngón, vẽ cho cánh trái."""
    root = (-8, -2)
    out = []
    for a, b in zip(pts, pts[1:]):
        def fn(u, v, a=a, b=b):
            sag = 1 - 0.24 * math.sin(v * math.pi)
            tx, ty = a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v
            return k * -(root[0] + (tx - root[0]) * u * sag), root[1] + (ty - root[1]) * u * sag, -8 + math.sin(v * math.pi) * 6 * u
        out.append(sheet(fn, 16, 16, mat, thick=1))
    for x, y in pts:
        out.append(tube([(k * 8, -2, -6), (k * -(x * 0.5 - 4), y * 0.5 - 5, -2), (k * -x, y, -7)], [3.4, 2.6, 0.7], bone, seg=12))
    return out


claw = metal("claw", "#E8C9A0", 0.3)
castle_body = [
    blob([(0, 12, 0, 18, 18, 17), (0, -10, 2, 22, 16, 18), (-9, -17, 13, 11, 4.5, 7, 18), (9, -17, 13, 11, 4.5, 7, -18), (0, 0, 15, 12, 7, 9), (-19, 8, 6, 6, 10, 7, 24), (19, 8, 6, 6, 10, 7, -24), (-14, 17, 13, 5, 5, 6), (14, 17, 13, 5, 5, 6)], rock, voxel=1.0, smooth=8, rough=1.0),
    *[tube([(k * 14, -22, 0), (k * 22, -33, 2), (k * 18, -44, 6)], [6, 4, 0.4], claw) for k in (-1, 1)],
    *[tube([(k * 5, 4, 21), (k * 5.6, 12, 22)], [2.6, 0.3], claw, res=3) for k in (-1, 1)],
    *[tube([(k * 9, 24, 8), (k * 11, 33, 12), (k * 10, 38, 18)], [5, 4, 0.6], rock) for k in (-1, 1)],
    tube([(-5, 0, 23), (0, 2.6, 24.5), (5, 0, 23)], 1.0, metal("mouth", "#12061C", 0.6), seg=8),
]
castle_eye = [prism([(k * 15, -13), (k * 5, -7), (k * 13, -5)], 17, 22, glow(f"ce{k}", "#FFC21E", 5), 0.8) for k in (-1, 1)]

rusty = surface("rusty", "rusty_painted_metal", 1.1, "#FF7A24", 0.85, metallic=0.5, bump=(0.5, 1.6), edge="#FFE0B8", edge_amount=0.8, gain=1.5, rough=0.36)
iron = surface("iron", "metal_plate_02", 1.0, "#9A9AA8", 0.5, metallic=0.9, bump=(0.4, 1.2), edge="#FFFFFF", edge_amount=0.7, rough=0.34)
cy = glow("cy", "#12B8FF", 4)


def gear(r0, r1, n, d0, d1, mat):
    pts = []
    for i in range(n):
        for f, r in ((0.0, r0), (0.2, r0), (0.3, r1), (0.7, r1), (0.8, r0)):
            a = (i + f) / n * 2 * math.pi
            pts.append((math.cos(a) * r, math.sin(a) * r))
    return prism(pts, d0, d1, mat, 0.8, 2)


reactor_body = [gear(26, 33, 12, -8, 4, iron), ellipsoid(0, 0, 0, 25, 25, 22, 0, rusty, 48), ring(0, 0, 15, 17, 3.2, iron), ellipsoid(0, 0, 12, 14, 14, 9, 0, metal("lens", "#020810", 0.08), 40)]
reactor_body += [prism([(math.cos(i * 1.047 + k * 1.047) * 2.2 + math.cos(a) * 21.5, math.sin(i * 1.047 + k * 1.047) * 2.2 + math.sin(a) * 21.5) for k in range(6)], 9, 15, iron, 0.4, 1) for i, a in enumerate([j * math.pi / 4 + 0.4 for j in range(8)])]
reactor_body += [tube([(k * 9, -22, 0), (k * 13, -36, 2)], [2.6, 1.8], iron, res=4) for k in (-1, 1)] + [ellipsoid(k * 13.4, -38, 2, 3.4, 3.4, 3.4, 0, cy, 16) for k in (-1, 1)]
reactor_body += [tube([(k * 7, 22, 4), (k * 11, 32, 8), (k * 6, 40, 12)], [4, 3, 0.4], iron) for k in (-1, 1)]
reactor_eye = [ellipsoid(0, 0, 20, 7.5, 7.5, 3, 0, cy, 28), ring(0, 0, 20, 10.4, 0.9, cy)]
blade = Mat("blade")
bl = blade.noise(7, 6)
blade.set(Base_Color=rgb("#8FD8FF"), Roughness=0.15, Metallic=0.4, Alpha=0.6, Emission_Color=rgb("#1E9BFF"), Emission_Strength=0.35)


def dragonfly(k):
    out = []
    for x, y, r in ((-56, -28, 12), (-54, 12, 9)):
        out.append(sheet(lambda u, v, x=x, y=y, r=r: ((k * -(-8 + (x + 8) * u)), y * u + (v - 0.5) * 2 * r * max(0, math.sin(u ** 0.7 * math.pi)) ** 0.55, -6 + math.sin(v * 12) * 0.5), 40, 14, blade, thick=0.8))
        out.append(tube([(k * 8, 0, -5), (k * -x * 0.55, y * 0.55 - r * 0.7, -4), (k * -x, y, -5)], [2.4, 1.6, 0.6], iron, seg=10))
    return out


def crystal(x, y, d, ang, length, r, mat, sides=6):
    """Tinh thể sáu cạnh mọc từ (x, y) theo góc `ang` (0 là thẳng lên)."""
    from mathutils import Euler
    vs = []
    for ln, rr in ((0, r * 0.8), (length * 0.72, r), (length, 0.02)):
        for i in range(sides):
            a = i / sides * 2 * math.pi + 0.35
            vs.append(Vector((math.cos(a) * rr * random.uniform(0.9, 1.1), math.sin(a) * rr, ln)))
    m = Euler((random.uniform(-0.2, 0.2), math.radians(ang), 0)).to_matrix()
    vs = [Vector((x, -d, -y)) * U + (m @ v) * U for v in vs]
    fs = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i) for j in range(2) for i in range(sides)] + [tuple(range(sides))]
    o = add("crystal", vs, fs, mat, smooth=False)
    mod(o, "BEVEL", width=0.5 * U, segments=2)
    apply(o)
    return o


def ice(name, a, b, power=0.5):
    m = Mat(name)
    lw = m.node("ShaderNodeLayerWeight")
    lw.inputs[0].default_value = 0.35
    n = m.noise(4, 6)
    m.set(Base_Color=m.mix(n, a, b), Roughness=0.08, Transmission_Weight=0.35, IOR=1.5, Coat_Weight=1.0, Emission_Color=m.mix(lw.outputs["Facing"], b, a), Emission_Strength=m.math("MULTIPLY", m.ramp(n, (0.35, 0.3), (0.7, 1.0)), power))
    return m.bump((n, 0.3, 2))


jade = ice("jade", "#012A33", "#19C9B4", 0.35)
cavern_body = [crystal(0, 4, 0, 0, 44, 15, jade), crystal(0, 0, 0, 180, 42, 14, jade), crystal(-7, 6, 5, -38, 34, 8, jade), crystal(7, 6, 5, 38, 34, 8, jade), crystal(-6, 8, 7, 212, 28, 7, jade), crystal(6, 8, 7, 148, 28, 7, jade), ellipsoid(0, 0, 8, 15, 14, 12, 0, metal("mask", "#0A1C22", 0.3), 32)]
cavern_eye = [prism([(k * 14, -9), (k * 3.6, -2), (k * 10, 1.6)], 17, 22, glow(f"ve{k}", "#FF2F88", 5), 0.8) for k in (-1, 1)]


def shard_wing(k):
    return [crystal(k * 8, 0, -6 - i, k * a, ln, r, jade) for i, (a, ln, r) in enumerate(((40, 52, 6.5), (62, 60, 7), (86, 54, 6.5), (110, 44, 5.5)))]


W = (-76, -56, 76, 90)
WR = (0, -56, 76, 90)
GROUPS = {
    "player/cloak": (cloak, (-54, -112, 108, 128), (0, -6)), "player/hood": (hood, (-44, -150, 88, 74), (0, -92)),
    "player/scarf": (scarf, (-84, -110, 112, 64), (0, -86)), "player/stamp": (stamp, (-30, -46, 104, 96), (0, 0)),
}
for place, b, e, w in (("castle", castle_body, castle_eye, lambda k: bat_wing(k, hide, rock, [(-30, -44), (-62, -34), (-60, -2), (-38, 22)])), ("reactor", reactor_body, reactor_eye, dragonfly), ("cavern", cavern_body, cavern_eye, shard_wing)):
    GROUPS[f"minions/{place}-body"] = (b, (-44, -56, 88, 106), (0, 0))
    GROUPS[f"minions/{place}-eye"] = (e, (-28, -24, 56, 44), (0, 0))
    GROUPS[f"minions/{place}-wingL"] = (w(-1), W, (-10, 0))
    GROUPS[f"minions/{place}-wingR"] = (w(1), WR, (10, 0))


def show(names):
    for n, (objs, *_) in GROUPS.items():
        for o in objs:
            o.hide_render = n not in names


lap("dựng xong")
if DRAFT:
    def put(n, x, y, r=0, s=1.0, d=0):
        for o in GROUPS[n][0]:
            c = bpy.data.objects.new("c", o.data)
            c.matrix_world = Matrix.Translation(P(x, y, d)) @ Matrix.Rotation(math.radians(r), 4, "Y") @ Matrix.Scale(s, 4)
            bpy.context.collection.objects.link(c)
    show([])
    put("player/scarf", 0, 0, d=-20)
    put("player/cloak", 0, 0)
    put("player/hood", 0, 0)
    put("player/stamp", 12, -62, -16, 1, 40)
    for i, p in enumerate(("castle", "reactor", "cavern")):
        for part in ("wingL", "wingR", "body", "eye"):
            put(f"minions/{p}-{part}", 170 + i * 150, -70)
    area(400, -260, 420, (330, -60, 0), 90, 60, "#FFF4E6")
    draft((-90, -160, 660, 190), 2.2, name="cast")
elif os.environ.get("ART_GLB"):
    import glb
    rig = ARGS[0]  # player, hoặc minion-castle, minion-reactor, minion-cavern
    head = "player/" if rig == "player" else f"minions/{rig[7:]}-"
    glb.write(rig, {n.removeprefix(head): (objs, box, pivot) for n, (objs, box, pivot) in GROUPS.items() if n.startswith(head)}, budget=22000 if rig == "player" else 9000, size=1024, around=rig == "player", spread=rig != "player")
else:
    # Mũ, áo và khăn đổ bóng lên nhau.
    hero = {"player/cloak", "player/hood", "player/scarf"}
    for n, (objs, box, pivot) in GROUPS.items():
        if ARGS and not any(n.startswith(a) for a in ARGS):
            continue
        show(hero if n in hero and n != "player/scarf" else [n])
        rig, name = n.split("/")
        export(rig, {name: (objs, box, pivot)}, scale=3, only=[name])
