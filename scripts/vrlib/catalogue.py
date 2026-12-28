"""The effects catalogue: effect, video and theme records in JSON, the built index the sheets read,
finding an effect by name, checking ours against the reference, and marking it Final."""

import difflib
import json
import re
import shutil
from datetime import date
from pathlib import Path

from .common import (ffmpeg, CATALOGUE, EFFECTS, SHEET, SKILL, THEMES, VIDEOS, clock, die, media_info, read_json, rel,
                     settings, slugify, warn, write_json)
from . import measure, media

CATEGORIES = ["hook", "title", "caption", "card", "proof", "data", "photo", "screen", "privacy", "layout", "camera", "transition",
              "story", "sound", "end"]
STATUSES = ["draft", "change", "final"]
PARAM_TYPES = ["string", "number", "boolean", "color", "enum", "file"]
TEMPLATE_KINDS = ["hyperframes", "ffmpeg", "external", "none"]
TODAY = lambda: date.today().isoformat()

# ----------------------------------------------------------------------------------------------- loading

def effect_dirs():
    return sorted(p for p in EFFECTS.iterdir() if p.is_dir() and (p / "effect.json").exists()) if EFFECTS.exists() else []


def load_effects():
    return [(d, read_json(d / "effect.json")) for d in effect_dirs()]


def load_records(folder, name):
    if not folder.exists():
        return []
    return [(d, read_json(d / name)) for d in sorted(folder.iterdir()) if (d / name).exists()]


def next_effect_id():
    nums = [int(m.group(1)) for d in effect_dirs() for m in [re.match(r"E(\d+)", d.name)] if m]
    return f"E{(max(nums) + 1) if nums else 1:03d}"


def find_effect_dir(key):
    """Exact id (E012), folder name, slug, name or alias. Returns (dir, effect) or exits with the closest names."""
    key_s = slugify(key)
    rows = load_effects()
    for d, e in rows:
        names = [e["id"].lower(), d.name.lower(), e.get("slug", ""), slugify(e["name"])] + \
                [slugify(a) for a in e.get("aliases", [])]
        if key.lower() in names or key_s in names:
            return d, e
    hits = search(key, rows)
    if len(hits) == 1 or (hits and hits[0][0] >= 0.85 and (len(hits) == 1 or hits[0][0] - hits[1][0] > 0.15)):
        return hits[0][1], hits[0][2]
    if hits:
        options = "\n".join(f"  {e['id']}  {e['name']}  ({', '.join(e.get('aliases', [])[:3])})" for _, _, e in hits[:6])
        die(f"'{key}' matches more than one effect. Say which:\n{options}")
    die(f"no effect called '{key}'. Run: python3 scripts/vr.py find {key}")


def search(query, rows=None):
    rows = rows if rows is not None else load_effects()
    q = query.lower().strip()
    words = [w for w in re.split(r"\W+", q) if w]
    scored = []
    for d, e in rows:
        names = [e["name"].lower()] + [a.lower() for a in e.get("aliases", [])]
        text = " ".join(names + [e.get("summary", ""), e.get("useFor", ""), e.get("category", ""),
                                 " ".join(e.get("tags", [])), " ".join(e.get("themes", []))]).lower()
        best = max(difflib.SequenceMatcher(None, q, n).ratio() for n in names)
        if any(q == n for n in names):
            best = 1.0
        elif any(q in n for n in names):
            best = max(best, 0.9)
        cover = sum(1 for w in words if w in text) / max(1, len(words))
        score = max(best if best >= 0.62 else 0.0, 0.75 * cover)
        if score >= 0.45:
            scored.append((round(score, 3), d, e))
    scored.sort(key=lambda r: -r[0])
    return scored


# ----------------------------------------------------------------------------------------------- creating

