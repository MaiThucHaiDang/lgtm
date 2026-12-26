"""Đồ nhỏ quanh game. Chạy: props.py -- chests [wood|silver|gold …] | life [tên mảnh …]

`chests`: ba rương thưởng, mỗi cái một ảnh đóng và một ảnh mở cùng khung, ra `src/ui/art/chest-*.webp`.
`life`: sinh vật bay và Tự Tin của đấu trường 2D, ra `src/arena/art/life/`, cùng toạ độ với bản vẽ trong `life.ts`.
"""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403
from mathutils import Matrix

WHAT, *ONLY = ARGS
UI = OUT.parents[1] / "ui/art"
random.seed(11)
dark = None  # đen bóng: mắt, lỗ khoá


def studio(**kw):
    """Dựng cảnh mới. Cảnh mới xoá sạch chất liệu cũ nên màu đen bóng cũng phải làm lại."""
    global dark
    scene(samples=160, look="AgX - High Contrast", exposure=0.35, **kw)
    dark = metal("dark", "#0B0E1C", 0.12)
    dark.set(Metallic=0.0, Coat_Weight=1.0)


def plain(name, a, b, rough=0.4, k=6, coat=0.5, bump=0.25, sub=0.0):
    """Chất liệu không kim loại, hai màu loang vào nhau, khe hơi tối."""
    m = Mat(name)
    n = m.noise(k, 7)
    c = m.mix(m.ramp(n, (0.35, 0.0), (0.68, 1.0)), a, b)
    ao = m.ramp(m.grime(8), (0.25, 0.0), (0.85, 1.0))
    c = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1.0, ao), 0.7), c, "#0B0610")
    m.set(Base_Color=c, Roughness=rough, Coat_Weight=coat, Subsurface_Weight=sub, Subsurface_Radius=(0.08, 0.05, 0.03))
    return m.bump((n, bump, 1.5))


# ── Rương ────────────────────────────────────────────────────────────
# Đáy rương ở y = 0, thân cao 42, nắp là nửa ống nằm ngang có bản lề ở mép sau.

W, D, H, R = 50, 31, 42, 31  # nửa bề ngang, nửa bề sâu, cao thân, bán kính nắp


def along(pts, x0, x1, mat, bevel=1.0, seg=2):
    """Thanh dài theo chiều ngang, mặt cắt `pts` là các điểm (y, d)."""
    n = len(pts)
    vs = [P(x0, y, d) for y, d in pts] + [P(x1, y, d) for y, d in pts]
    fs = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = add("along", vs, fs, mat, smooth=False)
    mod(o, "BEVEL", width=bevel * U, segments=seg, limit_method="ANGLE")
    apply(o)
    o.data.shade_smooth()
    mod(o, "WEIGHTED_NORMAL", keep_sharp=True)
    return o


def slab(x0, x1, y0, y1, d0, d1, mat, bevel=1.0):
    return along([(y0, d0), (y1, d0), (y1, d1), (y0, d1)], x0, x1, mat, bevel)


def arc(a0, a1, r0, r1, x0, x1, mat, bevel=1.0, n=8):
    """Miếng cong ôm theo nắp. Góc 0 là mép trước, 180 là bản lề."""
    at = lambda r, a: (-H - math.sin(math.radians(a)) * r * 0.86, math.cos(math.radians(a)) * r)  # noqa: E731
    angles = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
    return along([at(r1, a) for a in angles] + [at(r0, a) for a in reversed(angles)], x0, x1, mat, bevel)


def rivet(x, y, d, mat, r=2.6):
    return ellipsoid(x, y, d, r, r, r * 0.8, 0, mat, 16)


