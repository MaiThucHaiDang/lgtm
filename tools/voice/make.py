"""Thu sẵn giọng đọc tiếng Anh nhiều vùng miền bằng Piper (giọng VCTK, CC BY 4.0).

pip install piper-tts av numpy; tải en_GB-vctk-medium.onnx và .onnx.json, đặt tên vctk.onnx
npx tsx tools/voice/lines.ts > lines.json
python make.py <thư mục có vctk.onnx> lines.json src/audio/voice [tên gói…]   (có tên gói thì chỉ thu lại gói đó)
Mỗi gói là một file mp3 dài và một bảng [bắt đầu, dài] theo giây.
"""
import json
import pathlib
import sys

import av
import numpy as np
from piper_tts import PiperVoice
from piper_tts.config import SynthesisConfig

TTS, LINES, OUT = pathlib.Path(sys.argv[1]), json.load(open(sys.argv[2])), pathlib.Path(sys.argv[3])
IDS = json.load(open(TTS / "vctk.onnx.json"))["speaker_id_map"]
# Người đọc: Anh, Scotland, Ireland, Ấn Độ, Úc, Mỹ, Nam Phi, nam nữ xen kẽ.
CAST = {"anh-nam": "p226", "anh-nu": "p225", "scot": "p252", "ireland": "p283", "an-do": "p251", "uc": "p326", "my": "p294", "nam-phi": "p314"}
VOICE = PiperVoice.load(str(TTS / "vctk.onnx"))
RATE = 22050
GAP = int(RATE * 0.12)


def speak(items, who, slow):
    out = []
    for it in items:
        conf = SynthesisConfig(speaker_id=IDS[CAST[who]], length_scale=slow, noise_scale=0.333, noise_w_scale=0.5)
        a = np.concatenate([c.audio_float_array for c in VOICE.synthesize(it["say"], conf)])
        loud = np.where(np.abs(a) > 0.012)[0]
        a = a[max(0, loud[0] - 330):loud[-1] + 900]
        rms = np.sqrt(np.mean(a[np.abs(a) > 0.02] ** 2))
        a = np.clip(a * min(0.13 / rms, 0.97 / np.abs(a).max()), -1, 1)
        a[-200:] *= np.linspace(1, 0, 200)
        out.append(a)
    return out


def mp3(path, audio):
    with av.open(str(path), "w", format="mp3") as f:
        s = f.add_stream("libmp3lame", rate=RATE, layout="mono")
        s.bit_rate = 40000
        fr = av.AudioFrame.from_ndarray((audio * 32767).astype(np.int16)[None], format="s16", layout="mono")
        fr.sample_rate = RATE
        r = av.AudioResampler(format=s.format, layout="mono", rate=RATE, frame_size=s.frame_size or 1152)
        for q in r.resample(fr) + r.resample(None):
            for p in s.encode(q):
                f.mux(p)
        for p in s.encode(None):
            f.mux(p)


OUT.mkdir(parents=True, exist_ok=True)
ONLY = sys.argv[4:]
index = json.loads((OUT / "index.json").read_text()) if ONLY else {}


def pack(name, clips):
    parts, table, at = [np.zeros(GAP, np.float32)], {}, GAP
    for key, a in clips:
        table.setdefault(key, []).append([round(at / RATE, 3), round(len(a) / RATE, 3)])
        parts += [a, np.zeros(GAP, np.float32)]
        at += len(a) + GAP
    mp3(OUT / f"{name}.mp3", np.concatenate(parts))
    index[name] = table
    print(name, len(clips), f"{at / RATE:.0f}s")


who = list(CAST)
for w in [] if ONLY else who:
    pack(f"letters-{w}", [(it["id"], a) for it, a in zip(LINES["letters"], speak(LINES["letters"], w, 1.0))])
for g, items in LINES.items():
    if g == "letters" or (ONLY and g not in ONLY):
        continue
    # Mỗi câu hai người khác nhau đọc, chia đều cho cả tám giọng.
    clips = []
    for take in (0, 1):
        for k, w in enumerate(who):
            mine = [it for i, it in enumerate(items) if (i + take * 3) % len(who) == k]
            if mine:
                clips += [(it["id"], a) for it, a in zip(mine, speak(mine, w, 0.95))]
    pack(g, clips)
(OUT / "index.json").write_text(json.dumps(index, separators=(",", ":")) + "\n")
