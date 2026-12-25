"""Rết Ống Dẫn: rết máy han gỉ, mỗi đốt là một hộp middleware có màn hình, nối nhau bằng ống mềm. Đầu quay sang trái."""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403

random.seed(9)
scene(samples=128, env=0.5, tint="#FFE3C8", look="AgX - High Contrast")
area(-170, -260, 420, (0, 0, 0), 120, 66, "#FFF2E0")
area(-330, 60, -150, (0, 0, 0), 200, 80, "#35C8FF")
area(330, -60, -150, (0, 0, 0), 200, 150, "#FF7A2A")

shell = surface("shell", "rusty_painted_metal", 0.75, "#FF6A1F", 0.85, metallic=0.55, bump=(0.5, 2), edge="#FFD9A8", edge_amount=0.8, dirt="#0E0504", dirt_amount=0.9, gain=1.5, rough=0.38)
iron = surface("iron", "metal_plate_02", 0.8, "#8A7F88", 0.6, metallic=0.9, bump=(0.4, 1.6), edge="#F2E4DA", edge_amount=0.8, dirt="#07050A", dirt_amount=0.9, rough=0.36, gain=1.1)
rust = surface("rust", "rusty_metal_02", 0.8, "#C76A3A", 0.5, metallic=0.5, bump=(0.7, 2.4), edge="#FFC08A", edge_amount=0.6, dirt="#0A0403", dirt_amount=0.9, gain=1.2)
copper = gold("copper", "#C4622A", "#FFC08A", "#1E0803", 0.26)
rubber = metal("rubber", "#17151C", 0.5)
rubber.set(Metallic=0.1)
hot = glow("hot", "#FF4A0A", 5)
cyan = glow("cyan", "#12B8FF", 4)
screen = Mat("screen")
screen.set(Base_Color=rgb("#04080F"), Roughness=0.12, Coat_Weight=1.0)


def bolt(x, y, d, r=2.4):
    return [prism([(x + math.cos(i * math.pi / 3 + 0.3) * r, y + math.sin(i * math.pi / 3 + 0.3) * r) for i in range(6)], d - 1, d + 2.2, iron, 0.5, 2)]


def spike(a, b, r, mat=iron):
    return tube([a, tuple((p * 0.45 + q * 0.55) for p, q in zip(a, b)), b], [r, r * 0.72, 0.3], mat, seg=14)


# ── Đốt thân ─────────────────────────────────────────────────────────

def carapace(y0, w, h, dep, tuck):
    def fn(u, v):
        a = (u - 0.5) * math.pi
        t = v
        lip = 1 + 0.06 * math.exp(-((t - 0.93) / 0.05) ** 2)
        x = math.sin(a) * w * (0.80 + 0.20 * math.sin(t * math.pi * 0.62)) * lip
        return x, y0 + t * h - math.cos(a) * h * 0.55, math.cos(a) * dep * lip * (0.6 + 0.4 * t) + tuck
    return sheet(fn, 60, 36, shell, thick=2.6)


segment = [prism([(-40, -14), (-30, -30), (30, -30), (40, -14), (40, 14), (29, 31), (-29, 31), (-40, 14)], -34, 14, iron, 4)]
segment += [prism([(-35, -15), (-27, -24), (27, -24), (35, -15), (35, 13), (26, 25), (-26, 25), (-35, 13)], 14, 21, rust, 2.4)]
segment += [prism([(-26, -18), (26, -18), (26, 17), (-26, 17)], 20, 25, iron, 2.2), prism([(-22.5, -15), (22.5, -15), (22.5, 14), (-22.5, 14)], 23, 25.8, screen, 0.8)]
segment += [tube([(-22, -15.5, 26), (22, -15.5, 26)], 0.8, cyan, seg=8, res=1), tube([(-22, 14.5, 26), (22, 14.5, 26)], 0.8, cyan, seg=8, res=1)]
segment += [carapace(-34, 45, 20, 34, 0), carapace(-42, 36, 15, 30, -4)]
segment += [spike((0, -46, 6), (6, -62, 2), 5.5), spike((-19, -42, 4), (-19, -55, 0), 4.2), spike((19, -42, 4), (25, -54, 0), 4.2)]
for x, y in ((-31, -11), (31, -11), (-31, 9), (31, 9), (-14, 21.5), (14, 21.5), (0, 21.5)):
    segment += bolt(x, y, 21, 2.0)
