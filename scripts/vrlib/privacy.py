"""Private text on screen: find it frame by frame (OCR), blur it with boxes that follow it, and check a finished video.

The rule (from real mistakes): blur only the private line (email, phone, personal chat titles), never whole panels;
track it on every sample (pages scroll); and after rendering, read the FINISHED video again. Stills alone missed a
phone number once.
"""

import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from .common import die, ffmpeg, media_info, settings, warn, write_json

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
PHONE = re.compile(r"\+?\d[\d\s().-]{8,}\d")

OCR_BATCH_SWIFT = r'''
import Foundation
import Vision
import AppKit
for path in CommandLine.arguments.dropFirst() {
  var out: [[String: Any]] = []
  if let img = NSImage(contentsOfFile: path), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) {
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate
    req.usesLanguageCorrection = false
    try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
    for o in (req.results ?? []) {
      guard let c = o.topCandidates(1).first else { continue }
      let b = o.boundingBox
      out.append(["text": c.string, "confidence": c.confidence,
                  "box": [b.minX * Double(cg.width), (1 - b.maxY) * Double(cg.height), b.width * Double(cg.width), b.height * Double(cg.height)]])
    }
  }
  let data = try! JSONSerialization.data(withJSONObject: out)
  print(String(data: data, encoding: .utf8)!)
}
'''


def _batch_reader():
    if sys.platform != "darwin" or not shutil.which("swiftc"):
        return None
    cache = Path.home() / ".video-replicate" / "bin"
    binary = cache / "vr-ocr-batch"
    if not binary.exists():
        cache.mkdir(parents=True, exist_ok=True)
        src = cache / "vr-ocr-batch.swift"
        src.write_text(OCR_BATCH_SWIFT)
        res = subprocess.run(["swiftc", "-O", str(src), "-o", str(binary)], capture_output=True)
        if res.returncode != 0:
            warn("could not build the macOS batch text reader; falling back to one image at a time")
            return None
    return binary


def read_frames(paths):
    """OCR many images: [[{text, confidence, box:[x,y,w,h]}...] per image]."""
    from . import measure
    binary = _batch_reader()
    if binary:
        out = []
        for i in range(0, len(paths), 50):
            chunk = paths[i:i + 50]
            res = subprocess.run([str(binary), *map(str, chunk)], capture_output=True)
            lines = res.stdout.decode(errors="replace").splitlines()
            for ln in lines:
                try:
                    items = json.loads(ln)
                except ValueError:
                    items = []
                for it in items:
                    it["box"] = [int(round(v)) for v in it["box"]]
                out.append(items)
            out += [[] for _ in range(len(chunk) - len(lines))]
        return out
    if measure.ocr_engine() is None:
        die("no text reader here. macOS: xcode-select --install (Vision). Elsewhere: install tesseract "
            "(brew/apt/winget install tesseract). Without one, check privacy by eye on frames from vr.py frames.")
    return [measure.ocr_image(p) or [] for p in paths]


def norm(s):
    return re.sub(r"[^a-z0-9@]", "", s.lower())


# Zones: blur EVERY text line inside a part of the frame (chat-history sidebars), except menu labels.
# Set by `blur/privacy-check --zone x,y,w,h [--zone-when Recents] [--keep Label]` (fractions of the frame).
ZONES = []          # [(x, y, w, h)] as fractions
ZONE_WHEN = []      # the zone counts only in frames that show one of these words (empty: always)
KEEP = set()
UI_LABELS = ["new", "newchat", "search", "searchchats", "projects", "artifacts", "design", "plugins", "dispatch",
             "scheduled", "pinned", "recents", "starred", "chats", "code", "library", "gpts", "explore", "codex",
             "sora", "images", "settings", "help", "upgrade", "relaunchtoupdate", "beta", "customize", "home",
             "space", "spaces", "today", "yesterday", "previous7days", "previous30days", "seeall", "showmore"]


def set_zones(zones=None, when=None, keep=None):
    global ZONES, ZONE_WHEN, KEEP
    ZONES = []
    for z in zones or []:
        v = [float(a) for a in z.split(",")]
        if len(v) != 4:
            die(f"--zone needs x,y,w,h as fractions of the frame (e.g. 0,0,0.17,1), got {z!r}")
        ZONES.append(tuple(v))
    ZONE_WHEN = [w for w in (when or []) if w.strip()]
    KEEP = set(UI_LABELS) | {re.sub(r"[^a-z0-9@]", "", k.lower()) for k in (keep or [])}


