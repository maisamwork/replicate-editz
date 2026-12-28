#!/usr/bin/env python3
"""Make the skill's own sound effects and placeholder music beds from nothing but maths.

Everything this writes is made here, so it is ours to share (CC0). Standard library only; ffmpeg turns the music
WAVs into small M4A files.

    python3 scripts/make_sounds.py            # writes assets/sounds/*.wav, assets/music/*.m4a, assets/*.json
"""
import json
import math
import random
import struct
import subprocess
import wave
from pathlib import Path

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
SOUNDS = ROOT / "assets" / "sounds"
MUSIC = ROOT / "assets" / "music"


# ---------- small building blocks ----------

def env(n, attack, release, shape=3.0):
    """Attack then exponential-ish release, n samples."""
    a = max(1, int(attack * SR))
    out = []
    for i in range(n):
        if i < a:
            out.append(i / a)
        else:
            r = (i - a) / max(1, n - a)
            out.append((1 - r) ** shape)
    return out


def noise(n, seed=1):
    rnd = random.Random(seed)
    return [rnd.uniform(-1, 1) for _ in range(n)]


def svf(x, cutoff, q=0.7, mode="band"):
    """State-variable filter; cutoff may be a number or a list (sweeps)."""
    low = band = 0.0
    out = []
    damp = 1.0 / max(0.5, q)
    for i, s in enumerate(x):
        fc = cutoff[i] if isinstance(cutoff, list) else cutoff
        f = 2 * math.sin(math.pi * min(fc, SR / 6) / SR)
        high = s - low - damp * band
        band += f * high
        low += f * band
        out.append(band if mode == "band" else low if mode == "low" else high)
    return out


def sweep(n, f0, f1, curve=1.0):
    return [f0 * (f1 / f0) ** ((i / n) ** curve) for i in range(n)]


def sine(n, freq, phase=0.0):
    out, ph = [], phase
    for i in range(n):
        f = freq[i] if isinstance(freq, list) else freq
        ph += 2 * math.pi * f / SR
        out.append(math.sin(ph))
    return out


def mul(a, b):
    return [x * y for x, y in zip(a, b)]


def add(*tracks):
    n = max(len(t) for t in tracks)
    return [sum(t[i] for t in tracks if i < len(t)) for i in range(n)]


def norm(x, peak=0.89):
    m = max(1e-9, max(abs(v) for v in x))
    return [v * peak / m for v in x]


def pad(x, before=0.0, after=0.05):
    return [0.0] * int(before * SR) + x + [0.0] * int(after * SR)


def write_wav(path, left, right=None):
    right = right or left
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = bytearray()
        for a, b in zip(left, right):
            frames += struct.pack("<hh", int(max(-1, min(1, a)) * 32767), int(max(-1, min(1, b)) * 32767))
        w.writeframes(bytes(frames))


# ---------- sound effects ----------

def whoosh(dur=0.6, f0=300, f1=3500, seed=3):
    n = int(dur * SR)
    e = [math.sin(math.pi * (i / n) ** 0.6) ** 2 for i in range(n)]       # loudest in the first third
    x = svf(noise(n, seed), sweep(n, f0, f1, 0.8), q=1.4)
    return norm(mul(x, e))


def pop():
    n = int(0.12 * SR)
    body = mul(sine(n, sweep(n, 900, 180, 0.5)), env(n, 0.002, 0.11, 4))
    snap = mul(svf(noise(n, 5), 3000, 1.0), env(n, 0.0005, 0.02, 6))
    return norm(add(body, [v * 0.4 for v in snap]))


def click():
    n = int(0.05 * SR)
    return norm(add(mul(sine(n, 2400), env(n, 0.0003, 0.02, 8)),
                    [v * 0.5 for v in mul(svf(noise(n, 7), 5000, 2), env(n, 0.0002, 0.01, 8))]))


def shutter():
    n = int(0.2 * SR)
    a = mul(svf(noise(n, 11), 2500, 1.5), env(n, 0.001, 0.05, 6))
    b = pad(mul(svf(noise(int(0.12 * SR), 12), 1800, 1.2), env(int(0.12 * SR), 0.001, 0.06, 5)), 0.07)
    return norm(add(a, [v * 0.8 for v in b]))


def tick():
    n = int(0.03 * SR)
    return norm(mul(add(sine(n, 3200), [v * 0.3 for v in svf(noise(n, 13), 6000, 2)]), env(n, 0.0002, 0.012, 10)))


def riser(dur=2.0):
    n = int(dur * SR)
    e = [(i / n) ** 2 for i in range(n)]
    x = add(svf(noise(n, 17), sweep(n, 200, 6000, 1.5), q=2.0), [v * 0.35 for v in sine(n, sweep(n, 110, 880, 1.2))])
    return norm(mul(x, e) + [0.0] * int(0.02 * SR))