def chest(kind):
    if kind == "wood":
        side = Mat("plank")
        s = side.node("ShaderNodeMapping")
        side.put(s.inputs["Vector"], side.co)
        s.inputs["Scale"].default_value = (0.9, 9, 9)
        grain = side.node("ShaderNodeTexNoise")
        side.put(grain.inputs["Vector"], s.outputs[0])
        grain.inputs["Scale"].default_value = 3.2
        grain.inputs["Detail"].default_value = 8
        c = side.ramp(grain.outputs[0], (0.32, "#5A2A0E"), (0.5, "#A65A22"), (0.7, "#DE9248"))
        ao = side.ramp(side.grime(6), (0.3, 0.0), (0.9, 1.0))
        side.set(Base_Color=side.mix(side.math("MULTIPLY", side.math("SUBTRACT", 1.0, ao), 0.85), c, "#1C0A04"), Roughness=0.5, Coat_Weight=0.25)
        side.bump((grain.outputs[0], 0.6, 2.5))
        band, trim = metal("iron", "#6F7788", 0.36), metal("brass", "#C98A35", 0.3)
        jewel = None
    elif kind == "silver":
        side, trim = metal("steel", "#9FB0CE", 0.34, "#141A2E"), metal("silver", "#EEF4FF", 0.18, "#2A3350")
        band = metal("blue", "#1D4FC0", 0.26, "#050A20")
        band.set(Metallic=0.4, Coat_Weight=0.9)
        jewel = gem("sapphire", "#0A4DFF", 0.35)
    else:
        side, trim = metal("au", "#F2A21C", 0.3, "#4A2006"), metal("pale", "#FFDC84", 0.16, "#6A3206")
        band = metal("wine", "#B00E30", 0.26, "#1A0208")
        band.set(Metallic=0.35, Coat_Weight=0.9)
        jewel = gem("ruby", "#F00A34", 0.35)
    rows = 3 if kind == "wood" else 1
    base, lid = [], []
    h = (H - 4) / rows
    for i in range(rows):
        y0, y1 = -H + i * h, -H + (i + 1) * h - 0.6
        base += [slab(-W, W, y0, y1, D - 5, D, side, 1.3), slab(-W, W, y0, y1, -D, -D + 5, side, 1.3)]
        base += [slab(k * W - 5 * (k > 0), k * W + 5 * (k < 0), y0, y1, -D + 5, D - 5, side, 1.3) for k in (-1, 1)]
    base.append(slab(-W, W, -6, -1, -D, D, side))
    n = 6 if kind == "wood" else 1
    for i in range(n):
        lid.append(arc(180 / n * i + 0.6, 180 / n * (i + 1) - 0.6, R - 4.5, R, -W, W, side, 1.2, 4 if n > 1 else 24))
    lid += [arc(0, 180, 0.01, R - 1, k * W - 4 * (k > 0), k * W + 4 * (k < 0), side, 0.6, 24) for k in (-1, 1)]
    # Đai: hai đầu dày, giữa hai đai mảnh; rương bạc và vàng chỉ có đai đầu, giữa để chỗ cho ngọc.
    wide = 10 if kind == "gold" else 8
    spots = [(-W - 1.5, -W + wide), (W - wide, W + 1.5)] + ([(-24, -17), (17, 24)] if kind == "wood" else [])
    for x0, x1 in spots:
        base += [slab(x0, x1, -H, 0, D - 2, D + 2.4, band, 1.0), slab(x0, x1, -4, 1, -D, D + 2.4, band)]
        lid.append(arc(0, 180, R - 2, R + 2.4, x0, x1, band, 1.0, 24))
        xm = (x0 + x1) / 2
        base += [rivet(xm, y, D + 2.6, trim) for y in (-34, -9)]
        lid += [rivet(xm, -H - math.sin(a) * R * 0.93, math.cos(a) * (R + 2.4), trim) for a in (0.35, 1.0)]
    base += [slab(k * W - 1.8, k * W + 1.8, -H, 0, k2 * (D - 3) - 5, k2 * (D - 3) + 5, band) for k in (-1, 1) for k2 in (-1, 1)]
    base += [slab(-W - 1.8, W + 1.8, -H - 0.5, -H + 6, D - 3, D + 3, band), slab(-W - 1.8, W + 1.8, -6, 1.5, D - 3, D + 3, band)]
    base += [slab(k * W - 2, k * W + 2, -H - 0.5, -H + 6, -D, D, band) for k in (-1, 1)]
    lid.append(slab(-W - 1.8, W + 1.8, -H - 6, -H - 0.6, D - 3, D + 3.2, band))
    lid += [slab(k * W - 2, k * W + 2, -H - 6, -H - 0.6, -D, D, band) for k in (-1, 1)]
    # Ổ khoá to để ở cỡ 44 px vẫn nhận ra.
    base += [prism([(-11, -39), (11, -39), (11, -24), (0, -15), (-11, -24)], D + 2, D + 7, trim, 1.4), ellipsoid(0, -31, D + 7, 3.6, 3.6, 1.6, 0, dark, 20), prism([(-1.7, -30), (1.7, -30), (2.6, -21), (-2.6, -21)], D + 6, D + 7.6, dark, 0.4)]
    lid.append(slab(-6.5, 6.5, -H - 13, -H + 5, D + 2.6, D + 6, trim, 1.4))
    if jewel:
        a = 0.95
        y, d = -H - math.sin(a) * R * 0.88, math.cos(a) * R
        lid += [ellipsoid(0, y, d, 13, 9.5, 5, 0, trim, 32, -35), ellipsoid(0, y - 1.5, d + 2.6, 9, 6.5, 6, 0, jewel, 24, -35)]
        base += [ellipsoid(k * 28, -21, D + 1, 7, 7, 2.6, 0, trim, 24) for k in (-1, 1)] + [ellipsoid(k * 28, -21, D + 3, 4.4, 4.4, 3.2, 0, jewel, 20) for k in (-1, 1)]
    if kind == "gold":  # chân sư tử và vương miện nhỏ cho rương to nhất
        base += [ellipsoid(k * (W - 4), 2, D - 2, 8, 6, 7, 0, trim, 24) for k in (-1, 1)]
        lid += [prism([(-17, -H - 27), (-20, -H - 41), (-10, -H - 34), (0, -H - 46), (10, -H - 34), (20, -H - 41), (17, -H - 27)], 3, 7, trim, 1.2)] + [ellipsoid(x, y, 5, 2.8, 2.8, 2.8, 0, jewel, 16) for x, y in ((-20, -H - 42), (0, -H - 47), (20, -H - 42))]
    return base, lid


