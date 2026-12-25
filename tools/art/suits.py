"""Trang phục của người chơi. Chạy: suits.py -- [bộ …]   (ART_DRAFT=<thư mục>: chỉ chụp nhanh cả người)

Cùng khung với người chơi trong cast.py: đứng ở (0, 0), cao khoảng 130, nhìn về bên phải.
Mảnh: back (vẽ sau lưng), scarf, cloak, stamp, hood. Điểm xoay giữ nguyên để hoạt ảnh cũ dùng được.
"""
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import *  # noqa: F403
from mathutils import Matrix  # noqa: E402

TAU = 2 * math.pi
PIVOT = {"back": (0, -70), "scarf": (0, -86), "cloak": (0, -6), "stamp": (0, 0), "hood": (0, -92)}
BOX = {"back": (-130, -196, 260, 220), "scarf": (-116, -140, 176, 164), "cloak": (-86, -140, 172, 176), "stamp": (-70, -90, 186, 170), "hood": (-100, -196, 180, 166)}

# ── Khung người: f là hướng mặt nhìn, s là sang bên gần người xem ────
FX, FD = 0.80, 0.60


def fr(f, s, y, cx=-1.0, cd=0.0):
    return cx + f * FX - s * FD, y, cd + f * FD + s * FX


def curve(rows, v):
    """Nội suy trơn qua các hàng số."""
    n = len(rows) - 1
    i = min(n - 1, max(0, int(v * n)))
    t = v * n - i
    a, b, c, e = rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(n, i + 2)]
    return [0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, e)]


def loft(rows, sq=2.0, fold=None, cx=-1.0):
    """Thân tiện: mỗi hàng (y, bán kính trước sau, bán kính ngang[, lệch trước, lệch ngang]). u = 0 là chính diện, 0,25 là bên gần."""
    rows = [tuple(r) + (0,) * (5 - len(r)) for r in rows]

    def fn(u, v):
        y, rf, rs, f0, s0 = curve(rows, v)
        a = u * TAU
        c, s = math.cos(a), math.sin(a)
        k = (abs(c) ** sq + abs(s) ** sq) ** (-1 / sq)
        g = fold(u, v) if fold else 0
        return fr(f0 + c * k * (rf + g), s0 + s * k * (rs + g), y, cx)
    return fn


def frame(fn, u, v):
    e = 1e-3
    p = Vector(fn(u, v))
    du, dv = (Vector(fn(u + e, v)) - Vector(fn(u - e, v))) / (2 * e), (Vector(fn(u, v + e)) - Vector(fn(u, v - e))) / (2 * e)
    n = du.cross(dv)
    n = n.normalized() if n.length > 1e-6 else Vector((0, 0, 1))
    y, *_ = p
    c = Vector(fn(u + 0.5, v))
    if n.dot(p - c) < 0:
        n = -n
    return p, n, du.length, dv.length


def shell(fn, mat, nu=140, nv=60, thick=1.4):
    return draped(fn, nu, nv, mat, thick)


def line(fn, uv, r, mat, lift=0.4, res=4, seg=10):
    pts = []
    for u, v in uv:
        p, n, *_ = frame(fn, u, v)
        pts.append(tuple(p + n * lift))
    return tube(pts, r, mat, seg=seg, res=res)


def band(fn, v, r, mat, lift=0.4, wave=None):
    return line(fn, [(i / 64, v + (wave(i / 64) if wave else 0)) for i in range(65)], r, mat, lift, 2)


def studs(fn, uv, r, mat, lift=0.6):
    out = []
    for u, v in uv:
        p, n, *_ = frame(fn, u, v)
        out.append(ellipsoid(*(p + n * lift), r, r, r, 0, mat, 12))
    return join(out, "studs")


def panel(fn, u0, u1, v0, v1, lift, mat, trim=None, tr=0.7, n=26, shape=None):
    """Tấm nổi ôm theo thân. `shape(s, t)` bẻ mép, trả về (s, t) mới."""
    def g(a, b):
        s, t = shape(a, b) if shape else (a, b)
        p, nn, *_ = frame(fn, u0 + (u1 - u0) * s, v0 + (v1 - v0) * t)
        e = min(a, 1 - a, b, 1 - b)
        return tuple(p + nn * (lift * min(1, e / 0.12) ** 0.5 - 0.3))
    o = [sheet(g, n, n, mat)]
    if trim:
        rim = [(i / 10, 0) for i in range(10)] + [(1, i / 10) for i in range(10)] + [(1 - i / 10, 1) for i in range(10)] + [(0, 1 - i / 10) for i in range(11)]
        uv = [shape(a, b) if shape else (a, b) for a, b in rim]
        o.append(line(fn, [(u0 + (u1 - u0) * s, v0 + (v1 - v0) * t) for s, t in uv], tr, trim, 0.5, 2))
    return o


def decal(o, fn, u, v, lift=0.4, rot=0.0):
    """Dán vật phẳng (dựng quanh gốc toạ độ) lên mặt cong."""
    _, _, su, sv = frame(fn, u, v)
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    for q in o.data.vertices:
        x, y, d = q.co.x / U, -q.co.z / U, -q.co.y / U
        x, y = x * c - y * s, x * s + y * c
        p, n, *_ = frame(fn, u - x / su, v + y / sv)
        q.co = P(*(p + n * (d + lift)))
    fix_normals(o)
    return o


def rigid(o, fn, u, v, lift=0.4, rot=0.0):
    """Gắn vật cứng lên thân: xoay theo mặt nhưng không uốn."""
    p, n, *_ = frame(fn, u, v)
    e = 1e-3
    t = (Vector(fn(u - e, v)) - Vector(fn(u + e, v))).normalized()
    w = n.cross(t).normalized()
    if w.y < 0:
        w = -w
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    for q in o.data.vertices:
        x, y, d = q.co.x / U, -q.co.z / U, -q.co.y / U
        q.co = P(*(p + t * (x * c - y * s) + w * (x * s + y * c) + n * (d + lift)))
    fix_normals(o)
    return o


def pipe(pts, rs, flat=1.0):
    """Ống cong thành hàm (u, v): dùng cho mũ chóp, đuôi, sừng có hoa văn."""
    rows = [(*p, r) for p, r in zip(pts, rs)]

    def fn(u, v):
        x, y, d, r = curve(rows, v)
        a, b = curve(rows, max(0, v - 0.01)), curve(rows, min(1, v + 0.01))
        t = Vector((b[0] - a[0], b[1] - a[1], b[2] - a[2])).normalized()
        q = t.cross(Vector((0, 0, 1)))
        q = q.normalized() if q.length > 1e-4 else Vector((1, 0, 0))
        w = q.cross(t).normalized()
        o = Vector((x, y, d)) + (q * math.cos(u * TAU) + w * math.sin(u * TAU) * flat) * max(r, 0.05)
        return tuple(o)
    return fn


def word(body, fn, u, v, size, mat, rot=0.0, lift=0.3, depth=0.4):
    return decal(text(body, 0, 0, 0, size, mat, depth, 0.1), fn, u, v, lift, rot)


def star(r, n=5, inner=0.42):
    return [(math.sin(i * math.pi / n) * (r if i % 2 == 0 else r * inner), -math.cos(i * math.pi / n) * (r if i % 2 == 0 else r * inner)) for i in range(2 * n)]


def stars(fn, spots, mat, lift=0.4):
    return join([decal(prism(star(r, n, k), 0, 0.7, mat, 0), fn, u, v, lift, rot) for u, v, r, rot, n, k in spots], "stars")


def scales(fn, nu, nv, mat, size=1.25, v0=0.02, v1=0.98, lift=2.2, us=(0, 1), keel=0.9):
    """Vảy thật, xếp lợp so le quanh thân."""
    vs, fs = [], []
    N, M = 6, 6
    for j in range(nv):
        for i in range(nu):
            u = us[0] + (us[1] - us[0]) * (i + (j % 2) * 0.5) / nu
            v = v0 + (v1 - v0) * j / nv
            wu, hv = (us[1] - us[0]) / nu * size * 0.55, (v1 - v0) / nv * size * 1.35
            base = len(vs)
            for b in range(M + 1):
                for a in range(N + 1):
                    s, t = a / N * 2 - 1, b / M
                    w = math.sqrt(max(0, 1 - max(0, (t - 0.35) / 0.65) ** 2.2))
                    p, n, *_ = frame(fn, u + s * wu * w, min(1, v + t * hv))
                    vs.append(P(*(p + n * (lift * (0.15 + t * 0.85) * (1 - 0.35 * s * s) + keel * (1 - abs(s)) * t * 0.8 - 0.3))))
            for b in range(M):
                for a in range(N):
                    q = base + b * (N + 1) + a
                    fs.append((q, q + 1, q + N + 2, q + N + 1))
    o = add("scales", vs, fs, mat)
    mod(o, "SOLIDIFY", thickness=0.5 * U, offset=0)
    return apply(o)


def egg(f, s, y, rf, rs, ry, mat, flat=None, seg=36, cx=-1.0):
    """Khối trứng theo khung người; `flat` cắt phẳng đáy cho giày."""
    def fn(u, v):
        a, b = u * TAU, v * math.pi
        yy = y - math.cos(b) * ry
        if flat is not None:
            yy = min(yy, flat)
        return fr(f + math.cos(a) * math.sin(b) * rf, s + math.sin(a) * math.sin(b) * rs, yy, cx)
    return sheet(fn, seg, seg // 2, mat)


STANCE = ((1, -6.0), (-1, 8.0))  # chân gần lùi, chân xa bước tới


def legs(mat, r=(10.5, 8.5, 7.2), hip=-44):
    return [tube([fr(k * 0.2, s * 8, hip), fr(k * 0.7 + 1.5, s * 9, -24), fr(k, s * 9.5, -5)], list(r), mat, seg=28) for s, k in STANCE]


def boots(mat, sole=None, toe=13, h=7.5):
    o = []
    for s, k in STANCE:
        o += [egg(k + 4, s * 9.5, 0.5, toe, 8.4, h, mat, 4), egg(k - 1, s * 9.5, -5, 8.8, 8.4, 9, mat, 3)]
        if sole:
            o.append(egg(k + 4, s * 9.5, 3.6, toe + 0.9, 9.2, 2.6, sole, 5.4))
    return o


# ── Đầu ──
look = Vector((FX, FD, -0.08)).normalized()  # x, chiều sâu, y
side = Vector((-look.y, look.x, 0)).normalized()
down = look.cross(side)
if down.z < 0:
    down = -down
HY = -113


def hs(az, el, r=20.0, tall=1.08):
    """Điểm trên mặt cầu đầu: az = 0 là chính diện, dương là sang bên gần; el dương là lên trên (độ)."""
    a, e = math.radians(az), math.radians(el)
    p = (look * math.cos(a) + side * math.sin(a)) * math.cos(e) * r - down * math.sin(e) * r * tall
    return p.x, HY + p.z, p.y


def hpatch(az0, az1, el0, el1, r, mat, thick=1.6, n=(60, 30), shape=None, tall=1.08):
    def fn(u, v):
        az, el = az0 + (az1 - az0) * u, el0 + (el1 - el0) * v
        rr = r
        if shape:
            az, el, rr = shape(az, el, r, u, v)
        return hs(az, el, rr, tall)
    return sheet(fn, *n, mat, thick=thick)


def hline(pts, r, mat, rad=20.0, res=4, seg=10):
    return tube([hs(p[0], p[1], p[2] if len(p) > 2 else rad) for p in pts], r, mat, seg=seg, res=res)


def eyes(color, power=7, f=18.4, w=6.0, size=(2.9, 1.7), y=-113, slant=0):
    o = []
    for k in (-1, 1):
        e = look * f + side * k * w
        o.append(ellipsoid(e.x, y, e.y, size[0], size[1], size[0], k * 10 + slant, glow("eye", color, power), 20))
    return o


def void(r=15, color="#010305", f=4):
    p = look * f
    return ellipsoid(p.x, -112, p.y, r, r + 1, r, 0, metal("void", color, 0.9), 32)


def cowl(mat, trim=None, tip=13.0, thick=2.2, rx=21.5, r0=19.5, tr=1.5, open_=0.70, ruffle=0.6):
    def fn(u, v):
        a = u * TAU
        ang = (0.02 + v) * math.pi * open_
        flare = 1 + 0.16 * max(0, v - 0.84) / 0.16
        t = math.exp(-((v / 0.22) ** 2)) * tip
        wr = (math.sin(a * 6 + v * 3) + 0.5 * math.sin(a * 13 + v * 7)) * ruffle * v
        p = -look * (math.cos(ang) * rx + t) + (side * math.cos(a) + down * math.sin(a) * 1.12) * (math.sin(ang) * r0 * flare + wr)
        return p.x, HY + p.z + t * 0.2 + max(0, math.sin(a)) * v * 4, p.y
    o = [draped(fn, 140, 80, mat, thick)]
    if trim:
        o.append(tube([fn(i / 60, 1.0) for i in range(61)], tr, trim, seg=10, res=2))
    return o, fn


# ── Con dấu ──
LX, LY = 34, 6


def turned(rows, mat, x=LX, d=6, seg=48):
    """Khối tiện quanh trục đứng: các hàng (y, bán kính)."""
    def fn(u, v):
        y, r = curve(rows, v)
        return x + math.cos(u * TAU) * r, LY + y, d + math.sin(u * TAU) * r
    return sheet(fn, seg, len(rows) * 6, mat)


def hoop(y, r, mat, t=1.4, x=LX, d=6):
    return sheet(lambda u, v: (x + math.cos(u * TAU) * (r + t * math.cos(v * TAU)), LY + y + t * math.sin(v * TAU), d + math.sin(u * TAU) * (r + t * math.cos(v * TAU))), 48, 12, mat)


def glove(mat, s=1.0, knuckle=None):
    o = [ellipsoid(24, 9, 6, 8 * s, 7 * s, 8 * s, 0, mat, 24)]
    o += [tube([(22 + i * 0.4, 2 + i * 4, 11), (29, 1.4 + i * 4, 15), (36, 3 + i * 4, 12)], 2.6 * s, mat, seg=12) for i in range(4)]
    if knuckle:
        o += [ellipsoid(28, 1.6 + i * 4, 16.4, 2.6, 1.5, 1.6, 0, knuckle, 14) for i in range(4)]
    return o


def sleeve(mat, r0=7.5, r1=3.4, folds=0.5, x0=-14, x1=18):
    return [draped(lambda u, v: (x0 + v * (x1 - x0), -6 + v * 13 + math.sin(u * TAU) * (r0 + v * r1) + folds * math.sin(u * 30 + v * 5), math.cos(u * TAU) * (r0 + v * r1 + folds * math.sin(v * 22)) + 4), 70, 40, mat)]


def armarm(mat, trim, joint):
    """Tay giáp: ống tay, khuỷu, bao cổ tay loe."""
    f = lambda rows: (lambda u, v: (lambda q: (q[0] + math.sin(u * TAU) * q[3] * -0.38, q[1] + math.sin(u * TAU) * q[3], q[2] + math.cos(u * TAU) * q[3]))(curve(rows, v)))
    up = f([(-14, -8, 4, 8), (-6, -4, 5, 8.4), (0, -1, 6, 7.4)])
    cuff = f([(1, 0, 6, 7.4), (8, 3, 7, 8.6), (16, 6, 7, 9.6), (20, 7.4, 7, 11.4)])
    o = [draped(up, 50, 20, mat, 1.4), draped(cuff, 60, 30, mat, 1.6), ellipsoid(0, 0, 9, 7.4, 7.4, 7, 0, joint, 26)]
    return o + [tube([cuff(i / 40, v) for i in range(41)], r, trim, seg=8, res=2) for v, r in ((0.98, 1.2), (0.45, 0.7), (0.04, 0.9))]


def block(mat, trim, lit, letters, w=25, handle=None, rows=((-37, 6), (-33, 9.5), (-28, 6), (-14, 5), (8, 5.4), (14, 11)), rings=((-26, 6.4), (-16, 5.4), (4, 5.8), (12, 9.4)), bevel=3):
    o = [turned(rows, handle or mat), ellipsoid(LX, LY + rows[0][0], 6, rows[0][1], 1.6, rows[0][1], 0, handle or mat, 28)]
    o += [hoop(y, r, trim) for y, r in rings]
    o += [prism([(LX - w, LY + 14), (LX + w, LY + 14), (LX + w + 3, LY + 31), (LX - w - 3, LY + 31)], -10, 22, mat, bevel, 4), prism([(LX - w - 3.5, LY + 26), (LX + w + 3.5, LY + 26), (LX + w + 3.5, LY + 30), (LX - w - 3.5, LY + 30)], -11, 23.5, trim, 1)]
    return o + [prism([(LX - w - 1, LY + 31), (LX + w + 1, LY + 31), (LX + w, LY + 34.5), (LX - w, LY + 34.5)], -8, 20, lit, 0.6), text("LGTM", LX, LY + 20.5, 22.4, 12.5, letters, 0.6, 0.1)]


def ribbon(x0, y0, x1, y1, w0, w1, wave, ph, d, mat, tear=0.0, n=(80, 24), thick=1.0, freq=7):
    def fn(u, v):
        x = x0 + (x1 - x0) * u
        y = y0 + (y1 - y0) * u + math.sin(u * freq + ph) * wave * u
        w = w0 + (w1 - w0) * u
        cut = tear * (abs((v * 3.5 + ph) % 1 - 0.5) * 2) * max(0, u - 0.6) / 0.4
        return x + math.sin(v * 3) * 2 * u - (x1 - x0) * cut * 0.4, y + (v - 0.5) * w * (0.75 + 0.25 * math.cos(u * 9 + ph)), d + math.sin(u * 8 + ph + v * 1.4) * 7 * u + math.sin(v * 9) * 0.8
    return draped(fn, *n, mat, thick)


def plain(name, a, b, sheen="#FFFFFF"):
    return cloth(name, a, b, b, 2.0, 2.1, sheen)


def fabric(name, a, b, bump=0.8, k=2.6, sheen=None, rough=0.9):
    """Vải dày: sợi nổi, chỗ sờn nhạt màu, khe tối."""
    m = Mat(name)
    weave, n = m.img("velour_velvet", "disp", k), m.noise(5, 8)
    c = m.mix(m.ramp(n, (0.3, 0.0), (0.7, 1.0)), a, b)
    c = m.mix(m.math("MULTIPLY", m.edges(0.51, 0.6), 0.35), c, sheen or b)
    ao = m.ramp(m.grime(10), (0.2, 0.0), (0.85, 1.0))
    c = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1.0, ao), 0.8), c, "#04040A")
    m.set(Base_Color=c, Roughness=rough, Sheen_Weight=0.6, Sheen_Tint=rgb(sheen or b), Sheen_Roughness=0.4)
    return m.bump((weave, bump, 1.6), (n, 0.25, 1.5))