def impact():
    n = int(1.2 * SR)
    thump = mul(sine(n, sweep(n, 120, 38, 0.4)), env(n, 0.003, 1.1, 2.5))
    crack = mul(svf(noise(n, 19), 1200, 0.8, "low"), env(n, 0.001, 0.25, 5))
    return norm(add(thump, [v * 0.6 for v in crack]))


def boom():
    n = int(2.0 * SR)
    sub = mul(sine(n, sweep(n, 70, 30, 0.6)), env(n, 0.01, 1.9, 1.8))
    rumble = mul(svf(noise(n, 23), 180, 0.7, "low"), env(n, 0.02, 1.6, 2))
    return norm(add(sub, [v * 0.8 for v in rumble]))


def ding():
    n = int(1.4 * SR)
    tone = add(sine(n, 1320), [v * 0.5 for v in sine(n, 2640)], [v * 0.25 for v in sine(n, 3960)])
    return norm(mul(tone, env(n, 0.002, 1.35, 3)))


def notify():
    a = mul(add(sine(int(0.12 * SR), 988), [v * 0.3 for v in sine(int(0.12 * SR), 1976)]), env(int(0.12 * SR), 0.002, 0.11, 3))
    b = mul(add(sine(int(0.3 * SR), 1319), [v * 0.3 for v in sine(int(0.3 * SR), 2638)]), env(int(0.3 * SR), 0.002, 0.28, 3))
    return norm(a + b)


def glitch():
    rnd = random.Random(29)
    out = []
    for k in range(9):
        n = int(rnd.uniform(0.012, 0.035) * SR)
        f = rnd.choice([180, 440, 1200, 2500, 5000])
        seg = svf(noise(n, 30 + k), f, 3) if k % 2 else sine(n, f)
        out += [v * rnd.uniform(0.4, 1) for v in seg]
    return norm(mul(out, env(len(out), 0.001, 0.2, 1.2)), 0.8)


def paper():
    n = int(0.35 * SR)
    x = svf(noise(n, 31), sweep(n, 4000, 1500), q=0.9)
    flutter = [0.6 + 0.4 * math.sin(2 * math.pi * 38 * i / SR) for i in range(n)]
    return norm(mul(mul(x, flutter), env(n, 0.01, 0.3, 2)))


def typing():
    rnd = random.Random(37)
    out = [0.0] * int(1.2 * SR)
    t = 0.02
    while t < 1.1:
        k = tick() if rnd.random() < 0.7 else click()
        k = [v * rnd.uniform(0.3, 0.7) for v in k]
        i = int(t * SR)
        for j, v in enumerate(k):
            if i + j < len(out):
                out[i + j] += v
        t += rnd.uniform(0.07, 0.16)
    return norm(out, 0.7)


EFFECTS = [
    ("whoosh", "whoosh", lambda: whoosh(0.6), "something travels across; a card or text arrives"),
    ("whoosh-short", "whoosh", lambda: whoosh(0.3, 500, 5000, 4), "a fast slide or a quick swap"),
    ("whoosh-long", "whoosh", lambda: whoosh(1.1, 200, 2500, 6), "a slow push or a big move"),
    ("pop", "pop", pop, "a chip, a bubble or a number appears"),
    ("click", "click", click, "a mouse click, a button press"),
    ("shutter", "shutter", shutter, "a photo or a card lands"),
    ("tick", "tick", tick, "one step of a counter; repeat quieter"),
    ("riser", "riser", riser, "build-up before a reveal (start it so it ends on the reveal)"),
    ("impact", "impact", impact, "a big reveal, a hard cut on a punchline"),
    ("boom", "boom", boom, "the biggest moment; use once"),
    ("ding", "ding", ding, "a correct answer, a result, a tick mark"),
    ("notify", "notification", notify, "a message or a sale arrives"),
    ("glitch", "glitch", glitch, "a glitch transition or an error"),
    ("paper", "paper", paper, "a page or a document lands"),
    ("typing", "typing", typing, "someone types (under a prompt box)"),
]


# ---------- music beds (placeholders, made here) ----------

NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(name, octave):
    return 440.0 * 2 ** ((NOTE[name] + 12 * (octave + 1) - 69) / 12)


def chord_tones(root, kind, octave=3):
    steps = {"maj7": [0, 4, 7, 11], "m7": [0, 3, 7, 10], "maj": [0, 4, 7], "m": [0, 3, 7], "sus2": [0, 2, 7]}[kind]
    base = NOTE[root] + 12 * (octave + 1)
    return [440.0 * 2 ** ((base + s - 69) / 12) for s in steps]


def place(track, sound, at, gain=1.0):
    i = int(at * SR)
    for j, v in enumerate(sound):
        if i + j < len(track):
            track[i + j] += v * gain


def kick():
    n = int(0.35 * SR)
    return mul(sine(n, sweep(n, 140, 45, 0.3)), env(n, 0.002, 0.33, 3))