def loot(kind):
    """Đống xu và ngọc trồi lên khỏi miệng rương."""
    au = gold("coin", "#FFAE1C", "#FFE27A", "#5A2604", 0.24)
    au.set(Emission_Color=rgb("#FF9A12"), Emission_Strength=0.18)
    colors = {"wood": ("#FF4D6D",), "silver": ("#0F5BFF", "#F0103C"), "gold": ("#06B862", "#F0103C", "#0F5BFF", "#8A1CF0")}[kind]
    gems = [gem(f"g{c}", c, 0.3, 0.12) for c in colors]
    high = {"wood": 8, "silver": 13, "gold": 19}[kind]
    out = [ellipsoid(0, -H + 6, 0, W - 7, high + 4, D - 7, 0, au, 40)]
    top = lambda x, d: -H + 6 - (high + 4) * math.sqrt(max(0, 1 - (x / (W - 7)) ** 2 - (d / (D - 7)) ** 2))  # noqa: E731
    for i in range(64):
        x, d = random.uniform(-W + 10, W - 10), random.uniform(-D + 10, D - 8)
        o = tube([(0, 0, -1.2), (0, 0, 1.2)], 8.4, au, seg=24, name="coin", res=1)
        mod(o, "BEVEL", width=0.5 * U, segments=2, limit_method="ANGLE")
        apply(o)
        o.matrix_world = Matrix.Translation(P(x, min(-H + 3, top(x, d)) - 1, d)) @ Matrix.Rotation(random.uniform(0.5, 1.5), 4, "X") @ Matrix.Rotation(random.uniform(-0.7, 0.7), 4, "Z")
        out.append(o)
    for i in range({"wood": 1, "silver": 3, "gold": 6}[kind]):
        m = gems[i % len(gems)]
        x = {"wood": [16], "silver": [-24, 22, 2], "gold": [-29, 28, -10, 13, 0, -20]}[kind][i]
        d = 10 - (i % 3) * 7
        y = top(x, d) - 5
        r = 8.5
        ring_ = [(math.cos(a) * r, math.sin(a) * r) for a in [k * math.pi / 4 for k in range(8)]]
        vs = [P(0, r * 0.95, 0)] + [P(a, 0, b) for a, b in ring_] + [P(a * 0.6, -r * 0.45, b * 0.6) for a, b in ring_]
        o = add("gem", vs, [(0, 1 + k, 1 + (k + 1) % 8) for k in range(8)] + [(1 + k, 1 + (k + 1) % 8, 9 + (k + 1) % 8, 9 + k) for k in range(8)] + [tuple(range(9, 17))], m, smooth=False)
        o.matrix_world = Matrix.Translation(P(x, y, d)) @ Matrix.Rotation(random.uniform(-0.5, 0.5), 4, "Y") @ Matrix.Rotation(0.5, 4, "X")
        out.append(o)
    return out