def plate(name, base, worn, dark="#03040A", rough=0.26, edge=0.7, bump=0.3, k=0.9, rim=None):
    """Thép nhuộm màu: loang nhẹ, mép mòn sáng, khe đọng bẩn, mặt gò lồi lõm."""
    m = Mat(name)
    n = m.noise(4, 9, 0.65)
    c = m.mix(m.ramp(n, (0.35, 0.0), (0.75, 0.6)), base, worn)
    c = m.mix(m.math("MULTIPLY", m.edges(0.505, 0.56), edge), c, rim or ("#FFFFFF" if worn[1:3] > "90" else worn))
    c = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1.0, m.ramp(m.grime(8), (0.3, 0.0), (0.9, 1.0))), 0.85), c, dark)
    m.set(Base_Color=c, Metallic=0.92, Roughness=m.ramp(n, (0.3, rough), (0.75, rough + 0.2)), Coat_Weight=0.3, Coat_Roughness=0.1)
    return m.bump((m.img("metal_plate_02", "disp", k), bump, 1.2), (m.noise(24, 4), 0.12, 1))


def softarm(mat, r=(9.5, 8.6, 9.2, 10.6), wr=0.7, cuff=None):
    """Tay áo mềm: vai tròn, khuỷu gập, gấu tay loe về phía bàn tay."""
    rows = [(-13, -8, 2, 0.6), (-12.4, -7.6, 2.4, r[0] * 0.75), (-9, -6, 3.4, r[0]), (0, -0.6, 5.4, r[1]), (9, 3.6, 6.6, r[2]), (19, 6.6, 7, r[3])]

    def fn(u, v):
        x, y, d, q = curve(rows, v)
        q += (math.sin(v * 30 + math.sin(u * TAU) * 2) * wr + math.sin(u * TAU * 5 + v * 6) * wr * 0.5) * min(1, v * 4)
        return x - math.sin(u * TAU) * q * 0.36, y + math.sin(u * TAU) * q, d + math.cos(u * TAU) * q
    o = [draped(fn, 90, 70, mat, 1.2)]
    if cuff:
        o.append(tube([fn(i / 40, 0.985) for i in range(41)], 1.3, cuff, seg=10, res=2))
    return o


def lights(key="#FFF4E6", left="#2FF5C0", right="#A88BFF", power=(34, 60, 50)):
    area(170, -260, 420, (0, -60, 0), 90, power[0], key)
    area(-230, -120, -160, (0, -60, 0), 140, power[1], left)
    area(230, -60, -160, (0, -60, 0), 140, power[2], right)


# ── Bảy bộ ───────────────────────────────────────────────────────────

def intern():
    lights("#FFF0DC", "#7FD8FF", "#FFA9C8", (44, 50, 50))
    knit, rib = fabric("knit", "#5B77B0", "#8FA9DA", 1.0, sheen="#D5E2FF"), fabric("rib", "#34487C", "#5570A8", 1.0)
    denim = fabric("denim", "#232A48", "#3E4A78", 1.0, 5)
    cream, red, dark = metal("cream", "#F2E6CC", 0.6), metal("red", "#E8452E", 0.28), metal("dark", "#1A1C28", 0.45)
    for m in (cream, red, dark):
        m.set(Metallic=0.0)
    red.set(Coat_Weight=0.8)
    chrome, card = metal("chrome", "#C8D0DC", 0.2), metal("card", "#FBF7EC", 0.35)
    card.set(Metallic=0.0, Coat_Weight=0.7)
    lan = metal("lanyard", "#FF8A1E", 0.6)
    lan.set(Metallic=0.0)

    body = loft([(-98, 9, 11), (-93, 15, 18), (-82, 21, 24), (-64, 24, 25), (-46, 27, 27), (-36, 27, 27), (-31, 22, 23)], 2.2, lambda u, v: (math.sin(u * TAU * 5 + v * 9) * 0.9 + math.sin(u * TAU * 3 + v * 16) * 1.1) * math.sin(v * math.pi))
    hem = loft([(-37, 25, 25.6), (-34, 25.4, 26), (-28, 23.6, 24.6), (-25, 22, 23)], 2.2, lambda u, v: abs(math.sin(u * TAU * 34)) * 0.9)
    cloak = [shell(body, knit, 160, 80, 2), shell(hem, rib, 340, 16, 1.6)]
    # Túi kangaroo, đường may, dây rút
    cloak += panel(body, -0.13, 0.20, 0.60, 0.84, 1.8, knit, cream, 0.32, shape=lambda s, t: (0.5 + (s - 0.5) * (0.62 + 0.38 * min(1, t * 1.7)), t))
    cloak += [line(body, [(0.32, 0.2), (0.315, 0.5), (0.32, 0.85)], 0.35, rib, 0.6)]
    for u, ln in ((-0.055, 0.34), (0.075, 0.42)):
        cloak += [line(body, [(u, 0.10), (u + 0.01, 0.2), (u - 0.005, ln), (u + 0.004, ln + 0.05)], 0.95, cream, 1.4)]
        p, n, *_ = frame(body, u + 0.004, ln + 0.06)
        cloak.append(ellipsoid(*(p + n * 1.6), 1.5, 2.6, 1.5, 0, chrome, 14))
    # Thẻ nhân viên
    cloak += [line(body, [(0.095, 0.62), (0.03, 0.4), (-0.03, 0.2)], 0.9, lan, 1.7), line(body, [(0.105, 0.62), (0.16, 0.4), (0.185, 0.17)], 0.9, lan, 1.7)]
    flat = lambda pts, d0, d1, m, b=0.3: rigid(prism(pts, d0, d1, m, b), body, 0.11, 0.73, 2.2, -5)
    box = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    cloak += [flat(box(-8, -10, 8, 12), 0, 1.6, card, 0.8), flat(box(-8, -10, 8, -4.6), 1.5, 2.0, lan, 0), flat(box(-5.6, -2.6, 0.2, 5), 1.5, 2.0, metal("photo", "#3A6EA8", 0.4), 0), flat(box(2, -2, 6, -0.8), 1.5, 1.9, dark, 0), flat(box(2, 1, 6, 2.0), 1.5, 1.9, dark, 0)]
    cloak += [flat(box(-5.6 + i * 1.9, 7.4, -4.6 + i * 1.9 + (i % 2) * 0.5, 10), 1.5, 1.9, dark, 0) for i in range(6)] + [flat([(math.cos(a / 9 * TAU) * 1.7 - 2.7, math.sin(a / 9 * TAU) * 1.7) for a in range(9)], 1.9, 2.3, card, 0), flat(box(-3, -12.4, 3, -9.4), 0.4, 2, chrome, 0.4)]
    cloak += legs(denim, (11.5, 10, 9.4)) + boots(red, cream)
    for s, k in STANCE:
        cloak += [tube([fr(k + 7 + i * 2.6, s * 9.5 + j * 4, -6.4 + i * 1.7) for j in (-1, 0, 1)], 0.7, cream, seg=8) for i in range(3)]
        cloak += [sheet(lambda u, v, s=s, k=k: fr(k + math.cos(u * TAU) * (9.4 + math.sin(v * math.pi)), s * 9.5 + math.sin(u * TAU) * (9.4 + math.sin(v * math.pi)), -11 + v * 4.4), 40, 8, denim, thick=1)]

    hood, hf = cowl(knit, rib, 5, 3, tr=2.1)
    hood += [void(), *eyes("#4FC3FF", 3)]
    hood += [shell(loft([(-99, 10, 11), (-95, 17, 19), (-90, 21, 23), (-86, 19, 21), (-84, 15, 17)], 2, lambda u, v: math.sin(u * TAU * 4) * 0.8), knit, 90, 20, 2)]
    hood += [line(hf, [(0.75, v / 10) for v in range(1, 10)], 0.3, rib, 1.3)]
    # Tai nghe chụp ngoài mũ
    arc = [hs(90, -4 + i * 9.4, 24.6 - 1.4 * math.sin(i / 20 * math.pi)) for i in range(21)]
    hood += [tube(arc, 2.0, dark, res=3, flat=1.8), tube([hs(90, 22 + i * 13, 25.4) for i in range(11)], 1.6, red, res=3, flat=2.2)]
    c = side * 24
    for r, dd, m in ((10.5, -1.5, dark), (9.4, 2.4, red), (6.6, 5.0, dark), (4.0, 6.0, chrome)):
        q = side * (24 + dd)
        hood.append(sheet(lambda u, v, r=r, q=q: tuple((lambda p: (p.x, HY + 2 + p.z, p.y))(q + (look * math.cos(u * TAU) + down * math.sin(u * TAU)) * r * math.sin(v * math.pi) ** 0.6 - side * math.cos(v * math.pi) * 2.6)), 48, 20, m))
    hood.append(hline([(76, -14, 28), (48, -26, 28), (24, -30, 27)], 0.8, dark))
    mic = hs(22, -30, 27)
    hood += [ellipsoid(*mic, 2.6, 2.0, 2.2, 0, dark, 16), ellipsoid(*hs(84, 20, 28.5), 1, 1, 1, 0, glow("led", "#6BFFB0", 6), 10)]

    wood = fabric("wornwood", "#6B3F1E", "#B5793F", 0.5, 1, rough=0.5)
    iron = plate("iron", "#4A566E", "#9AA8C0", rough=0.4)
    tape = metal("tape", "#D9BE8A", 0.4)
    tape.set(Metallic=0.0, Coat_Weight=0.5)
    mint = glow("mint", "#14F0A0", 4.5)
    stamp = block(iron, metal("dull", "#8C7A5A", 0.45), mint, mint, handle=wood, rings=((-26, 6.4), (12, 9.4)))
    stamp += softarm(knit) + [draped(lambda u, v: (15 + v * 7, 6 + v * 2 + math.sin(u * TAU) * (10.6 - 1.8 * v + abs(math.sin(u * 70)) * 0.5), math.cos(u * TAU) * (10.6 - 1.8 * v) + 4), 160, 10, rib)]
    skin = fabric("wool", "#2C3048", "#4A5070", 1.0, 4)
    stamp += glove(skin)
    # Băng keo quấn chằng chịt
    stamp += [sheet(lambda u, v, y=y, t=t: (LX + math.cos(u * TAU) * r, LY + y + v * 5 + math.sin(u * TAU + 1) * t, 6 + math.sin(u * TAU) * r), 40, 4, tape, thick=0.7) for y, t, r in ((-24, 1.6, 6.4), (-20, -1.4, 6.2), (-13.5, 1.5, 5.9))]
    def strip(x0, y0, x1, y1, w, d=22.6):
        a = Vector((x1 - x0, y1 - y0)).normalized()
        nx, ny = -a.y * w / 2, a.x * w / 2
        z = [(0.5 if i % 2 else -0.5) for i in range(5)]
        e1 = [(x1 + a.x * q + nx * (1 - i / 2), y1 + a.y * q + ny * (1 - i / 2)) for i, q in enumerate(z)]
        e0 = [(x0 + a.x * q - nx * (1 - i / 2), y0 + a.y * q - ny * (1 - i / 2)) for i, q in enumerate(z)]
        return prism(e1 + e0, d, d + 0.7, tape, 0)
    stamp += [strip(LX - 29, LY + 17, LX - 12, LY + 28, 5.6), strip(LX + 14, LY + 14, LX + 28, LY + 25, 5.6), strip(LX + 15, LY + 25, LX + 27, LY + 14.5, 5.2, 23.1)]
    return dict(cloak=cloak, hood=hood, stamp=stamp)