def new_effect(name, category, summary="", aliases=(), themes=(), tags=(), template_kind="none",
               template_path=None, use_for="", length=None):
    if category not in CATEGORIES:
        die(f"category must be one of: {', '.join(CATEGORIES)}")
    for d, e in load_effects():
        if slugify(e["name"]) == slugify(name):
            die(f"{e['id']} is already called '{e['name']}' ({d})")
    eid = next_effect_id()
    slug = slugify(name)
    d = EFFECTS / f"{eid}-{slug}"
    (d / "references").mkdir(parents=True)
    (d / "mine").mkdir()
    effect = {
        "id": eid, "slug": slug, "name": name, "aliases": list(aliases), "category": category,
        "summary": summary, "useFor": use_for, "themes": list(themes), "tags": list(tags),
        "status": "draft", "statusNote": "", "created": TODAY(), "updated": TODAY(),
        "timing": {"length": length, "fps": settings()["fps"], "beats": []},
        "look": {"colours": {}, "fonts": [], "placement": ""},
        "sound": [], "params": [],
        "template": {"kind": template_kind, "path": template_path, "variables": {}, "overlay": False, "notes": ""},
        "references": [], "mine": [], "steps": [],
    }
    write_json(d / "effect.json", effect)
    return d, effect


def new_video(vid, title, kind, theme=None, url=None, file=None, fmt=None):
    if kind not in ("mine", "reference"):
        die("kind is 'mine' (your video) or 'reference' (someone else's)")
    d = VIDEOS / slugify(vid)
    if (d / "video.json").exists():
        die(f"video '{vid}' already exists: {d}")
    rec = {"id": slugify(vid), "title": title, "kind": kind, "theme": theme, "format": fmt,
           "source": {"url": url, "file": file}, "length": None, "preview": None, "placements": [],
           "sounds": [], "notes": "", "created": TODAY()}
    if file and Path(file).expanduser().exists():
        info = media_info(Path(file).expanduser())
        rec["length"] = info["duration"]
        rec["format"] = fmt or ("9:16" if info["height"] > info["width"] else "16:9")
    write_json(d / "video.json", rec)
    return d, rec


def new_theme(tid, name, summary="", colours=None, fonts=(), rules=()):
    d = THEMES / slugify(tid)
    if (d / "theme.json").exists():
        die(f"theme '{tid}' already exists: {d}")
    rec = {"id": slugify(tid), "name": name, "summary": summary, "colours": colours or {}, "fonts": list(fonts),
           "captions": "", "sound": [], "rules": list(rules), "effects": [], "created": TODAY()}
    write_json(d / "theme.json", rec)
    return d, rec


def add_clip(effect_key, which, video, start, end, origin=None, note="", label=None, link_video=None):
    """Cut start..end of video into the effect's references/ or mine/ folder (small, for the sheet)."""
    d, e = find_effect_dir(effect_key)
    if which not in ("references", "mine"):
        die("which is 'references' or 'mine'")
    folder = d / which
    folder.mkdir(exist_ok=True)
    n = len(e.get(which, [])) + 1
    stem = f"{'r' if which == 'references' else 'm'}{n:02d}"
    out = folder / f"{stem}.mp4"
    media.clip(video, start, end, out, height=settings()["previewHeight"])
    media.poster(out, min(0.5 * (end - start), max(0.0, end - start - 0.05)), folder / f"{stem}.jpg")
    item = {"file": f"{which}/{out.name}", "poster": f"{which}/{stem}.jpg", "from": origin or str(video),
            "at": f"{clock(start)}-{clock(end)}", "length": round(end - start, 3), "note": note}
    if label:
        item["label"] = label
    if link_video:
        item["video"] = link_video
    e.setdefault(which, []).append(item)
    e["updated"] = TODAY()
    write_json(d / "effect.json", e)
    return d, item