BOX = (-80, -127, 160, 160)  # một khung cho cả đóng lẫn mở, đổi ảnh không bị nhảy
VIEW = Matrix.Rotation(math.radians(24), 4, "X") @ Matrix.Rotation(math.radians(-22), 4, "Z")


def halo(px, scale):
    """Luồng sáng vàng phụt lên từ miệng rương: phủ lên lòng nắp và toả ra ngoài."""
    h, w = px.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w] / scale
    x, y = xx + BOX[0], yy + BOX[1]
    up = np.clip((-38 - y) / 86, 0, 1)
    ray = 0.72 + 0.28 * np.sin(np.arctan2(x, 10 - y) * 20 + 0.6)
    k = np.exp(-((x / (40 + up * 22)) ** 2)) * (1 - up) ** 1.1 * np.clip((-38 - y) / 12, 0, 1) * ray * 0.8
    a = px[..., 3]
    out = a + k * (1 - a)
    glow_ = np.array([1.0, 0.74, 0.24]) * k[..., None]
    col = (1 - (1 - px[..., :3] * a[..., None]) * (1 - glow_)) / np.maximum(out, 1e-4)[..., None]
    return np.concatenate([col, out[..., None]], -1).clip(0, 1)


def chests():
    for kind in ONLY or ("wood", "silver", "gold"):
        for state in ("dong", "mo"):
            random.seed(11)
            studio(env=0.75, tint="#E8ECFF")
            area(-170, -260, 420, (0, -40, 0), 130, 95, "#FFF2DE")
            area(-260, -60, -150, (0, -40, 0), 160, 70, "#6FA8FF")
            area(270, -120, -120, (0, -40, 0), 150, 80, "#FFB45E")
            base, lid = chest(kind)
            things = base + lid
            if state == "mo":
                hinge = Matrix.Translation(P(0, -H, -D))
                for o in lid:
                    o.matrix_world = hinge @ Matrix.Rotation(math.radians(-104), 4, "X") @ hinge.inverted() @ o.matrix_world
                things += loot(kind)
                things += [point(0, -H - 34, 10, 2.2, "#FFC24A", 12), point(0, -H + 1, D - 8, 1.2, "#FFB030", 6)]
            for o in things:
                o.matrix_world = VIEW @ o.matrix_world
            scale = 256 / BOX[2]
            px = bloom(shoot(BOX, scale, None), scale, 0.55 if state == "mo" else 0.25, 0.86)
            if state == "mo":
                px = halo(px, scale)
            to = pathlib.Path(DRAFT) / f"chest-{kind}-{state}.png" if DRAFT else UI / f"chest-{kind}-{state}.webp"
            save(px, to, 82)
            lap(f"rương {kind} {state}")


# ── Sinh vật bay và Tự Tin ───────────────────────────────────────────

def eyes(y, gap=6.5, d=9, r=3.6, white=False):
    """Mắt đen bóng có đốm sáng, miệng cười nhỏ: to và đậm vì ra màn hình chỉ còn vài chục px."""
    shine = glow("shine", "#FFFFFF", 3)
    out = []
    for k in (-1, 1):
        if white:
            out.append(ellipsoid(k * gap, y, d - 1, r * 1.55, r * 1.65, r, 0, plain("eyewhite", "#F4F8FF", "#FFFFFF", 0.15), 24))
        out += [ellipsoid(k * gap, y, d + (r * 0.5 if white else 0), r, r * 1.15, r * 0.7, 0, dark, 24), ellipsoid(k * gap - 1.1, y - 1.4, d + r * (1.1 if white else 0.6), r * 0.34, r * 0.34, 0.8, 0, shine, 12)]
    return out


def smile(y, d, w=3.4, mat=None, r=0.95):
    return [tube([(-w, y, d), (0, y + w * 0.75, d + 0.6), (w, y, d)], r, mat or dark, seg=10)]