def linter():
    lights("#FFF4E6", "#59B4FF", "#FFB45A", (46, 90, 80))
    au = gold()
    steel = plate("steel", "#2F6FD0", "#9CCBFF")
    deep = plate("deep", "#17356F", "#4E86D8")
    mail = Mat("mail")
    w = mail.node("ShaderNodeTexVoronoi")
    mail.put(w.inputs["Vector"], mail.co)
    w.inputs["Scale"].default_value = 34
    mail.set(Base_Color=mail.mix(mail.ramp(w.outputs[0], (0.1, 1.0), (0.6, 0.0)), "#0A0F1C", "#8CA0C4"), Metallic=1.0, Roughness=0.35).bump((w.outputs[0], 0.8, 1.6))
    blue = gem("sapphire", "#FF3B4E", 0.9)

    chest = loft([(-98, 9, 11), (-93, 17, 20), (-83, 23, 25), (-72, 24, 25, 1), (-62, 20, 21), (-54, 17, 18)], 2.3)
    cloak = [shell(chest, steel, 140, 60, 2)]
    cloak += [line(chest, [(0, v / 10) for v in range(1, 11)], 1.1, au, 0.6), band(chest, 0.98, 1.2, au)]
    cloak += panel(chest, 0.02, 0.23, 0.22, 0.66, 2.2, steel, au, 0.7, shape=lambda s, t: (s, t + 0.16 * (1 - (2 * s - 1) ** 2) * (t - 0.4)))
    cloak += panel(chest, -0.23, -0.02, 0.22, 0.66, 2.2, steel, au, 0.7, shape=lambda s, t: (s, t + 0.16 * (1 - (2 * s - 1) ** 2) * (t - 0.4)))
    cloak += [line(chest, [(0.03, 0.78), (0.12, 0.74), (0.24, 0.8), (0.4, 0.78)], 0.6, au), line(chest, [(0.02, 0.9), (0.12, 0.86), (0.24, 0.9), (0.4, 0.88)], 0.6, au)]
    p, n, *_ = frame(chest, 0.0, 0.46)
    cloak += [ellipsoid(*(p + n * 2), 4.4, 5.6, 4.4, 0, au, 24), ellipsoid(*(p + n * 4), 3, 4, 3, 0, blue, 20)]
    # Váy xích và váy giáp ba tầng
    cloak += [shell(loft([(-56, 16, 17), (-44, 21, 22), (-26, 25, 27)], 2, lambda u, v: math.sin(u * TAU * 8) * 1.2 * v), mail, 150, 30, 1)]
    for i in range(3):
        t = loft([(-57 + i * 8, 17.5 + i * 2.8, 18.5 + i * 2.8), (-46.5 + i * 8, 23 + i * 2.8, 24 + i * 2.8)], 2.1)
        cloak += [shell(t, steel if i % 2 == 0 else deep, 120, 8, 1.6), band(t, 0.97, 0.9, au, 0.5), studs(t, [(k / 16, 0.62) for k in range(16)], 0.85, au, 1)]
    belt = loft([(-60, 18, 19), (-57, 18.8, 19.8), (-53, 18.6, 19.6)], 2.1)
    cloak += [shell(belt, metal("leather", "#3A1C0C", 0.5), 90, 10, 2.4)]
    p, n, *_ = frame(belt, 0.03, 0.5)
    cloak += [ellipsoid(*(p + n * 1), 5, 5, 3.4, 0, au, 24), ellipsoid(*(p + n * 3), 3, 3, 2.4, 0, blue, 18)]
    cloak += legs(deep, (10, 9, 8)) + boots(steel, au)
    for s, k in STANCE:
        g = lambda u, v, s=s, k=k: (lambda q: fr(q[1] + math.cos(u * TAU) * q[2], s * q[3] + math.sin(u * TAU) * q[2], q[0]))(curve([(-20, k * 0.8 + 1, 9.6, 9.2), (-13, k * 0.9 + 0.6, 10.2, 9.4), (-5, k, 9, 9.5)], v))
        cloak += [shell(g, steel, 60, 16, 1.6), tube([g(i / 40, 0.02) for i in range(41)], 1.1, au, res=2, seg=8), tube([g(0.0, i / 8) for i in range(9)], 0.8, au, res=2, seg=8)]
        cloak += [egg(k * 0.75 + 5, s * 9, -24, 7.6, 7.6, 7.2, steel), egg(k * 0.75 + 11, s * 9, -24, 2.6, 3.4, 4, au)]
    # Vai giáp bên xa
    def pad(x, y, d, r, k):
        o = []
        for i in range(3):
            f = lambda u, v, i=i: (x + k * i * 2.4 + math.cos(u * TAU) * (r - i * 1.1) * math.sin(v * 1.62), y + i * 5.4 - math.cos(v * 1.62) * (r - i) * 0.86, d + math.sin(u * TAU) * (r - i * 1.1) * math.sin(v * 1.62))
            o += [sheet(f, 60, 24, steel if i % 2 == 0 else deep, thick=1.4), tube([f(j / 40, 1.0) for j in range(41)], 0.95, au, res=2, seg=8)]
        return o + [ellipsoid(x + math.cos(1.1) * r * 0.62, y - r * 0.45, d + r * 0.62, 2.6, 2.6, 2, 0, au, 16)]
    cloak += pad(15, -84, -10, 12, 1)
    cloak += [shell(loft([(-101, 12, 12), (-96, 16, 18), (-91, 20, 22)], 2), deep, 80, 10, 2), band(loft([(-101, 12, 12), (-96, 16, 18), (-91, 20, 22)], 2), 0.95, 1, au)]

    # Mũ sắt: hai nửa vỏ kẹp một khe mắt
    beak = lambda az, el, r, u, v: (az, el, r + 4.5 * math.exp(-(az / 26) ** 2) * math.exp(-((el + 14) / 26) ** 2))
    hood = [void(18.4, f=0)]
    hood += [hpatch(-180, 180, 10, 90, 21, steel, 1.8, (120, 40), beak), hpatch(-118, 118, -52, -5, 21, steel, 1.8, (120, 40), beak), hpatch(116, 244, -50, 12, 20.8, deep, 1.8, (60, 30))]
    cr = lambda az, el: (az, el, 21.6 + 4.5 * math.exp(-(az / 26) ** 2) * math.exp(-((el + 14) / 26) ** 2))
    for el in (9.5, -4.5, -51):
        hood.append(hline([cr(a, el) for a in range(-118, 119, 8)], 1.15, au, res=2))
    hood += [hline([cr(0, e) for e in range(10, 91, 8)] + [cr(180, 180 - e) for e in range(98, 170, 8)], 1.5, au, res=2), hline([cr(0, e) for e in range(-50, -3, 6)], 1.1, au, res=2)]
    hood += [hline([cr(118, e) for e in range(-50, 12, 8)], 1.2, au, res=2)]
    hole = metal("hole", "#010204", 0.9)
    hood += [hline([cr(a, -18 - j * 9), cr(a + 5, -21 - j * 9)], 1.05, hole, res=2, seg=8) for a in (14, 25, 36, 47, -14, -25) for j in range(3)]
    hood += [ellipsoid(*hs(84, 2, 22), 5.4, 5.4, 3.2, 0, au, 26), ellipsoid(*hs(84, 2, 24.4), 3, 3, 2, 0, blue, 18)]
    hood += eyes("#5AB8FF", 2.6, 19.6, 6.4, (3.4, 1.7), -114.5)
    plume = plain("plume", "#7A0E1C", "#FF3A4C", "#FFC0B0")
    random.seed(4)
    for i in range(34):
        t = i / 33
        e = 70 + t * 74
        a, b = Vector(hs(0, e, 22)), Vector(hs(0, e, 40 + 5 * math.sin(t * 3)))
        back_ = Vector((-13 - t * 11, 8 + t * 13, 0))
        j = random.uniform(-2.5, 2.5)
        hood.append(tube([tuple(a), tuple(a.lerp(b, 0.6) + back_ * 0.2 + Vector((0, 0, j * 0.6))), tuple(b + back_ * 0.75 + Vector((0, 0, j))), tuple(b + back_ * 1.5 + Vector((0, 4, j * 1.6)))], [2.0, 3.0, 2.8, 0.3], plume, seg=10, res=5))
    hood += [hline([(0, e, 23.2) for e in range(66, 91, 6)] + [(180, 180 - e, 23.2) for e in range(96, 148, 6)], 2.0, au, res=2)]

    cape = cloth("cape", "#5E0A16", "#D8283A", "#F0C060", 0.90, 0.955, "#FFA090")
    def cfn(u, v):
        sweep = v ** 1.2
        x = 8 - 34 * u - sweep * (18 + 26 * u)
        return x + math.sin(u * 17 + v * 2) * 2.4 * v, -91 + v * (60 - 10 * u) + math.sin(u * 9) * 2.4 * v, -4 - 5 * u + math.sin(u * 16 + v * 2.4) * 6 * (0.2 + v)
    scarf = [draped(cfn, 130, 60, cape, 1.6)]

    stamp = armarm(steel, au, au) + glove(deep, 1.06, au)
    stamp += pad(-14, -13, 6, 14.5, -1)
    lit = glow("lit", "#4FC8FF", 4.5)
    stamp += block(steel, au, lit, lit, handle=deep)
    stamp += [ellipsoid(LX, LY - 41, 6, 5.4, 5.4, 5.4, 0, blue, 24), *[studs(lambda u, v: (LX - 26 + u * 52, LY + 14 + v * 14, 22), [(u, v) for u in (0.03, 0.97) for v in (0.22, 0.78)], 1.3, au)]]
    return dict(cloak=cloak, hood=hood, scarf=scarf, stamp=stamp)


def crystal(x, y, d, h, r, mat, rot=0.0, lean=0.0):
    """Tinh thể sáu cạnh, chóp nhọn, đáy ở (x, y, d)."""
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    vs, fs = [], []
    for t, k in ((0, 0.7), (0.18, 1), (0.72, 0.86), (1, 0.04)):
        for i in range(6):
            a = i / 6 * TAU + 0.3
            px, py, pd = math.cos(a) * r * k, -h * t, math.sin(a) * r * k + lean * h * t
            vs.append(P(x + px * c - py * s, y + px * s + py * c, d + pd))
    for j in range(3):
        fs += [(j * 6 + i, j * 6 + (i + 1) % 6, j * 6 + 6 + (i + 1) % 6, j * 6 + 6 + i) for i in range(6)]
    fs += [tuple(range(6)), tuple(range(18, 24))]
    o = add("crystal", vs, fs, mat, smooth=False)
    mod(o, "BEVEL", width=0.25 * U, segments=2)
    return apply(o)


def shard(name, a, b, power=1.0):
    """Pha lê trong có lõi sáng, màu chuyển theo góc nhìn."""
    m = Mat(name)
    lw = m.node("ShaderNodeLayerWeight")
    lw.inputs[0].default_value = 0.45
    c = m.mix(lw.outputs["Facing"], b, a)
    m.set(Base_Color=c, Roughness=0.06, Transmission_Weight=0.4, IOR=1.55, Coat_Weight=1.0, Emission_Color=c, Emission_Strength=power)
    return m


def regex():
    lights("#FFF0E0", "#C77BFF", "#FFB84A", (42, 85, 60))
    au = gold()
    robe = cloth("robe", "#3A0A62", "#8A30C8", "#E8B45A", 0.925, 0.965, "#D8A8FF")
    lining = cloth("lining", "#5E1290", "#B04CEE", "#E8B45A", 0.84, 0.93, "#F0CCFF")
    hatm = cloth("hat", "#320858", "#7A28B8", "#E8B45A", 2, 2.1, "#D8A8FF")
    night = fabric("night", "#12083A", "#2A1670", 0.6, 3, sheen="#8A70FF")
    thread = glow("thread", "#FFA818", 1.0)
    rune = glow("rune", "#FF9408", 1.7)
    amber = shard("amber", "#FFB020", "#FF8A10", 0.5)
    vio = shard("violet", "#5A10FF", "#E040FF", 0.75)
    random.seed(9)

    fold = lambda u, v: (math.sin(u * TAU * 9 + 0.6) * 1.0 + math.sin(u * TAU * 5 + 2.1 + v) * 1.3 + math.sin(u * TAU * 14 + v * 2) * 0.5) * (0.15 + v * 1.9)
    body = loft([(-99, 10, 11), (-86, 20, 22), (-62, 23, 24), (-38, 27, 28), (-16, 33, 34), (4, 40, 41)], 2, fold)
    smooth_ = loft([(-99, 10, 11), (-86, 20, 22), (-62, 23, 24), (-38, 27, 28), (-16, 33, 34), (4, 40, 41)])
    cloak = [draped(body, 220, 90, robe)]
    # Dải khăn thầy pháp thả trước ngực, thêu ký tự
    for u0, u1 in ((0.075, 0.165), (-0.115, -0.03)):
        cloak += panel(body, u0, u1, 0.1, 0.86, 1.6, night, au, 0.75, 34)
        for i, t in enumerate(("^", ".*", "\\d", "[a]", "+", "?")):
            cloak.append(rigid(text(t, 0, 0, 0, 9.5 if len(t) < 3 else 7.6, rune, 0.4, 0.05), smooth_, (u0 + u1) / 2, 0.40 + i * 0.083, 4.6))
        for i in range(7):
            p, n, *_ = frame(body, u0 + (u1 - u0) * (i + 0.5) / 7, 0.87)
            q = p + n * 1.8
            cloak.append(tube([tuple(q), tuple(q + Vector((0, 4, 0.8))), tuple(q + Vector((0, 7.5, 1)))], [0.9, 0.7, 1.0], au, seg=8, res=2))
    spots = [(random.uniform(0.19, 0.62), random.choice((0.36, 0.41, 0.56, 0.7, 0.72, 0.86, 0.87)), random.uniform(1.5, 3.6), random.uniform(0, 70), random.choice((4, 5, 4)), random.choice((0.3, 0.42))) for _ in range(22)]
    cloak.append(stars(body, spots, thread, 0.5))
    for t, u, v, z, a in (("/a+b/g", 0.262, 0.79, 10.5, -3), ("(?:)", 0.235, 0.63, 9.5, 4), ("\\w", 0.325, 0.62, 9, -4), ("$", 0.33, 0.48, 9, 0)):
        cloak.append(rigid(text(t, 0, 0, 0, z, thread, 0.4, 0.05), smooth_, u, v, 3.0, a))
    # Áo choàng vai hai lớp và ghim trăng
    cape = loft([(-101, 11, 12), (-92, 21, 23), (-80, 26, 28), (-66, 27.5, 30)], 2, lambda u, v: (math.sin(u * TAU * 7) * 1.0 + math.sin(u * TAU * 11 + 1) * 0.6) * v)
    cloak += [draped(cape, 180, 50, lining)]
    cloak.append(stars(cape, [(0.02 + i * 0.075, 0.55 + 0.1 * (i % 2), 2.6 - (i % 2) * 0.9, 0, 4, 0.32) for i in range(9)], thread, 0.5))
    p, n, *_ = frame(cape, 0.055, 0.32)
    cloak += [ellipsoid(*(p + n * 1), 5.4, 5.4, 3.4, 0, au, 26), ellipsoid(*(p + n * 3), 3.6, 3.6, 2.6, 0, vio, 20)]
    cloak += [egg(k + 9, s * 9, 1.5, 11, 7, 6, hatm, 5) for s, k in STANCE] + [tube([fr(k + 17, s * 9, 0), fr(k + 23, s * 9, -3), fr(k + 23, s * 9, -8)], [4, 2.4, 1.4], au, seg=14) for s, k in STANCE]
    # Bình thuốc và cuộn giấy bên hông
    glass = shard("flask", "#00C070", "#40FFB0", 0.5)
    p, n, *_ = frame(body, 0.27, 0.47)
    x, y, d = p + n * 4
    cloak += [ellipsoid(x, y + 6, d, 4.6, 4.8, 4.4, 0, glass, 24), tube([(x, y + 2, d), (x, y - 2.5, d)], 1.7, glass, res=2, seg=14), tube([(x, y - 2, d), (x, y - 4.4, d)], 2.0, metal("cork", "#8A5A2C", 0.6), res=2, seg=14), hoop(y - 0.4 - LY, 1.9, au, 0.6, x, d)]

    hood, _ = cowl(lining, au, 4, 2, tr=1.4)
    hood += [void(), *eyes("#FF9A08", 2.6, size=(3.3, 2.1))]
    hood += [shell(loft([(-99, 10, 11), (-95, 16, 18), (-90, 19, 21), (-86, 16, 18)], 2, lambda u, v: math.sin(u * TAU * 5) * 0.8), lining, 90, 20, 2)]
    # Mũ phù thuỷ: vành rộng lượn sóng, chóp gập
    def brim(u, v):
        a, r = u * TAU, 17 + 23 * v
        x, d = math.cos(a) * r, math.sin(a) * r
        return -3 + x, -126.5 + d * 0.20 + x * 0.05 + math.sin(a * 3 + 0.8) * 2.6 * v ** 2 + 3.2 * v ** 3 - 3 * (1 - v), d
    hood += [draped(brim, 160, 30, hatm, 1.8), tube([brim(i / 80, 1.0) for i in range(81)], 1.4, au, res=2, seg=10)]
    hood.append(stars(brim, [(0.02 + i / 14, 0.62, 2.0 if i % 2 else 2.8, i * 20, 5 if i % 2 else 4, 0.38) for i in range(14)], thread, 1.0))
    cone = pipe([(-3, -123, 0), (-4, -136, 0), (-8, -147, 1), (-17, -157, 2), (-30, -158, 3), (-41, -149, 4), (-45, -140, 5)], [20.5, 17.5, 13.5, 9.5, 6.4, 3.4, 0.6])
    crease = lambda u, v: tuple(Vector(cone(u, v)) * (1) + Vector((0, math.sin(v * 34 + math.cos(u * TAU) * 1.5) * 0.9 * min(1, v * 5), math.sin(v * 26) * 0.5)))
    hood += [draped(crease, 90, 100, hatm, 1.2)]
    hood += [line(crease, [(i / 48, 0.055) for i in range(49)], 2.6, au, 0.4, 2), line(crease, [(i / 48, 0.12) for i in range(49)], 0.8, thread, 0.6, 2)]
    hood.append(stars(crease, [(0.12, 0.27, 4.0, 10, 5, 0.42), (0.33, 0.24, 2.6, 30, 4, 0.3), (0.24, 0.40, 3.0, 0, 4, 0.3), (0.05, 0.38, 2.0, 0, 4, 0.3), (0.3, 0.55, 2.2, 0, 4, 0.3), (0.2, 0.68, 1.6, 0, 4, 0.3)], thread, 0.7))
    p, n, *_ = frame(crease, 0.17, 0.065)
    hood += [ellipsoid(*(p + n * 1.5), 5.4, 5.8, 3, 0, au, 26), ellipsoid(*(p + n * 3.6), 3.6, 4, 2.6, 0, amber, 20)]
    hood += [tube([(-45, -141, 5), (-45.4, -136, 5)], 0.6, au, seg=8, res=2), copy(prism(star(5, 5), 3, 6, amber, 0.5), -45.5, -131, 0)]

    # Khăn: hai dải lụa vàng
    silk = cloth("silk", "#C07A10", "#FFC94A", "#FFF0B0", 2, 2.1, "#FFE9A0")
    scarf = [ribbon(2, -86, -68, -82, 9, 17, 7, 0.4, 2, silk), ribbon(0, -83, -56, -62, 8, 13, 6, 2.4, 10, lining)]

    wood = fabric("staff", "#2A1240", "#6A3A8A", 0.4, 1, rough=0.45)
    stamp = softarm(robe, (10, 9.6, 12, 16), 0.9, au) + glove(fabric("glove", "#E8D8FF", "#FFFFFF", 0.5, 4))
    block_m = plate("arc", "#3A0A8A", "#7A34E0", rim="#C89AFF")
    stamp += block(block_m, au, rune, rune, handle=wood)
    # Cụm pha lê mọc trên đầu cán và hai góc khối
    stamp += [crystal(LX, LY - 36, 6, 19, 5.6, vio), crystal(LX - 4, LY - 35, 9, 11, 3.4, vio, -26, 0.2), crystal(LX + 4, LY - 35, 9, 12, 3.4, vio, 24, 0.2), crystal(LX + 1, LY - 35, 12, 8, 2.6, vio, 6, 0.6)]
    for k in (-1, 1):
        stamp += [crystal(LX + k * 24, LY + 17, 14, 14, 4, vio, k * 30, 0.1), crystal(LX + k * 27, LY + 21, 18, 10, 3, vio, k * 58, 0.1), crystal(LX + k * 19, LY + 15, 18, 8, 2.8, vio, k * 12, 0.2)]
    stamp += [tube([(LX - 5.4, LY - 35, 9), (LX - 7, LY - 41, 11), (LX - 4, LY - 46, 13)], [1.5, 1.2, 0.3], au), tube([(LX + 5.4, LY - 35, 9), (LX + 7, LY - 41, 11), (LX + 4, LY - 46, 13)], [1.5, 1.2, 0.3], au)]
    # Ký tự bay sau lưng
    back = []
    for t, x, y, z, a in (("{", -46, -112, 20, -10), ("}", 40, -128, 18, 12), ("*", -58, -128, 17, 8), (".", -40, -134, 18, 0), ("\\b", -62, -98, 10, -14), ("|", 34, -146, 13, 10), ("+", 49, -110, 13, 6), ("^", -34, -152 + 8, 13, 0)):
        back.append(text(t, x, y, -20, z, rune, 0.6, 0.1, rot=a))
    back += [copy(prism(star(q, 4, 0.22), -21, -20, thread, 0), x, y) for x, y, q in ((-66, -114, 4), (-52, -86, 3), (54, -124, 4), (30, -160, 3), (-52, -146, 3.4))]
    return dict(back=back, cloak=cloak, hood=hood, scarf=scarf, stamp=stamp)


