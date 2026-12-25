"""Đỉa SQL: thịt ướt bóng, ba vòng răng quay, thân có khoang kính thấy dữ liệu đã hút."""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403

random.seed(11)
scene(samples=128, env=0.4, tint="#FFD6EA", look="AgX - High Contrast")
# Mọi mảnh vẽ quanh gốc riêng, đặt cách xa nhau để không che nhau; lúc chụp chỉ dời khung.
area(-170, -260, 420, (0, 0, 0), 120, 60, "#FFF0F4")
area(-330, 40, -150, (0, 0, 0), 200, 90, "#48F0DC")
area(330, -60, -150, (0, 0, 0), 200, 130, "#FF4FA8")


skin = flesh("skin")
gum = flesh("gum", "#3A0322", "#9A1240", "#F0577E", 0.14, 1.4)
bone = Mat("bone")
bn = bone.noise(8, 8)
bc = bone.mix(bn, "#B08A5E", "#FFF4DC")
bao = bone.ramp(bone.grime(9), (0.1, 0.0), (0.8, 1.0))
bone.set(Base_Color=bone.mix(bone.math("SUBTRACT", 1.0, bao), bc, "#5A1024"), Roughness=0.28, Subsurface_Weight=0.2, Subsurface_Radius=(0.08, 0.05, 0.03), Coat_Weight=0.5)
bone.bump((bn, 0.3, 1.2))
teal = glow("teal", "#19E0C8", 3.0)


def torus(R, r, mat, wob=0.0, n=160, m=36, squash=1.0, dep=1.0, folds=0, d=0.0):
    """Vành thịt có nếp nhăn toả ra."""
    def fn(u, v):
        a, b = u * 2 * math.pi, v * 2 * math.pi
        k = 1 + wob * noise.noise(Vector((math.cos(a) * 2.2, math.sin(a) * 2.2, R * 0.1))) + (0.10 * abs(math.sin(a * folds / 2)) ** 0.7 if folds else 0)
        rr = R + math.cos(b) * r * k
        return math.cos(a) * rr, math.sin(a) * rr * squash, d + math.sin(b) * r * dep * k
    return roughen(sheet(fn, n, m, mat), 0.9, 0.09)


# ── Miệng ────────────────────────────────────────────────────────────
lip = [torus(99, 17, skin, 0.35, folds=30, d=6), torus(82, 12, gum, 0.3, folds=26, d=-4), torus(112, 9, skin, 0.5, folds=22, d=-16)]
for i in range(26):
    a = i / 26 * 2 * math.pi + random.uniform(-0.07, 0.07)
    r = random.uniform(108, 119)
    z = random.uniform(3.4, 7.5)
    lip.append(ellipsoid(math.cos(a) * r, math.sin(a) * r, 2, z, z, z, 0, skin, 20))

throat_m = Mat("throat")
flat = throat_m.node("ShaderNodeVectorMath", operation="MULTIPLY")
throat_m.put(flat.inputs[0], throat_m.co)
flat.inputs[1].default_value = (1, 0, 1)
g = throat_m.node("ShaderNodeVectorMath", operation="LENGTH")
throat_m.put(g.inputs[0], flat.outputs[0])
gn = throat_m.noise(5, 8, 0.7)
throat_m.set(Base_Color=throat_m.ramp(gn, (0.35, "#2A0214"), (0.65, "#A0123A")), Roughness=0.15, Coat_Weight=1.0,
             Emission_Color=rgb("#FF5A1F"), Emission_Strength=throat_m.math("MULTIPLY", throat_m.ramp(throat_m.math("MULTIPLY", g.outputs[1], 1.0), (0.0, 1.0), (0.5, 0.0)), 1.7))
throat_m.bump((gn, 0.8, 5))


def funnel(u, v):
    a = u * 2 * math.pi
    r = 78 * v + 1
    ripple = math.sin(v * 24) * 2.4 + noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, v * 4))) * 3
    return math.cos(a) * r, math.sin(a) * r, -80 + 78 * v ** 1.6 + ripple


throat = [sheet(funnel, 120, 60, throat_m)]


def teeth(n, r0, r1, wide, d0, d1):
    out = [torus(r0 + 2, 6.5, gum, 0.3, folds=n * 2, d=d0 - 3)]
    for i in range(n):
        a = i / n * 2 * math.pi + random.uniform(-0.03, 0.03)
        ln = r0 - (r0 - r1) * random.uniform(0.86, 1.08)
        c, s = math.cos(a), math.sin(a)
        at = lambda r, d, k=0.0: (c * r - s * k, s * r + c * k, d)
        out.append(tube([at(r0 + 5, d0 - 4), at(r0 - 4, d0 + 5), at((r0 + ln) / 2, (d0 + d1) / 2 + 7, 1.5), at(ln, d1, 0)], [wide * 0.86, wide, wide * 0.62, 0.4], bone, seg=16, flat=0.72))
    return out