def stroke(pts, mat, r=1.9):
    """Nét sáng trên màn hình của Tự Tin."""
    return [tube([(x, y, 24) for x, y in pts], r, mat, seg=12)] + [ellipsoid(x, y, 24, r, r, r, 0, mat, 12) for x, y in (pts[0], pts[-1])]


def letter():
    paper, flap = plain("paper", "#F3E2BC", "#FFF8E6", 0.6, coat=0.1, sub=0.15), plain("flap", "#F0B95A", "#FFD98C", 0.5, coat=0.2)
    wax = plain("wax", "#B00F2E", "#F2375A", 0.25, coat=1.0, sub=0.2)
    return [
        prism([(-22, -14), (22, -14), (22, 16), (-22, 16)], -6, 5, paper, 3.4, 5),
        prism([(-21, -14.5), (21, -14.5), (3, 1), (-3, 1)], 3.4, 7.4, flap, 1.8, 4),
        ellipsoid(0, -1, 7, 4.4, 4.4, 2.6, 0, wax, 24),
        *eyes(6.5, 10, 5.4, 3.7), *smile(9.5, 6, 3.2),
        *[ellipsoid(k * 16, 11, 5, 2.8, 1.8, 0.8, 0, wax, 16) for k in (-1, 1)],
    ]


def bug():
    red, spot = plain("shellred", "#C20E22", "#FF4A3C", 0.16, coat=1.0, sub=0.1), plain("spot", "#14060F", "#2A0B1C", 0.2, coat=1.0)
    skin = plain("skin", "#1D1838", "#3A3168", 0.3, coat=0.8)
    out = [ellipsoid(0, -1, -2, 19, 17.5, 13, 0, red, 48), tube([(0, -18.4, -2), (0, -14, 7.4), (0, -6, 11)], 0.9, spot, seg=8)]
    for k in (-1, 1):
        for x, y, r in ((9.5, -11, 3.6), (15, -1, 3.2), (12, 10, 2.8)):
            z = 13 * math.sqrt(max(0.02, 1 - (x / 19) ** 2 - ((y + 1) / 17.5) ** 2)) - 2
            out.append(ellipsoid(k * x, y, z, r, r, 1.6, 0, spot, 20))
        out += [tube([(k * 5, -5, 9), (k * 8, -19, 8), (k * 13, -25, 9)], [1.6, 1.3, 1.0], skin, seg=10), ellipsoid(k * 13.4, -25.4, 9, 2.7, 2.7, 2.7, 0, red, 16)]
        out += [tube([(k * x, 9, 0), (k * (x + 5), 15, 3), (k * (x + 4), 20, 5)], [1.8, 1.6, 1.0], skin, seg=10) for x in (4, 12)]
    return out + [ellipsoid(0, 3, 7, 12.5, 11, 9, 0, skin, 40), *eyes(1, 5.4, 14.2, 3.0, True), *smile(9, 15, 2.8, plain("lip", "#FF9DB0", "#FFC2CE"))]


def key():
    au = gold("keygold", "#F2A62A", "#FFE6A0", "#5A2A08", 0.2)
    return [
        ellipsoid(0, -4, 0, 14, 14, 7, 0, au, 40), ring(0, -4, 2, 14.4, 2.8, au), *[ellipsoid(x, y, 0, 4, 4, 4, 0, au, 20) for x, y in ((0, -21), (-16, -4), (16, -4))],
        tube([(0, 9, 0), (0, 27, 0)], 3.6, au, seg=16), ring(0, 13, 0, 3.8, 1.5, au), prism([(2, 17), (12, 17), (12, 21), (8, 21), (8, 23), (12, 23), (12, 27), (2, 27)], -2.4, 2.4, au, 0.8),
        *eyes(-6, 5.6, 7, 3.4), *smile(0, 7.4, 3),
    ]