def ninja():
    lights("#FFF0E6", "#FF3B5E", "#6F8CFF", (50, 100, 80))
    black, dark = fabric("black", "#0B0C14", "#22242F", 0.9, 3, sheen="#6A7090"), fabric("dark", "#1A1B28", "#3A3D52", 0.9, 4, sheen="#8A90B0")
    red = cloth("red", "#7A0614", "#E8203A", "#FFB0A0", 2, 2.1, "#FF9080")
    lac = plate("lacquer", "#780210", "#C80A1C", "#0A0104", 0.22, 0.45, rim="#FF6048")
    ink = plate("ink", "#14151E", "#6A7086", "#020204", 0.28)
    steel, au = plate("steel", "#8A93A8", "#F0F4FF", rough=0.22), gold("au", "#D9912A", "#FFE0A0")
    neon, core = glow("neon", "#FF0C04", 1.25), glow("core", "#FF7A60", 3)
    cord = metal("cord", "#C81E34", 0.6)
    cord.set(Metallic=0.0)

    wrapf = lambda u, v: math.sin(v * 40 + u * TAU * 2) * 0.35 + math.sin(u * TAU * 4 + v * 6) * 0.6
    chest = loft([(-98, 9, 11), (-93, 16, 19), (-83, 22, 24), (-70, 22, 23.5), (-58, 18, 19), (-52, 17, 18)], 2.2, wrapf)
    cloak = [shell(chest, black, 150, 70, 1.6)]
    # Vạt áo bắt chéo
    for pts in (((0.20, 0.06), (0.12, 0.4), (0.04, 0.7), (-0.03, 1.0)), ((-0.12, 0.06), (-0.04, 0.4), (0.03, 0.62))):
        cloak += [line(chest, pts, 2.6, red, 0.2), line(chest, pts, 0.7, dark, 2.8)]
    # Giáp ngực phiến nhỏ kết dây
    def lamellar(fn, u0, u1, rows, cols, v0, v1, m, lift=1.6):
        o = []
        for j in range(rows):
            for i in range(cols):
                a, b = u0 + (u1 - u0) * i / cols, u0 + (u1 - u0) * (i + 0.9) / cols
                c, d = v0 + (v1 - v0) * j / rows, v0 + (v1 - v0) * (j + 1.12) / rows
                o += panel(fn, a, b, c, min(1, d), lift + 0.5 * (rows - j) / rows, m, n=8)
            y = v0 + (v1 - v0) * (j + 0.5) / rows
            o.append(studs(fn, [(u0 + (u1 - u0) * (i + 0.45) / cols, y) for i in range(cols)], 0.55, au, lift + 1))
            o.append(line(fn, [(u0 + (u1 - u0) * i / 20, y + (v1 - v0) / rows * 0.3) for i in range(20)], 0.4, cord, lift + 1.1, 2, 8))
        return o
    cloak += lamellar(chest, 0.135, 0.42, 4, 9, 0.24, 0.80, lac)
    skirt = loft([(-56, 17.6, 18.6), (-42, 22, 23), (-24, 27, 28)], 2.1, lambda u, v: math.sin(u * TAU * 10) * 0.8 * v)
    cloak += [shell(skirt, black, 160, 40, 1.4)]
    for i in range(6):
        a = -0.12 + i * 0.105
        cloak += lamellar(skirt, a, a + 0.085, 3, 3, 0.12, 0.88, lac if i % 2 else ink, 1.6) + [line(skirt, [(a, 0.90), (a + 0.042, 0.93), (a + 0.085, 0.90)], 0.9, au, 2)]
    obi = loft([(-61, 17.4, 18.4), (-55.5, 19.4, 20.4), (-50, 18.8, 19.8)], 2.1, lambda u, v: math.sin(v * 19) * 0.5)
    cloak += [shell(obi, red, 120, 24, 2), band(obi, 0.5, 0.8, au, 0.9)]
    p, n, *_ = frame(obi, 0.09, 0.5)
    x, y, d = p + n * 2
    cloak += [ellipsoid(x, y, d, 4.6, 4, 3.4, 0, red, 24), ribbon(x, y, x - 5, y + 24, 5, 8, 2, 0.5, d, red), ribbon(x + 1, y, x + 8, y + 19, 5, 7, 2, 2, d, red)]
    cloak = [o for o in cloak]
    cloak += legs(black, (10.5, 9.6, 7)) + boots(dark, ink, 12, 6.4)
    for s, k in STANCE:
        cloak += [tube([fr(k * 0.9 + 0.4 + math.cos(i / 8 * TAU) * (8.6 - j * 0.18), s * 9.3 + math.sin(i / 8 * TAU) * (8.6 - j * 0.18), -19 + j * 2.1 + i * 0.26) for i in range(9)], 1.2, dark if j % 3 else cord, seg=8, res=4) for j in range(7)]
        cloak += [egg(k * 0.75 + 4.6, s * 9, -24, 6.6, 7.4, 6, lac), egg(k * 0.75 + 9.6, s * 9, -24, 2.4, 3, 3, au)]
    # Phi tiêu giắt đùi và chéo ngực
    for i in range(3):
        cloak.append(rigid(prism([(0, -7), (1.9, -1), (0.7, 0), (0.7, 5), (-0.7, 5), (-0.7, 0), (-1.9, -1)], 0, 1.2, steel, 0.3), chest, 0.225 + i * 0.05, 0.93, 3.4, 150))
    def sode(x, y, d, k, s=1.0):
        """Vai giáp phiến xếp."""
        o = []
        for i in range(4):
            f = lambda u, v, i=i: (x + k * (i * 1.9 + 1) + math.cos(u * TAU) * (12.4 * s - i * 0.4) * math.sin(0.5 + v * 1.1), y + i * 5.2 * s - math.cos(0.5 + v * 1.1) * 11 * s, d + math.sin(u * TAU) * (12.4 * s - i * 0.4) * math.sin(0.5 + v * 1.1))
            o += [sheet(f, 60, 14, ink if i % 2 else lac, thick=1.4), tube([f(j / 40, 0.98) for j in range(41)], 0.7, au if i == 3 else cord, res=2, seg=8)]
        return o + [ellipsoid(x + k, y - 10.6 * s, d, 6 * s, 2.6, 6 * s, 0, au, 24)]
    cloak += sode(14, -84, -10, 1, 0.9)

    # Đầu quấn khăn, hở khe mắt, tấm trán thép
    wrinkle = lambda az, el, r, u, v: (az, el, r + math.sin(el * 0.55 + az * 0.03) * 0.5 + math.sin(el * 0.23 + az * 0.05) * 0.5)
    hood = [void(18.2, f=0)]
    hood += [hpatch(-180, 180, 13, 90, 20.6, black, 1.6, (140, 60), wrinkle), hpatch(-75, 75, -58, -12, 21.2, red, 1.6, (120, 50), wrinkle), hpatch(66, 294, -56, 16, 20.6, black, 1.6, (120, 60), wrinkle)]
    hood += [hline([(a, -12 + 3 * math.exp(-(a / 14) ** 2)) for a in range(-75, 76, 6)], 1.1, red, 21.6, 2), hline([(a, 12.6) for a in range(-75, 80, 6)], 1.2, dark, 21, 2)]
    hood += [hpatch(-46, 58, 17, 42, 22.6, steel, 1.6, (60, 14)), hpatch(-180, 180, 21, 38, 21.6, red, 1.4, (120, 10), wrinkle)]
    hood += [hline([(a, e, 23.6) for a in range(-46, 59, 8)], 0.8, au, res=2) for e in (17, 42)]
    hood += [ellipsoid(*hs(a, 29.5, 23.6), 1, 1, 1, 0, au, 12) for a in (-40, 52)]
    hf = lambda u, v: hs(58 - 104 * u, 42 - 25 * v, 23.5)
    # Chữ khắc trên tấm trán: uốn theo mặt cầu
    t = text("</>", 0, 0, 0, 11.5, neon, 0.5, 0.05)
    for q in t.data.vertices:
        q.co = P(*hs(10 - q.co.x / U * 2.5, 29.5 + q.co.z / U * 2.35, 24.3 - q.co.y / U))
    hood += [t]
    hood += eyes("#FF1404", 1.8, 19.8, 6.4, (3.9, 1.9), -113.8)
    # Nút buộc sau gáy
    kx, ky, kd = hs(140, 26, 22)
    hood += [ellipsoid(kx, ky, kd, 4, 4, 4, 0, red, 20), ribbon(kx, ky, kx - 26, ky + 9, 5, 8, 4, 0.2, kd, red, 0.4), ribbon(kx, ky, kx - 19, ky + 19, 5, 7, 4, 1.8, kd + 3, red, 0.4)]
    # Búi tóc đuôi ngựa
    random.seed(3)
    hair = metal("hair", "#2A2230", 0.35)
    hood += [tube([hs(180, 62, 19), (-19 + random.uniform(-2, 2), -143 + random.uniform(-3, 3), random.uniform(-4, 4)), (-34 + random.uniform(-3, 3), -141 + i * 0.7, random.uniform(-6, 6)), (-46 + random.uniform(-4, 6), -126 + i * 1.3, random.uniform(-7, 7))], [2.4, 2.8, 2.2, 0.2], hair, seg=8, res=6) for i in range(15)]
    hood += [ellipsoid(-14.5, -137.5, 0, 4.2, 4.2, 4.2, 0, cord, 20)]
    hood += [shell(loft([(-100, 13, 14), (-95, 19, 21), (-90, 21, 23), (-85, 18, 20)], 2, lambda u, v: math.sin(v * 13 + math.sin(u * TAU * 2) * 1.4) * 1.0), red, 100, 40, 2)]

    scarf = [ribbon(2, -88, -88, -96, 9, 22, 11, 0.3, 2, red, 0.45, (120, 40), freq=8), ribbon(0, -84, -74, -66, 8, 17, 9, 2.2, 10, red, 0.45, (120, 36), freq=8), ribbon(0, -86, -58, -112, 7, 12, 7, 4, -4, red, 0.45, (100, 30))]

    # Hai thanh kiếm phát sáng bắt chéo
    back = []
    for k in (-1, 1):
        g = lambda x, y, k=k: (-3 + k * x, y)
        ax, ay, bx, by = -30, -34, 56, -164
        L = math.hypot(bx - ax, by - ay)
        ux, uy = (bx - ax) / L, (by - ay) / L
        at = lambda t, w=0.0: g(ax + ux * t * L - uy * w + math.sin(t * math.pi) * 5 * -uy, ay + uy * t * L + ux * w + math.sin(t * math.pi) * 5 * ux)
        d = -18 - k * 4
        ts = [0.24 + i * 0.038 for i in range(20)]
        back += [prism([at(t, -2.7) for t in ts] + [at(1.0, 2.4)] + [at(t, 2.4) for t in ts[::-1]], d, d + 2, ink, 0.4)]
        back += [prism([at(t, 0.4) for t in ts] + [at(1.0, 3.0)] + [at(t, 3.6) for t in ts[::-1]], d - 0.4, d + 2.6, neon, 0.2), prism([at(t, 1.7) for t in ts] + [at(0.985, 2.6)] + [at(t, 2.8) for t in ts[::-1]], d, d + 3, core, 0.1)]
        back += [tube([(*at(0.0), d + 1), (*at(0.12), d + 1), (*at(0.22), d + 1)], 2.5, black, seg=14), *[tube([(*at(0.02 + i * 0.028, -2.7), d + 2.6), (*at(0.036 + i * 0.028, 2.7), d + 3.2)], 0.6, cord, seg=6, res=1) for i in range(7)]]
        back += [prism([at(0.215, -6), at(0.215, 6), at(0.24, 6.4), at(0.24, -6.4)], d - 3, d + 5, au, 0.8), ellipsoid(*at(-0.01), d + 1, 3, 3, 3, 0, au, 18)]

    stamp = armarm(ink, au, lac) + glove(black, 1.04, steel) + sode(-14, -11, 6, -1, 1.12)
    stamp += [tube([(9 + i * 2.6, 4 - 8.6 + i * 1.0, 8), (8 + i * 2.6, 5 + i * 0.9, 16.4), (5 + i * 2.6, 12 + i * 1.0, 10)], 1.1, cord if i % 2 else dark, seg=8) for i in range(5)]
    hand = fabric("tsuka", "#0E0E16", "#2A2C3A", 0.8, 4)
    stamp += block(ink, au, neon, neon, handle=hand, rings=((-26, 6.4), (12, 9.4)))
    stamp += [tube([(LX + j * math.cos(a) * 5.6, LY - 24 + i * 5 + a * 1.6, 6 + math.sin(a) * 6.4) for a in (0, 0.8, 1.57, 2.35, 3.14)], 0.8, cord, seg=6, res=3) for i in range(5) for j in (-1, 1)]
    stamp += [prism([(LX + math.cos(i / 8 * TAU) * (9.5 if i % 2 else 4), LY - 41 + math.sin(i / 8 * TAU) * (9.5 if i % 2 else 4)) for i in range(8)], 4, 7, steel, 0.6), ring(LX, LY - 41, 7, 2.6, 0.9, lac)]
    stamp += [prism([(LX + k * 16, LY + 14), (LX + k * 29, LY + 14), (LX + k * 32, LY + 27), (LX + k * 24, LY + 27)], 10, 24, lac, 1.4) for k in (-1, 1)]
    return dict(back=back, cloak=cloak, hood=hood, scarf=scarf, stamp=stamp)


def fade(name, stops, power=1.5, a0=1.0, a1=0.0, curve_=1.0, edge=0.0):
    """Ánh sáng mỏng: màu và độ trong đổi theo thuộc tính `t` dọc chiều dài, `e` ra mép."""
    m = Mat(name)
    t = m.node("ShaderNodeAttribute", attribute_name="t").outputs[2]
    e = m.node("ShaderNodeAttribute", attribute_name="e").outputs[2]
    c = m.ramp(t, *stops)
    a = m.math("ADD", a1, m.math("MULTIPLY", a0 - a1, m.math("POWER", m.math("SUBTRACT", 1.0, t), curve_)))
    if edge:
        a = m.math("MULTIPLY", a, m.math("SUBTRACT", 1.0, m.math("MULTIPLY", m.math("POWER", e, 2.0), edge)))
    m.set(Base_Color=(0, 0, 0, 1), Roughness=1.0, Emission_Color=c, Emission_Strength=power, Alpha=a)
    return m


def tagged(o, t, e):
    o.data.attributes.new("t", "FLOAT", "POINT").data.foreach_set("value", t)
    o.data.attributes.new("e", "FLOAT", "POINT").data.foreach_set("value", e)
    return o