def set_status(effect_key, status, note="", force=False):
    if status not in STATUSES:
        die(f"status is one of {STATUSES}")
    d, e = find_effect_dir(effect_key)
    if status == "final" and not force:
        cmp_path = d / "compare.json"
        if not cmp_path.exists():
            die(f"{e['id']} has no compare.json. Run the check first: python3 scripts/vr.py check {e['id']}\n"
                "(or pass --force with a note saying why it is Final without one)")
        cmp = read_json(cmp_path)
        failed = [c for c in cmp.get("checks", []) if c.get("pass") is False]
        if failed:
            die(f"{e['id']} has failing checks: " + ", ".join(f"{c['label']} ({c.get('value')})" for c in failed) +
                "\nFix them, or pass --force with a note saying the owner accepted them.")
    e["status"] = status
    e["statusNote"] = note
    e["updated"] = TODAY()
    write_json(d / "effect.json", e)
    cmp_path = d / "compare.json"
    if cmp_path.exists():
        cmp = read_json(cmp_path)
        cmp["watched"] = {"verdict": status, "note": note, "date": TODAY()}
        write_json(cmp_path, cmp)
    return d, e


# ----------------------------------------------------------------------------------------------- validation and index

def validate_effect(d, e):
    errs = []
    for key in ("id", "name", "category", "status", "template", "params"):
        if key not in e:
            errs.append(f"missing '{key}'")
    if e.get("category") not in CATEGORIES:
        errs.append(f"category '{e.get('category')}' is not one of {CATEGORIES}")
    if e.get("status") not in STATUSES:
        errs.append(f"status '{e.get('status')}' is not one of {STATUSES}")
    if not d.name.startswith(e.get("id", "?") + "-"):
        errs.append(f"folder {d.name} does not start with the id {e.get('id')}")
    t = e.get("template", {})
    if t.get("kind") not in TEMPLATE_KINDS:
        errs.append(f"template.kind '{t.get('kind')}' is not one of {TEMPLATE_KINDS}")
    if t.get("kind") == "hyperframes" and not template_dir(d, e, quiet=True):
        errs.append(f"template folder not found: {t.get('path')} (bundle it with pack, or set templateRoots)")
    ids = set()
    for p in e.get("params", []):
        if p.get("type") not in PARAM_TYPES:
            errs.append(f"param '{p.get('id')}' has type '{p.get('type')}', not one of {PARAM_TYPES}")
        if p.get("id") in ids:
            errs.append(f"param '{p.get('id')}' is listed twice")
        ids.add(p.get("id"))
        if p.get("type") == "enum" and not p.get("options"):
            errs.append(f"enum param '{p.get('id')}' has no options")
    for which in ("references", "mine"):
        for item in e.get(which, []):
            if item.get("notIncluded"):
                continue
            if item.get("range"):                 # a time range of a stored video (no clip file of its own)
                if not (VIDEOS / item.get("video", "?") / "video.json").exists():
                    errs.append(f"{which} range uses unknown video {item.get('video')}")
                if item.get("poster") and not (d / item["poster"]).exists():
                    errs.append(f"{which} poster missing: {item['poster']}")
            elif not (d / item["file"]).exists():
                errs.append(f"{which} file missing: {item['file']}")
    return errs


def template_dir(d, e, quiet=False):
    """Where an effect's HyperFrames template lives: bundled in the effect, inside the skill, or a configured root."""
    t = e.get("template", {})
    if t.get("kind") != "hyperframes":
        return None
    bundled = d / "template"
    if bundled.exists():
        inner = [p for p in bundled.iterdir() if p.is_dir() and (p / "index.html").exists()]
        if (bundled / "index.html").exists():
            return bundled
        if inner:
            return inner[0]
    path = t.get("path")
    if not path:
        return None
    cands = [Path(path).expanduser()]
    if not Path(path).is_absolute():
        cands += [SKILL / path] + [Path(r).expanduser() / path for r in settings().get("templateRoots", [])]
        cands += [Path(r).expanduser() / Path(path).name for r in settings().get("templateRoots", [])]
    for c in cands:
        if (c / "index.html").exists():
            return c.resolve()
    if not quiet:
        die(f"{e['id']}: template folder not found ({path}). Add its parent folder to templateRoots: "
            "python3 scripts/vr.py config --add-root FOLDER")
    return None