def hat(seed):
    n = int(0.06 * SR)
    return mul(svf(noise(n, seed), 8000, 1.2), env(n, 0.001, 0.05, 5))


def snare(seed):
    n = int(0.2 * SR)
    return add(mul(svf(noise(n, seed), 1800, 0.8), env(n, 0.001, 0.18, 4)),
               [v * 0.4 for v in mul(sine(n, 190), env(n, 0.001, 0.08, 4))])


def pad_voice(freqs, dur, soft=0.8):
    n = int(dur * SR)
    s = [0.0] * n
    for k, f in enumerate(freqs):
        for det in (-0.25, 0.25):
            ph = random.Random(k).random() * 6.28
            w = sine(n, f * (1 + det / 100), ph)
            s = add(s, [v / (len(freqs) * 2) for v in w])
    a = int(0.4 * SR)
    e = [min(1, i / a) * min(1, (n - i) / a) for i in range(n)]
    return [v * soft for v in mul(svf(s, 1400, 0.7, "low"), e)]


def pluck(f, dur=0.35):
    n = int(dur * SR)
    tone = add(sine(n, f), [v * 0.35 for v in sine(n, f * 2)], [v * 0.15 for v in sine(n, f * 3)])
    return mul(tone, env(n, 0.003, dur, 4))


def bed(name, bpm, prog, bars, style):
    beat = 60.0 / bpm
    total = bars * 4 * beat
    n = int(total * SR)
    L = [0.0] * n
    rnd = random.Random(41)
    for b in range(bars):
        root, kind = prog[b % len(prog)]
        t0 = b * 4 * beat
        place(L, pad_voice(chord_tones(root, kind, 3), 4 * beat, 0.55 if style != "calm" else 0.8), t0)
        place(L, pluck(hz(root, 2), 4 * beat * 0.9), t0, 0.35)                                  # bass
        if style in ("upbeat", "lofi"):
            for k in range(4):
                place(L, kick(), t0 + k * beat if style == "upbeat" else t0 + (0, 2.5)[k % 2] * beat * (k < 2), 0.55)
            for k in range(8 if style == "upbeat" else 4):
                step = beat / 2 if style == "upbeat" else beat
                place(L, hat(100 + b * 8 + k), t0 + k * step + (0.02 if style == "lofi" else 0), 0.18)
            for k in (1, 3):
                place(L, snare(200 + b * 2 + k), t0 + k * beat, 0.3 if style == "upbeat" else 0.22)
        if style in ("upbeat", "calm"):
            tones = chord_tones(root, kind, 4)
            for k in range(8):
                place(L, pluck(rnd.choice(tones), 0.3), t0 + k * beat / 2, 0.16 if style == "upbeat" else 0.1)
    # loop seam: short fades so it can repeat
    f = int(0.03 * SR)
    for i in range(f):
        L[i] *= i / f
        L[-1 - i] *= i / f
    return norm(L, 0.7), total


BEDS = [
    ("upbeat-pluck-112", 112, [("C", "maj7"), ("A", "m7"), ("F", "maj7"), ("G", "sus2")], 16, "upbeat",
     "bright and moving: tutorials, tips, results"),
    ("lofi-calm-84", 84, [("D", "m7"), ("G", "m7"), ("C", "maj7"), ("F", "maj7")], 8, "lofi",
     "relaxed: talking-head explainers, stories"),
    ("ambient-tension-70", 70, [("A", "m"), ("F", "maj"), ("C", "maj"), ("G", "sus2")], 8, "calm",
     "slow and serious: news, a reveal, a build-up"),
]


def main():
    SOUNDS.mkdir(parents=True, exist_ok=True)
    MUSIC.mkdir(parents=True, exist_ok=True)
    fx = []
    for name, kind, make, use in EFFECTS:
        x = pad(make(), 0.0, 0.05)
        write_wav(SOUNDS / f"{name}.wav", x)
        fx.append({"file": f"sounds/{name}.wav", "kind": kind, "seconds": round(len(x) / SR, 2), "use": use})
        print("sound", name)
    beds = []
    for name, bpm, prog, bars, style, use in BEDS:
        x, total = bed(name, bpm, prog, bars, style)
        tmp = MUSIC / f"{name}.wav"
        write_wav(tmp, x)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-af", "loudnorm=I=-18:TP=-2:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "128k",
                        str(MUSIC / f"{name}.m4a")], check=True)
        tmp.unlink()
        beds.append({"file": f"music/{name}.m4a", "bpm": bpm, "seconds": round(total, 2), "loops": True, "use": use})
        print("music", name)
    meta = {"licence": "CC0: made by scripts/make_sounds.py from maths, no samples. Use, change and share freely.",
            "sounds": fx, "music": beds}
    (ROOT / "assets" / "assets.json").write_text(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
