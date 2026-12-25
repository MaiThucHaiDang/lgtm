"""Ba cảnh nền, mỗi cảnh năm lớp thị sai. Khung 1000 × 900, đường chân đất ở y = 770."""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403
from mathutils import Matrix  # noqa: E402

PLACE = ARGS[0]
BG_W, BG_H, G = 1000, 900, 770
BOX = (0, 0, BG_W, BG_H)
layers = {}


def group(name, objs):
    layers.setdefault(name, []).extend(objs)


def fog(color, low, high, y0=300, y1=780):
    """Sương dày dần về phía chân trời: càng xuống thấp càng tan vào màu trời."""
    c = np.array([int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)

    def post(px, box, scale):
        y = np.arange(px.shape[0]) / scale + box[1]
        k = (low + (high - low) * np.clip((y - y0) / (y1 - y0), 0, 1))[:, None, None].astype(np.float32)
        px = px.copy()
        px[..., :3] = px[..., :3] * (1 - k) + c * k
        return px
    return post


def fit(objs, x, y, d, height, yaw=0.0, name="fit"):
    """Đặt mô hình nạp vào: chân ở (x, y), cao `height` px."""
    o = objs[0] if len(objs) == 1 else join(objs, name)
    m = Matrix.Rotation(math.radians(yaw), 4, "Z")
    o.data.transform(m)
    lo = Vector([min(v.co[i] for v in o.data.vertices) for i in range(3)])
    hi = Vector([max(v.co[i] for v in o.data.vertices) for i in range(3)])
    k = height * U / (hi.z - lo.z)
    c = (lo + hi) / 2
    o.data.transform(Matrix.Translation(P(x, y, d)) @ Matrix.Scale(k, 4) @ Matrix.Translation((-c.x, -c.y, -lo.z)))
    return o


def sky(stops, cloud, cloud_amount, k=0.35):
    """Bầu trời tự phát sáng: chuyển màu theo chiều cao, mây khói nhiễu nhiều tầng."""
    m = Mat("sky")
    sep = m.node("ShaderNodeSeparateXYZ")
    m.put(sep.inputs[0], m.co)
    h = m.math("DIVIDE", sep.outputs[2], -BG_H * U)
    st = m.node("ShaderNodeMapping")
    m.put(st.inputs[0], m.co)
    st.inputs["Scale"].default_value = (1, 1, 2.6)
    n = m.node("ShaderNodeTexNoise")
    m.put(n.inputs["Vector"], st.outputs[0])
    n.inputs["Scale"].default_value = k
    n.inputs["Detail"].default_value = 9
    n.inputs["Roughness"].default_value = 0.62
    n.inputs["Distortion"].default_value = 0.8
    base = m.ramp(h, *stops)
    c = m.mix(m.math("MULTIPLY", m.ramp(n.outputs[0], (0.45, 0.0), (0.75, 1.0)), cloud_amount), base, cloud)
    m.set(Base_Color=(0, 0, 0, 1), Roughness=1.0, Emission_Color=c, Emission_Strength=1.0, Specular_IOR_Level=0.0)
    return prism([(-60, -60), (1060, -60), (1060, 960), (-60, 960)], -1500, -1498, m, 0)


def floor(mat, depth=520, rise=130, rough=0.0):
    f = sheet(lambda u, v: (-60 + u * 1120, G + v * (rise + 40), v * depth), 160, 60, mat, name="floor")
    if rough:
        roughen(f, rough, 0.02)
    return f


def castle():
    s = scene(samples=110, hdri="kloppenheim_02", env=0.25, tint="#B9A8FF", look="AgX - High Contrast")
    del s
    area(610, 250, -900, (500, 700, 0), 500, 620, "#C9A8FF")  # trăng rọi ngược
    area(-100, -200, 900, (500, 500, 0), 500, 1500, "#8C9CFF")
    brick = surface("brick", "castle_brick_07", 0.55, "#9A8FD0", 0.7, bump=(1.0, 5), edge=None, dirt="#07040F", gain=1.0, rough=0.7)
    far_brick = surface("farbrick", "castle_brick_01", 0.7, "#8878D8", 0.6, bump=(1.0, 5), dirt="#0A0618", rough=0.8)
    slate = surface("slate", "castle_brick_01", 1.4, "#3A3580", 0.9, bump=(1.0, 4), dirt="#05030C", rough=0.5)
    pave = surface("pave", "monastery_stone_floor", 0.30, "#A89AE0", 0.6, bump=(0.9, 5), dirt="#07040F", dirt_amount=0.5, rough=0.3)
    lit = glow("lit", "#FF7A10", 1.7)
    lit2 = glow("lit2", "#FF8A20", 1.6)
    au = gold("brass", "#A8702A", "#F0C070")

    # Trời, trăng, sao
    moon = Mat("moon")
    mn = moon.noise(1.1, 12, 0.62)
    vor = moon.node("ShaderNodeTexVoronoi", feature="SMOOTH_F1")
    moon.put(vor.inputs["Vector"], moon.co)
    vor.inputs["Scale"].default_value = 2.6
    mc = moon.mix(moon.ramp(mn, (0.4, 0.0), (0.66, 1.0)), "#7A5A9E", "#E9CFF0")
    mc = moon.mix(moon.ramp(vor.outputs[0], (0.05, 0.5), (0.14, 0.0)), mc, "#5E3F86")
    mlw = moon.node("ShaderNodeLayerWeight")
    mlw.inputs[0].default_value = 0.5
    moon.set(Base_Color=(0, 0, 0, 1), Roughness=1.0, Specular_IOR_Level=0.0, Emission_Color=mc, Emission_Strength=moon.ramp(mlw.outputs["Facing"], (0.0, 0.62), (0.75, 0.42), (1.0, 0.12)))
    group("0", [sky(((0.0, "#04030F"), (0.4, "#140A3C"), (0.75, "#4A1E7C"), (0.95, "#8A3F9A")), "#7A3AA8", 0.55), ellipsoid(610, 300, -1300, 172, 172, 60, 0, moon, 96)])
    star = [ellipsoid(random.uniform(0, 1000), random.uniform(0, 520), -1400, r, r, r, 0, glow(f"st{i}", random.choice(("#FFFFFF", "#CFE0FF", "#FFD9F0")), random.uniform(1, 5)), 8) for i in range(120) for r in (random.uniform(0.5, 1.6),)]
    group("0", star)

    def turret(x, w, top, d, mat, roof=1.8, windows=5, warm=lit):
        r = w / 2
        out = [sheet(lambda u, v: (x + math.cos(u * 6.2832) * r * (1 + 0.12 * v), top + v * (940 - top), d + math.sin(u * 6.2832) * r), 40, 30, mat)]
        out += [sheet(lambda u, v: (x + math.cos(u * 6.2832) * r * (1.0 + 0.22 * v), top - 6 + 26 * (1 - v), d + math.sin(u * 6.2832) * r * (1 + 0.22 * v)), 40, 4, mat)]
        out += [sheet(lambda u, v: (x + math.cos(u * 6.2832) * r * 1.34 * (1 - v) ** 1.12, top - 4 - v * w * roof, d + math.sin(u * 6.2832) * r * 1.34 * (1 - v) ** 1.12), 40, 24, slate)]
        out += [tube([(x, top - w * roof, d), (x, top - w * roof - w * 0.34, d)], w * 0.018 + 0.6, au, res=2), ellipsoid(x, top - w * roof, d, w * 0.05, w * 0.05, w * 0.05, 0, au, 12)]
        n = int(w / 9)
        for i in range(n):
            a = math.pi * (i + 0.5) / n
            out.append(prism([(x + math.cos(a) * r * 1.16 + q * 2.4, top - 8 - h) for q, h in ((-1, 0), (1, 0), (1, 9), (-1, 9))], d + math.sin(a) * r * 1.16 - 2, d + math.sin(a) * r * 1.16 + 3, mat, 0.4, 1))
        for i in range(windows):
            a = math.pi * random.uniform(0.22, 0.78)
            wx, wy, wd = x + math.cos(a) * r * 1.03, top + 34 + (i + random.random() * 0.6) * (240 / max(windows, 1)), d + math.sin(a) * r * 1.03
            ww = w * 0.045 + 1.6
            arch = [(wx - ww, wy + ww * 4.4), (wx - ww, wy)] + [(wx - ww * math.cos(t * math.pi / 8), wy - ww * 1.5 * math.sin(t * math.pi / 8)) for t in range(1, 8)] + [(wx + ww, wy), (wx + ww, wy + ww * 4.4)]
            out.append(prism(arch, wd - 2, wd + 2.4, warm if random.random() < 0.8 else slate, 0))
        return out

    for x, w, t, n in ((40, 70, 420, 6), (150, 44, 330, 5), (235, 90, 480, 5), (356, 48, 440, 4), (430, 66, 560, 2), (788, 60, 470, 4), (870, 96, 360, 7), (968, 56, 450, 4)):
        group("1", turret(x, w, t, -700, far_brick, random.uniform(1.6, 2.2), n, lit2))
    group("1", [prism([(-60, 640), (1060, 640), (1060, 960), (-60, 960)], -760, -700, far_brick, 0)])
    group("1", [prism([(x, 622), (x + 20, 622), (x + 20, 644), (x, 644)], -740, -698, far_brick, 1) for x in range(-40, 1040, 36)])

    # Tường thành gần, tháp hai bên, tượng thần đá đứng canh
    group("2", turret(18, 150, 300, -260, brick, 1.7, 7) + turret(988, 170, 270, -260, brick, 1.7, 7))
    wall = [prism([(-60, 648), (1060, 648), (1060, 960), (-60, 960)], -330, -250, brick, 2)]
    wall += [prism([(x, 618), (x + 30, 618), (x + 30, 654), (x, 654)], -320, -244, brick, 2) for x in range(-50, 1050, 52)]
    wall += [prism([(-60, 660), (1060, 660), (1060, 670), (-60, 670)], -250, -240, brick, 2)]
    for x in (300, 420, 540, 660, 780):
        a = [(x - 17, 772), (x - 17, 716)] + [(x - 17 * math.cos(t * math.pi / 10), 716 - 26 * math.sin(t * math.pi / 10)) for t in range(1, 10)] + [(x + 17, 716), (x + 17, 772)]
        wall += [prism(a, -249, -246, lit, 0), tube([(p[0], p[1], -243) for p in a], 4, brick, seg=10, res=2)]
        wall += [tube([(x, 690, -242), (x, 772, -242)], 1.6, slate, seg=8, res=2), tube([(x - 17, 735, -242), (x + 17, 735, -242)], 1.4, slate, seg=8, res=2)]
        point(x, 740, -190, 9, "#FF9A3A", 10)
    group("2", wall)
    statue = fit(model("gothic_statue"), 158, G + 4, -120, 300, 12)
    lion = fit(model("lion_head"), 893, 690, -120, 120, -18)
    base = [prism([(845, 688), (942, 688), (942, 700), (845, 700)], -180, -60, brick, 3), prism([(855, 700), (932, 700), (936, 778), (851, 778)], -170, -70, brick, 3)]
    group("2", [statue, lion, *base])
    area(158, 420, 260, (158, 640, -120), 90, 160, "#C9B8FF")
    area(900, 520, 260, (893, 640, -120), 90, 140, "#C9B8FF")

    # Sân đá ướt trăng
    group("3", [floor(pave)])
    carpet = surface("carpet", "velour_velvet", 1.6, "#8E0F3A", 0.95, bump=(0.4, 1), dirt_amount=0.3, gain=2.0, rough=0.8)
    group("3", [sheet(lambda u, v: (470 + u * 280 + (u - 0.5) * v * 120, G + 1 + v * 168, v * 520 + 2), 60, 40, carpet)])
    group("3", [tube([(470 + k * 280 + (k - 0.5) * v * 120, G + 1 + v * 168, v * 520 + 4) for v in (0, 0.5, 1)], 3, au, res=6) for k in (0, 1)])

    # Tiền cảnh: cột đá, cờ rủ, giá nến
    def column(x, k):
        out = [sheet(lambda u, v: (x + math.cos(u * 6.2832) * (46 + 2.4 * abs(math.sin(u * 6.2832 * 9))), -40 + v * 1000, 700 + math.sin(u * 6.2832) * 46), 220, 8, brick)]
        out += [sheet(lambda u, v, y=y, r=r, t=t: (x + math.cos(u * 6.2832) * (r + t * math.cos(v * 6.2832)), y + t * math.sin(v * 6.2832), 700 + math.sin(u * 6.2832) * (r + t * math.cos(v * 6.2832))), 60, 14, m) for y, r, t, m in ((70, 50, 9, brick), (92, 48, 4, au), (806, 52, 10, brick), (790, 49, 4, au), (846, 60, 16, brick))]
        return out
    group("4", column(6, 1) + column(1000, -1))
    flag = Mat("flag")
    fn_ = flag.noise(6, 6)
    flag.set(Base_Color=flag.mix(fn_, "#24083F", "#5A1670"), Roughness=0.8, Sheen_Weight=0.6, Sheen_Tint=rgb("#FF9AE0"))
    for x in (140, 838):
        group("4", [sheet(lambda u, v, x=x: (x + (u - 0.5) * 74 * (1 - 0.05 * v), -40 + v * (250 + 34 * abs(u - 0.5) * -2 + 30), 640 + math.sin(u * 14 + v * 2) * 7 + math.sin(v * 5) * 5), 60, 60, flag, thick=1.5)])
        group("4", [ring(x, 110, 655, 21, 2.2, au), text("401", x, 110, 654, 17, au, 0.8, 0.2), tube([(x - 46, -8, 648), (x + 46, -8, 648)], 4, au, res=2)])
    area(300, 300, -200, (6, 500, 700), 200, 420, "#B07AFF")
    area(700, 300, -200, (1000, 500, 700), 200, 420, "#FF8AD0")
    return {"1": fog("#4A2388", 0.35, 0.85, 380, 760), "2": fog("#2A1460", 0.0, 0.35, 420, 780)}


def reactor():
    scene(samples=110, hdri="brown_photostudio_02", env=0.22, tint="#FFB48A", look="AgX - High Contrast")
    area(600, 330, -900, (500, 700, 0), 400, 520, "#FF7A2A")
    area(-100, -200, 900, (500, 500, 0), 500, 1500, "#8FB4FF")
    iron = surface("iron", "metal_plate_02", 0.35, "#9A8A8A", 0.6, metallic=0.85, bump=(0.5, 3), edge="#FFD9B8", edge_amount=0.7, dirt="#050304", rough=0.4)
    rust = surface("rust", "rusty_metal_02", 0.4, "#C7886A", 0.4, metallic=0.4, bump=(0.8, 4), dirt="#050304", rough=0.6)
    paint = surface("paint", "rusty_painted_metal", 0.4, "#D9702A", 0.8, metallic=0.5, bump=(0.5, 3), edge="#FFD9A8", dirt="#050304", gain=1.4, rough=0.45)
    grate = surface("grate", "metal_plate", 0.32, "#A08C86", 0.5, metallic=0.9, bump=(0.9, 5), dirt="#050304", rough=0.42)
    copper = gold("copper", "#B0602A", "#FFC08A", "#1E0803", 0.3)
    warm = glow("warm", "#FF6A08", 2.2)
    cool = glow("cool", "#0A9CFF", 2.2)
    cx, cy = 600, 330

    # Lò phản ứng: mặt trời nhân tạo trong lồng thép
    sun = Mat("sun")
    n = sun.noise(1.4, 12, 0.72)
    lw = sun.node("ShaderNodeLayerWeight")
    lw.inputs[0].default_value = 0.5
    sun.set(Base_Color=(0, 0, 0, 1), Roughness=1.0, Specular_IOR_Level=0.0, Emission_Color=sun.mix(sun.ramp(n, (0.38, 0.0), (0.62, 1.0)), "#FF3A05", "#FFC24A"), Emission_Strength=sun.ramp(lw.outputs["Facing"], (0.0, 0.95), (1.0, 0.3)))
    group("0", [sky(((0.0, "#0A0408"), (0.45, "#3A0F0C"), (0.8, "#A03A10"), (1.0, "#5A1C0C")), "#C24A12", 0.5), ellipsoid(cx, cy, -1200, 142, 142, 142, 0, sun, 96)])
    for r, t, m in ((196, 13, iron), (176, 4, copper), (222, 5, rust), (270, 8, iron)):
        group("0", [ring(cx, cy, -1130, r, t, m, n=140)])
    for i in range(12):
        a = i * math.pi / 6 + 0.13
        p = lambda r, da=0.0: (cx + math.cos(a + da) * r, cy + math.sin(a + da) * r)
        group("0", [prism([p(150, -0.05), p(150, 0.05), p(214, 0.075), p(214, -0.075)], -1140, -1104, paint, 3), prism([p(214, -0.03), p(214, 0.03), p(272, 0.03), p(272, -0.03)], -1140, -1116, iron, 2), prism([p(168, -0.02), p(168, 0.02), p(196, 0.03), p(196, -0.03)], -1104, -1101, warm, 0)])
    point(cx, cy, -1000, 260, "#FF7A2A", 60)

    def stack(x, w, top, d):
        r = w / 2
        o = [sheet(lambda u, v: (x + math.cos(u * 6.2832) * r * (0.8 + 0.3 * v * v), top + v * (940 - top), d + math.sin(u * 6.2832) * r * (0.8 + 0.3 * v * v)), 40, 30, rust)]
        o += [ring(x, top + yy, d, r * k, 0.1, rust, squash=0.01) for yy, k in ()]
        o += [sheet(lambda u, v, yy=yy: (x + math.cos(u * 6.2832) * (r * 0.86 + 3 * math.cos(v * 6.2832)), top + yy + 4 * math.sin(v * 6.2832), d + math.sin(u * 6.2832) * (r * 0.86 + 3 * math.cos(v * 6.2832))), 40, 10, iron) for yy in (0, 40, 120)]
        o += [prism([(x + dx, top + yy), (x + dx + 9, top + yy), (x + dx + 9, top + yy + 6), (x + dx, top + yy + 6)], d + r - 4, d + r + 3, random.choice((warm, warm, cool)), 0) for dx in (-r * 0.4, 0) for yy in (70, 96, 160, 190, 250)]
        return o
    for x, w, t in ((60, 100, 350), (190, 64, 450), (300, 80, 520), (820, 60, 500), (930, 110, 320)):
        group("1", stack(x, w, t, -700))

    def gantry(y, d, m):
        o = [prism([(-60, y), (1060, y), (1060, y + 13), (-60, y + 13)], d - 40, d, m, 2)]
        o += [tube([(-60, y - 34, d), (1060, y - 34, d)], 2.4, m, res=1, seg=10), tube([(-60, y - 18, d), (1060, y - 18, d)], 1.6, m, res=1, seg=10)]
        o += [tube([(x, y, d), (x, y - 34, d)], 2, m, res=1, seg=8) for x in range(-40, 1050, 44)]
        o += [tube([(x, y + 13, d - 20), (x + 60, 940, d - 20)], 4, m, res=1, seg=8) for x in range(-40, 1050, 120)]
        return o
    group("1", gantry(600, -640, iron))
    group("2", gantry(684, -260, iron))
    pump = fit(model("old_military_compressor"), 168, G + 4, -90, 210, 30)
    group("2", [pump])

    def pipe(pts, r, m=paint):
        o = [tube(pts, r, m, seg=28, res=10)]
        for a, b in zip(pts, pts[1:]):
            q = [(p + s) / 2 for p, s in zip(a, b)]
            v = Vector(b) - Vector(a)
            v.normalize()
            o.append(tube([tuple(Vector(q) - v * r * 0.32), tuple(Vector(q) + v * r * 0.32)], r * 1.28, iron, seg=28, res=1))
        return o
    group("2", pipe([(-40, 170, -200), (70, 176, -200), (128, 220, -200), (134, 340, -200), (110, 470, -200), (60, 520, -200), (50, 660, -200), (50, 940, -200)], 24))
    group("2", pipe([(1040, 230, -200), (930, 236, -200), (880, 290, -200), (876, 420, -200), (900, 520, -200), (950, 560, -200), (960, 700, -200), (960, 940, -200)], 27))
    group("2", pipe([(-40, 84, -230), (150, 88, -230), (222, 60, -230), (232, -40, -230)], 15, copper) + pipe([(1040, 116, -230), (850, 112, -230), (786, 76, -230), (776, -40, -230)], 17, copper))
    for x, y in ((134, 300), (878, 352)):
        group("2", [ring(x, y, -166, 22, 3, copper), ellipsoid(x, y, -172, 20, 20, 4, 0, glow("dial", "#FFE2B0", 0.7), 40), tube([(x, y, -164), (x + 11, y - 11, -164)], 1.8, glow("hand", "#FF1A2E", 4), res=1), *[tube([(x + math.cos(a) * 14, y + math.sin(a) * 14, -165), (x + math.cos(a) * 18, y + math.sin(a) * 18, -165)], 0.9, iron, res=1, seg=8) for a in [i * 0.52 + 2.4 for i in range(10)]]])
    for x in (330, 450, 570, 690, 810):
        group("2", [prism([(x - 16, 712), (x + 16, 712), (x + 16, 760), (x - 16, 760)], -256, -250, iron, 2), prism([(x - 11, 718), (x + 11, 718), (x + 11, 730), (x - 11, 730)], -251, -248, warm, 0), prism([(x - 11, 738), (x - 3, 738), (x - 3, 746), (x - 11, 746)], -251, -248, cool, 0)])
        point(x, 735, -200, 6, "#FF8A3A", 8)
    area(168, 420, 260, (168, 680, -90), 90, 120, "#FFE2C0")

    group("3", [floor(grate)])
    haz = Mat("hazard")
    sep = haz.node("ShaderNodeSeparateXYZ")
    haz.put(sep.inputs[0], haz.co)
    st = haz.ramp(haz.math("FRACT", haz.math("MULTIPLY", haz.math("ADD", sep.outputs[0], haz.math("MULTIPLY", sep.outputs[1], 1.0)), 2.0)), (0.48, 0.0), (0.52, 1.0))
    wear = haz.ramp(haz.noise(5, 9, 0.7), (0.42, 0.0), (0.6, 1.0))
    haz.set(Base_Color=haz.mix(wear, "#2A1C14", haz.mix(st, "#0C0A0A", "#F0A012")), Roughness=0.5, Metallic=0.2)
    group("3", [sheet(lambda u, v: (-60 + u * 1120, G + 3 + v * 14, v * 46 + 3), 120, 4, haz)])
    group("3", [tube([(x + (x - 500) * v * 0.0, G + 2 + v * 168, v * 520 + 3) for v in (0, 0.5, 1)], 2.4, warm, res=3, seg=8) for x in (380, 840)])

    chain = []
    for x, y1 in ((250, 210), (700, 150)):
        for i in range(int((y1 + 40) / 13)):
            chain.append(tube([(x + math.cos(a) * (4.4 if i % 2 else 1.4), -40 + i * 13 + math.sin(a) * 8.6, 640 + math.cos(a) * (1.4 if i % 2 else 4.4)) for a in [k * 6.2832 / 10 for k in range(11)]], 1.7, iron, seg=8, res=2))
        chain.append(tube([(x, y1, 640), (x, y1 + 18, 640), (x + 13, y1 + 30, 640), (x + 6, y1 + 46, 640), (x - 10, y1 + 40, 640)], [4, 4.6, 4.6, 4, 0.8], iron))
    group("4", chain)
    group("4", pipe([(20, -60, 700), (20, 200, 700), (24, 520, 700), (10, 960, 700)], 44, rust) + pipe([(984, -60, 700), (984, 260, 700), (980, 560, 700), (992, 960, 700)], 48, rust))
    group("4", pipe([(76, -60, 690), (78, 160, 690), (74, 420, 690), (-40, 480, 690)], 13, copper))
    area(300, 300, -200, (6, 500, 700), 200, 420, "#FF7A2A")
    area(700, 300, -200, (1000, 500, 700), 200, 420, "#FF7A2A")
    return {"1": fog("#8A3212", 0.35, 0.85, 380, 760), "2": fog("#4A1A10", 0.0, 0.3, 420, 780)}


def cavern():
    scene(samples=110, hdri="kloppenheim_02", env=0.2, tint="#FFA0D0", look="AgX - High Contrast")
    area(600, 380, -1000, (500, 700, 0), 400, 620, "#FF3F94")
    area(-100, -200, 900, (500, 500, 0), 500, 800, "#8FE0FF")
    stone = surface("cave", "rock_boulder_cracked", 0.30, "#B07AC0", 0.7, bump=(1.0, 8), dirt="#07030C", gain=1.1, rough=0.55)
    deep = surface("deep", "cliff_side", 0.30, "#C060A8", 0.7, bump=(1.0, 8), dirt="#0A0412", gain=1.2, rough=0.8)
    wet = surface("wet", "rock_wall_10", 0.24, "#9A6AB0", 0.6, bump=(1.0, 6), dirt="#07030C", dirt_amount=0.5, gain=0.8, rough=0.4)
    lava = glow("rift", "#FF1F80", 5)

    def ice(name, a, b, power):
        m = Mat(name)
        lw = m.node("ShaderNodeLayerWeight")
        lw.inputs[0].default_value = 0.35
        n = m.noise(1.3, 8)
        m.set(Base_Color=m.mix(n, a, b), Roughness=0.08, Coat_Weight=1.0, Transmission_Weight=0.25, Emission_Color=m.mix(lw.outputs["Facing"], b, a), Emission_Strength=m.math("MULTIPLY", m.ramp(n, (0.3, 0.25), (0.7, 1.0)), power))
        return m.bump((n, 0.4, 4))
    jade, rose = ice("jade", "#012028", "#0FB8A4", 0.42), ice("rose", "#3A062C", "#F03A98", 0.42)

    def crystal(x, y, d, ang, length, r, mat):
        from mathutils import Euler
        n = 6
        vs = [Vector((math.cos(i / n * 6.2832 + 0.35) * rr * random.uniform(0.85, 1.15), math.sin(i / n * 6.2832 + 0.35) * rr, ln)) for ln, rr in ((-length * 0.1, r * 0.8), (length * random.uniform(0.7, 0.8), r), (length, 0.03)) for i in range(n)]
        m = Euler((random.uniform(-0.25, 0.25), math.radians(ang), 0)).to_matrix()
        fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(2) for i in range(n)] + [tuple(range(n))]
        o = add("crystal", [P(x, y, d) + (m @ v) * U for v in vs], fs, mat, smooth=False)
        mod(o, "BEVEL", width=r * 0.05 * U, segments=2)
        return apply(o)

    def cluster(x, y, d, k, mat, n=9):
        o = [crystal(x, y, d, 0, 200 * k, 24 * k, mat)]
        for i in range(n):
            a = random.uniform(-58, 58)
            o.append(crystal(x + a * 0.7 * k, y + 6, d + random.uniform(-20, 30) * k, a, random.uniform(60, 150) * k * (1 - abs(a) / 110), random.uniform(9, 19) * k, mat))
        return o

    def crag(pts, d, mat, rough=16, seed=0.0, thick=90):
        """Vách đá: khối trứng chồng nhau, đẩy gồ ghề mạnh."""
        balls = [(x, y, d + random.uniform(-20, 20), rx, ry, thick) for x, y, rx, ry in pts]
        return blob(balls, mat, voxel=7, smooth=4, rough=rough, freq=0.012 + seed)

    # Miệng hang sáng rực phía xa
    mouth = Mat("mouth")
    sep = mouth.node("ShaderNodeSeparateXYZ")
    mouth.put(sep.inputs[0], mouth.co)
    dx = mouth.math("DIVIDE", mouth.math("SUBTRACT", sep.outputs[0], 6.0), 5.2)
    dz = mouth.math("DIVIDE", mouth.math("ADD", sep.outputs[2], 3.8), 4.6)
    rr = mouth.math("SQRT", mouth.math("ADD", mouth.math("POWER", dx, 2.0), mouth.math("POWER", dz, 2.0)))
    nn = mouth.noise(0.5, 10, 0.65)
    q = mouth.math("ADD", rr, mouth.math("MULTIPLY", mouth.math("SUBTRACT", nn, 0.5), 0.9))
    mouth.set(Base_Color=(0, 0, 0, 1), Roughness=1.0, Specular_IOR_Level=0.0, Emission_Color=mouth.ramp(q, (0.0, "#FFB0D0"), (0.22, "#E0307E"), (0.55, "#5A1048"), (1.0, "#0E0416")), Emission_Strength=1.0)
    group("0", [prism([(-60, -60), (1060, -60), (1060, 960), (-60, 960)], -1500, -1498, mouth, 0)])

    group("1", [crag([(x, 40 + random.uniform(-30, 40), 70, random.uniform(90, 170)) for x in range(-20, 1060, 80)], -700, deep, 26), crag([(x, 760 + random.uniform(-30, 20), 80, random.uniform(80, 150)) for x in range(-20, 1060, 80)], -700, deep, 24, 0.002)])
    for x, k in ((290, 1.0), (850, 1.25), (440, 0.5)):
        group("1", cluster(x, 672, -620, k, rose))

    left = fit(model("rock_face_02"), 10, G + 40, -260, 900, 8)
    right = fit(model("namaqualand_cliff_02"), 990, G + 30, -260, 420, -20)
    for o, seed in ((left, 0), (right, 1)):
        o.data.materials.clear()
        o.data.materials.append(stone.m)
    group("2", [left, right])
    group("2", [crag([(x, 806 + random.uniform(-14, 14), 70, random.uniform(44, 84)) for x in range(-20, 1060, 70)], -230, stone, 14, 0.004)])
    group("2", [tube([(x, -40, -200), (x + random.uniform(-6, 6), y * 0.5, -196), (x + random.uniform(-8, 8), y, -196)], [w, w * 0.5, 0.6], stone, seg=18) for x, y, w in ((210, 150, 26), (262, 230, 20), (330, 120, 24), (420, 90, 18), (700, 100, 20), (770, 210, 26), (836, 150, 22), (905, 280, 30), (120, 260, 30))])
    group("2", cluster(118, 768, -110, 1.35, jade, 12) + cluster(930, 768, -110, 1.5, jade, 12) + cluster(330, 772, -120, 0.5, jade, 6) + cluster(742, 772, -120, 0.42, jade, 6))
    for x, y, p in ((118, 640, 50), (930, 630, 60), (330, 730, 14), (742, 730, 14)):
        point(x, y, -20, p, "#2FFFE0", 20)

    f = floor(wet, rough=5)
    group("3", [f])
    rift = [(424, 24, 80), (500, 12, 40), (580, 6, 20), (660, 8, 26), (736, 14, 46), (850, 28, 92)]
    group("3", [tube([(x, G + dy + random.uniform(-2, 2), d + 6) for x, dy, d in rift], [1, 5, 7, 7, 5, 1], lava, seg=14), tube([(560, G + 10, 34), (590, G + 34, 110), (570, G + 60, 190), (610, G + 96, 300)], [4, 4, 2.6, 0.6], lava, seg=12), tube([(690, G + 14, 48), (730, G + 40, 130), (724, G + 74, 230)], [4, 3, 0.5], lava, seg=12)])
    point(620, G - 20, 60, 70, "#FF2F88", 30)
    group("3", [blob([(x, G + 30 + d * 0.3, d, r, r * 0.7, r)], stone, voxel=2.4, smooth=4, rough=5, freq=0.05 + i * 0.003) for i, (x, d, r) in enumerate(((250, 60, 15), (400, 110, 22), (880, 90, 20), (780, 160, 16), (120, 150, 26)))])

    group("4", [tube([(x, -60, 700), (x + k * 8, y * 0.5, 706), (x + k * 14, y, 706)], [w, w * 0.55, 1], stone, seg=22) for x, y, w, k in ((-6, 430, 70, 1), (74, 250, 44, 1), (150, 130, 34, 1), (1006, 470, 76, -1), (930, 280, 48, -1), (850, 150, 36, -1), (220, 70, 26, 1), (780, 80, 28, -1))])
    group("4", [crag([(-10, 900, 90, 130), (60, 930, 80, 80), (1010, 890, 90, 140), (940, 930, 80, 90)], 700, stone, 14, 0.006)])
    group("4", cluster(84, 880, 760, 0.6, jade, 6) + cluster(930, 884, 760, 0.7, rose, 6))
    area(300, 300, -200, (6, 500, 700), 200, 420, "#FF4FA0")
    area(700, 300, -200, (1000, 500, 700), 200, 420, "#4FE3D0")
    return {"1": fog("#6A1450", 0.3, 0.8, 300, 760), "2": fog("#3A0C38", 0.0, 0.3, 420, 800)}


