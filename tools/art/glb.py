"""Xuất mô hình 3D thời gian thực từ chính các file dựng hình: đặt ART_GLB=<thư mục> rồi chạy file dựng như thường.

Mỗi mảnh rig thành một mesh mang tên mảnh, gốc nằm ở điểm xoay. Cả con dùng chung một bộ ảnh:
màu, ráp + kim loại + bóng khe, gồ ghề, phát sáng. Chất liệu thủ tục của Cycles được nướng xuống ảnh đó.
Đơn vị: 100 px của bản vẽ là 1 mét; trong glTF thì x sang phải, y lên trên, z về phía người xem.
"""
import json
import math
import os
import pathlib

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

import lib
from lib import P, U, lap

OUT = pathlib.Path(os.environ["ART_GLB"])
SIZE = int(os.environ.get("ART_GLB_SIZE", 2048))
#: Phát sáng mạnh hơn 1 thì chia cho số này rồi nhân lại lúc chạy.
GLOW = 6.0


def evaluated(objs):
    """Bản sao đã áp mọi modifier, gộp theo từng vật để vật nhỏ không bị giảm lưới tới mất hình."""
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        me.transform(o.matrix_world)
        c = bpy.data.objects.new(o.name, me)
        bpy.context.collection.objects.link(c)
        out.append(c)
    return out


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def area_of(o):
    return sum(p.area for p in o.data.polygons)


def cull(o, blockers, views, lo):
    """Bỏ mặt không bao giờ thấy từ các hướng nhìn: quay lưng, hoặc bị chính mảnh đó che từ mọi phía."""
    b = bmesh.new()
    b.from_mesh(o.data)
    b.faces.ensure_lookup_table()
    dead = []
    for f in b.faces:
        n, c = f.normal, f.calc_center_median()
        seen = False
        # Mặt lớn thì dò cả gần các góc: tâm bị che không có nghĩa là cả mặt bị che.
        spots = [c] + ([c.lerp(q.co, k) for q in f.verts for k in ((0.45, 0.9) if len(f.verts) < 9 else (0.9,))] if f.calc_area() > 0.0006 else [])
        for v in views:
            if n.dot(v) < lo:
                continue
            if any(blockers.ray_cast(p + n * 0.004 + v * 0.004, v)[0] is None for p in spots):
                seen = True
                break
        if not seen:
            dead.append(f)
    bmesh.ops.delete(b, geom=dead, context="FACES")
    b.to_mesh(o.data)
    b.free()


def views(yaw, pitch):
    out = []
    for y in yaw:
        for p in pitch:
            a, e = math.radians(y), math.radians(p)
            out.append(Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))))
    return out


FRONT = views((-65, -35, -12, 12, 35, 65), (-25, 5, 40))
AROUND = views(range(0, 360, 40), (-20, 10, 45))


def is_text(o):
    """Chữ do `lib.text` dựng: vật tên "text". Giảm lưới là mất nét, nên để nguyên."""
    return o.name.startswith("text")