def ribbonlike(fn, nu, nv, mat):
    """Mặt cong có sẵn thuộc tính t (dọc u) và e (ra mép v)."""
    vs = [P(*fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
    w = nu + 1
    fs = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    me = bpy.data.meshes.new("fade")
    me.from_pydata([tuple(v) for v in vs], [], fs)
    o = bpy.data.objects.new("fade", me)
    bpy.context.collection.objects.link(o)
    me.shade_smooth()
    me.materials.append(mat.m)
    return tagged(o, [i / nu for j in range(nv + 1) for i in range(nu + 1)], [abs(j / nv * 2 - 1) for j in range(nv + 1) for i in range(nu + 1)])


def jet(x, y, d, ang, length, r, mat, seg=28):
    """Luồng phụt: ống loe rồi thắt, mờ dần."""
    ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))

    def fn(u, v):
        q = r * (0.8 + 0.5 * math.sin(min(1, u * 2.2) * math.pi / 2)) * (1 - u) ** 0.7 + 0.05
        a = v * TAU
        s = math.cos(a) * q
        return x + ca * u * length - sa * s, y + sa * u * length + ca * s, d + math.sin(a) * q
    return ribbonlike(fn, 30, seg, mat)


def cloud():
    lights("#FFF6EC", "#4FB8FF", "#FF9A4A", (50, 80, 60))
    white = fabric("suit", "#B8C0D0", "#F4F6FC", 0.5, 2, rough=0.7)
    shellw = plate("shell", "#C4CAD8", "#FFFFFF", "#141824", 0.24, 0.3, 0.12)
    shellw.set(Metallic=0.0, Coat_Weight=0.8)
    org = plate("orange", "#D84A06", "#FF7A18", "#1A0602", 0.28, 0.35, 0.12, rim="#FFC080")
    org.set(Metallic=0.0, Coat_Weight=0.7)
    grey, au = plate("grey", "#343C50", "#7C88A4", rough=0.35), gold("au", "#D9A04A", "#FFE6B0")
    cy, og = glow("cyan", "#08A8FF", 2.4), glow("amberled", "#FF7A08", 2.2)
    gr, rd = glow("green", "#10E070", 2.0), glow("redled", "#FF1830", 2.0)
    rubber = metal("rubber", "#1A1D28", 0.5)
    rubber.set(Metallic=0.0)

    quilt = lambda u, v: -abs(math.sin(v * 16.5)) ** 0.5 * 0.0 + (abs(math.sin(v * 15.7)) ** 0.6 - 0.6) * 1.5
    body = loft([(-98, 11, 12), (-92, 18, 20), (-80, 23, 25), (-64, 23.5, 25), (-50, 22, 23.5), (-36, 22, 24), (-30, 18, 20)], 2.3, quilt)
    cloak = [shell(body, white, 160, 120, 1.6)]
    # Yếm cam, bảng điều khiển trước ngực
    plain_ = loft([(-98, 11, 12), (-92, 18, 20), (-80, 23, 25), (-64, 23.5, 25), (-50, 22, 23.5), (-36, 22, 24), (-30, 18, 20)], 2.3)
    for u in (0.225, -0.10):
        cloak += panel(plain_, u - 0.022, u + 0.022, 0.05, 0.93, 2.2, org, grey, 0.4, 30)
    cloak += panel(plain_, -0.045, 0.165, 0.20, 0.50, 4.6, shellw, grey, 0.8, 30)
    cloak += panel(plain_, 0.02, 0.152, 0.235, 0.37, 5.2, rubber, None, n=16)
    bars = [(0.137 - i * 0.0135, 0.24 + 0.05 * abs(math.sin(i * 1.9))) for i in range(9)]
    for i, (u, top) in enumerate(bars):
        cloak += [line(plain_, [(u, 0.355), (u, (0.355 + top) / 2), (u, top)], 0.62, cy if i % 4 else og, 5.6, 2, 8)]
    for i, m in enumerate((gr, cy, og, rd, cy, gr)):
        cloak.append(studs(plain_, [(0.148 - i * 0.022, 0.415)], 1.15, m, 5))
    cloak += [studs(plain_, [(0.148 - i * 0.022, 0.462)], 0.9, org if i % 2 else grey, 5) for i in range(7)]
    # Đai, túi đồ, phù hiệu đám mây
    belt = loft([(-51, 23.6, 25), (-47.5, 24.8, 26.2), (-44, 23.8, 25.4)], 2.3)
    cloak += [shell(belt, grey, 120, 14, 2), band(belt, 0.06, 0.7, org), band(belt, 0.94, 0.7, org)]
    p, n, *_ = frame(belt, 0.06, 0.5)
    cloak += [rigid(prism([(-6, -4.4), (6, -4.4), (6, 4.4), (-6, 4.4)], 0, 2.4, au, 1), belt, 0.10, 0.5, 1), rigid(prism([(-3.4, -2), (3.4, -2), (3.4, 2), (-3.4, 2)], 2, 3, cy, 0.3), belt, 0.10, 0.5, 1)]
    for u in (0.20, 0.30):
        cloak += [rigid(prism([(-5.6, -6), (5.6, -6), (6, 7), (-6, 7)], 0, 5, white, 1.6, 4), belt, u, 1.1, 0.4), rigid(prism([(-6.2, -6.6), (6.2, -6.6), (6.2, -1), (0, 1), (-6.2, -1)], 1, 6, org, 1), belt, u, 1.1, 0.4), rigid(ellipsoid(0, -0.8, 6, 1, 1, 0.7, 0, au, 12), belt, u, 1.1, 0.4)]
    # Ống dẫn khí
    for pts, m in (([(-0.02, 0.42, 4), (-0.06, 0.62, 7), (0.02, 0.72, 6), (0.16, 0.66, 5), (0.3, 0.5, 5), (0.42, 0.42, 3)], org), ([(0.12, 0.49, 5), (0.17, 0.58, 7), (0.27, 0.42, 6), (0.40, 0.3, 4)], grey)):
        q = []
        for u, v, l in pts:
            a, n, *_ = frame(plain_, u, v)
            q.append(tuple(a + n * l))
        cloak += [tube(q, 1.9, m, seg=12)]
        cloak += [ellipsoid(*q[0], 2.9, 2.9, 2.9, 0, au, 16)]
    cloak += legs(white, (12, 11, 10)) + boots(shellw, org, 13.4, 8)
    for s, k in STANCE:
        for y, rr, m in ((-29, 12.0, grey), (-12.5, 11.0, org), (-9, 11.0, grey)):
            cloak += [tube([fr(k * (1 + y / 60) + 0.6 + math.cos(i / 24 * TAU) * rr, s * 9.3 + math.sin(i / 24 * TAU) * rr, y) for i in range(25)], 1.5, m, seg=10, res=2)]
        cloak += [egg(k * 0.7 + 6, s * 9, -22, 7, 7.6, 6, shellw), egg(k * 0.7 + 11.4, s * 9, -22, 2, 3.6, 3.2, org)]
    def shoulder(x, y, d, k, r):
        f = lambda u, v: (x + k * v * 3 + math.cos(u * TAU) * r * math.sin(v * 1.7), y - math.cos(v * 1.7) * r * 0.92, d + math.sin(u * TAU) * r * math.sin(v * 1.7))
        return [sheet(f, 60, 26, shellw, thick=1.6), tube([f(i / 40, 1.0) for i in range(41)], 1.5, org, res=2, seg=10), tube([f(i / 40, 0.66) for i in range(41)], 0.6, grey, res=2, seg=8)]
    cloak += shoulder(14, -83, -10, 1, 11.5)
    cloak += [shell(loft([(-101, 18, 18), (-97, 21, 21), (-93, 22.5, 22.5), (-90, 21, 21)], 2), grey, 80, 16, 2), band(loft([(-101, 18, 18), (-97, 21, 21), (-93, 22.5, 22.5), (-90, 21, 21)], 2), 0.62, 1.5, au, 0.8)]

    # Mũ kính: vỏ trắng, kính vàng phản chiếu tinh vân
    neb = Mat("nebula")
    n1, n2, n3 = neb.noise(2.6, 8, 0.62), neb.noise(4.4, 7, 0.6), neb.noise(1.7, 3)
    warp = neb.math("MULTIPLY", n1, n1)
    c = neb.ramp(n1, (0.30, "#03041A"), (0.44, "#1A1070"), (0.54, "#8A1CB0"), (0.62, "#FF3C8A"), (0.72, "#FFB060"))
    c = neb.mix(neb.ramp(n2, (0.48, 0.0), (0.66, 0.85)), c, "#0890E8")
    v = neb.node("ShaderNodeTexVoronoi")
    neb.put(v.inputs["Vector"], neb.co)
    v.inputs["Scale"].default_value = 24
    st = neb.ramp(v.outputs[0], (0.0, 1.0), (0.10, 1.0), (0.14, 0.0))
    v2 = neb.node("ShaderNodeSeparateColor")
    neb.put(v2.inputs[0], v.outputs[1])
    st = neb.math("MULTIPLY", st, neb.math("GREATER_THAN", v2.outputs[0], 0.55))
    c = neb.mix(st, c, "#FFFFFF")
    neb.set(Base_Color=(0.004, 0.004, 0.012, 1), Roughness=0.04, Coat_Weight=1.0, Coat_Roughness=0.02, Emission_Color=c, Emission_Strength=neb.math("ADD", 0.75, neb.math("MULTIPLY", st, 3.0)))
    R = 25.0
    def visor(az, el, r, u, v):
        # bo tròn góc khung kính
        q = abs(u * 2 - 1) ** 4
        m_ = (el + 1) * (1 - 0.30 * q)
        return az, m_, r
    hood = [hpatch(-180, 180, -58, 90, R - 1.6, shellw, 1.6, (120, 60), tall=1.0)]
    hood += [hpatch(-58, 74, -36, 36, R + 0.2, neb, 0.8, (90, 50), visor, 1.0)]
    rim = [(-58 + 132 * i / 40, 1) for i in range(41)]
    edge = [(a, visor(a, 36, 0, (a + 58) / 132, 1)[1]) for a, _ in rim] + [(74, 36 * 0.7 * (1 - i / 5) - 36 * 0.7 * i / 5) for i in range(1, 5)] + [(a, visor(a, -36, 0, (a + 58) / 132, 0)[1]) for a, _ in rim[::-1]] + [(-58, -36 * 0.7 * (1 - i / 5) + 36 * 0.7 * i / 5) for i in range(1, 6)]
    hood += [tube([hs(a, e, R + 0.6, 1.0) for a, e in edge], 2.1, au, seg=12, res=2), tube([hs(a, e * 1.08, R - 0.4, 1.0) for a, e in edge], 2.0, org, seg=12, res=2)]
    hood += [ellipsoid(*(Vector(hs(a, 1, R + 0.9, 1.0))), 3.6, 4.8, 3.6, 0, glow("eye", "#5CF0FF", 3.4), 24) for a in (-14, 22)]
    hood += [tube([hs(a, 25 + (0 if i else 0) - abs(a - 40) * 0.06, R + 1.1, 1.0) for i, a in enumerate(range(24, 60, 6))], [0.3, 1.0, 1.4, 1.4, 1.0, 0.3], glow("shine", "#FFFFFF", 1.0), seg=10)]
    # Dải cam trên đỉnh, tai nghe, đèn pha, ăng ten
    hood += [hpatch(-180, 180, 78, 90, R - 0.6, org, 1.4, (60, 8), tall=1.0)] + [hline([(a, e, R - 0.4) for e in range(42, 86, 6)], 1.4, org) for a in (20, 200)]
    ex, ey, ed = hs(96, -4, R + 0.5, 1.0)
    hood += [ellipsoid(ex, ey, ed, 7.6, 8.4, 4.6, 0, shellw, 30), ellipsoid(ex, ey, ed + 2.6, 5.2, 5.8, 3.6, 0, org, 26), ellipsoid(ex, ey, ed + 5, 2.6, 2.9, 2, 0, cy, 20)]
    ax, ay, ad = ex - 1, ey - 7, ed
    hood += [tube([(ax, ay, ad), (ax - 3, ay - 16, ad - 1), (ax - 5, ay - 32, ad - 3)], [1.3, 0.9, 0.7], grey, seg=10), ellipsoid(ax - 5, ay - 33, ad - 3, 2.4, 2.4, 2.4, 0, og, 16)]
    lx, ly, ld = hs(62, 50, R + 1, 1.0)
    hood += [tube([(lx - 4, ly, ld - 2), (lx + 5, ly - 0.6, ld + 3)], [4, 4.6], grey, seg=20, res=2), ellipsoid(lx + 5.6, ly - 0.7, ld + 3.4, 3.8, 3.9, 2.6, 0, cy, 20)]

    # Ba lô: hai bình khí, cánh và luồng phụt
    back = []
    blue = fade("jet", ((0.0, "#D8FAFF"), (0.22, "#28B8FF"), (0.6, "#0850FF"), (1.0, "#2A10C0")), 2.6, 0.95, 0.0, 1.1)
    hot = fade("jetcore", ((0.0, "#FFFFFF"), (0.5, "#A8F0FF"), (1.0, "#30A8FF")), 4, 1.0, 0.0, 0.8)
    for x, d in ((-26, -8), (22, -26)):
        back += [ellipsoid(x, -96, d, 9.4, 9, 9.4, 0, org, 30), tube([(x, -96, d), (x, -52, d)], 9.4, shellw, seg=32, res=3), ellipsoid(x, -52, d, 9.4, 7, 9.4, 0, grey, 30)]
        back += [hoop(y - LY, 9.4, m, 1.3, x, d) for y, m in ((-95, grey), (-84, au), (-64, au), (-53, org))]
        back += [text("CLOUD", x, -74, d + 9.4, 5.2, org, 0.3, 0, rot=90), tube([(x, -106, d), (x, -110, d)], 2.2, grey, res=2), hoop(-109 - LY, 3, au, 1, x, d)]
        back += [sheet(lambda u, v, x=x, d=d: (x + math.cos(u * TAU) * (4.4 + 4.6 * v), -47 + v * 10, d + math.sin(u * TAU) * (4.4 + 4.6 * v)), 40, 8, grey, thick=1.4), hoop(-37 - LY, 9, au, 0.9, x, d), jet(x, -40, d, 94 if x < 0 else 88, 42, 7.4, blue), jet(x, -40, d, 94 if x < 0 else 88, 24, 4, hot)]
    for k, x0, d in ((-1, -30, -14), (1, 24, -34)):
        g = lambda pts, k=k, x0=x0: [(x0 + k * a * (1 if k < 0 else 0.86), b) for a, b in pts]
        back += [prism(g([(0, -98), (18, -112), (50, -140), (58, -136), (52, -112), (34, -84), (0, -66)]), d - 2.4, d + 2.4, shellw, 2, 4)]
        back += [prism(g([(39, -130.6), (50, -140), (58, -136), (52, -112), (46.4, -103)]), d - 3, d + 3, org, 1.6, 4), prism(g([(6, -92), (20, -103), (34, -115), (30, -96), (22, -86), (6, -78)]), d + 1.6, d + 3, grey, 0.8)]
        back += [tube([(*a, d + 3.4) for a in g([(8, -90), (20, -99.6), (31, -109)])], 0.9, cy, seg=8, res=3), tube([(*a, d + 3.4) for a in g([(8, -82), (20, -88), (28, -97)])], 0.9, cy, seg=8, res=3)]
        # Vây ánh sáng phụt từ mép sau cánh
        for a, b, L, w in ((52, -112, 40, 5.6), (43, -98, 34, 5.0), (34, -84, 28, 4.4)):
            (px, py), an = g([(a, b)])[0], 90 - k * -1 * 28
            back += [ellipsoid(px, py, d, 4.4, 4.4, 4.4, 0, grey, 18), hoop(py + 1.5 - LY, 3.6, au, 0.8, px, d), jet(px, py + 1, d, 90 + (28 if k < 0 else -28), L, w, blue), jet(px, py + 1, d, 90 + (28 if k < 0 else -28), L * 0.5, w * 0.5, hot)]
    back += [prism([(-20, -100), (18, -100), (18, -50), (-20, -50)], -30, -8, grey, 3)]

    band_ = cloth("band", "#C23A04", "#FF7A18", "#FFFFFF", 2, 2.1, "#FFD0A0")
    sky = cloth("sky", "#0A4AA0", "#2AA0FF", "#FFFFFF", 2, 2.1, "#C0E8FF")
    scarf = [ribbon(2, -88, -72, -96, 8, 15, 6, 0.6, 2, band_), ribbon(0, -86, -60, -78, 7, 12, 6, 2.6, 8, sky)]

    # Tay áo phồng từng khoang
    arm = pipe([(-13, -8, 4), (-6, -5, 5), (2, -0.6, 6), (10, 3.6, 7), (18, 6.4, 7)], [9, 9.6, 9.2, 9.2, 9.6])
    puff = lambda u, v: tuple(Vector(arm(u, v)) + (Vector(arm(u, v)) - Vector(arm(u + 0.5, v))).normalized() * (abs(math.sin(v * 15.7)) ** 0.6 * 1.7 - 1))
    stamp = [shell(puff, white, 60, 90, 1.2), band(arm, 0.97, 2.0, org, 0.6), band(arm, 0.88, 1.0, grey, 0.9)] + glove(shellw, 1.14, org) + shoulder(-14, -10, 6, -1, 13.4)
    f = lambda u, v: (-14 - v * 3 + math.cos(u * TAU) * 13.4 * math.sin(v * 1.7), -10 - math.cos(v * 1.7) * 13.4 * 0.92, 6 + math.sin(u * TAU) * 13.4 * math.sin(v * 1.7))
    badge = [ellipsoid(x, y, 0.6, q, q, 0.7, 0, cy, 18) for x, y, q in ((-2.6, 0.6, 2.2), (0.2, -1, 2.9), (3, 0.6, 2.1))] + [prism([(-3.6, 0.4), (4, 0.4), (4, 2.7), (-3.6, 2.7)], 0, 1.2, cy, 0.4)]
    stamp += [rigid(prism([(math.cos(i / 24 * TAU) * 6.4, math.sin(i / 24 * TAU) * 6.4) for i in range(24)], 0, 0.8, grey, 0.3), f, 0.25, 0.62, 0.6)] + [rigid(o, f, 0.25, 0.62, 1.4) for o in badge]
    stamp += block(shellw, org, cy, cy, handle=grey, rings=((-26, 6.4), (-16, 5.4), (4, 5.8), (12, 9.4)))
    stamp += [ellipsoid(LX, LY - 40, 6, 6, 6, 6, 0, shard("orb", "#0878FF", "#50F0FF", 1.0), 28), hoop(-38, 5.6, au, 1.2)]
    stamp += [prism([(LX + k * 25, LY + 16), (LX + k * 31, LY + 18), (LX + k * 33, LY + 25), (LX + k * 27, LY + 25)], -4, 17, grey, 1.4) for k in (-1, 1)] + [ellipsoid(LX + k * 31.5, LY + 21.4, 14, 1.4, 2, 3.4, 0, og, 14) for k in (-1, 1)]
    return dict(back=back, cloak=cloak, hood=hood, scarf=scarf, stamp=stamp)


