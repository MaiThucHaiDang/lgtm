"""Tải mô hình và chất liệu CC0 từ Poly Haven: python3 tools/art/fetch.py <thư mục nháp>
Không đưa file tải về vào git: chỉ cần khi dựng lại hình."""
import concurrent.futures as cf
import json
import pathlib
import sys
import urllib.request

MODELS = """marble_bust_01 lion_head gothic_statue old_military_compressor
rock_face_02 namaqualand_cliff_02""".split()
TEXTURES = """marble_01 castle_brick_01 castle_brick_07 monastery_stone_floor rock_boulder_cracked rusty_metal_02 rusty_painted_metal
metal_plate metal_plate_02 velour_velvet cliff_side rock_wall_10""".split()
HDRIS = ["kloppenheim_02", "brown_photostudio_02"]
RES = "1k"
AGENT = {"User-Agent": "Mozilla/5.0 (asset fetch script)"}

root = pathlib.Path(sys.argv[1])


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=120) as r:
        return r.read()


def save(url, path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(get(url))


def model(name):
    g = json.loads(get(f"https://api.polyhaven.com/files/{name}"))["gltf"][RES]["gltf"]
    save(g["url"], root / "models" / name / f"{name}.gltf")
    for rel, f in g["include"].items():
        assert ".." not in rel
        save(f["url"], root / "models" / name / rel)


def texture(name):
    files = json.loads(get(f"https://api.polyhaven.com/files/{name}"))
    for kind, out in (("Diffuse", "col"), ("Rough", "rough"), ("nor_gl", "nor"), ("Displacement", "disp"), ("Metal", "metal")):
        if kind in files:
            save(files[kind][RES]["jpg"]["url"], root / "tex" / name / f"{out}.jpg")


def hdri(name):
    save(json.loads(get(f"https://api.polyhaven.com/files/{name}"))["hdri"][RES]["hdr"]["url"], root / "hdri" / f"{name}.hdr")


with cf.ThreadPoolExecutor(8) as pool:
    jobs = {pool.submit(f, n): n for f, ns in ((model, MODELS), (texture, TEXTURES), (hdri, HDRIS)) for n in ns}
    for j in cf.as_completed(jobs):
        if j.exception():
            print("LỖI", jobs[j], repr(j.exception()))