def reduce(objs, budget, around):
    """Giảm lưới: chia ngân sách theo diện tích, vật nhỏ được phần hơn."""
    w = [max(area_of(o), 1e-5) ** 0.55 for o in objs]
    total = sum(w)
    for o, k in zip(objs, w):
        have, want = tris(o), max(40, budget * k / total)
        if have > want * 1.1 and not is_text(o):
            lib.mod(o, "DECIMATE", ratio=want / have, use_collapse_triangulate=True)
            lib.apply(o)
    # Gộp hình để tính che khuất trong cùng một mảnh.
    verts, faces = [], []
    for o in objs:
        base = len(verts)
        verts += [v.co.copy() for v in o.data.vertices]
        faces += [[base + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(verts, faces)
    for o in objs:
        if not is_text(o):
            cull(o, tree, AROUND if around else FRONT, -0.12)
    return [o for o in objs if len(o.data.polygons)]


def ops(objs, active=None):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_render = o.hide_viewport = False
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def unwrap(objs, size):
    ops(objs)
    for o in objs:
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.6, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=3.0 / size, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")


def image(name, size, data=True):
    i = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False)
    i.colorspace_settings.name = "Non-Color" if data else "sRGB"
    return i


class Swap:
    """Tạm nối một ngõ của Principled ra phát sáng để nướng riêng ngõ đó, xong trả lại như cũ."""

    def __init__(self, mats, wire):
        self.mats, self.wire, self.undo = mats, wire, []

    def __enter__(self):
        for m in self.mats:
            nt = m.node_tree
            b = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
            old = out.inputs[0].links[0].from_socket
            made = []

            def new(kind, **kw):
                n = nt.nodes.new(kind)
                for k, v in kw.items():
                    setattr(n, k, v)
                made.append(n)
                return n

            def feed(sock, src):
                if src.is_linked:
                    nt.links.new(src.links[0].from_socket, sock)
                elif hasattr(src.default_value, "__len__") and not hasattr(sock.default_value, "__len__"):
                    sock.default_value = src.default_value[0]
                elif hasattr(sock.default_value, "__len__") and not hasattr(src.default_value, "__len__"):
                    sock.default_value = [src.default_value] * 3 + [1.0]
                else:
                    sock.default_value = src.default_value
            e = new("ShaderNodeEmission")
            self.wire(b, e, nt, new, feed)
            nt.links.new(e.outputs[0], out.inputs[0])
            self.undo.append((nt, out, old, made))

    def __exit__(self, *_):
        for nt, out, old, made in self.undo:
            nt.links.new(old, out.inputs[0])
            for n in made:
                nt.nodes.remove(n)


def w_color(b, e, nt, new, feed):
    # Vật chỉ phát sáng có màu nền đen: để nguyên. Đá quý trong suốt thì màu nền chính là màu nhìn thấy.
    feed(e.inputs[0], b.inputs["Base Color"])


def w_orm(b, e, nt, new, feed):
    c = new("ShaderNodeCombineColor")
    c.inputs[0].default_value = 1
    feed(c.inputs[1], b.inputs["Roughness"])
    feed(c.inputs[2], b.inputs["Metallic"])
    nt.links.new(c.outputs[0], e.inputs[0])


def w_glow(b, e, nt, new, feed):
    feed(e.inputs[0], b.inputs["Emission Color"])
    k = new("ShaderNodeMath", operation="DIVIDE")
    feed(k.inputs[0], b.inputs["Emission Strength"])
    k.inputs[1].default_value = GLOW
    nt.links.new(k.outputs[0], e.inputs[1])


def bake(objs, img, kind, samples, **kw):
    mats = {s.material for o in objs for s in o.material_slots}
    nodes = []
    for m in mats:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = img
        m.node_tree.nodes.active = n
        nodes.append((m, n))
    s = bpy.context.scene
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.render.bake.margin = 6
    s.render.bake.margin_type = "EXTEND"
    s.render.bake.use_clear = True
    ops(objs)
    bpy.ops.object.bake(type=kind, **kw)
    for m, n in nodes:
        m.node_tree.nodes.remove(n)
    lap(f"nướng {img.name}")


def pixels(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def shrink(img, k):
    img.scale(img.size[0] // k, img.size[1] // k)
    return img


def write(rig, parts, budget=36000, size=None, around=False, spread=False):
    """`parts` giống `lib.export`: tên → (vật thể, hộp, điểm xoay, …)."""
    size = size or SIZE
    source = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    lows = {}
    areas = {}
    for name, (objs, _box, _pivot, *_rest) in parts.items():
        if objs:
            lows[name] = evaluated(objs)
            areas[name] = sum(area_of(o) for o in lows[name]) ** 0.7
    total = sum(areas.values())
    for name in list(lows):
        lows[name] = reduce(lows[name], budget * areas[name] / total, around)
    for o in source:
        o.hide_render = True
        o.hide_viewport = True
    everyone = [o for objs in lows.values() for o in objs]
    lap(f"{rig}: {sum(map(tris, everyone))} tam giác")
    # Trong suốt thì cho đục lại: trên điện thoại kính thật quá đắt, bóng loáng là đủ.
    for m in {s.material for o in everyone for s in o.material_slots}:
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for k in ("Transmission Weight", "Subsurface Weight", "Sheen Weight", "Coat Weight"):
                    n.inputs[k].default_value = 0
    # Blender nướng từng vật một, mỗi vật lại nạp cả cảnh: gộp cả con làm một rồi mới nướng.
    names = [n for n in lows if lows[n]]
    # Mảnh vẽ chồng nhau ở cùng một gốc thì tách xa ra, kẻo bóng khe của mảnh này in lên mảnh kia.
    # Mảnh giáp sẽ rụng cũng tách ra, để chỗ dưới nó không bị in sẵn một vệt tối.
    far = {n: P(i * 1500 if spread or n in ("padL", "padR", "hat") else 0, 0) for i, n in enumerate(names)}
    for n in names:
        for o in lows[n]:
            o.data.transform(Matrix.Translation(far[n]))
    for i, n in enumerate(names):
        for o in lows[n]:
            o.data.attributes.new("part", "INT", "FACE").data.foreach_set("value", [i] * len(o.data.polygons))
    whole = lib.join(everyone, "whole") if len(everyone) > 1 else everyone[0]
    everyone = [whole]
    unwrap(everyone, size)
    lap("trải UV")
    mats = {s.material for o in everyone for s in o.material_slots}
    color, orm, normal, light, ao = image("color", size, False), image("orm", size), image("normal", size), image("glow", size, False), image("ao", size)
    with Swap(mats, w_color):
        bake(everyone, color, "EMIT", 24)
    with Swap(mats, w_orm):
        bake(everyone, orm, "EMIT", 12)
    with Swap(mats, w_glow):
        bake(everyone, light, "EMIT", 8)
    bake(everyone, normal, "NORMAL", 12, normal_space="TANGENT")
    bpy.context.scene.world.light_settings.distance = 0.5
    bake(everyone, ao, "AO", 64)
    o_, a_ = pixels(orm), pixels(ao)
    o_[..., 0] = np.clip(a_[..., 0], 0, 1)
    orm.pixels.foreach_set(o_.ravel())
    if size > 1024:
        shrink(orm, 2)
        shrink(light, 2)
    tmp = OUT / "tam" / rig
    tmp.mkdir(parents=True, exist_ok=True)
    for i in (color, orm, normal, light):
        i.filepath_raw = str(tmp / f"{i.name}.png")
        i.file_format = "PNG"
        i.save()

    # Chất liệu cuối để ghi glTF
    m = bpy.data.materials.new(rig)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]

    def tex(img):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        return t
    nt.links.new(tex(color).outputs[0], b.inputs["Base Color"])
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tex(orm).outputs[0], sep.inputs[0])
    nt.links.new(sep.outputs[1], b.inputs["Roughness"])
    nt.links.new(sep.outputs[2], b.inputs["Metallic"])
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(tex(normal).outputs[0], nm.inputs["Color"])
    nt.links.new(nm.outputs[0], b.inputs["Normal"])
    nt.links.new(tex(light).outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1
    gltf_ao(nt, nt.nodes[sep.name])

    root = []
    for i, name in enumerate(names):
        o = bpy.data.objects.new(name, whole.data.copy())
        bpy.context.collection.objects.link(o)
        k = o.data.attributes["part"].data
        bm = bmesh.new()
        keep = [d.value == i for d in k]
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep[f.index]], context="FACES")
        bm.to_mesh(o.data)
        bm.free()
        o.data.name = name
        o.data.materials.clear()
        o.data.materials.append(m)
        for a in list(o.data.attributes):
            if a.name in ("along", "part"):
                o.data.attributes.remove(a)
        px, py = parts[name][2]
        c = P(px, py)
        o.data.transform(Matrix.Translation(-c - far[name]))
        o.location = c
        root.append(o)
    ops(root)
    path = tmp / f"{rig}.glb"
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_skins=False, export_morph=False, export_image_format="AUTO", export_tangents=False, export_attributes=False, export_extras=False)
    (tmp / "info.json").write_text(json.dumps({"glow": GLOW, "parts": {n: list(p[2]) for n, p in parts.items()}}))
    lap(f"ghi {path}")