segment += [tube([(k * 34, 22, 8), (k * 42, 10, 16), (k * 43, -6, 14), (k * 36, -18, 10)], 3.1, copper) for k in (-1, 1)]
segment += [tube([(x, 27, 12), (x, 34, 14)], 2.2, hot, res=2) for x in (-16, -8, 0, 8, 16)]

# ── Khớp, chân, đuôi, râu ────────────────────────────────────────────
joint = [tube([(-25, 0, 0), (25, 0, 0)], 9.5, rubber, res=4)]
joint += [sheet(lambda u, v, x=x, r=r, t=t: (x + t * math.sin(v * 2 * math.pi), math.cos(u * 2 * math.pi) * (r + t * math.cos(v * 2 * math.pi)), math.sin(u * 2 * math.pi) * (r + t * math.cos(v * 2 * math.pi))), 40, 14, m)
          for x, r, t, m in [(i * 5.2, 10.6, 2.5, rubber) for i in range(-3, 4)] + [(-22, 11.6, 3.4, copper), (22, 11.6, 3.4, copper)]]
joint += [tube([(-24, -13, 4), (0, -16, 6), (24, -13, 4)], 1.8, copper), tube([(-24, 12, 6), (0, 17, 8), (24, 12, 6)], 1.4, hot)]

leg = [
    tube([(4, -4, 0), (-5, 10, 5), (-15, 23, 4)], [8, 7.4, 5], shell, flat=0.85), ellipsoid(2, -1, 0, 8.5, 8.5, 8.5, 0, iron), ellipsoid(-15.5, 24, 4, 6.2, 6.2, 6.2, 0, iron),
    tube([(-15, 24, 4), (-20, 33, 5), (-18, 43, 4)], [5.4, 5.8, 3.6], rust, flat=0.85), ellipsoid(-18, 43, 4, 4.6, 4.6, 4.6, 0, iron),
    tube([(-18, 43, 4), (-22, 54, 4), (-32, 68, 2)], [4.4, 3.8, 0.3], iron, flat=0.7), tube([(-4, 4, 9), (-14, 16, 11), (-18, 28, 11)], 1.3, copper),
    spike((-20, 31, 4), (-29, 28, 2), 2.6), ring(-9, 14, 9, 3, 1, copper),
]
tail = [blob([(-8, 0, 0, 24, 19, 20), (16, 0, 0, 18, 13, 14)], shell, voxel=1.2, smooth=8, rough=0.6), sheet(lambda u, v: (-22 + 5 * math.sin(v * 6.28), math.cos(u * 6.28318) * (16 + 3 * math.cos(v * 6.28)), math.sin(u * 6.28318) * (16 + 3 * math.cos(v * 6.28))), 40, 12, iron)]
tail += [tube([(16, k * 8, 2), (34, k * 20, 4), (54, k * 27, 3), (74, k * 24, 0)], [8, 7, 4.6, 0.3], iron, flat=0.7) for k in (-1, 1)]
tail += [ellipsoid(28, 0, 4, 10, 7, 9, 0, gem("sting", "#FF1236", 2.2)), ring(24, 0, 8, 9, 2, copper)] + [spike((x, -17, 4), (x + 8, -30, 0), 4) for x in (-10, 3)]
feeler = [tube([(4, 4, 0), (-12, -30, 3), (-34, -58, 4), (-66, -72, 3), (-98, -66, 0)], [6, 4.4, 3.4, 2.6, 1.8], rubber, res=14)]
feeler += [ellipsoid(x, y, 3, r, r, r, 0, copper, 16) for x, y, r in ((-6, -18, 5.6), (-17, -38, 5), (-34, -58, 4.6), (-54, -69, 4), (-76, -72, 3.4))]
feeler += [ellipsoid(-101, -65, 0, 6.5, 6.5, 6.5, 0, cyan), ring(-95, -67, 0, 3.4, 1.6, copper)]

# ── Đầu ──────────────────────────────────────────────────────────────
skull = blob([(22, -8, 0, 50, 38, 40), (-20, -12, 2, 40, 30, 34), (-48, 2, 4, 26, 17, 24), (48, 6, -6, 28, 34, 32), (0, 10, 0, 40, 24, 30)], iron, voxel=1.6, smooth=10, rough=0.8)
head = [skull]