def zone_hits(items, size):
    """Boxes of every non-menu line inside a zone, in frames where the zone applies."""
    if not ZONES:
        return []
    if ZONE_WHEN and not any(w.lower() in it["text"].lower() for it in items for w in ZONE_WHEN):
        return []
    W, H = size
    out = []
    for it in items:
        x, y, w, h = it["box"]
        t = re.sub(r"^\W*\w\W+(?=\w{3})", "", it["text"].strip().lower())   # "Q Search", "& Plugins": icon read as a letter
        nt = re.sub(r"[^a-z0-9@]", "", t)
        nt = re.sub(r"v$", "", nt)                 # "Recents v": the arrow reads as a v
        if len(nt) <= 2 or nt in KEEP:
            continue
        cx, cy = x + w / 2, y + h / 2
        for zx, zy, zw, zh in ZONES:
            if zx * W <= x <= (zx + zw - 0.015) * W and zy * H <= cy <= (zy + zh) * H:   # starts inside, not on the edge
                x0 = int(zx * W)                     # the whole width of the zone: a title read only in part
                x1 = int((zx + zw) * W)              # is still covered end to end
                out.append(([x0, y - 6, x1 - x0, h + 12], "zone text"))
                break
    return out


def needles(find=None, auto=True):
    words = [w.strip() for w in (find or []) if w.strip()]
    words += [w for w in settings().get("privateText", []) if w.strip()]
    return list(dict.fromkeys(words)), auto


def matches(item, words, auto):
    """Boxes (x,y,w,h) of the private parts of one OCR line, with what matched."""
    text = item["text"]
    x, y, w, h = item["box"]
    found = []
    def part(a, b, what):
        n = max(1, len(text))
        x0 = x + int(w * a / n) - 4
        x1 = x + int(w * b / n) + 4
        found.append(([x0, y - 3, x1 - x0, h + 6], what))
    low, nt = text.lower(), norm(text)
    for wd in words:
        nw = norm(wd)
        if not nw:
            continue
        i = low.find(wd.lower())
        if i >= 0:
            part(i, i + len(wd), wd)
        elif nw in nt:
            part(0, len(text), wd)                     # spacing differs: cover the whole line
    if auto:
        for m in EMAIL.finditer(text):
            part(m.start(), m.end(), "email")
        for m in PHONE.finditer(text):
            if len(re.sub(r"\D", "", m.group())) >= 10:
                part(m.start(), m.end(), "phone number")
    return found


def scan(video, find=None, auto=True, every=0.2, start=None, end=None):
    """Sample the video every `every` s and return [{t, box, what, text}] for every private match."""
    words, auto = needles(find, auto)
    if not words and not auto and not ZONES:
        die("nothing to look for: pass --find 'text' (repeat), keep --auto, or set privateText in the config")
    info = media_info(video)
    tmp = Path(tempfile.mkdtemp(prefix="vr-priv-"))
    try:
        args = []
        if start is not None:
            args += ["-ss", f"{start:.3f}"]
        if end is not None:
            args += ["-to", f"{end:.3f}"]
        ffmpeg(*args, "-i", video, "-vf", f"fps={1 / every:.6f}", "-q:v", "2", tmp / "f%06d.jpg")
        frames = sorted(tmp.glob("f*.jpg"))
        res = read_frames(frames)
        hits = []
        t0 = start or 0.0
        for i, items in enumerate(res):
            t = round(t0 + i * every, 3)
            for it in items:
                for b, what in matches(it, words, auto):
                    hits.append({"t": t, "box": b, "what": what, "text": it["text"]})
            for b, what in zone_hits(items, (info["width"], info["height"])):
                hits.append({"t": t, "box": b, "what": what, "text": ""})
        return {"video": str(video), "every": every, "size": [info["width"], info["height"]], "frames": len(frames),
                "looked for": words + (["any email", "any phone number"] if auto else []), "hits": hits}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _iou(a, b):
    ax0, ay0, aw, ah = a; bx0, by0, bw, bh = b
    ix = max(0, min(ax0 + aw, bx0 + bw) - max(ax0, bx0)); iy = max(0, min(ay0 + ah, by0 + bh) - max(ay0, by0))
    inter = ix * iy
    return inter / float(aw * ah + bw * bh - inter or 1)