def build_index():
    """Validate every record and write catalogue/index.json and sheet/data.js (the same data)."""
    problems = []
    effects = []
    previews = {v["id"]: f"{rel(d, SHEET)}/{v['preview']}" for d, v in load_records(VIDEOS, "video.json")
                if v.get("preview")}
    for d, e in load_effects():
        for err in validate_effect(d, e):
            problems.append(f"{d.name}: {err}")
        cmp_path = d / "compare.json"
        cmp = read_json(cmp_path) if cmp_path.exists() else None
        base = rel(d, SHEET)
        item = dict(e)
        item["folder"] = rel(d, CATALOGUE)
        item["sheetPath"] = base
        for which in ("references", "mine"):
            item[which] = [dict(x, url=(previews.get(x.get("video")) if x.get("range") else f"{base}/{x['file']}"),
                                posterUrl=f"{base}/{x['poster']}" if x.get("poster") else None)
                           for x in e.get(which, [])]
        item["check"] = summarise_check(cmp)
        item["templateFound"] = bool(template_dir(d, e, quiet=True)) if e["template"].get("kind") == "hyperframes" else None
        item["say"] = f'apply "{e["name"]}"'
        effects.append(item)
    known = {e["id"] for e in effects}
    videos = []
    for d, v in load_records(VIDEOS, "video.json"):
        for p in v.get("placements", []):
            if p.get("effect") not in known:
                problems.append(f"video {v['id']}: placement uses unknown effect {p.get('effect')}")
        item = dict(v)
        if v.get("preview"):
            item["previewUrl"] = f"{rel(d, SHEET)}/{v['preview']}"
        videos.append(item)
    themes = []
    for d, t in load_records(THEMES, "theme.json"):
        item = dict(t)
        item["effects"] = sorted(set(t.get("effects", [])) |
                                 {e["id"] for e in effects if t["id"] in e.get("themes", [])})
        for eid in t.get("effects", []):
            if eid not in known:
                problems.append(f"theme {t['id']}: unknown effect {eid}")
        themes.append(item)
    theme_ids = {t["id"] for t in themes}
    for e in effects:
        for th in e.get("themes", []):
            if th not in theme_ids:
                problems.append(f"{e['id']}: theme '{th}' has no theme.json")
    used = {}
    for v in videos:
        for p in v.get("placements", []):
            used.setdefault(p["effect"], []).append({"video": v["id"], "from": p.get("from"), "to": p.get("to")})
    for e in effects:
        e["usedIn"] = used.get(e["id"], [])
    owner = settings().get("owner") or ""
    shared = (CATALOGUE / "SHARED.json")
    shared_info = read_json(shared) if shared.exists() else None
    index = {"built": TODAY(), "owner": (shared_info or {}).get("owner") or owner, "shared": shared_info,
             "categories": CATEGORIES, "statuses": STATUSES, "effects": effects,
             "videos": videos, "themes": themes, "problems": problems,
             "counts": {s: sum(1 for e in effects if e["status"] == s) for s in STATUSES}}
    write_json(CATALOGUE / "index.json", index)
    SHEET.mkdir(exist_ok=True)
    (SHEET / "data.js").write_text("// Built by: python3 scripts/vr.py build  (do not edit; edit the JSON files)\n"
                                   "window.DATA = " + json.dumps(index, ensure_ascii=False) + ";\n")
    return index


def summarise_check(cmp):
    if not cmp:
        return {"state": "none", "failed": [], "passed": 0, "total": 0}
    checks = cmp.get("checks", [])
    failed = [{"label": c["label"], "value": c.get("value"), "limit": c.get("limit")} for c in checks if c.get("pass") is False]
    skipped = [c["label"] for c in checks if c.get("pass") is None]
    state = "fail" if failed else ("pass" if checks else "none")
    return {"state": state, "failed": failed, "skipped": skipped, "passed": sum(1 for c in checks if c.get("pass")),
            "total": len(checks), "date": cmp.get("checked"), "watched": cmp.get("watched"),
            "offset": cmp.get("offset")}


