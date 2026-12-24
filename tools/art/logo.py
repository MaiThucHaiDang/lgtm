"""Logo và biểu tượng của game. Chạy: logo.py -- word | icon

Ý: chữ LGTM khắc nổi bằng vàng và ngọc, bị đóng một dấu sáp xanh. Trong dấu sáp là dấu tích đè bẹp một con bọ.
"""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403

WHAT = ARGS[0]
random.seed(7)
scene(samples=160, env=0.7, tint="#E8F0FF", look="AgX - High Contrast")
area(-160, -260, 520, (0, 0, 0), 160, 95, "#FFF4E2")
area(-420, 60, -120, (0, 0, 0), 240, 150, "#3CF2B0")
area(420, -40, -120, (0, 0, 0), 240, 150, "#8E7BFF")
area(0, 330, 300, (0, 0, 0), 240, 30, "#FFC070")
au = gold("au", "#E0962A", "#FFE9B0", "#3B1B08", 0.2)

jade = Mat("jade")
n = jade.noise(2.2, 9, 0.65)
lw = jade.node("ShaderNodeLayerWeight")
lw.inputs[0].default_value = 0.4
jade.set(Base_Color=jade.mix(jade.ramp(n, (0.35, 0.0), (0.68, 1.0)), "#04604A", "#2FE8AE"), Roughness=0.16, Coat_Weight=1.0, Subsurface_Weight=0.25, Subsurface_Radius=(0.02, 0.12, 0.08), Emission_Color=rgb("#19F0A8"), Emission_Strength=jade.math("MULTIPLY", jade.ramp(n, (0.45, 0.0), (0.75, 1.0)), 0.7))
jade.bump((n, 0.25, 2))

wax = Mat("wax")
wn = wax.noise(1.8, 7, 0.6)
wax.set(Base_Color=wax.mix(wn, "#02583F", "#0E9E70"), Roughness=0.24, Subsurface_Weight=0.25, Subsurface_Radius=(0.02, 0.16, 0.1), Coat_Weight=0.9, Emission_Color=rgb("#14E69A"), Emission_Strength=0.05)
wax.bump((wn, 0.35, 3), (wax.noise(11), 0.12, 1))
shell = metal("shell", "#D8162C", 0.18)
shell.set(Metallic=0.0, Coat_Weight=1.0)
ink = metal("ink", "#120A16", 0.25)
ink.set(Metallic=0.0, Coat_Weight=0.8)




def word(size, mat, d, depth, bevel, offset=0.0, spread=0.0):
    """`spread`: viền đều quanh chữ, làm bằng nhiều bản xê dịch theo vòng tròn nên góc nhọn không mọc gai."""
    out = []
    around = [(math.cos(a) * spread, math.sin(a) * spread) for a in [k / 20 * 6.28318 for k in range(20)]] if spread else [(0, 0)]
    for i, ch in [(i, ch) for i, ch in enumerate("LGTM") for _ in range(1)]:
        c = bpy.data.curves.new("t", "FONT")
        c.body = ch
        c.font = bpy.data.fonts.load(str(pathlib.Path(__file__).resolve().parents[2] / "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-800-normal.woff2"), check_existing=True)
        c.size, c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = size * U, depth * U, bevel * U, 4, offset * U
        c.align_x, c.align_y = "CENTER", "CENTER"
        c.resolution_u = 16
        c.materials.append(mat.m)
        rise = (6, -5, 4, -6)[i]
        for dx, dy in around:
            o = bpy.data.objects.new("t", c)
            o.location = P((i - 1.5) * size * 0.585 + dx, rise + dy, d)
            o.rotation_euler = (math.radians(90), math.radians((-5, 3, -2, 5)[i]), 0)
            bpy.context.collection.objects.link(o)
            out.append(o)
    return out


def seal(x, y, d, r, s=1.0):
    """Dấu sáp: viền chảy không đều, lòng lõm, dấu tích nổi đè lên con bọ."""
    edge = [1 + 0.075 * noise.noise(Vector((math.cos(a) * 1.9, math.sin(a) * 1.9, 3.0))) * 2 + 0.03 * math.sin(a * 5 + 1) for a in [i / 160 * 6.28318 for i in range(161)]]

    def body(u, v):
        a = u * 6.28318
        k = edge[int(round(u * 160)) % 160]
        q = v
        if q < 0.70:
            h = 9 + 1.6 * math.cos(q * 4)
        elif q < 0.78:
            h = 9 + (q - 0.70) / 0.08 * 13
        else:
            h = 22 * max(0.0, 1 - ((q - 0.78) / 0.22) ** 2.6) ** 0.5
        rr = r * q * (1 + (k - 1) * max(0, (q - 0.6) / 0.4))
        return x + math.cos(a) * rr, y + math.sin(a) * rr, d + h * r / 100
    o = [sheet(body, 160, 90, wax), ring(x, y, d + 13 * r / 100, r * 0.725, r * 0.022, au, n=140)]
    # Con bọ bẹp dí: mai xoè, chân văng ra
    bx, by, k = x - r * 0.13, y + r * 0.23, r / 100
    for side in (-1, 1):
        o.append(ellipsoid(bx + side * 13 * k, by + 1 * k, d + 13 * k, 17 * k, 23 * k, 8 * k, side * 24, shell, 40))
        for sx, sy in ((5, -9), (17, -2), (7, 6), (18, 11)):
            o.append(ellipsoid(bx + side * sx * k, by + sy * k, d + 20.4 * k, 3.6 * k, 3.6 * k, 1.6 * k, 0, ink, 20))
        for j, a in enumerate((-34, 2, 36)):
            c, s_ = math.cos(math.radians(a)), math.sin(math.radians(a))
            o.append(tube([(bx + side * 24 * k * c, by + 22 * k * s_, d + 11 * k), (bx + side * 38 * k * c, by + (24 * s_ - 5) * k, d + 13 * k), (bx + side * 47 * k * c, by + (30 * s_ + 3) * k, d + 11 * k)], [2.6 * k, 2.2 * k, 1.4 * k], ink, seg=12))
        o.append(tube([(bx + side * 5 * k, by - 27 * k, d + 12 * k), (bx + side * 12 * k, by - 38 * k, d + 13 * k), (bx + side * 21 * k, by - 41 * k, d + 12 * k)], [1.8 * k, 1.5 * k, 2.4 * k], ink, seg=12))
    o.append(ellipsoid(bx, by - 21 * k, d + 13 * k, 12 * k, 9 * k, 7 * k, 0, ink, 32))
    # Dấu tích vàng to, mũi nhọn đè đúng lưng bọ
    tick = [(-52, -2), (-35, -17), (-11, 9), (43, -54), (60, -38), (-10, 41)]
    o.append(prism([(x + px * k, y + (py + 2) * k) for px, py in tick], d + 18 * k, d + 34 * k, au, 4.5 * k, 5))
    return o


if WHAT == "word":
    word(150, au, -8, 15, 3, 0, 5.5)
    word(150, jade, 10, 13, 4.5, -1.2)
    seal(186, 66, 40, 50)
    BOX, SCALE = (-235, -105, 500, 235), 2.6
else:
    seal(0, 0, 0, 108)
    BOX, SCALE = (-128, -128, 256, 256), 4

px = bloom(shoot(BOX, SCALE, None), SCALE, 0.5)
px, _ = crop(px, BOX, SCALE)
dest = pathlib.Path(DRAFT) if DRAFT else OUT.parent.parent / "ui/art"
save(px, dest / f"logo-{WHAT}.{'png' if DRAFT else 'webp'}", 92)