def gltf_ao(nt, sep):
    """Ngõ bóng khe của glTF: nhóm node tên quy ước của bộ xuất."""
    g = bpy.data.node_groups.get("glTF Material Output")
    if not g:
        g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        g.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    n = nt.nodes.new("ShaderNodeGroup")
    n.node_tree = g
    nt.links.new(sep.outputs[0], n.inputs["Occlusion"])


def shapes(rig, parts, budget):
    """Cảnh nền: chỉ xuất khối, không ảnh. Màu lấy từ ảnh lớp đã dựng, chiếu thẳng từ phía trước lên khối."""
    global FRONT
    FRONT = views((-22, 0, 22), (-10, 0, 12))
    root = []
    for name, objs in parts.items():
        low = reduce(evaluated(objs), budget, False)
        o = lib.join(low, name) if len(low) > 1 else low[0]
        o.name = o.data.name = name
        o.data.materials.clear()
        for a in list(o.data.attributes):
            if a.name == "along":
                o.data.attributes.remove(a)
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
        root.append(o)
        lap(f"{name}: {tris(o)} tam giác")
    ops(root)
    tmp = OUT / "tam" / rig
    tmp.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(tmp / f"{rig}.glb"), export_format="GLB", use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_materials="NONE", export_texcoords=False, export_attributes=False, export_extras=False)