# ----------------------------------------------------------------------------------------------- the cross-check

def change_curve(video, fps=30, width=96):
    info = media_info(video)
    h = max(2, int(round(info["height"] * width / info["width"] / 2)) * 2)
    frames = measure.gray_frames(video, fps, width, h)
    return [0.0] + [sum(abs(a - b) for a, b in zip(frames[i - 1], frames[i])) / len(frames[i]) for i in range(1, len(frames))]


def best_offset(a, b, fps=30, max_shift=1.0):
    """Frames s for which ours[i + s] lines up with ref[i] (s > 0: ours happens later). Returns (s, correlation)."""
    best, best_s = -1e9, 0
    m = int(max_shift * fps)
    for s in range(-m, m + 1):
        pairs = [(a[i], b[i + s]) for i in range(len(a)) if 0 <= i + s < len(b)]
        if len(pairs) < 10:
            continue
        ma = sum(p[0] for p in pairs) / len(pairs)
        mb = sum(p[1] for p in pairs) / len(pairs)
        num = sum((x - ma) * (y - mb) for x, y in pairs)
        den = (sum((x - ma) ** 2 for x, _ in pairs) * sum((y - mb) ** 2 for _, y in pairs)) ** 0.5 or 1
        score = num / den
        if score > best:
            best, best_s = score, s
    return best_s, round(best, 3)


def events(curve, fps=30, share=0.35):
    """Frames where movement peaks: the moments an animation hits (lands, pops, cuts)."""
    top = max(curve) if curve else 0
    out = []
    for i in range(1, len(curve) - 1):
        if curve[i] >= share * top and curve[i] >= curve[i - 1] and curve[i] > curve[i + 1]:
            if not out or i - out[-1] > 3:
                out.append(i)
    return out


def norm_text(t):
    return re.sub(r"\s+", " ", re.sub(r"[^\w$%€£₹.,:+\-−]", " ", t.lower())).strip()


def _crop_copy(src, region, out):
    """Copy of a clip cut down to region (fractions x,y,w,h), so measurements see only the overlay's area."""
    x, y, w, h = region
    ffmpeg("-i", src, "-vf", f"crop=trunc(iw*{w}/2)*2:trunc(ih*{h}/2)*2:iw*{x}:ih*{y}", "-c:v", "libx264", "-crf", "12",
           "-c:a", "copy", out)
    return out