def dragon():
    lights("#FFE8D6", "#FF4A1E", "#FF9A3C", (48, 110, 90))
    au = gold("au", "#D98A22", "#FFD98A", "#2A0C02")
    black = plate("black", "#0E0A10", "#3A3040", "#020103", 0.24, 0.5, 0.4, rim="#B08A7A")
    red = plate("redscale", "#5E0206", "#C80E10", "#060001", 0.24, 0.5, 0.35, rim="#FF7A3A")
    dk = plate("darkscale", "#1A060A", "#5A0A10", "#030001", 0.24, 0.5, 0.35, rim="#E0502A")
    horn = Mat("horn")
    hn = horn.noise(7, 6)
    horn.set(Base_Color=horn.ramp(hn, (0.3, "#0C0808"), (0.6, "#3A2A22"), (0.8, "#8A6A4A")), Roughness=0.35, Coat_Weight=0.5).bump((hn, 0.4, 1.4))
    bone = Mat("fang")
    bone.set(Base_Color=bone.mix(bone.noise(8), "#C8A878", "#FFF2D8"), Roughness=0.3, Coat_Weight=0.5)
    lava, hot = glow("lava", "#FF3200", 1.3), glow("hot", "#FF7404", 2.0)
    under = Mat("ember")
    en = under.noise(4, 5)
    under.set(Base_Color=rgb("#120204"), Roughness=0.7, Emission_Color=under.ramp(en, (0.35, "#C81400"), (0.65, "#FF7A08")), Emission_Strength=under.math("MULTIPLY", under.ramp(en, (0.40, 0.05), (0.62, 1.0)), 2.6))

    chest = loft([(-98, 10, 12), (-93, 18, 21), (-83, 24, 26), (-72, 24.5, 25.5, 1), (-62, 20, 21.5), (-53, 17.5, 18.5)], 2.3)
    cloak = [shell(chest, under, 120, 50, 1.4), scales(chest, 30, 11, dk, 1.2, 0.02, 0.95, 2.6, (0.13, 0.9))]
    # Bụng rồng: phiến ngang viền vàng, khe nham thạch
    for i in range(6):
        v = 0.12 + i * 0.145
        w = 0.105 - i * 0.006
        cloak += panel(chest, -w, w + 0.02, v, v + 0.13, 3.0, black if i % 2 else red, au, 0.65, 22, lambda s, t: (s, t + 0.30 * (1 - (2 * s - 1) ** 2)))
    p, n, *_ = frame(chest, 0.03, 0.34)
    cloak += [ellipsoid(*(p + n * 4), 6.2, 7, 4.2, 0, au, 30), ellipsoid(*(p + n * 6.6), 4.4, 5.2, 3.4, 0, shard("heart", "#FF2A04", "#FFB020", 1.6), 26)]
    cloak += [tube([tuple(p + n * 5 + Vector((math.cos(a) * 5.4, math.sin(a) * 6.2, 0))), tuple(p + n * 6 + Vector((math.cos(a) * 8.4, math.sin(a) * 9.4, 0)))], [1.6, 0.2], au, seg=8, res=2) for a in [i * TAU / 8 + 0.4 for i in range(8)]]
    skirt = loft([(-57, 18, 19), (-42, 22.5, 24), (-24, 28, 30)], 2.1)
    cloak += [shell(skirt, under, 120, 30, 1.2), scales(skirt, 26, 6, red, 1.25, 0.0, 0.86, 2.8), band(skirt, 0.98, 0.9, au, 1, lambda u: 0.0)]
    # Vạt giáp nhọn viền vàng
    for u in (0.02, 0.145, 0.27, 0.395, -0.11):
        cloak += panel(skirt, u - 0.045, u + 0.045, 0.06, 1.12, 4.4, black, au, 0.9, 26, lambda s, t: (0.5 + (s - 0.5) * (1 - 0.75 * max(0, (t - 0.6) / 0.4) ** 1.5), t))
        cloak += [line(skirt, [(u, 0.2), (u + 0.008, 0.4), (u - 0.007, 0.6), (u, 0.95)], 0.6, lava, 5, 3, 8), line(skirt, [(u + 0.004, 0.42), (u + 0.02, 0.33), (u + 0.026, 0.24)], 0.45, lava, 5, 3, 8), line(skirt, [(u - 0.006, 0.6), (u - 0.022, 0.52), (u - 0.027, 0.42)], 0.45, lava, 5, 3, 8)]
    belt = loft([(-60, 18.8, 19.8), (-56.5, 20.2, 21.2), (-53, 19.4, 20.4)], 2.1)
    cloak += [shell(belt, black, 90, 10, 2), band(belt, 0.05, 0.8, au), band(belt, 0.95, 0.8, au), studs(belt, [(i / 18, 0.5) for i in range(18)], 1.0, au, 1)]
    cloak += legs(under, (10, 9, 8))
    for s, k in STANCE:
        g = lambda u, v, s=s, k=k: (lambda q: fr(q[1] + math.cos(u * TAU) * q[2], s * q[3] + math.sin(u * TAU) * q[2], q[0]))(curve([(-36, k * 0.4 + 1, 10, 8.6), (-20, k * 0.8 + 1, 9.8, 9.2), (-3, k, 9, 9.5)], v))
        cloak += [scales(g, 13, 7, dk, 1.25, 0, 0.95, 2.0)]
        cloak += [egg(k * 0.75 + 5, s * 9, -24, 7.6, 7.8, 6.6, black), tube([fr(k * 0.75 + 10, s * 9, -25), fr(k * 0.75 + 15, s * 9, -29), fr(k * 0.75 + 17, s * 9, -34)], [3.4, 2.2, 0.3], au, seg=14)]
        cloak += [egg(k + 3, s * 9.5, -1, 11.4, 8.8, 7, black, 4)]
        cloak += [tube([fr(k + 9, s * 9.5 + j * 5.2, -1), fr(k + 14, s * 9.5 + j * 6, -1.4), fr(k + 19, s * 9.5 + j * 6.4, 4)], [3.6, 3, 0.4], m, seg=14) for j in (-1, 0, 1) for m in (au,)]
    # Vai giáp vảy có gai
    def pad(x, y, d, r, k):
        o = []
        for i in range(3):
            f = lambda u, v, i=i: (x + k * i * 3 + math.cos(u * TAU) * (r - i) * math.sin(v * 1.62), y + i * 5.6 - math.cos(v * 1.62) * (r - i) * 0.86, d + math.sin(u * TAU) * (r - i) * math.sin(v * 1.62))
            o += [sheet(f, 60, 24, black if i % 2 else red, thick=1.4), tube([f(j / 40, 1.0) for j in range(41)], 1.0, au, res=2, seg=8), tube([f(j / 40, 1.03) for j in range(41)], 0.5, lava, res=2, seg=8)]
            if i == 0:
                o.append(scales(f, 20, 6, red, 1.25, 0.1, 0.95, 1.8))
        for a, L in ((-0.9, 11), (-0.2, 15), (0.5, 11)):
            bx, by = x + math.sin(a) * r * 0.62, y - math.cos(a) * r * 0.66
            o.append(tube([(bx, by, d + 3), (bx + math.sin(a) * L * 0.5 + k * 1.5, by - L * 0.62, d + 3), (bx + math.sin(a) * L * 0.6 + k * 5, by - L * 1.05, d + 3)], [3.4, 2.2, 0.2], horn, seg=16))
        return o
    cloak += pad(15, -84, -10, 11.5, 1)
    col = loft([(-104, 17, 18), (-98, 19, 20), (-91, 21, 23)], 2)
    cloak += [shell(col, black, 80, 10, 2), band(col, 0.02, 1.2, au), band(col, 0.95, 1.1, au)]

    # Đầu: mũ sọ rồng, hàm trên chìa ra trước, mặt tối bên trong
    hood = [void(17.6, "#060101", 1.5)]
    skull = lambda u, v: hs(-180 + 360 * u, 88 - 64 * v, 21.4)
    hood += [shell(skull, under, 90, 40, 1.2), scales(skull, 26, 8, dk, 1.3, 0.05, 0.94, 2.2)]
    cheek = lambda u, v: hs(62 + 236 * u, 27 - 84 * v, 21.2)
    hood += [shell(cheek, under, 80, 40, 1.2), scales(cheek, 17, 9, dk, 1.3, 0.0, 0.95, 2.2)]
    hood += [hline([(62, 24 - i * 9.5) for i in range(9)], 1.6, au, 22.4), hline([(-62, 24 - i * 9.5) for i in range(9)], 1.6, au, 22.4)]
    # Mõm
    up_ = -down
    def hp(f, s, y):
        q = look * f + side * s + up_ * y
        return q.x, HY + q.z, q.y
    def snout(u, v):
        f = 8 + 25 * v
        w = 17.5 - 7.5 * max(0, v) ** 1.2 - 5 * max(0, (v - 0.8) / 0.2) ** 2
        h = 11 - 4.6 * v - 3 * max(0, (v - 0.8) / 0.2) ** 2
        a = u * TAU
        y = 13.5 - 1.5 * v
        return hp(f, math.sin(a) * w, y + max(math.cos(a), -0.42) * h + (1.6 * math.exp(-((v - 0.85) / 0.12) ** 2) if math.cos(a) > 0 else 0))
    hood += [shell(snout, black, 70, 40, 1.4), scales(snout, 18, 7, red, 1.3, 0.0, 0.8, 1.8, (-0.24, 0.24))]
    hood += [tube([snout(0.31, i / 12) for i in range(13)] + [snout(0.31 + 0.38 * i / 6, 1.0) for i in range(1, 6)] + [snout(0.69, 1 - i / 12) for i in range(13)], 1.4, au, seg=10, res=2)]
    for i in range(6):
        v = 0.34 + i * 0.12
        for u in (0.315, 0.685):
            x, y, d = snout(u, v)
            hood.append(tube([(x, y - 0.5, d), (x + 0.5, y + 3.4 + (i == 4) * 2.6, d + 0.4), (x + 0.2, y + 5.6 + (i == 4) * 4.6, d)], [1.7 + (i == 4) * 0.5, 1.1, 0.1], bone, seg=12))
    for s in (-1, 1):
        hood += [ellipsoid(*hp(30.6, s * 4.6, 17.4), 1.8, 1.4, 1.8, 0, hot, 14)]
        # Mắt rồng và mí gai
        x, y, d = hp(14.5, s * 13.6, 18)
        hood += [ellipsoid(x, y, d, 4.2, 2.7, 3.2, 14, shard("deye", "#FF7A00", "#FFD840", 1.8), 22), ellipsoid(x + 0.8, y, d + 3 * s, 0.8, 2.3, 0.8, 0, metal("pupil", "#050101", 0.3), 12)]
        hood += [tube([hp(22, s * 11.5, 19.5), hp(15, s * 15.6, 22.6), hp(5, s * 18, 25), hp(-6, s * 20, 31)], [1.4, 2.8, 3, 0.3], au, seg=14)]
        # Sừng lớn cong ra sau
        k = 1 if s > 0 else 0.92
        base = [hp(3, s * 11, 19), hp(-6, s * 15, 32), hp(-19, s * 17, 41), hp(-31, s * 15, 40 + 2), hp(-40, s * 12, 48)]
        hf = pipe(base, [6.2 * k, 5.2 * k, 3.8 * k, 2.3 * k, 0.2])
        ridge = lambda u, v, hf=hf: tuple(Vector(hf(u, v)) + (Vector(hf(u, v)) - Vector(hf(u + 0.5, v))).normalized() * abs(math.sin(v * 40)) * 0.8 * (1 - v))
        hood += [shell(ridge, horn, 40, 120, 0.6), band(hf, 0.03, 1.5, au, 0.5), band(hf, 0.16, 0.8, lava, 0.4), band(hf, 0.72, 0.9, au, 0.3)]
        # Vây tai
        for i, (e, L) in enumerate(((12, 17), (-6, 20), (-24, 15))):
            a = Vector(hs(98 * s if s > 0 else -98, e, 22))
            hood.append(tube([tuple(a), tuple(a + Vector((-L * 0.55, -1 - (1 - i) * 3, 2 * s))), tuple(a + Vector((-L, -(1 - i) * 8 - 3, 0)))], [3, 2.2, 0.2], red, seg=12))
    for i in range(7):
        t = i / 6
        a, b = Vector(hs(180 if 62 + t * 90 > 90 else 0, 62 + t * 90 if 62 + t * 90 <= 90 else 180 - 62 - t * 90, 22)), 1
        hood.append(tube([tuple(a), tuple(a + Vector((-3, -5 + t * 3, 0))), tuple(a + Vector((-8 - t * 2, -8 + t * 6, 0)))], [3.2, 2.2, 0.2], au if i % 2 else red, seg=12))
    hood += eyes("#FF5200", 2.2, 18.2, 6.2, (3.4, 1.9), -109.5)
    jaw = lambda u, v: hs(-64 + 128 * u, -30 - 26 * v, 21.5 + 3.4 * math.exp(-((u - 0.5) / 0.22) ** 2) * (1 - v * 0.5))
    hood += [sheet(jaw, 60, 16, black, thick=1.6), tube([jaw(i / 30, 0) for i in range(31)], 1.3, au, seg=10, res=2)]
    hood += [tube([jaw(u, 0.02), tuple(Vector(jaw(u, 0.02)) + Vector((0.4, -4.6, 0)))], [1.6, 0.1], bone, seg=10, res=3) for u in (0.2, 0.34, 0.66, 0.8)]

    # Hai cánh rồng: ngón xương từ cổ tay, màng da có mạch lửa
    skin = Mat("membrane")
    sn = skin.noise(2.4, 8, 0.6)
    sc = skin.ramp(sn, (0.3, "#2A0206"), (0.55, "#8A0A10"), (0.75, "#D8300E"))
    skin.set(Base_Color=sc, Roughness=0.45, Coat_Weight=0.3, Subsurface_Weight=0.2)
    vein = skin.cracks(2.6, 0.022, "#FF3600", 1.5, 0.42)
    skin.bump((sn, 0.5, 3), (vein, 0.5, 1.5))
    back = []
    for k, d, root, W_, tips in ((-1, -14, (-10, -72), (-40, -146), [(-64, -164), (-96, -134), (-103, -98), (-88, -62), (-58, -44)]), (1, -30, (10, -74), (36, -142), [(56, -160), (84, -136), (92, -102), (80, -70), (52, -52)])):
        def F(i, u, k=k, W_=W_, tips=tips, d=d):
            tx, ty = tips[i]
            dx, dy = tx - W_[0], ty - W_[1]
            b = math.sin(u * math.pi) * 0.13
            return W_[0] + dx * u + dy * b * k, W_[1] + dy * u - dx * b * k, d + math.sin(u * 2.6) * (8 - i * 2.4)
        for i in range(len(tips) - 1):
            def M(u, v, i=i, F=F, W_=W_):
                sag = 1 - 0.20 * math.sin(v * math.pi) * u ** 2
                a, b = F(i, u * sag), F(i + 1, u * sag)
                return a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v - math.sin(v * math.pi) * 5 * u
            back.append(sheet(M, 30, 20, skin, thick=0.8))
        n_ = len(tips) - 1
        def I(u, v, F=F, root=root, n_=n_, W_=W_, d=d):
            a = F(n_, u * (1 - 0.1 * math.sin(v * math.pi)))
            b = (W_[0] + (root[0] - W_[0]) * u, W_[1] + (root[1] + 14 - W_[1]) * u, d)
            sag = math.sin(v * math.pi) * u * 9
            return a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v - sag, a[2] + (b[2] - a[2]) * v - math.sin(v * math.pi) * 4 * u
        back.append(sheet(I, 30, 24, skin, thick=0.8))
        for i in range(len(tips)):
            back.append(tube([F(i, j / 8) for j in range(9)], [3.4 - 0.34 * j for j in range(9)], black, seg=14, res=3))
            back.append(tube([tuple(Vector(F(i, j / 8)) + Vector((0, 0, 2.6 - 0.28 * j))) for j in range(1, 8)], 0.5, lava, seg=8, res=3))
            e, f_ = Vector(F(i, 0.97)), Vector(F(i, 1.0))
            back.append(tube([tuple(e), tuple(f_ + (f_ - e) * 1.6), tuple(f_ + (f_ - e) * 2.6 + Vector((0, 3, 0)))], [1.6, 1.0, 0.1], au, seg=10))
        el = ((root[0] + W_[0]) / 2 + k * 9, (root[1] + W_[1]) / 2 + 9)
        armf = pipe([(*root, d - 2), (*el, d + 3), (*W_, d + 1)], [8, 6.4, 5])
        back += [shell(armf, under, 30, 40, 1), scales(armf, 11, 12, red, 1.3, 0.0, 0.96, 1.8), ellipsoid(*W_, d + 1, 5.6, 5.6, 5.6, 0, black, 22)]
        back += [tube([(*W_, d + 1), (W_[0] - k * 2, W_[1] - 9, d + 2), (W_[0] + k * 5, W_[1] - 19, d + 2)], [3.6, 2.6, 0.2], au, seg=14), tube([(*el, d + 3), (el[0] + k * 5, el[1] + 5, d + 3), (el[0] + k * 9, el[1] + 3, d + 3)], [3, 2, 0.2], horn, seg=12)]
    # Đuôi
    tail = pipe([(-8, -40, -16), (-26, -20, -18), (-50, -8, -14), (-74, -14, -10), (-84, -32, -8), (-76, -44, -8)], [9, 8, 6.2, 4.4, 2.8, 0.6])
    back += [shell(tail, under, 30, 70, 1), scales(tail, 13, 24, dk, 1.3, 0.0, 0.97, 1.8)]
    for i in range(9):
        p, n, *_ = frame(tail, 0.0, 0.12 + i * 0.09)
        a = Vector(tail(0.0, 0.12 + i * 0.09))
        b = Vector(tail(0.5, 0.12 + i * 0.09))
        q = (a - b).normalized()
        q = q if q.y < 0 else -q
        c0 = (a + b) / 2 + q * (a - b).length * 0.42
        L = 8 - i * 0.55
        back.append(tube([tuple(c0), tuple(c0 + q * L * 0.6 + Vector((-1, 0, 0))), tuple(c0 + q * L + Vector((-3, 0, 0)))], [2.8 - i * 0.18, 1.8 - i * 0.1, 0.1], au, seg=10))
    back += [prism([(-76, -42), (-86, -50), (-78, -66), (-66, -54), (-70, -46)], -10, -6, red, 1.4), tube([(-76, -44, -5), (-77, -54, -5), (-77, -62, -5)], [0.9, 0.7, 0.2], lava, seg=8)]

    # Khăn lửa rách
    fire = cloth("fire", "#6A0204", "#F03A08", "#FFB040", 2, 2.1, "#FFB060")
    scarf = [ribbon(2, -88, -60, -100, 9, 16, 7, 0.4, 2, fire, 0.5, (110, 36)), ribbon(0, -84, -50, -74, 8, 13, 7, 2.4, 8, fire, 0.5, (110, 30))]

    armf = pipe([(-13, -8, 4), (-5, -4.6, 5), (3, 0, 6.4), (11, 3.8, 7), (19, 6.6, 7)], [8, 8.4, 8, 9, 11])
    stamp = [shell(armf, under, 50, 30, 1.2), scales(armf, 14, 9, dk, 1.3, 0.0, 0.9, 2.2), band(armf, 0.97, 1.5, au, 1.6), band(armf, 0.62, 1.1, au, 2.0)] + glove(black, 1.1, au)
    stamp += [tube([(33 + 1.0, 2.2 + i * 4, 14), (37.4, 3 + i * 4, 15), (40, 5.4 + i * 4, 13)], [2.2, 1.6, 0.2], au, seg=10) for i in range(4)]
    stamp += pad(-14, -12, 6, 14, -1)
    stamp += block(black, au, hot, hot, handle=horn, rings=((-26, 6.4), (-16, 5.6), (4, 5.8), (12, 9.4)), bevel=4)
    lk = lambda pts, r=0.7: tube([(LX + x, LY + y, 22.8) for x, y in pts], r, lava, seg=8, res=3)
    stamp += [lk([(-26, 17), (-22, 20), (-24, 24)]), lk([(-22, 20), (-19, 17), (-17, 14.8)], 0.5), lk([(26, 16), (22, 19), (24, 23)]), lk([(22, 19), (19, 22.6), (20.6, 25)], 0.5)]
    # Vuốt quắp khối, sừng hai đầu, đầu rồng ngậm ngọc trên cán
    for k in (-1, 1):
        stamp += [tube([(LX + k * x, LY + y, d) for x, y, d in ((q, 13, 16), (q + 1.4, 18, 25), (q + 1, 25, 25.5), (q - 0.6, 31, 21))], [2.6, 2.4, 1.8, 0.2], au, seg=12) for q in (20, 26.4)]
        hf = pipe([(LX + k * 24, LY + 17, 6), (LX + k * 34, LY + 12, 6), (LX + k * 40, LY + 2, 6), (LX + k * 38, LY - 9, 6)], [5.4, 4.6, 3, 0.2])
        stamp += [shell(lambda u, v, hf=hf: tuple(Vector(hf(u, v)) + (Vector(hf(u, v)) - Vector(hf(u + 0.5, v))).normalized() * abs(math.sin(v * 28)) * 0.7 * (1 - v)), horn, 30, 80, 0.6), band(hf, 0.12, 1.3, au, 0.5), band(hf, 0.3, 0.6, lava, 0.4)]
        stamp += [tube([(LX + k * 4, LY - 38, 8), (LX + k * 8, LY - 44, 9), (LX + k * 7, LY - 51, 8), (LX + k * 3.4, LY - 54, 8)], [2.6, 2.2, 1.5, 0.2], horn, seg=12)]
    stamp += [ellipsoid(LX, LY - 44, 8, 5.8, 5.8, 5.8, 0, shard("pearl", "#FF2A04", "#FFC030", 1.7), 28), tube([(LX, LY - 37, 14), (LX, LY - 43, 15), (LX, LY - 49, 12)], [2.4, 1.7, 0.2], au, seg=12)]
    return dict(back=back, cloak=cloak, hood=hood, scarf=scarf, stamp=stamp)