posts = {"castle": castle, "reactor": reactor, "cavern": cavern}[PLACE]()
lap("dựng xong")
SCALE = {"0": 1.0, "1": 1.0, "2": 1.4, "3": 1.4, "4": 1.2}
if os.environ.get("ART_GLB"):
    import glb
    glb.shapes(f"place-{PLACE}", {f"l{n}": layers[n] for n in "124"}, 15000)
elif DRAFT:
    k = 0.7
    total = None
    for n in "01234":
        px = bloom(shoot(BOX, k, set(layers[n])), k, 0.7)
        if n in posts:
            px = posts[n](px, BOX, k)
        total = px.copy() if total is None else np.concatenate([total[..., :3] * (1 - px[..., 3:]) + px[..., :3] * px[..., 3:], np.ones_like(px[..., 3:])], -1)
        lap(f"lớp {n}")
    save(total, pathlib.Path(DRAFT) / f"{PLACE}.png")
else:
    for n in ARGS[1:] or "01234":
        s = bpy.context.scene
        s.render.film_transparent = n != "0"
        px = bloom(shoot(BOX, SCALE[n], set(layers[n])), SCALE[n], 0.7)
        if n in posts:
            px = posts[n](px, BOX, SCALE[n])
        save(px, OUT / "places" / f"{PLACE}-{n}.webp", 82)
        lap(f"lớp {n}")