def check(effect_key, ref_n=1, mine_n=1, offset=None, text_is_ours=None, fps=30,
          frame_tol=1, pos_tol=0.006, colour_tol=5.0, region=None):
    """Measure ours against the reference and write compare.json. Nothing here watches or listens: it measures.

    region: (x, y, w, h) fractions of the frame. When the effect is an overlay on footage that differs from the
    reference's (another person, another room), measure only the overlay's area; whole-frame numbers would mostly
    measure the footage. Saved in effect.json as check.region and reused next time."""
    d, e = find_effect_dir(effect_key)
    if region is None and (e.get("check") or {}).get("region"):
        region = tuple(e["check"]["region"])
    refs, mine = e.get("references", []), e.get("mine", [])
    if not refs or not mine:
        die(f"{e['id']} needs at least one reference clip and one of yours (add-ref / add-mine) before a check.")
    if ref_n > len(refs) or mine_n > len(mine):
        die(f"{e['id']} has {len(refs)} reference clip(s) and {len(mine)} of yours")
    ref, ours = d / refs[ref_n - 1]["file"], d / mine[mine_n - 1]["file"]
    full_ref, full_ours = ref, ours
    if region:
        rt_dir = d / ".region"
        rt_dir.mkdir(exist_ok=True)
        ref = _crop_copy(ref, region, rt_dir / "ref.mp4")
        ours = _crop_copy(ours, region, rt_dir / "ours.mp4")
        e.setdefault("check", {})["region"] = list(region)
        write_json(d / "effect.json", e)
    ri, oi = media_info(ref), media_info(ours)
    if text_is_ours is None:
        text_is_ours = bool(e.get("textIsOurs", True))
    checks = []
    frame = 1.0 / fps

    rc, oc = change_curve(ref, fps), change_curve(ours, fps)
    if offset is None:
        k, corr = best_offset(rc, oc, fps)
    else:
        k, corr = int(round(offset * fps)), None
    off_s = round(k / fps, 3)

    # 1. length
    dl = oi["duration"] - ri["duration"]
    checks.append({"id": "length", "label": "Length", "pass": abs(dl) <= frame_tol * frame + 0.001,
                   "value": f"{dl * fps:+.0f} frames ({oi['duration']:.2f}s vs {ri['duration']:.2f}s)",
                   "limit": f"±{frame_tol} frame"})

    # 2. timing of the motion hits
    re_, oe = events(rc, fps), events(oc, fps)
    misses, worst = [], 0
    for i in re_:
        j = min(oe, key=lambda x: abs(x - (i + k))) if oe else None
        gap = None if j is None else j - (i + k)
        if gap is None or abs(gap) > frame_tol:
            misses.append({"refFrame": i, "refTime": round(i / fps, 3), "oursFrame": None if j is None else j,
                           "gapFrames": gap})
        if gap is not None:
            worst = max(worst, abs(gap))
    checks.append({"id": "timing", "label": "Timing", "pass": not misses if re_ else None,
                   "value": (f"{len(re_) - len(misses)}/{len(re_)} hits within {frame_tol} frame (worst {worst})"
                             if re_ else "no clear motion hits in the reference"),
                   "limit": f"each hit within ±{frame_tol} frame", "misses": misses, "refHits": re_, "oursHits": oe})

    # 3. position and size of the moving area
    rm = measure.motion(ref, 0, ri["duration"], fps=fps)["summary"]
    om = measure.motion(ours, max(0.0, off_s), oi["duration"], fps=fps)["summary"]
    if rm.get("area") and om.get("area"):
        ra = [rm["area"][0] / ri["width"], rm["area"][1] / ri["height"], rm["area"][2] / ri["width"], rm["area"][3] / ri["height"]]
        oa = [om["area"][0] / oi["width"], om["area"][1] / oi["height"], om["area"][2] / oi["width"], om["area"][3] / oi["height"]]
        diff = max(abs(x - y) for x, y in zip(ra, oa))
        px = diff * 1080
        whole = ra[2] * ra[3] > 0.9 and oa[2] * oa[3] > 0.9
        if whole:
            checks.append({"id": "position", "label": "Position and size", "pass": None,
                           "value": "the whole frame moves; compare positions on the stills", "limit": "-",
                           "ref": ra, "ours": oa})
        else:
          checks.append({"id": "position", "label": "Position and size", "pass": diff <= pos_tol,
                       "value": f"{px:.0f} px off at 1080p (largest edge)", "limit": f"≤ {pos_tol * 1080:.0f} px at 1080p",
                       "ref": ra, "ours": oa, "note": "measured on the area that moves; a judgement call for still frames"})
    else:
        checks.append({"id": "position", "label": "Position and size", "pass": None,
                       "value": "no moving area to measure", "limit": "-"})

    # 4. colour at the settled frame
    tr = rm.get("settlesAt", ri["duration"] * 0.7)
    to = min(oi["duration"] - 0.05, tr + off_s)
    rp, op = measure.frame_palette(ref, min(tr, ri["duration"] - 0.05)), measure.frame_palette(ours, max(0.0, to))
    worst_c, pairs = 0.0, []
    for c in rp[:4]:
        if c["share"] < 0.03:
            continue
        near = min(op, key=lambda o: measure.delta_e(c["hex"], o["hex"])) if op else None
        de = measure.delta_e(c["hex"], near["hex"]) if near else 99
        pairs.append({"ref": c["hex"], "ours": near["hex"] if near else None, "deltaE": de, "share": c["share"]})
        worst_c = max(worst_c, de)
    checks.append({"id": "colour", "label": "Colour", "pass": worst_c <= colour_tol if pairs else None,
                   "value": f"worst ΔE {worst_c:.1f}", "limit": f"ΔE ≤ {colour_tol} (under 2 is invisible)",
                   "pairs": pairs, "at": round(tr, 3)})

    # 5. text
    tmp = d / ".tmp"
    tmp.mkdir(exist_ok=True)
    rt = measure.ocr_at(ref, min(tr, ri["duration"] - 0.05), tmp)
    ot = measure.ocr_at(ours, max(0.0, to), tmp)
    shutil.rmtree(tmp, ignore_errors=True)
    if rt is None:
        checks.append({"id": "text", "label": "Text", "pass": None, "value": "no text reader on this computer",
                       "limit": "exact words"})
    elif text_is_ours:
        checks.append({"id": "text", "label": "Text", "pass": None,
                       "value": "our words by design (layout checked by position)", "limit": "-",
                       "ref": [x["text"] for x in rt], "ours": [x["text"] for x in (ot or [])]})
    else:
        a = norm_text(" ".join(x["text"] for x in rt))
        b = norm_text(" ".join(x["text"] for x in (ot or [])))
        checks.append({"id": "text", "label": "Text", "pass": a == b,
                       "value": "same words" if a == b else "different words", "limit": "exact words",
                       "ref": a, "ours": b})

    # 6. sound hits
    if ri["audio"] and oi["audio"]:
        rh = [h["t"] for h in measure.hits(ref)]
        oh = [h["t"] - off_s for h in measure.hits(ours)]
        bad = []
        for t in rh:
            near = min(oh, key=lambda x: abs(x - t)) if oh else None
            if near is None or abs(near - t) > frame_tol * frame + 0.01:
                bad.append({"refAt": t, "oursAt": None if near is None else round(near, 3)})
        checks.append({"id": "sound", "label": "Sound hits", "pass": not bad if rh else None,
                       "value": f"{len(rh) - len(bad)}/{len(rh)} hits within {frame_tol} frame" if rh else "no hits in the reference",
                       "limit": f"±{frame_tol} frame", "misses": bad})
        lo = measure.loudness(ours)
        checks.append({"id": "loudness", "label": "Loudness (clip)", "pass": None,
                       "value": f"{lo['lufs']:.1f} LUFS" if lo else "silent", "limit": "checked on the whole video"})
    else:
        checks.append({"id": "sound", "label": "Sound hits", "pass": None,
                       "value": "one of the clips has no sound", "limit": "-"})

    # side-by-side for the owner to watch
    sbs = d / "compare.mp4"
    media.side_by_side(full_ref, full_ours, sbs, offset=-off_s)
    if region:
        shutil.rmtree(d / ".region", ignore_errors=True)
        checks.append({"id": "region", "label": "Measured area", "pass": None,
                       "value": "x,y,w,h = " + ",".join(f"{v:g}" for v in region) + " of the frame", "limit": "-"})
    result = {"effect": e["id"], "ref": refs[ref_n - 1]["file"], "mine": mine[mine_n - 1]["file"],
              "offset": off_s, "offsetCorrelation": corr, "region": list(region) if region else None, "fps": fps, "checked": TODAY(), "checks": checks,
              "sideBySide": "compare.mp4", "watched": None,
              "measuredOnly": "Claude measured these numbers; it did not watch or listen. The owner's watch decides Final."}
    write_json(d / "compare.json", result)
    return d, result