def scroll(fn, u, v, size, mat, turns=1.35, flip=1, rot=0.0, r=0.7, lift=0.8):
    """Hoa văn cuộn chạm nổi: thân cong cuốn thành xoắn ốc, thêm lá nhỏ."""
    _, _, su, sv = frame(fn, u, v)
    pts, c, q = [], math.cos(math.radians(rot)), math.sin(math.radians(rot))
    for i in range(23):
        t = i / 22
        a = t * turns * TAU
        k = size * (1 - t) ** 0.8 * 0.5 + 0.25
        x, y = flip * (math.cos(a) * k - size * 0.1), math.sin(a) * k
        x, y = x * c - y * q, x * q + y * c
        pts.append((u - x / su, v + y / sv))
    x, y = flip * size * 0.35, -size * 0.75
    x, y = x * c - y * q, x * q + y * c
    pts = [(u - x / su, v + y / sv)] + pts
    out = []
    for a, b in pts:
        p, n, *_ = frame(fn, a, b)
        out.append(tuple(p + n * lift))
    return [tube(out, [r * (0.35 if i == 0 else 1 - 0.45 * i / len(out)) for i in range(len(out))], mat, seg=8, res=2), ellipsoid(*out[-1], r * 1.5, r * 1.5, r * 1.5, 0, mat, 12)]


def plume(x, y, d, ang, L, W, mat, bend=0.12, k=1, quill=None, n=(26, 8)):
    """Lông vũ: `ang` độ so với phương ngang, dương là hướng lên; k là bên trái (-1) hay phải (1)."""
    ca, sa = math.cos(math.radians(ang)) * k, -math.sin(math.radians(ang))

    def at(u, w):
        b = math.sin(u * math.pi * 0.9) * bend * L
        px, py = -sa * k, ca * k
        return x + ca * u * L + px * (w + b), y + sa * u * L + py * (w + b), d + math.sin(u * 3) * 2.5 - abs(w) * 0.25

    def fn(u, v):
        w = W * 0.5 * min(1, (u / 0.22) ** 0.6 if u > 0 else 0) * max(0, 1 - u ** 3.2) ** 0.55
        return at(u, (v * 2 - 1) * w)
    o = [ribbonlike(fn, *n, mat)]
    if quill:
        o.append(tube([(lambda q: (q[0], q[1], q[2] + 0.5))(at(i / 6 * 0.86, 0)) for i in range(7)], [0.62, 0.55, 0.5, 0.42, 0.34, 0.24, 0.1], quill, seg=6, res=2))
    return o


