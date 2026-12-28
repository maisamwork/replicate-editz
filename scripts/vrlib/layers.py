"""Overlay timeline: when each piece of on-screen text appears, where it sits, and when it leaves.

Talking-head reels are often ONE continuous shot with everything happening in overlays (captions, cards, counters,
chips). Shot detection sees almost nothing there; this reads the text every `every` seconds instead and joins the
reads into layers: {text, from, to, box, kind}. Captions (one or two words that change fast) are listed apart as
`captions` with each word's time, so caption timing can be copied exactly.
"""
import re
import shutil
import tempfile
from pathlib import Path

from .common import ffmpeg, media_info


def _norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def _close(a, b, tol):
    return abs(a[0] - b[0]) <= tol and abs(a[1] - b[1]) <= tol


def layers(video, every=0.1, start=None, end=None, min_len=0.25):
    from .privacy import read_frames
    info = media_info(video)
    W, H = info["width"], info["height"]
    tmp = Path(tempfile.mkdtemp(prefix="vr-layers-"))
    try:
        args = []
        if start is not None:
            args += ["-ss", f"{start:.3f}"]
        if end is not None:
            args += ["-to", f"{end:.3f}"]
        ffmpeg(*args, "-i", video, "-vf", f"fps={1 / every:.6f}", "-q:v", "2", tmp / "f%06d.jpg")
        frames = sorted(tmp.glob("f*.jpg"))
        reads = read_frames(frames)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    t0 = start or 0.0
    tol = 0.04 * max(W, H)
    open_, done = [], []
    for i, items in enumerate(reads):
        t = round(t0 + i * every, 3)
        seen = set()
        for it in items:
            key = _norm(it["text"])
            if len(key) < 1:
                continue
            x, y, w, h = it["box"]
            c = (x + w / 2, y + h / 2)
            match = None
            for k, L in enumerate(open_):
                if k in seen:
                    continue
                if (L["key"] == key or (len(key) > 6 and (key in L["key"] or L["key"] in key))) and _close(L["c"], c, tol):
                    match = k
                    break
            if match is None:
                open_.append({"key": key, "text": it["text"], "from": t, "last": t, "c": c, "box": [x, y, w, h], "n": 1})
                seen.add(len(open_) - 1)
            else:
                L = open_[match]
                L["last"], L["c"], L["n"] = t, c, L["n"] + 1
                if len(it["text"]) > len(L["text"]):
                    L["text"], L["box"] = it["text"], [x, y, w, h]
                seen.add(match)
        keep = []
        for k, L in enumerate(open_):
            if k in seen or t - L["last"] <= 2.5 * every:
                keep.append(L)
            else:
                done.append(L)
        open_ = keep
    done += open_
    out = []
    for L in done:
        length = L["last"] + every - L["from"]
        x, y, w, h = L["box"]
        out.append({"text": L["text"], "from": L["from"], "to": round(L["last"] + every, 3), "seconds": round(length, 2),
                    "box": [x, y, w, h], "centre": [round((x + w / 2) / W, 3), round((y + h / 2) / H, 3)],
                    "reads": L["n"]})
    out.sort(key=lambda r: (r["from"], r["box"][1]))
    # captions: short-lived, short text, in a band where many such items appear
    short = [r for r in out if r["seconds"] <= 1.2 and len(r["text"].split()) <= 4]
    bands = {}
    for r in short:
        bands.setdefault(round(r["centre"][1] * 20), []).append(r)
    cap_band = max(bands.values(), key=len) if bands else []
    cap_ids = {id(r) for r in cap_band} if len(cap_band) >= 6 else set()
    caps = [{"text": r["text"], "from": r["from"], "to": r["to"], "box": r["box"]} for r in out if id(r) in cap_ids]
    rest = [r for r in out if id(r) not in cap_ids and r["seconds"] >= min_len]
    return {"video": str(video), "size": [W, H], "every": every,
            "note": "times are when the text could be READ (a fade-in starts a little earlier: check frames)",
            "layers": rest, "captions": caps}