teeth_out = teeth(17, 74, 43, 9.4, 4, 16)
teeth_in = teeth(12, 47, 21, 6.6, -10, 0)

# ── Một khoanh thân, bên trong là khoang chứa hàng dữ liệu ───────────


def segment(u, v):
    a = u * 2 * math.pi
    t = v * 2 - 1
    r = 1 - abs(t) ** 2.6 * 0.24
    wr = noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, t * 1.4))) * 0.05 + math.sin(t * 20) * 0.012
    return math.cos(a) * 75 * (r + wr), t * 33 + math.sin(a) * 13, math.sin(a) * 60 * (r + wr)


band = [roughen(sheet(segment, 160, 50, skin), 3.4, 0.045)]
for k in (-1,):
    band.append(sheet(lambda u, v, k=k: (math.cos(u * 2 * math.pi) * (68 + 7 * math.cos(v * 2 * math.pi)), k * 27 + math.sin(u * 2 * math.pi) * 13 + 6 * math.sin(v * 2 * math.pi), math.sin(u * 2 * math.pi) * (56 + 7 * math.cos(v * 2 * math.pi))), 120, 16, skin))
glass = Mat("cell")
gl = glass.noise(3, 4)
glass.set(Base_Color=rgb("#071D22"), Roughness=0.06, Coat_Weight=1.0, Emission_Color=rgb("#0FB9A6"), Emission_Strength=glass.ramp(gl, (0.35, 0.15), (0.7, 1.2)))
brass = gold("brass", "#8F5A2A", "#E8B878", "#20060E", 0.3)
band += [ellipsoid(0, 27, 34, 38, 12, 28, 0, glass, 40), ring(0, 27, 47, 38, 3.8, gum, squash=0.34, bulge=lambda x, y: -(x * x) / 150)]
word = glow("word", "#C9FFF6", 3.4)
DATA = ["minh | A1", "ha | B7", "user 42", "1 OR 1=1"]
band += [text(DATA[0], 0, 27, 63, 12, word, 0.5, 0.0)]
for i in range(9):
    a = -1.2 + i * 0.3
    band.append(ellipsoid(math.sin(a) * 72, -19 + random.uniform(-3, 3), math.cos(a) * 54, 4, 3.4, 4, 0, skin, 16))

# ── Râu, mắt, lồng kính ──────────────────────────────────────────────
feeler = [tube([(0, 6, 0), (-8, -18, 5), (3, -42, 9), (12, -62, 6), (4, -88, 4)], [8.5, 7, 5.4, 4.2, 3], skin, res=14), tube([(3, -88, 5), (8, -100, 6), (6, -115, 8)], [3.6, 4.4, 5.4], gum, res=8)]
feeler += [ring(x, y, d, r, 1.7, gum, squash=0.35) for x, y, d, r in ((-6, -14, 4, 7.4), (-3, -30, 7, 6.6), (5, -46, 9, 5.6), (11, -62, 6, 4.8), (9, -76, 5, 4.2))]
feeler += [prism([(-1, -117), (12, -117), (8.4, -92), (2.6, -92)], 5, 13, glow("quote", "#2FF0D8", 2.6), 2)]

ball = Mat("eye")
el = ball.node("ShaderNodeSeparateXYZ")
ball.put(el.inputs[0], ball.co)
rad = ball.math("MULTIPLY", ball.math("SQRT", ball.math("ADD", ball.math("POWER", el.outputs[0], 2.0), ball.math("POWER", el.outputs[2], 2.0))), 5.5)
fib = ball.noise(13, 6)
iris = ball.ramp(ball.math("ADD", rad, ball.math("MULTIPLY", ball.math("SUBTRACT", fib, 0.5), 0.25)), (0.0, "#F2FFB8"), (0.28, "#2FF0B0"), (0.52, "#04606A"), (0.62, "#1B0512"), (0.7, "#5B0B2A"))
ball.set(Base_Color=iris, Roughness=0.05, Coat_Weight=1.0, Emission_Color=iris, Emission_Strength=ball.ramp(rad, (0.0, 0.55), (0.58, 0.0)))
eye = [ellipsoid(0, 0, 0, 16, 16, 16, 0, ball, 48), torus(16.5, 5.4, skin, 0.4, 70, 18, folds=14, d=4)]