def plate(pts, d, lift, mat=shell, bev=2.4, th=5):
    """Tấm giáp uốn ôm theo sọ."""
    o = prism(pts, 0, th, mat, 0)
    mod(o, "BEVEL", width=0.4 * U, segments=1)
    mod(o, "TRIANGULATE")
    mod(o, "SUBSURF", subdivision_type="SIMPLE", levels=5, render_levels=5)
    apply(o)
    for v in o.data.vertices:
        ok, hit, *_ = skull.ray_cast(Vector((v.co.x, -9, v.co.z)), Vector((0, 1, 0)))
        base = -hit.y / U if ok else -12
        v.co.y = -(base + lift + (-v.co.y / U)) * U
    mod(o, "SMOOTH", factor=0.5, iterations=6)
    mod(o, "BEVEL", width=1.0 * U, segments=2, limit_method="ANGLE", angle_limit=0.7)
    apply(o)
    o.data.shade_smooth()
    return o


head += [
    plate([(-34, -36), (-6, -47), (28, -48), (60, -32), (50, -18), (22, -24), (-10, -23), (-34, -20)], 0, 1),
    plate([(-38, -36), (-37, -17), (-28, -9), (-40, 2), (-70, 8), (-78, -1), (-64, -16)], 0, 1.5),
    plate([(34, -16), (56, -24), (76, -4), (74, 22), (58, 38), (36, 20), (26, 2)], 0, 1),
    plate([(-26, 6), (2, 8), (24, 5), (34, 24), (20, 30), (-18, 26), (-40, 17)], 0, 1, rust),
]
# hốc mắt viền đồng
head += [tube([(-34, -9, 40), (-12, -21, 44), (8, -9, 45), (-10, 2, 47), (-34, -9, 40)], 2.6, copper, seg=14)]
# hàm dưới và răng thép
jaw = blob([(-20, 34, 2, 40, 9, 22), (20, 36, -2, 30, 13, 26), (-46, 30, 4, 15, 7, 16)], rust, voxel=1.5, smooth=8, rough=0.7)
head += [jaw]
for i in range(9):
    x = -62 + i * 9.5
    head.append(spike((x, 17 + i * 0.5, 24), (x - 2, 30 + (i % 2) * 3, 27), 4.0))
    head.append(spike((x + 5, 33, 24), (x + 4, 21 - (i % 2) * 2, 26), 3.4))
# ống xả làm sừng, khói lửa ở miệng ống
for x, y, x2, y2, r in ((28, -40, 48, -82, 9), (4, -42, 8, -72, 6.6), (50, -28, 74, -58, 6)):
    head += [tube([(x, y, 4), ((x + x2) / 2 - 2, (y + y2) / 2, 4), (x2, y2, 4)], [r, r * 0.9, r], copper), ]
    dx, dy = x2 - x, y2 - y
    n = math.hypot(dx, dy)
    head += [tube([(x2 - dx / n * 5, y2 - dy / n * 5, 4), (x2 + dx / n * 1.5, y2 + dy / n * 1.5, 4)], r * 1.28, iron, res=2)]
    head += [ellipsoid(x2 + dx / n * 1.6, y2 + dy / n * 1.6, 5, r * 0.95, r * 0.5, r * 0.7, math.degrees(math.atan2(dy, dx)) + 90, hot, 18)]
# khe tản nhiệt và ốc
head += [tube([(44 - i * 1.0, -6 + i * 7, 38), (62 - i * 1.6, -4 + i * 7, 32)], 1.8, hot, seg=10, res=2) for i in range(4)]
for x, y in ((-26, -31), (2, -40), (30, -40), (50, -29), (-66, -4), (-48, -20), (70, 4), (66, 24), (-14, 15), (18, 17)):
    ok, hit, *_ = skull.ray_cast(Vector((x * U, -9, -y * U)), Vector((0, 1, 0)))
    if ok:
        head += bolt(x, y, -hit.y / U + 7, 2.3)
head += [tube([(-30, 24, 30), (-6, 28, 34), (22, 24, 34), (44, 30, 24), (64, 38, 6)], 2.6, copper)]


def mandible(k):
    y = lambda v: v * k
    return [
        tube([(8, y(0), 0), (-16, y(-10), 6), (-42, y(-2), 6), (-56, y(16), 4), (-55, y(40), 0)], [9, 9.5, 8, 5, 0.3], iron, seg=20, flat=0.7),
        tube([(4, y(-6), 5), (-18, y(-15), 10), (-42, y(-8), 10), (-55, y(6), 7)], [2.4, 2.8, 2.2, 0.6], shell),
        ellipsoid(3, 0, 2, 11, 11, 10, 0, copper), *bolt(3, 0, 11, 4),
        *[spike((x, y(yy), 3), (x + 4, y(yy + 11), 3), 3.4) for x, yy in ((-20, -3), (-32, 0), (-43, 6))],
        tube([(-53, y(24), 4), (-55, y(41), 0)], [2.6, 0.5], hot, seg=12),
    ]