def cog():
    cu, rim = metal("copper", "#F07A2C", 0.26, "#3A1404"), metal("rim", "#FFC78A", 0.24, "#4A2008")
    pts = [(math.cos(a) * r, math.sin(a) * r) for i in range(8) for f, r in ((-0.27, 17), (-0.17, 23.5), (0.17, 23.5), (0.27, 17)) for a in [(i + f) / 8 * 2 * math.pi]]
    return [prism(pts, -5, 5, cu, 1.6), ring(0, 0, 5, 14.5, 2, rim), ellipsoid(0, 0, 4, 13.6, 13.6, 4, 0, cu, 40), *eyes(-2, 5.6, 7.8, 3.4), *smile(4, 8.2, 3)]


def book():
    cover, page = plain("cover", "#5A26B0", "#8F55F0", 0.35, coat=0.8), plain("page", "#EADFC4", "#FFFAEC", 0.6, coat=0.1, sub=0.15)
    au = gold("corner")
    out = []
    for k in (-1, 1):
        bend = lambda u: -4 * math.sin(u * math.pi) - 1  # noqa: E731
        out.append(sheet(lambda u, v, k=k: (k * u * 24, -16 + v * 32 + bend(u) * 0.6, -2 + u * 3), 16, 4, cover, thick=3))
        out += [sheet(lambda u, v, k=k, i=i: (k * u * (21.5 - i * 0.5), -14 + v * 27.5 + bend(u) * 0.8, 1 + i * 1.3 + math.sin(u * math.pi * 0.8) * 3.4), 20, 4, page, thick=1.1) for i in range(3)]
        out += [ellipsoid(k * 23, y, 2, 3, 3, 2.4, 0, au, 16) for y in (-16, 15)]
    ribbon = plain("ribbon", "#C2143A", "#FF4D6D", 0.4)
    return out + [sheet(lambda u, v: (-1.8 + u * 3.6, 10 + v * 15, 5 + math.sin(v * 5) * 1.4), 4, 14, ribbon, thick=1), *eyes(-4, 9.5, 8, 3.7), *smile(1.5, 6.6, 3.2)]


def wing():
    """Cánh lông vũ bên trái, gốc ở (0, 0)."""
    down = plain("down", "#BFD6F2", "#FFFFFF", 0.55, 9, 0.1, 0.35, 0.3)
    out = []
    for i, (x, y, r) in enumerate(((-29, -21, 4.0), (-30, -13.5, 4.0), (-27, -6.5, 3.8), (-21, -0.5, 3.6), (-13, 3.4, 3.2))):
        ln, a = math.hypot(x, y) / 2 + 1.5, math.degrees(math.atan2(y, x))
        out.append(ellipsoid(x / 2, y / 2, -i * 0.9, ln, r, 1.7, a, down, 28))
    for i, (x, y) in enumerate(((-18, -14), (-17.5, -8), (-13, -2.6))):
        ln, a = math.hypot(x, y) / 2 + 1, math.degrees(math.atan2(y, x))
        out.append(ellipsoid(x / 2, y / 2, 3 - i * 0.6, ln, 3.6, 2, a, down, 24))
    return out + [tube([(1, 1, 3), (-9, -8, 4), (-19, -16.5, 3)], [3.4, 3, 1.6], down, seg=14)]


def gauze():
    """Cánh màng của con bọ."""
    film = Mat("film")
    film.set(Base_Color=rgb("#BFEFFF"), Roughness=0.12, Alpha=0.62, Emission_Color=rgb("#6FD8FF"), Emission_Strength=0.3, Coat_Weight=1.0)
    vein = metal("vein", "#D8F6FF", 0.3)
    out = []
    for x, y, r in ((-31, -20, 7.5), (-26, -1, 6)):
        ln, a = math.hypot(x, y) / 2, math.degrees(math.atan2(y, x))
        out += [ellipsoid(x / 2, y / 2, 0, ln, r, 0.7, a, film, 32), tube([(0, 0, 1), (x * 0.5, y * 0.5 - 2, 1.4), (x * 0.92, y * 0.92, 1)], [1.3, 0.9, 0.4], vein, seg=8)]
    return out