pipe = metal("steel", "#7E93A0", 0.25)
cg = Mat("pane")
edge = cg.node("ShaderNodeLayerWeight")
edge.inputs[0].default_value = 0.35
cg.set(Base_Color=rgb("#0C3B3C"), Roughness=0.05, Alpha=cg.ramp(edge.outputs["Facing"], (0.0, 0.1), (1.0, 0.85)), Emission_Color=rgb("#19E0C8"), Emission_Strength=0.35)
cap = [sheet(lambda u, v: (math.cos(u * 2 * math.pi) * 126, -112 + v * 224, math.sin(u * 2 * math.pi) * 60), 90, 4, cg)]
for k in (-1, 1):
    for r, y, t in ((128, 118, 9), (118, 132, 9), (100, 143, 8)):
        cap.append(sheet(lambda u, v, r=r, y=y, t=t, k=k: (math.cos(u * 2 * math.pi) * (r + t * math.cos(v * 2 * math.pi)), k * y + t * math.sin(v * 2 * math.pi) + math.sin(u * 2 * math.pi) * 5, math.sin(u * 2 * math.pi) * (r * 0.5 + t * math.cos(v * 2 * math.pi))), 90, 16, pipe if t == 9 else brass))
cap += [tube([(x, -114, 58), (x, 114, 58)], 2.6, brass, res=2) for x in (-62, 62)]
cap += [ring(-126, 0, 0, 1, 1, brass)]
cap += [text("$1", 0, 118, 76, 30, glow("dollar", "#D8FFF8", 4), 1, 0.3)]
cap += [tube([(-103, -96, 38), (-103, 90, 38)], 2, glow("shine", "#D8FFF8", 1.6), res=2)]

GROUPS = {
    "lip": (lip, (-135, -135, 270, 270)), "throat": (throat, (-84, -84, 168, 168)), "teethOut": (teeth_out, (-86, -86, 172, 172)),
    "teethIn": (teeth_in, (-60, -60, 120, 120)), "band": (band, (-96, -62, 192, 124)), "feeler": (feeler, (-40, -130, 90, 150)),
    "eye": (eye, (-32, -32, 64, 64)), "capsule": (cap, (-150, -170, 300, 340)),
}


def show(names):
    for n, (objs, _) in GROUPS.items():
        for o in objs:
            o.hide_render = n not in names


# Miệng và răng đổ bóng lên nhau; các mảnh khác chụp một mình.
MATES = {"lip": ["lip", "teethOut", "throat"], "teethOut": ["lip", "teethOut", "teethIn"], "teethIn": ["teethOut", "teethIn"], "throat": ["throat", "lip"]}

if DRAFT:
    from mathutils import Matrix
    # Ghép thử dáng thật cho dễ soi.
    pose = [(330, 420, 0, 1.12), (338, 378, 4, 1.1), (336, 336, 8, 1.06), (322, 296, 14, 1), (302, 260, 20, 0.96), (280, 226, 26, 0.94)]
    def put(n, x, y, r=0, s=1.0, d=0):
        for o in GROUPS[n][0]:
            c = bpy.data.objects.new("c", o.data)
            c.matrix_world = Matrix.Translation(P(x, y, d)) @ Matrix.Rotation(math.radians(r), 4, "Y") @ Matrix.Scale(s, 4)
            bpy.context.collection.objects.link(c)
    show([])
    for i, (x, y, r, k) in enumerate(pose):
        put("band", x, y, r, k, i * 34 - 300)
    for x, y, r in ((190, 78, -28), (232, 62, -4), (272, 76, 20), (300, 108, 44)):
        put("feeler", x, y, r, 0.8, -40)
    for n in ("lip", "throat", "teethOut", "teethIn"):
        put(n, 232, 170)
    for x, y, k in ((152, 96, 0.9), (312, 96, 0.9), (130, 140, 0.6), (334, 140, 0.6)):
        put("eye", x, y, 0, k, 40)
    put("capsule", 640, 200)
    area(100, -160, 420, (232, 170, 0), 120, 60, "#FFF0F4")
    area(-60, 200, -150, (300, 200, 0), 200, 90, "#48F0DC")
    area(600, 100, -150, (300, 200, 0), 200, 130, "#FF4FA8")
    lap("dựng xong")
    draft((60, -60, 760, 540), 1.7, name="leech")
    lap("chụp xong")
elif os.environ.get("ART_GLB"):
    import glb
    glb.write("leech", {n: (objs, box, (0, 0)) for n, (objs, box) in GROUPS.items()}, spread=True)
else:
    for n, (objs, box) in GROUPS.items():
        if ARGS and n not in ARGS:
            continue
        show(MATES.get(n, [n]))
        export("leech", {n: (objs, box, (0, 0))}, only=[n])