em = Mat("lens")
sx = em.node("ShaderNodeSeparateXYZ")
em.put(sx.inputs[0], em.co)
r2 = em.math("SQRT", em.math("ADD", em.math("POWER", em.math("MULTIPLY", sx.outputs[0], 0.62), 2.0), em.math("POWER", sx.outputs[2], 2.0)))
ec = em.ramp(em.math("MULTIPLY", r2, 7.0), (0.0, "#D8FAFF"), (0.35, "#12B8FF"), (0.8, "#032A55"))
em.set(Base_Color=rgb("#020810"), Roughness=0.08, Coat_Weight=1.0, Emission_Color=ec, Emission_Strength=1.6)
eye = [prism([(-22, 1), (-8, -5), (16, -12), (17, -3), (6, 7), (-10, 8)], -4, 6, em, 2.4, 4)]
eye += [prism([(-27, -3), (-9, -11), (20, -20), (22, -12), (-7, -4), (-24, 2)], 2, 13, iron, 2)]

GROUPS = {
    "segment": (segment, (-60, -70, 120, 116)), "joint": (joint, (-32, -26, 64, 52)), "leg": (leg, (-44, -16, 64, 92)), "tail": (tail, (-34, -44, 120, 88)),
    "head": (head, (-92, -100, 184, 160)), "fang": (mandible(1), (-72, -26, 92, 76)), "fangLow": (mandible(-1), (-72, -50, 92, 76)),
    "eye": (eye, (-34, -26, 68, 52)), "feeler": (feeler, (-124, -92, 140, 108)),
}


def show(names):
    for n, (objs, _) in GROUPS.items():
        for o in objs:
            o.hide_render = n not in names


if DRAFT:
    from mathutils import Matrix

    def put(n, x, y, r=0, s=1.0, d=0, flip=1):
        for o in GROUPS[n][0]:
            c = bpy.data.objects.new("c", o.data)
            c.matrix_world = Matrix.Translation(P(x, y, d)) @ Matrix.Rotation(math.radians(r), 4, "Y") @ Matrix.Scale(s, 4) @ Matrix.Diagonal((flip, 1, 1, 1))
            bpy.context.collection.objects.link(c)
    show([])
    pose = [(452, 96, -40, 0.62), (420, 168, -40, 0.72), (404, 246, -30, 0.84), (350, 312, -14, 0.94), (262, 326, 16, 1.02), (186, 280, 26, 1.1)]
    put("tail", 470, 50, -70, 0.7, -400)
    for i, (x, y, r, k) in enumerate(pose):
        d = -340 + i * 60
        put("leg", x - 26 * k, y + 22 * k, r * 0.4, k, d - 30)
        put("leg", x + 26 * k, y + 22 * k, r * 0.4, k, d - 30, -1)
        if i + 1 < len(pose):
            a, b = (x, y), pose[i + 1]
            put("joint", (x + b[0]) / 2, (y + b[1]) / 2, math.degrees(math.atan2(b[1] - y, b[0] - x)), k, d)
        put("segment", x, y, r * 0.5, k, d + 20)
    put("feeler", 130, 122, 0, 1, 60)
    put("feeler", 150, 118, 34, 0.9, 60)
    put("fangLow", 74, 216, 0, 1.3, 60)
    put("head", 158, 176, 0, 1.32, 120)
    put("fang", 68, 194, 0, 1.3, 220)
    put("eye", 142, 165, 0, 1.45, 200)
    for n, x, y, k in (("segment", 640, 130, 2.4), ("leg", 560, 300, 2), ("tail", 660, 330, 1.4)):
        put(n, x, y, 0, k)
    area(100, -160, 520, (232, 170, 0), 120, 90, "#FFF2E0")
    area(-60, 200, -450, (300, 200, 0), 200, 120, "#35C8FF")
    area(700, 100, -450, (300, 200, 0), 200, 160, "#FF7A2A")
    lap("dựng xong")
    draft((0, -20, 820, 480), 1.7, name="centipede")
    lap("chụp xong")
elif os.environ.get("ART_GLB"):
    import glb
    glb.write("centipede", {n: (objs, box, (-18, 0) if n == "tail" else (40, 0) if n == "head" else (0, 0)) for n, (objs, box) in GROUPS.items()}, spread=True)
else:
    for n, (objs, box) in GROUPS.items():
        if ARGS and n not in ARGS:
            continue
        show([n])
        export("centipede", {n: (objs, box, (-18, 0) if n == "tail" else (40, 0) if n == "head" else (0, 0))}, only=[n])