def buddy():
    blue, pale = plain("shellblue", "#0E43C8", "#2F78FF", 0.2, 3, 1.0, 0.08), plain("pale", "#8FB0F0", "#C4D8FF", 0.25, 3, 1.0, 0.08)
    glass = metal("glass", "#040A1E", 0.05)
    glass.set(Metallic=0.0, Coat_Weight=1.0)
    lamp = glow("lamp", "#FF9A12", 1.5)
    out = [ellipsoid(0, 0, 0, 26, 26, 24, 0, blue, 64), tube([(0, -24, 0), (0, -34, 0)], 1.9, pale, seg=12), ellipsoid(0, -25.5, 0, 6, 3, 6, 0, pale, 24), ellipsoid(0, -38, 0, 5.2, 5.2, 5.2, 0, lamp, 24)]
    # Màn hình: tấm trứng lõm trong vành sáng, để mặt nổi lên.
    out += [ellipsoid(0, 1, 11, 24, 18, 14, 0, pale, 48), ellipsoid(0, 1, 13.6, 22, 16, 13.4, 0, glass, 48)]
    for k in (-1, 1):
        out += [ellipsoid(k * 26, 1, 0, 4.4, 8, 8, 0, pale, 28), ellipsoid(k * 28.6, 1, 0, 2.4, 4.6, 4.6, 0, lamp, 20)]
    return out + [ellipsoid(k * 9, 25, 4, 5, 3.6, 5, 0, pale, 24) for k in (-1, 1)]


def life():
    studio(env=0.8, tint="#E8EEFF")
    area(-150, -230, 380, (0, 0, 0), 120, 62, "#FFF4E2")
    area(-240, 40, -140, (0, 0, 0), 150, 55, "#6FC8FF")
    area(240, 10, -140, (0, 0, 0), 150, 55, "#C79BFF")
    cyan = glow("cyan", "#22C8FF", 2.2)
    body, face = (-28, -30, 56, 60), (-26, -20, 52, 40)
    groups = {
        "letter": (letter(), body), "bug": (bug(), body), "key": (key(), body), "cog": (cog(), body), "book": (book(), body),
        "wing": (wing(), (-38, -30, 46, 44)), "gauze": (gauze(), (-38, -32, 46, 44)),
        "buddy": (buddy(), (-36, -48, 72, 82)),
        "calm": (stroke([(-9, -5), (-9, 0)], cyan, 2.6) + stroke([(9, -5), (9, 0)], cyan, 2.6) + stroke([(-5, 7), (0, 10), (5, 7)], cyan, 1.5), face),
        "happy": (stroke([(-14, 0), (-9.5, -6), (-5, 0)], cyan, 2.1) + stroke([(5, 0), (9.5, -6), (14, 0)], cyan, 2.1) + [prism([(-6.5, 4.5), (6.5, 4.5), (4.6, 9), (0, 11.4), (-4.6, 9)], 23, 25, cyan, 1.0)], face),
        "shock": ([ring(k * 9, -2, 24, 4.4, 1.6, cyan) for k in (-1, 1)] + [ellipsoid(0, 9.4, 24, 2.8, 3.4, 1.4, 0, cyan, 20)], face),
    }
    if DRAFT:
        at = {"letter": (0, 0), "bug": (90, 0), "key": (180, 0), "cog": (270, 0), "book": (360, 0), "buddy": (0, 90)}
        for n, (objs, _) in groups.items():
            for o in objs:
                o.hide_render = True
        def put(n, x, y, flip=False, d=0):
            for o in groups[n][0]:
                c = bpy.data.objects.new("c", o.data)
                c.matrix_world = Matrix.Translation(P(x, y, d)) @ (Matrix.Diagonal((-1, 1, 1, 1)) if flip else Matrix.Identity(4))
                bpy.context.collection.objects.link(c)
        for n, (x, y) in at.items():
            put(n, x, y)
            if y == 0:
                w = "gauze" if n in ("bug", "cog") else "wing"
                put(w, x - 12, y, d=-14)
                put(w, x + 12, y, True, d=-14)
        put("calm", 0, 90, d=4)
        for i, f in enumerate(("happy", "shock")):
            put("buddy", 90 + i * 90, 90)
            put(f, 90 + i * 90, 90, d=4)
        return draft((-50, -45, 460, 180), 3, name="life")
    for n, (objs, box) in groups.items():
        if ONLY and n not in ONLY:
            continue
        for m, (others, _) in groups.items():
            for o in others:
                o.hide_render = m != n
        export("life", {n: (objs, box, (0, 0))}, scale=2.6, only=[n], glow_amount=0.5)


{"chests": chests, "life": life}[WHAT]()