def lgtm():
    lights("#FFF2DC", "#FFC04A", "#7FB8FF", (46, 95, 62))
    au = gold("au", "#E8A02A", "#FFE49A", "#4A2004", 0.2)
    deep = gold("deep", "#B8741A", "#F0C060", "#2A0E02", 0.3)
    pearl = plate("pearl", "#DCD0C0", "#FFFBF0", "#4A2A08", 0.2, 0.3, 0.08, rim="#FFF0C8")
    pearl.set(Metallic=0.0, Coat_Weight=1.0)
    robe = cloth("robe", "#B4A690", "#F4EAD4", "#F0B040", 0.93, 0.975, "#FFF4D0")
    royal = cloth("royal", "#0A1250", "#2440B8", "#F0B040", 0.90, 0.96, "#90B0FF")
    sun, aqua, ice = glow("sun", "#FFA818", 2.0), glow("aqua", "#18B4FF", 2.2), glow("ice", "#FFF0C0", 3.2)
    star_ = glow("star", "#FFE9A8", 2.4)
    gemB, gemW = shard("gemB", "#0428E0", "#0C90FF", 0.9), shard("gemW", "#FF7A08", "#FFC030", 0.8)
    random.seed(12)

    # Vải ánh sao: chàm chuyển tím, bụi sao lấp lánh
    sky = Mat("sky")
    n1, n2 = sky.noise(2.2, 8, 0.62), sky.noise(5, 6)
    c = sky.ramp(n1, (0.30, "#050A3C"), (0.50, "#1C2A9A"), (0.62, "#6A34D0"), (0.74, "#E870C8"))
    v = sky.node("ShaderNodeTexVoronoi")
    sky.put(v.inputs["Vector"], sky.co)
    v.inputs["Scale"].default_value = 15
    k_ = sky.node("ShaderNodeSeparateColor")
    sky.put(k_.inputs[0], v.outputs[1])
    dots = sky.math("MULTIPLY", sky.ramp(v.outputs[0], (0.0, 1.0), (0.07, 1.0), (0.13, 0.0)), sky.math("GREATER_THAN", k_.outputs[0], 0.35))
    sky.set(Base_Color=c, Roughness=0.55, Sheen_Weight=0.8, Sheen_Tint=rgb("#B0C0FF"), Emission_Color=sky.mix(dots, c, "#FFF0C0"), Emission_Strength=sky.math("ADD", 0.28, sky.math("MULTIPLY", dots, 3.0)))
    sky.bump((n2, 0.25, 1.5))

    fold = lambda u, v: (math.sin(u * TAU * 11 + 0.6) * 1.0 + math.sin(u * TAU * 6 + 2.1 + v) * 1.1 + math.sin(u * TAU * 17 + v * 2) * 0.4) * (0.1 + v * 2.0)
    rows = [(-58, 17, 18), (-44, 22, 23), (-28, 28, 29), (-12, 34, 35), (3, 39, 40)]
    skirt, sk = loft(rows, 2, fold), loft(rows)
    cloak = [draped(skirt, 240, 80, robe)]
    # Vạt hai bên bằng vải ánh sao, vạt giữa thêu chữ
    for u0, u1, v1, m in ((0.17, 0.315, 0.90, sky), (-0.17, -0.06, 0.90, sky), (0.36, 0.50, 0.84, sky), (-0.035, 0.135, 0.92, sky)):
        cloak += panel(sk, u0, u1, 0.02, v1, 4.2, m, au, 1.1, 34, lambda s, t: (0.5 + (s - 0.5) * (0.72 + 0.28 * t), t + 0.08 * (1 - (2 * s - 1) ** 2) * t))
    for i, t in enumerate(("2", "0", "O", "K")):
        cloak.append(rigid(text(t, 0, 0, 0, 12.5, sun, 0.5, 0.05), sk, 0.052, 0.33 + i * 0.155, 5.2))
    for v, f in ((0.14, 1), (0.14, -1)):
        cloak += scroll(sk, 0.052 + f * 0.028, v, 7, au, 1.3, -f, 0, 0.7, 5)
    for i in range(4):
        cloak += scroll(sk, 0.335 if i % 2 else 0.342, 0.42 + i * 0.12, 6.4, au, 1.2, 1 if i % 2 else -1, 0, 0.65, 2.6)
        cloak += scroll(sk, 0.152, 0.46 + i * 0.12, 6.4, au, 1.2, 1 if i % 2 else -1, 0, 0.65, 2.6)
    # Tà giáp vàng xếp lớp quanh hông
    for j in range(2):
        t = loft([(-59 + j * 8, 18.6 + j * 3, 19.6 + j * 3), (-42 + j * 9, 25.6 + j * 3.2, 27 + j * 3.2)], 2.1)
        for i in range(9):
            u = -0.20 + i * 0.088 + j * 0.044
            if abs(u - 0.052) < 0.05:
                continue
            cloak += panel(t, u - 0.05, u + 0.05, 0.05, 0.98, 5.6 - j * 1.6, au if j else pearl, deep if j else au, 0.75, 16, lambda s, q: (0.5 + (s - 0.5) * (1 - 0.7 * max(0, (q - 0.45) / 0.55) ** 1.6), q))
            p, n, *_ = frame(t, u, 0.42)
            cloak.append(ellipsoid(*(p + n * (6 - j * 1.6)), 1.5, 2.1, 1.5, 0, gemB if j == 0 else ice, 14))
    chest = loft([(-98, 10, 12), (-93, 18, 21), (-83, 24, 26), (-72, 24.5, 25.5, 1), (-62, 20, 21.5), (-53, 17.5, 18.5)], 2.3)
    cloak += [shell(chest, pearl, 140, 60, 1.8)]
    cloak += panel(chest, 0.03, 0.235, 0.16, 0.62, 2.6, pearl, au, 1.0, 30, lambda s, t: (s, t + 0.18 * (1 - (2 * s - 1) ** 2) * (t - 0.3)))
    cloak += panel(chest, -0.205, 0.0, 0.16, 0.62, 2.6, pearl, au, 1.0, 30, lambda s, t: (s, t + 0.18 * (1 - (2 * s - 1) ** 2) * (t - 0.3)))
    cloak += scroll(chest, 0.10, 0.36, 9, au, 1.5, 1, 20, 0.8, 3) + scroll(chest, 0.18, 0.34, 8, au, 1.4, -1, -20, 0.8, 3) + scroll(chest, 0.145, 0.54, 6, au, 1.2, 1, 180, 0.7, 3) + scroll(chest, -0.07, 0.36, 9, au, 1.5, -1, -20, 0.8, 3)
    for v in (0.72, 0.80, 0.88):
        cloak += [line(chest, [(-0.2 + i * 0.05, v - 0.03 * math.cos((-0.2 + i * 0.05 - 0.015) * 12)) for i in range(15)], 1.0, au, 0.8)]
    p, n, *_ = frame(chest, 0.018, 0.30)
    cloak += [ellipsoid(*(p + n * 3), 7, 8, 4, 0, au, 32), ellipsoid(*(p + n * 6), 5, 6, 3.6, 0, gemB, 28)]
    cloak += [tube([tuple(p + n * 4 + Vector((math.cos(a) * 6.4, math.sin(a) * 7.4, 0))), tuple(p + n * 5 + Vector((math.cos(a) * q, math.sin(a) * q * 1.1, 0)))], [1.5, 0.15], au, seg=8, res=2) for i in range(12) for a, q in [(i * TAU / 12, 13 if i % 3 == 0 else 9.6)]]
    belt = loft([(-61, 19, 20), (-57, 20.6, 21.6), (-53, 19.8, 20.8)], 2.1)
    cloak += [shell(belt, deep, 90, 12, 2), band(belt, 0.04, 1.0, au), band(belt, 0.96, 1.0, au)]
    cloak += [rigid(ellipsoid(0, 0, 0, 2.2, 2.6, 1.6, 0, gemB if i % 2 else ice, 16), belt, -0.2 + i * 0.05, 0.5, 1.6) for i in range(15)]
    p, n, *_ = frame(belt, 0.052, 0.5)
    cloak += [ellipsoid(*(p + n * 2.4), 6, 6, 4, 0, au, 28), ellipsoid(*(p + n * 5), 3.8, 3.8, 2.8, 0, gemW, 22)]
    for s, k in STANCE:
        cloak += [egg(k + 6, s * 9.5, 1.5, 13, 8.4, 7, au, 5), tube([fr(k + 16, s * 9.5, 0), fr(k + 21, s * 9.5, -2), fr(k + 23, s * 9.5, -7)], [3.4, 2, 0.3], au, seg=14)]
    # Vai giáp: vòm vảy vàng, lông vũ vàng xoè lên
    solid = lambda x, y, d, ang, L, W, k: [thick(o) for o in plume(x, y, d, ang, L, W, au, 0.14, k)]
    def thick(o):
        mod(o, "SOLIDIFY", thickness=0.9 * U, offset=0)
        return apply(o)
    def pad(x, y, d, r, k, full=True):
        o = []
        for i in range(3):
            f = lambda u, v, i=i: (x + k * i * 3 + math.cos(u * TAU) * (r - i) * math.sin(v * 1.62), y + i * 5.4 - math.cos(v * 1.62) * (r - i) * 0.86, d + math.sin(u * TAU) * (r - i) * math.sin(v * 1.62))
            o += [sheet(f, 60, 24, pearl, thick=1.4), tube([f(j / 40, 1.0) for j in range(41)], 1.25, au, res=2, seg=8)]
            if i == 0:
                o += [sheet(lambda u, v, f=f: tuple(Vector(f(u, v * 0.5)) + Vector((0, -0.7, 0.6))), 50, 14, au), tube([tuple(Vector(f(j / 40, 0.5)) + Vector((0, -0.6, 0.8))) for j in range(41)], 0.9, deep, res=2, seg=8)]
                if full:
                    o += scroll(f, 0.17, 0.76, 6, au, 1.2, 1, 0, 0.65, 1.2) + scroll(f, 0.31, 0.76, 6, au, 1.2, -1, 0, 0.65, 1.2)
        for i, (a, L) in enumerate(((78, 20), (56, 24), (34, 24), (12, 20))):
            o += solid(x + k * 3, y - r * 0.45 + i * 1.6, d - 3 + i * 1.6, a, L, 7.4, k)
        return o + [ellipsoid(x, y - r * 0.55, d + r * 0.72, 4.2, 4.2, 3, 0, au, 22), ellipsoid(x, y - r * 0.55, d + r * 0.72 + 2, 2.8, 2.8, 2.2, 0, gemB, 18)]
    cloak += pad(16, -85, -10, 11.5, 1, False)
    col = loft([(-99, 16, 17), (-95, 19, 20), (-90, 22.5, 24.5)], 2)
    cloak += [shell(col, pearl, 90, 14, 2), band(col, 0.01, 1.6, au), band(col, 0.96, 1.3, au)]

    # Đầu: mũ trùm trắng viền vàng, vương miện
    hoodm = fabric("hoodm", "#CFC4B4", "#FFFAEE", 0.35, 3, sheen="#FFF4D0", rough=0.6)
    hood, hf = cowl(hoodm, au, 3, 2, tr=2.2, ruffle=0.35)
    hood += [void(color="#04060E"), *eyes("#28C8FF", 3.0, size=(3.5, 2.1))]
    def cr(u, h, rr=0.0):
        a = u * TAU
        q = (look * math.cos(a) + side * math.sin(a)) * (21.6 + rr + h * 0.16)
        return q.x - 2, -124.5 - h + q.z * 0.0 + q.y * 0.10, q.y
    N = 8
    top = lambda u: 7.5 + (12.5 if round(u * N) % 2 == 0 else 7.5) * max(0, 1 - abs((u * N + 0.5) % 1 - 0.5) * 2.5) ** 1.35
    hood += [sheet(lambda u, v: cr(u, -2 + v * (top(u) + 2)), 240, 12, au, thick=1.6)]
    hood += [tube([cr(i / 64, h, 1.2) for i in range(65)], q, m, seg=10, res=2) for h, q, m in ((-1.6, 1.5, au), (7, 1.0, deep))]
    for i in range(N):
        u = i / N
        big = i % 2 == 0
        x, y, d = cr(u, top(u) + 1.4)
        hood += [ellipsoid(x, y, d, 2.5 if big else 1.9, 2.5 if big else 1.9, 2.5 if big else 1.9, 0, gemW if big else au, 18)]
        x, y, d = cr(u, 2.8, 1.6)
        hood += [ellipsoid(x, y, d, 3.2, 3.6, 3.2, 0, au, 20), ellipsoid(*cr(u, 2.8, 3.4), 2.3, 2.7, 2.3, 0, gemB if big else gemW, 18)]
        hood += [ellipsoid(*cr(u + 0.5 / N, 2.8, 1.4), 1.3, 1.3, 1.3, 0, ice, 12)]
        if big:
            hood += [ellipsoid(*cr(u, 11.6, 1.2), 1.7, 2.8, 1.7, 0, gemW, 16)]
    hood += [ellipsoid(-2, -127, 0, 20, 13, 20, 0, royal, 40)]
    # Áo choàng ánh sao
    def cape(u, v):
        x = 8 - 30 * u - v ** 1.3 * (16 + 24 * u)
        return x + math.sin(u * 19 + v * 2) * 2.6 * v, -92 + v * (84 - 12 * u) + math.sin(u * 9 + v * 3) * 3 * v, -4 - 5 * u + math.sin(u * 18 + v * 2.4) * 6 * (0.2 + v)
    scarf = [draped(cape, 150, 80, sky, 1.6)]
    hem = [cape(u / 40, 1.0) for u in range(41)]
    scarf += [tube(hem, 1.5, au, seg=10, res=2), tube([cape(1, v / 20) for v in range(21)], 1.3, au, seg=10, res=2), tube([(x, y - 4, d + 1.5) for x, y, d in hem], 0.6, au, seg=8, res=2)]
    scarf += [copy(prism(star(q, 4, 0.26), 0, 1, star_, 0), *(lambda p: (p[0], p[1], p[2] + 5))(cape(u, v))) for u, v, q in ((0.3, 0.75, 4), (0.55, 0.45, 3), (0.62, 0.86, 3.4), (0.85, 0.66, 4.4), (0.8, 0.3, 2.4), (0.15, 0.5, 2.6))]

    # Sáu cánh ánh sáng
    def feathery(name, stops, power, a0, a1):
        m = fade(name, stops, power, a0, a1, 0.8, 0.35)
        t = m.node("ShaderNodeAttribute", attribute_name="t").outputs[2]
        e = m.node("ShaderNodeAttribute", attribute_name="e").outputs[2]
        w = m.math("SINE", m.math("SUBTRACT", m.math("MULTIPLY", t, 95.0), m.math("MULTIPLY", e, 17.0)))
        a = m.b.inputs["Alpha"].links[0].from_socket
        m.set(Alpha=m.math("MULTIPLY", a, m.math("ADD", 0.80, m.math("MULTIPLY", w, 0.20))))
        m.set(Emission_Strength=m.math("MULTIPLY", power, m.math("ADD", 0.82, m.math("MULTIPLY", w, 0.22))))
        return m
    long_ = feathery("long", ((0.0, "#FFE9B0"), (0.35, "#FFB428"), (0.66, "#FF7030"), (1.0, "#FF38B0")), 1.35, 1.0, 0.62)
    mid_ = feathery("mid", ((0.0, "#FFF4D8"), (0.5, "#FFD060"), (1.0, "#FF9A20")), 1.5, 1.0, 0.6)
    short_ = feathery("short", ((0.0, "#FFFFFF"), (0.6, "#FFF0C0"), (1.0, "#FFC848")), 1.7, 1.0, 0.8)
    quill = glow("quill", "#FFF2C8", 2.2)
    back = []
    for k, sx, d0 in ((-1, 1.0, -22), (1, 0.86, -40)):
        for root, arm, (a0, a1), (L0, L1), n in (((-9, -84), (62, 28), (82, 42), (62, 60), 8), ((-10, -78), (22, 26), (34, 6), (70, 60), 7), ((-9, -68), (-14, 22), (-4, -44), (66, 46), 8)):
            x0, y0 = k * -root[0] - 2, root[1]
            ax, ay = math.cos(math.radians(arm[0])) * arm[1] * k * sx, -math.sin(math.radians(arm[0])) * arm[1]
            for m, q, w, dd, cnt, off, qm in ((long_, 1.0, 11.5, 0, n, 0, quill), (mid_, 0.62, 10, 3, n, 0.5, None), (short_, 0.36, 8, 6, n - 1, 0.2, None)):
                for i in range(cnt):
                    t = (i + off) / max(1, cnt - 1 + off)
                    an, L = a0 + (a1 - a0) * t, (L0 + (L1 - L0) * t) * q * sx
                    g = 1 - t * 0.9
                    back += plume(x0 + ax * g, y0 + ay * g, d0 + dd - i * 0.5, an, L, w, m, 0.10, k, qm)
            back += [tube([(x0, y0, d0 + 9), (x0 + ax * 0.55 + k * 1, y0 + ay * 0.55 + 2, d0 + 11), (x0 + ax, y0 + ay, d0 + 9)], [3.6, 3.2, 2.2], au, seg=16), ellipsoid(x0 + ax, y0 + ay, d0 + 10, 3.4, 3.4, 3.4, 0, au, 20), ellipsoid(x0 + ax, y0 + ay, d0 + 13, 2.2, 2.2, 1.8, 0, gemB, 16)]

    # Vòng hào quang chữ code
    hx, hy, hd, R = -3, -117, -8, 41
    back += [ring(hx, hy, hd, R, 1.5, au), ring(hx, hy, hd + 1, R, 0.6, ice, bulge=lambda a, b: 1.2), ring(hx, hy, hd, R - 9.5, 0.9, au), ring(hx, hy, hd - 1, R - 4.8, 3.4, metal("groove", "#1A1238", 0.4), sect=6)]
    body = "LGTM</>200{}OK=>LGTM</>200{}OK=>"
    for i, ch in enumerate(body):
        a = i / len(body) * 360 - 90
        back.append(text(ch, hx + math.cos(math.radians(a)) * (R - 4.8), hy + math.sin(math.radians(a)) * (R - 4.8), hd + 3.4, 7.4, sun, 0.5, 0.05, rot=a + 90))
    for i in range(24):
        a = math.radians(i * 15)
        q = 11 if i % 6 == 0 else 7 if i % 3 == 0 else 4
        back.append(tube([(hx + math.cos(a) * (R + 1), hy + math.sin(a) * (R + 1), hd), (hx + math.cos(a) * (R + 1 + q), hy + math.sin(a) * (R + 1 + q), hd)], [1.9 if q > 5 else 1.2, 0.1], au if q < 11 else ice, seg=10, res=2))
    back += [copy(prism(star(q, 4, 0.2), 0, 0.8, star_, 0), x, y, -4) for x, y, q in ((-80, -150, 5), (-94, -112, 3.6), (-74, -36, 4), (70, -150, 4.4), (86, -98, 3.4), (-60, -168, 3), (60, -40, 3.4), (-90, -70, 2.8), (46, -166, 2.8))]

    # Con dấu vàng khối có cánh
    stamp = armarm(pearl, au, au) + glove(au, 1.1, gemB)
    stamp += [ellipsoid(0, 0, 15, 3, 3, 2, 0, gemB, 18)]
    stamp += pad(-14, -13, 6, 14.5, -1)
    stamp += block(au, pearl, ice, ice, handle=pearl, rings=(), bevel=4)
    stamp += [hoop(y, q, au, 1.7) for y, q in ((-26, 6.4), (-16, 5.6), (4, 5.8), (12, 9.6))]
    stamp += [tube([(LX + math.cos(i / 10 * TAU + j * math.pi) * 5.4, LY - 24 + i * 1.6, 6 + math.sin(i / 10 * TAU + j * math.pi) * 5.4) for i in range(7)], 0.8, au, seg=8, res=4) for j in (0, 1)]
    stamp += [ellipsoid(LX, LY - 45, 6, 6.6, 6.6, 6.6, 0, gemB, 32), ring(LX, LY - 45, 6, 8.6, 0.8, au)]
    stamp += [tube([(LX + math.cos(a) * 7, LY - 37, 6 + math.sin(a) * 7), (LX + math.cos(a) * 8.4, LY - 43, 6 + math.sin(a) * 8.4), (LX + math.cos(a) * 5.4, LY - 51, 6 + math.sin(a) * 5.4)], [1.7, 1.4, 0.2], au, seg=10) for a in (0.2, 1.57, 2.94, 4.7)]
    stamp += [o for f in (-1, 1) for o in (*[tube([(LX + f * (23 + math.cos(a) * q), LY + 20.5 + math.sin(a) * q, 22.6) for a, q in [(i / 12 * TAU * 1.2, 3.6 * (1 - i / 14)) for i in range(13)]], 0.7, deep, seg=8, res=2)],)]
    for k in (-1, 1):
        for i, (a, L) in enumerate(((62, 24), (42, 24), (22, 21), (2, 16))):
            stamp += solid(LX + k * 25, LY + 18 + i * 2.2, 2 + i * 2.4, a, L, 8, k)
        stamp += [ellipsoid(LX + k * 28, LY + 21, 12, 4, 4, 4, 0, au, 22), ellipsoid(LX + k * 28.6, LY + 21, 15, 2.6, 2.6, 2.2, 0, gemB, 18)]
    return dict(back=back, cloak=cloak, hood=hood, scarf=scarf, stamp=stamp)


# ── Chụp ─────────────────────────────────────────────────────────────
SUITS = {f.__name__: f for f in (intern, linter, regex, ninja, cloud, dragon, lgtm)}
LOOK = {"env": 0.6, "tint": "#E4EAFF", "look": "AgX - High Contrast"}

for who in ARGS or SUITS:
    scene(samples=112, **LOOK)
    parts = SUITS[who]()
    lap(f"{who} dựng xong")

    def show(names):
        for n, objs in parts.items():
            for o in objs:
                o.hide_render = n not in names
    if DRAFT:
        for o in parts["stamp"]:
            o.matrix_world = Matrix.Translation(P(12, -62, 40)) @ Matrix.Rotation(math.radians(-16), 4, "Y")
        draft((-112, -176, 224, 190), 4, name=f"suit-{who}")
        continue
    if os.environ.get("ART_GLB"):
        import glb
        glb.write(f"suit-{who}", {n: (parts[n], BOX[n], PIVOT[n]) for n in ("back", "scarf", "cloak", "stamp", "hood") if n in parts}, budget=26000, size=2048, around=True)
        continue
    for n in ("back", "scarf", "cloak", "stamp", "hood"):
        if n in parts:
            show({"back", "cloak", "hood"} if n in ("back", "cloak", "hood") else {n})
            export(f"suit-{who}", {n: (parts[n], BOX[n], PIVOT[n])}, scale=3, behind={"hood": parts["cloak"]})
            lap(f"{who}/{n}")