def tracks(hits, every, size):
    """Join hits into boxes that follow the text: [{from, to, box}] (box widened to cover the move in that span)."""
    W, H = size
    spans = []                                       # open tracks: {last_t, box, from}
    done = []
    for t in sorted({h["t"] for h in hits}):
        here = [h["box"] for h in hits if h["t"] == t]
        used = set()
        for tr in spans:
            best, bi = 0.0, None
            for i, b in enumerate(here):
                if i not in used:
                    v = _iou(tr["box"], b)
                    if v > best:
                        best, bi = v, i
            if bi is not None and best > 0.15 and t - tr["last"] <= 2.5 * every + 1e-6:
                b = here[bi]; used.add(bi)
                if abs(b[0] - tr["box"][0]) > 6 or abs(b[1] - tr["box"][1]) > 6:   # it moved: close a piece
                    done.append({"from": tr["from"], "to": t, "box": tr["box"]})
                    tr["from"] = t
                    x0 = min(b[0], tr["box"][0]); y0 = min(b[1], tr["box"][1])
                    x1 = max(b[0] + b[2], tr["box"][0] + tr["box"][2]); y1 = max(b[1] + b[3], tr["box"][1] + tr["box"][3])
                    tr["box"] = b if (x1 - x0) * (y1 - y0) > 4 * b[2] * b[3] else [x0, y0, x1 - x0, y1 - y0]
                tr["last"] = t
        keep = []
        for tr in spans:
            if t - tr["last"] > 2.5 * every + 1e-6:
                done.append({"from": tr["from"], "to": tr["last"], "box": tr["box"]})
            else:
                keep.append(tr)
        spans = keep
        for i, b in enumerate(here):
            if i not in used:
                spans.append({"from": t, "last": t, "box": b})
    for tr in spans:
        done.append({"from": tr["from"], "to": tr["last"], "box": tr["box"]})
    out = []
    for d in done:                                   # cover the frames between samples on both sides
        x, y, w, h = d["box"]
        x, y = max(0, x), max(0, y)
        w, h = min(W - x, w), min(H - y, h)
        x, y, w, h = x - x % 2, y - y % 2, max(8, w + w % 2), max(8, h + h % 2)
        out.append({"from": round(max(0.0, d["from"] - every), 3), "to": round(d["to"] + every, 3), "box": [x, y, w, h]})
    return out


def blur(video, out, find=None, auto=True, every=0.1, strength=14, start=None, end=None):
    """Blur every private match, following it, and write OUT plus OUT.blur.json. Returns the plan."""
    found = scan(video, find, auto, every, start, end)
    plan = tracks(found["hits"], every, found["size"])
    out = Path(out)
    write_json(out.with_suffix(".blur.json"), {"from": found, "boxes": plan})
    if not plan:
        shutil.copyfile(video, out)          # a fresh file date: later steps see it as new
        return {"boxes": 0, "out": str(out), "note": "nothing private found; copied unchanged"}
    n = len(plan)
    info = media_info(video)
    W, H = info["width"], info["height"]
    if n <= 30:                                      # few boxes: blur each one on its own
        g = [f"[0:v]split={n + 1}[base]" + "".join(f"[c{i}]" for i in range(n))]
        for i, p in enumerate(plan):
            x, y, w, h = p["box"]
            lr = max(2, min(strength, min(w, h) // 2 - 1))
            cr = max(1, min(lr, min(w, h) // 4 - 1))
            g.append(f"[c{i}]crop={w}:{h}:{x}:{y},boxblur=luma_radius={lr}:luma_power=3:chroma_radius={cr}:chroma_power=3[b{i}]")
        last = "base"
        for i, p in enumerate(plan):
            nxt = f"o{i}"
            g.append(f"[{last}][b{i}]overlay={p['box'][0]}:{p['box'][1]}:enable='between(t,{p['from']},{p['to']})'[{nxt}]")
            last = nxt
    else:                                            # many boxes: one blurred layer, shown through a mask of boxes
        fps = info.get("fps") or 30
        dur = info.get("duration") or 0
        boxes = ",".join(f"drawbox=x={p['box'][0]}:y={p['box'][1]}:w={p['box'][2]}:h={p['box'][3]}:color=white:t=fill:"
                         f"enable='between(t,{p['from']},{p['to']})'" for p in plan)
        g = [f"[0:v]split=2[base][c]",
             f"[c]boxblur=luma_radius={strength}:luma_power=3:chroma_radius={max(1, strength // 2)}:chroma_power=3,format=yuva420p[bl]",
             f"color=c=black:s={W}x{H}:r={fps}:d={dur + 1},format=gray,{boxes}[m]",
             "[bl][m]alphamerge[bm]",
             "[base][bm]overlay=0:0:shortest=1[o]"]
        last = "o"
    script = out.with_suffix(".filter.txt")
    script.write_text(";\n".join(g))
    ffmpeg("-i", video, "-/filter_complex", script, "-map", f"[{last}]", "-map", "0:a?", "-c:a", "copy",
           "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", out)
    script.unlink(missing_ok=True)
    return {"boxes": n, "out": str(out), "plan": str(out.with_suffix(".blur.json"))}


def check(video, find=None, auto=True, every=0.2, start=None, end=None):
    found = scan(video, find, auto, every, start, end)
    seen = {}
    for h in found["hits"]:
        key = (h["what"], h["text"])
        seen.setdefault(key, []).append(h["t"])
    found["summary"] = [{"what": k[0], "text": k[1], "times": v[:12], "count": len(v)} for k, v in seen.items()]
    found["pass"] = not found["hits"]
    return found
