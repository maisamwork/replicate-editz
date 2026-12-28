#!/usr/bin/env python3
"""video-replicate: study any edited video, keep its effects in a named catalogue, apply them by name,
cut smoothly, design the sound, and cross-check ours against the reference.

    python3 scripts/vr.py doctor                      what is installed, what is missing, how to fix it
    python3 scripts/vr.py help                        every command, one line each

Run any command with -h for its options. Times are seconds (12.5) or m:ss (1:02.5); ranges are 0:00-0:03.
"""

import argparse
import json
import platform
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from vrlib import catalogue, edit, export, layers, measure, media, privacy  # noqa: E402
from vrlib.common import (CATALOGUE, CONFIG_FILE, SHEET, SKILL, clock, die, media_info, read_json, save_settings,  # noqa: E402
                          seconds, settings, slugify, span, work_dir, write_json)


def out(data):
    print(json.dumps(data, indent=2, ensure_ascii=False))


def kv(pairs):
    vals = {}
    for p in pairs or []:
        if "=" not in p:
            die(f"--set takes name=value, not {p!r}")
        k, v = p.split("=", 1)
        vals[k.strip()] = v
    return vals


def box(text):
    if not text:
        return None
    parts = [int(float(x)) for x in text.split(",")]
    if len(parts) != 4:
        die("a box is x,y,width,height in the video's pixels")
    return parts


# ----------------------------------------------------------------------------------------------- commands

def cmd_doctor(a):
    rows = []
    def row(name, ok, how, need_for):
        rows.append((("ok     " if ok else "MISSING") if need_for == "required" else ("ok     " if ok else "absent "), name, how, need_for))
    row("python 3.9+", sys.version_info >= (3, 9), "https://www.python.org", "required")
    row("ffmpeg", bool(shutil.which("ffmpeg")), "Mac: brew install ffmpeg | Windows: winget install ffmpeg | Linux: apt install ffmpeg", "required")
    row("ffprobe", bool(shutil.which("ffprobe")), "comes with ffmpeg", "required")
    row("yt-dlp", bool(shutil.which("yt-dlp")), "brew install yt-dlp, or python3 -m pip install -U yt-dlp", "downloading videos")
    row("node + npx", bool(shutil.which("npx")), "https://nodejs.org (LTS)", "rendering HyperFrames templates")
    ocr = measure.ocr_engine()
    row("text reader", ocr is not None, "built into macOS (needs Xcode command line tools: xcode-select --install); "
        "elsewhere: install tesseract", "reading on-screen text exactly")
    row("speech to text", measure.speech_python() is not None, "python3 -m pip install faster-whisper", "word timings for cuts and captions")
    for status, name, how, why in rows:
        print(f"{status}  {name:16s} {'' if status.startswith('ok') else how}  [{why}]")
    if shutil.which("ffmpeg"):
        print(subprocess.run(["ffmpeg", "-version"], capture_output=True).stdout.decode().splitlines()[0])
    s = settings()
    print(f"\nskill folder : {SKILL}")
    print(f"work folder  : {s['work']}   (downloads, studies, projects, renders)")
    print(f"profile      : {s['profile']}   (profiles/{s['profile']}.md)")
    print(f"settings     : {CONFIG_FILE}{'' if CONFIG_FILE.exists() else '  (not created yet: defaults in use)'}")
    print(f"system       : {platform.system()} {platform.machine()}")
    missing = [r for r in rows if r[0].startswith("MISSING")]
    raise SystemExit(1 if missing else 0)


def cmd_config(a):
    s = settings()
    changed = False
    if a.work:
        s["work"] = str(Path(a.work).expanduser().resolve()); changed = True
    if a.profile:
        if not (SKILL / "profiles" / f"{a.profile}.md").exists():
            die(f"no profiles/{a.profile}.md. Copy profiles/example.md to profiles/{a.profile}.md first.")
        s["profile"] = a.profile; changed = True
    if a.add_root:
        roots = list(s.get("templateRoots", []))
        r = str(Path(a.add_root).expanduser().resolve())
        if r not in roots:
            roots.append(r)
        s["templateRoots"] = roots; changed = True
    if a.lufs is not None:
        s["voiceLUFS"] = a.lufs; changed = True
    if a.owner is not None:
        s["owner"] = a.owner.strip(); changed = True
    if a.private:
        s["privateText"] = list(dict.fromkeys(list(s.get("privateText", [])) + [t.strip() for t in a.private if t.strip()]))
        changed = True
    if a.clear_private:
        s["privateText"] = []; changed = True
    if changed:
        save_settings(s)
    out(settings())


def cmd_fetch(a):
    folder, rec = media.fetch(a.url, a.name, a.cookies_from, a.max_height)
    print(f"saved {folder / rec['file']}  ({rec['duration']}s, {rec['width']}x{rec['height']}, {rec['fps']} fps)")
    print(f"next: python3 scripts/vr.py study {folder / rec['file']} --name {folder.name}")


def cmd_adopt(a):
    folder, rec = media.adopt(a.file, a.name)
    print(f"recorded {folder / rec['file']}  ({rec['duration']}s)")


def cmd_study(a):
    video = Path(a.video).expanduser().resolve()
    info = media_info(video)
    name = slugify(a.name or video.parent.name if video.name == "video.mp4" else a.name or video.stem)
    d = work_dir("04_References", "Studies", name)
    print(f"studying {video.name}: {info['duration']}s {info['width']}x{info['height']} {info['fps']} fps")
    shot_list = measure.shots(str(video), a.threshold)
    measure.keyframes(str(video), shot_list, d / "keyframes")
    sheets = measure.contact_sheets(d / "keyframes", d / "sheets", len(shot_list))
    loud = measure.loudness(video) if info["audio"] else None
    hits = measure.hits(video) if info["audio"] else []
    for s in shot_list:
        s["palette"] = [c["hex"] for c in measure.frame_palette(str(video), s["start"] + s["length"] * 0.4)[:3]]
    study = {"video": str(video), "name": name, **info, "pace": measure.pace(shot_list, info["duration"]),
             "loudness": loud, "shots": shot_list, "sheets": sheets, "soundHits": hits}
    if a.ocr:
        engine = measure.ocr_engine()
        if engine is None:
            print("note: no text reader on this computer; read the text off the keyframes instead")
        else:
            for s in shot_list:
                items = measure.ocr_image(d / "keyframes" / s["keyframe"]) or []
                s["text"] = [x["text"] for x in items if x["confidence"] >= 0.3]
    if a.words and info["audio"]:
        w = measure.words(video, a.language)
        if w is None:
            print("note: speech-to-text is not installed (python3 -m pip install faster-whisper)")
        else:
            write_json(d / "words.json", w)
            study["words"] = "words.json"
    write_json(d / "study.json", study)
    lines = ["# Breakdown: " + name, "", f"Source: {video}", "",
             "Fill one row per shot from the contact sheets. Name each effect you see; reuse a catalogue name when it",
             "is the same effect (python3 scripts/vr.py find WORDS). Mark anything read from stills, not measured.", "",
             "| Shot | Time | Length | What it shows | Effect (catalogue name or NEW: name) | Sound | Note |",
             "|---|---|---|---|---|---|---|"]
    for s in shot_list:
        lines.append(f"| {s['n']} | {clock(s['start'])} | {s['length']:.2f}s | | | | {', '.join(s.get('text', []))[:60]} |")
    (d / "breakdown.md").write_text("\n".join(lines) + "\n")
    p = study["pace"]
    print(f"{p['shots']} shots, {p['shotsPerMinute']}/min, median {p['medianShot']}s; "
          f"{len(hits)} sound hits; loudness {loud['lufs'] if loud else '-'} LUFS")
    print(f"wrote {d}/study.json, breakdown.md, keyframes/, sheets/ ({len(sheets)} sheets)")


def cmd_frames(a):
    s, e = seconds(a.start), seconds(a.end)
    d = Path(a.out) if a.out else work_dir("99_Cache", "frames", f"{slugify(Path(a.video).stem)}-{s:.2f}-{e:.2f}")
    idx = media.frame_strip(a.video, s, e, d, a.fps)
    print(f"{idx['frames']} frames at {idx['fps']} fps in {d}/frames; sheets: {', '.join(x['sheet'] for x in idx['sheets'])}")


def cmd_motion(a):
    s, e = seconds(a.start), seconds(a.end)
    res = measure.motion(a.video, s, e, fps=a.fps, box=box(a.box))
    if a.out:
        write_json(a.out, res)
    out(res["summary"] if not a.all else res)


def cmd_colour(a):
    pts = [tuple(int(v) for v in p.split(",")) for p in (a.point or [])]
    res = measure.sample(a.video, seconds(a.at), pts, box(a.box) if a.box else None)
    if not pts and not a.box:
        res["palette"] = measure.frame_palette(a.video, seconds(a.at))
    out(res)


def cmd_ocr(a):
    tmp = work_dir("99_Cache", "tmp")
    items = measure.ocr_at(a.video, seconds(a.at), tmp, box(a.box))
    if items is None:
        die("no text reader here (macOS: xcode-select --install; elsewhere: install tesseract). Read it by eye from a frame.")
    out(items)


def _zones(a):
    privacy.set_zones(getattr(a, "zone", None), getattr(a, "zone_when", None), getattr(a, "keep", None))


def cmd_blur(a):
    _zones(a)
    r = privacy.blur(a.video, a.out, a.find, not a.no_auto, a.every, a.strength,
                     seconds(a.start) if a.start else None, seconds(a.end) if a.end else None)
    if r["boxes"] and not a.no_check:
        c = privacy.check(r["out"], a.find, not a.no_auto, min(0.2, a.every * 2))
        r["check"] = {"pass": c["pass"], "left": c["summary"]}
    out(r)
    if r.get("check") and not r["check"]["pass"]:
        die("private text is still readable in the blurred video (see 'left'): raise --strength or lower --every")


def cmd_privacy_check(a):
    _zones(a)
    r = privacy.check(a.video, a.find, not a.no_auto, a.every,
                      seconds(a.start) if a.start else None, seconds(a.end) if a.end else None)
    if a.out:
        write_json(Path(a.out), r)
    out({k: r[k] for k in ("video", "every", "frames", "looked for", "summary", "pass")})
    if not r["pass"]:
        die("PRIVATE TEXT FOUND: blur it (vr.py blur) and check again before sending")


def cmd_hits(a):
    res = measure.hits(a.file, seconds(a.start) if a.start else None, seconds(a.end) if a.end else None,
                       rise_db=a.rise)
    out(res)


def cmd_words(a):
    w = measure.words(a.file, a.language, a.model)
    if w is None:
        die("speech-to-text is not installed: python3 -m pip install faster-whisper")
    if a.out:
        write_json(a.out, w)
        print(f"{len(w)} words -> {a.out}")
    else:
        out(w)


def cmd_silences(a):
    out(measure.silences(a.file, a.noise, a.min))


def cmd_loud(a):
    if a.fix:
        res = media.normalise(a.file, a.fix, a.target if a.target is not None else settings()["voiceLUFS"])
        print(f"wrote {a.fix}")
    else:
        res = measure.loudness(a.file, seconds(a.start) if a.start else None, seconds(a.end) if a.end else None)
    if res is None:
        die("no sound measured")
    t = a.target if a.target is not None else settings()["voiceLUFS"]
    res["target"] = t
    res["offBy"] = round(res["lufs"] - t, 1)
    out(res)


def cmd_clip(a):
    s, e = span(a.range)
    media.clip(a.video, s, e, a.out, height=a.height, audio=not a.mute)
    print(f"wrote {a.out}")


def cmd_side(a):
    media.side_by_side(a.ref, a.ours, a.out, offset=a.offset, height=a.height)
    print(f"wrote {a.out}  (left: reference, right: ours)")


def cmd_stills(a):
    times = [seconds(t) for t in a.times.split(",")]
    media.compare_stills(a.ref, a.ours, times, a.out, offset=a.offset)
    print(f"wrote {a.out}  (top: reference, bottom: ours)")


def cmd_cut(a):
    spec = read_json(a.list)
    res = media.cut(spec, a.out, fps=a.fps, fade_ms=a.fade, size=a.size, room_tone=a.room_tone)
    print(f"{len(res['segments'])} segments, {res['length']}s, drift {res['drift']:+.3f}s -> {a.out}")
    print(f"segment times: {Path(a.out).with_suffix('.cut.json')}")


def cmd_propose_cut(a):
    res = media.propose_cut(a.video, a.noise, a.min_pause, a.keep, a.lead)
    write_json(a.out, res)
    print(res["note"])
    print(f"wrote {a.out}: read it, adjust, then: python3 scripts/vr.py cut {a.out} --out CUT.mp4")


MUSIC_WARNING = (
    "MUSIC COPYRIGHT: use only music you made, bought a licence for, or that is free to use (CC0 or the platform's own "
    "library). Never the reference video's track, a song from the radio/Spotify or a trending sound ripped from a "
    "reel: YouTube Content ID and Instagram will mute, block or demonetise the video. Sound effects from "
    "assets/sounds are ours (CC0). Placeholder beds: assets/music. Free sources: references/05-sound-design.md.")


def cmd_mix(a):
    if a.music:
        print("\n!! " + MUSIC_WARNING + "\n", file=sys.stderr)
        mine = (SKILL / "assets" / "music").resolve()
        if Path(a.music).resolve().parent != mine and not a.music_ok:
            die("say where this music comes from: add --music-ok once you have checked you may use it "
                "(your own, licensed, or free to use). The placeholder beds in assets/music need no flag.")
    cues = read_json(a.cues)
    cues = cues.get("cues", cues) if isinstance(cues, dict) else cues
    t = a.target if a.target is not None else settings()["voiceLUFS"]
    res = media.mix(a.video, cues, a.out, music=a.music, music_db=a.music_db, target=t)
    out({"file": a.out, "loudness": res})


def cmd_layers(a):
    r = layers.layers(a.video, a.every, seconds(a.start) if a.start else None, seconds(a.end) if a.end else None)
    if a.out:
        write_json(Path(a.out), r)
    for L in r["layers"]:
        print(f"{L['from']:7.2f}-{L['to']:6.2f}  {L['centre'][0]:.2f},{L['centre'][1]:.2f}  {L['text']}")
    print(f"captions: {len(r['captions'])} words" + (f", first at {r['captions'][0]['from']}" if r["captions"] else ""))
    if a.out:
        print(f"wrote {a.out}")


def cmd_footage(a):
    meta = read_json(SKILL / "footage" / "footage.json") if (SKILL / "footage" / "footage.json").exists() else {"clips": []}
    if not a.name:
        out(meta)
        return
    clip = next((c for c in meta["clips"] if c["name"] == a.name), None) or die(
        f"no footage called {a.name!r}: " + ", ".join(c["name"] for c in meta["clips"]))
    src = SKILL / "footage" / clip["file"]
    if not a.out:
        print(src)
        return
    length = float(a.length or clip["seconds"])
    alpha = src.suffix == ".webm"
    args = ["ffmpeg", "-v", "error", "-y"] + (["-c:v", "libvpx-vp9"] if alpha else []) + [
        "-stream_loop", "-1", "-i", str(src), "-t", f"{length:.3f}", "-an"]
    args += (["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "32", "-row-mt", "1"] if alpha else
             ["-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart"])
    subprocess.run(args + [a.out], check=True)
    out({"file": a.out, "from": clip["file"], "seconds": length, "loops": round(length / clip["seconds"], 2)})


def cmd_new(a):
    if a.what == "effect":
        d, e = catalogue.new_effect(a.name, a.category or die("--category is needed"), a.summary or "",
                                    [x.strip() for x in (a.aliases or "").split(",") if x.strip()],
                                    [x.strip() for x in (a.themes or "").split(",") if x.strip()],
                                    [x.strip() for x in (a.tags or "").split(",") if x.strip()],
                                    a.template_kind, a.template_path, a.use_for or "")
        print(f"made {e['id']} {e['name']} in {d}")
        print("next: add a reference clip (add-ref), describe it in effect.json, build its template, add yours (add-mine)")
    elif a.what == "video":
        d, v = catalogue.new_video(a.name, a.title or a.name, a.kind, a.theme, a.url, a.file)
        print(f"made video {v['id']} in {d}")
    elif a.what == "theme":
        d, t = catalogue.new_theme(a.name, a.title or a.name, a.summary or "")
        print(f"made theme {t['id']} in {d}")


def cmd_add(a, which):
    s, e = span(a.range)
    d, item = catalogue.add_clip(a.effect, which, a.video, s, e, a.origin, a.note or "", a.label, a.video_id)
    print(f"added {item['file']} to {d.name}")


def cmd_build(a):
    idx = catalogue.build_index()
    if not a.quiet:
        c = idx["counts"]
        print(f"{len(idx['effects'])} effects ({c['final']} final, {c['change']} change, {c['draft']} draft), "
              f"{len(idx['videos'])} videos, {len(idx['themes'])} themes")
        for p in idx["problems"]:
            print("problem:", p)
        print(f"sheets: {SHEET / 'index.html'}")


def cmd_find(a):
    hits = catalogue.search(" ".join(a.query))
    if not hits:
        print("nothing found. List everything: python3 scripts/vr.py list")
        return
    for score, d, e in hits[: a.limit]:
        al = f"  aka {', '.join(e.get('aliases', [])[:3])}" if e.get("aliases") else ""
        print(f"{e['id']}  {e['name']}{al}  [{e['category']}, {e['status']}]  {e.get('summary', '')[:90]}")


def cmd_list(a):
    for d, e in catalogue.load_effects():
        if a.status and e["status"] != a.status:
            continue
        if a.category and e["category"] != a.category:
            continue
        if a.theme and a.theme not in e.get("themes", []):
            continue
        print(f"{e['id']}  {e['name']:44s} {e['category']:10s} {e['status']:7s} {e['template'].get('kind')}")


def cmd_show(a):
    d, e = catalogue.find_effect_dir(a.effect)
    e = dict(e)
    e["folder"] = str(d)
    if e["template"].get("kind") == "hyperframes":
        t = catalogue.template_dir(d, e, quiet=True)
        e["templateFolder"] = str(t) if t else None
    cmp_path = d / "compare.json"
    e["check"] = catalogue.summarise_check(read_json(cmp_path) if cmp_path.exists() else None)
    out(e)


def cmd_status(a):
    d, e = catalogue.set_status(a.effect, a.status, a.note or "", a.force)
    print(f"{e['id']} {e['name']} is now {e['status']}")
    catalogue.build_index()


def cmd_check(a):
    region = tuple(float(v) for v in a.region.split(",")) if a.region else None
    if region and len(region) != 4:
        die("--region takes x,y,w,h as fractions of the frame, e.g. 0.17,0.63,0.66,0.33")
    d, res = catalogue.check(a.effect, a.ref, a.mine, seconds(a.offset) if a.offset else None,
                             text_is_ours=(None if a.text is None else a.text == "ours"), region=region)
    for c in res["checks"]:
        mark = {True: "PASS", False: "FAIL", None: "----"}[c["pass"]]
        print(f"{mark}  {c['label']:18s} {c['value']}   (limit: {c['limit']})")
    print(f"offset used: ours is {res['offset']:+.3f}s from the reference")
    print(f"side by side: {d / 'compare.mp4'}  (the owner watches this before Final)")
    catalogue.build_index()


def cmd_init(a):
    import shutil
    from vrlib.common import ASSET_DIRS, LAYOUT, LIBRARY_DIRS, OLD_NAMES, work_root
    if a.work:
        s = settings(); s["work"] = str(Path(a.work).expanduser().resolve()); save_settings(s)
    root = work_root(); root.mkdir(parents=True, exist_ok=True)
    moved = []
    for old, new in OLD_NAMES.items():
        o = root / old
        if not o.is_dir():
            continue
        if not a.move_old:
            moved.append(f"{old}/ (left; --move-old moves it to {new}/)"); continue
        dest = root / new
        dest.mkdir(parents=True, exist_ok=True)
        for item in o.iterdir():
            target = dest / item.name
            if old == "projects" and item.is_dir():
                target = dest / item.name / "04_Edit"
                target.mkdir(parents=True, exist_ok=True)
                for f in item.iterdir():
                    if not (target / f.name).exists():
                        shutil.move(str(f), str(target / f.name))
                item.rmdir() if not any(item.iterdir()) else None
                continue
            if not target.exists():
                shutil.move(str(item), str(target))
        if not any(o.iterdir()):
            o.rmdir()
        moved.append(f"{old}/ -> {new}/")
    for sub in LIBRARY_DIRS:
        work_dir(LAYOUT["library"], sub)
    for sub in ASSET_DIRS:
        work_dir(LAYOUT["assets"], sub)
    for key in ("references", "review", "cache"):
        work_dir(LAYOUT[key])
    work_dir(LAYOUT["references"], "Downloads"); work_dir(LAYOUT["references"], "Studies")
    for d in (root / LAYOUT["projects"]).glob("*"):
        if d.is_dir():
            edit.project_dir(d.name)
    base = root / LAYOUT["library"] / "Base"
    for f in (SKILL / "footage").glob("*"):
        if f.suffix in (".mp4", ".webm", ".json") and not (base / f.name).exists():
            shutil.copy2(f, base / f.name)
    for kind, src in (("Music", SKILL / "assets" / "music"), ("SFX", SKILL / "assets" / "sounds")):
        dest = root / LAYOUT["assets"] / kind / "skill-cc0"
        if src.is_dir() and not dest.exists():
            shutil.copytree(src, dest)
    (root / "README.md").write_text(WORK_README)
    print(f"work folder ready: {root}")
    for m in moved:
        print(f"  {m}")


WORK_README = """# Video work folder (made by video-replicate: python3 scripts/vr.py init)

The same layout on every machine. Move the whole folder anywhere, then: python3 scripts/vr.py config --work NEW_PATH

01_Projects/<name>/        one folder per video
    01_Footage/A-Roll, B-Roll, Screen    raw clips (copied in when the project starts)
    02_Audio/Voice, Music, SFX
    03_Graphics/
    04_Edit/               edit.json (effects, sounds, cut) and working files
    05_Previews/           compose output for checking
    06_Exports/            finished files only: <name>_<platform>_<WxH>_v01.mp4 + .json (spec, length, loudness)
02_Footage-Library/        reusable recordings: Base (blurred demo loops), A-Roll, Screen, B-Roll
03_Assets/                 Music, SFX, Graphics, Fonts, LUTs shared by all projects (music: your own or licensed)
04_References/             Downloads (videos to copy from) and Studies (their breakdowns). Never shared.
05_Review/                 side-by-sides and review pages
99_Cache/                  frames, tmp, effect renders: safe to delete

Finished files:  python3 scripts/vr.py export NAME --for reel|shorts|tiktok|feed|square|youtube|youtube-4k [--from FILE]
List them:       python3 scripts/vr.py exports [NAME]
"""


def cmd_export(a):
    f, rep = export.export(a.name, a.platform, a.src, a.fit, a.version)
    out(rep)


def cmd_exports(a):
    out(export.list_exports(a.name))


def cmd_project(a):
    path, proj = edit.load_project(a.name, create_with=a.source, link=a.link, kind=a.kind)
    if a.size:
        proj["size"] = a.size
    if a.cut:
        proj["cut"] = a.cut
    write_json(path, proj)
    print(f"project {proj['name']}: {path}")


def cmd_apply(a):
    path, item, e = edit.apply(a.effect, a.project, span(a.at), kv(a.set), a.source, a.layer, a.note or "")
    print(f"placed {e['id']} {e['name']} at {clock(item['from'])}-{clock(item['to'])} in {path}")
    if e["status"] != "final":
        print(f"note: {e['id']} is '{e['status']}', not Final yet: {e.get('statusNote') or 'not checked against its reference'}")
    print(f"preview it: python3 scripts/vr.py compose {a.project}")


def cmd_sound(a):
    path, item = edit.add_sound(a.project, a.file, seconds(a.at), a.gain, a.kind, not a.from_start)
    print(f"sound {item['kind']} starts at {clock(item['at'])} so its hit lands at {clock(item['at'] + item['hitLead'])} "
          f"({item['gain']} dB) in {path}")


def cmd_preview(a):
    f, e = edit.render_effect(a.effect, kv(a.set), seconds(a.length) if a.length else None, a.out)
    print(f"wrote {f}")


def cmd_compose(a):
    f, res = edit.compose(a.project, a.out, height=a.height, normalise=not a.no_loudness)
    out(res)


def cmd_record(a):
    d, rec = edit.record_video(a.project, a.id, a.title, a.kind, a.theme)
    catalogue.build_index()
    print(f"recorded {rec['id']} ({len(rec['placements'])} effects) in {d}")


def cmd_sheet(a):
    catalogue.build_index()
    page = SHEET / "index.html"
    vid = a.video or (a.id if a.page == "video" else None)
    th = a.theme or (a.id if a.page == "theme" else None)
    parts = []
    if vid:
        parts.append(f"video={vid}")
        if a.at:
            parts.append(f"t={seconds(a.at):g}")
    if a.effect:
        parts.append(f"effect={catalogue.find_effect_dir(a.effect)[1]['id']}")
    if th:
        parts.append(f"theme={th}")
    url = page.as_uri() + (("#" + "&".join(parts)) if parts else "")
    print(url)
    if a.open:
        if sys.platform == "darwin":
            subprocess.run(["open", url])
        elif shutil.which("xdg-open"):
            subprocess.run(["xdg-open", url])
        elif sys.platform.startswith("win"):
            subprocess.run(["cmd", "/c", "start", "", url])


def cmd_pack(a):
    from vrlib import pack
    out(pack.pack(a.out, a.with_references, a.profile, not a.no_templates, keep_audio=a.keep_audio))


def cmd_help(a):
    print(__doc__)
    for name, p in sorted(SUB.items()):
        print(f"  {name:14s} {p.description or ''}")


# ----------------------------------------------------------------------------------------------- parser

SUB = {}


def main():
    ap = argparse.ArgumentParser(prog="vr.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd")

    def sub(name, fn, desc):
        p = sp.add_parser(name, description=desc, help=desc)
        p.set_defaults(fn=fn)
        SUB[name] = p
        return p

    sub("help", cmd_help, "every command, one line each")
    sub("doctor", cmd_doctor, "check the tools this skill uses and say how to install what is missing")
    p = sub("config", cmd_config, "show or change settings (work folder, profile, template folders, loudness)")
    p.add_argument("--work"); p.add_argument("--profile"); p.add_argument("--add-root"); p.add_argument("--lufs", type=float)
    p.add_argument("--owner", help="your name: shared copies credit your clips to it")
    p.add_argument("--private", action="append", help="text that must never show (your email, phone): blur and "
                   "privacy-check always look for it. Kept only in your own settings, never shared. Repeat.")
    p.add_argument("--clear-private", action="store_true")

    p = sub("fetch", cmd_fetch, "download a public video (yt-dlp) with its info and subtitles")
    p.add_argument("url"); p.add_argument("--name"); p.add_argument("--max-height", type=int, default=1080)
    p.add_argument("--cookies-from", help="chrome|safari|firefox: the owner's own sign-in; only with their OK")
    p = sub("adopt", cmd_adopt, "use a video file the owner already has")
    p.add_argument("file"); p.add_argument("--name")

    p = sub("study", cmd_study, "break a video down: shots, keyframes, contact sheets, pace, colour, sound hits")
    p.add_argument("video"); p.add_argument("--name"); p.add_argument("--threshold", type=float, default=0.3)
    p.add_argument("--ocr", action="store_true", help="read on-screen text in every keyframe")
    p.add_argument("--words", action="store_true", help="word timings (needs faster-whisper)")
    p.add_argument("--language")
    p = sub("frames", cmd_frames, "every frame of a range, with numbered contact sheets")
    p.add_argument("video"); p.add_argument("start"); p.add_argument("end"); p.add_argument("--fps", type=float)
    p.add_argument("--out")
    p = sub("motion", cmd_motion, "per-frame movement: when it starts, peaks and settles, and where")
    p.add_argument("video"); p.add_argument("start"); p.add_argument("end"); p.add_argument("--fps", type=float)
    p.add_argument("--box", help="x,y,w,h: only this area"); p.add_argument("--out"); p.add_argument("--all", action="store_true")
    p = sub("colour", cmd_colour, "exact colours at a time: points, a box's palette, or the frame's palette")
    p.add_argument("video"); p.add_argument("at"); p.add_argument("--point", action="append", help="x,y (repeat)")
    p.add_argument("--box")
    p = sub("ocr", cmd_ocr, "read the on-screen text at a time (exact words and where they are)")
    p.add_argument("video"); p.add_argument("at"); p.add_argument("--box")
    p = sub("blur", cmd_blur, "blur private text (email, phone, names you list) with boxes that follow it, then re-check")
    p.add_argument("video"); p.add_argument("out"); p.add_argument("--find", action="append", help="text to hide (repeat)")
    p.add_argument("--no-auto", action="store_true", help="do not look for emails and phone numbers by pattern")
    p.add_argument("--every", type=float, default=0.1, help="seconds between reads (smaller follows scrolling better)")
    p.add_argument("--strength", type=int, default=14); p.add_argument("--start"); p.add_argument("--end")
    p.add_argument("--no-check", action="store_true")
    p.add_argument("--zone", action="append", help="x,y,w,h as fractions of the frame: blur EVERY text line in it "
                   "(chat-history sidebars) except menu labels. Repeat. e.g. 0,0,0.17,1")
    p.add_argument("--zone-when", action="append", help="the zone counts only in frames showing this word (e.g. Recents)")
    p.add_argument("--keep", action="append", help="a label inside the zone to leave readable (repeat)")
    p = sub("privacy-check", cmd_privacy_check, "read a FINISHED video every 0.2 s and report any private text left")
    p.add_argument("video"); p.add_argument("--find", action="append"); p.add_argument("--no-auto", action="store_true")
    p.add_argument("--every", type=float, default=0.2); p.add_argument("--start"); p.add_argument("--end")
    p.add_argument("--out", help="save the full report (JSON)")
    p.add_argument("--zone", action="append", help="x,y,w,h as fractions of the frame: blur EVERY text line in it "
                   "(chat-history sidebars) except menu labels. Repeat. e.g. 0,0,0.17,1")
    p.add_argument("--zone-when", action="append", help="the zone counts only in frames showing this word (e.g. Recents)")
    p.add_argument("--keep", action="append", help="a label inside the zone to leave readable (repeat)")
    p = sub("hits", cmd_hits, "sound hits: times where an effect or a word starts")
    p.add_argument("file"); p.add_argument("--start"); p.add_argument("--end"); p.add_argument("--rise", type=float, default=9.0)
    p = sub("words", cmd_words, "word timings from speech (faster-whisper)")
    p.add_argument("file"); p.add_argument("--language"); p.add_argument("--model", default="small"); p.add_argument("--out")
    p = sub("silences", cmd_silences, "pauses in the sound")
    p.add_argument("file"); p.add_argument("--noise", type=float, default=-35); p.add_argument("--min", type=float, default=0.35)
    p = sub("loud", cmd_loud, "measure loudness; with --fix OUT, normalise to the target")
    p.add_argument("file"); p.add_argument("--start"); p.add_argument("--end"); p.add_argument("--target", type=float)
    p.add_argument("--fix", metavar="OUT")

    p = sub("clip", cmd_clip, "a small frame-exact clip of a range")
    p.add_argument("video"); p.add_argument("range"); p.add_argument("out"); p.add_argument("--height", type=int, default=480)
    p.add_argument("--mute", action="store_true")
    p = sub("side", cmd_side, "reference and ours side by side, in sync")
    p.add_argument("ref"); p.add_argument("ours"); p.add_argument("out"); p.add_argument("--offset", type=float, default=0.0)
    p.add_argument("--height", type=int, default=480)
    p = sub("stills", cmd_stills, "reference over ours at chosen times, one image")
    p.add_argument("ref"); p.add_argument("ours"); p.add_argument("times"); p.add_argument("out")
    p.add_argument("--offset", type=float, default=0.0)
    p = sub("cut", cmd_cut, "smooth, frame-exact cut from a cut list (fades at every edge, optional punch-ins)")
    p.add_argument("list"); p.add_argument("--out", required=True); p.add_argument("--fps", type=float)
    p.add_argument("--fade", type=int, default=15, help="ms of sound fade at each edge (10-20)")
    p.add_argument("--size"); p.add_argument("--room-tone")
    p = sub("propose-cut", cmd_propose_cut, "a cut list that takes out pauses but keeps word endings")
    p.add_argument("video"); p.add_argument("--out", required=True); p.add_argument("--noise", type=float, default=-35)
    p.add_argument("--min-pause", type=float, default=0.45); p.add_argument("--keep", type=float, default=0.12)
    p.add_argument("--lead", type=float, default=0.06)
    p = sub("layers", cmd_layers, "overlay timeline: when each on-screen text appears, where, when it leaves; "
            "captions apart (for one-take reels where shots say little)")
    p.add_argument("video"); p.add_argument("--every", type=float, default=0.1); p.add_argument("--start")
    p.add_argument("--end"); p.add_argument("--out")
    p = sub("footage", cmd_footage, "base clips of the owner (facecam, cut-out, screen): blurred, silent, loopable; "
            "no name lists them, NAME --length S --out F loops one")
    p.add_argument("name", nargs="?"); p.add_argument("--length"); p.add_argument("--out")
    p = sub("mix", cmd_mix, "lay sound effects (and a music bed) on a video, then set the loudness")
    p.add_argument("video"); p.add_argument("cues"); p.add_argument("--out", required=True); p.add_argument("--music")
    p.add_argument("--music-db", type=float, default=-26.0); p.add_argument("--target", type=float)
    p.add_argument("--music-ok", action="store_true", help="I checked I may use this music (own, licensed or free)")

    p = sub("new", cmd_new, "new catalogue record: effect, video or theme")
    p.add_argument("what", choices=["effect", "video", "theme"]); p.add_argument("name")
    p.add_argument("--category", choices=catalogue.CATEGORIES); p.add_argument("--summary"); p.add_argument("--aliases")
    p.add_argument("--themes"); p.add_argument("--tags"); p.add_argument("--use-for")
    p.add_argument("--template-kind", default="none", choices=catalogue.TEMPLATE_KINDS); p.add_argument("--template-path")
    p.add_argument("--title"); p.add_argument("--kind", default="reference", choices=["mine", "reference"])
    p.add_argument("--theme"); p.add_argument("--url"); p.add_argument("--file")
    for name, which in (("add-ref", "references"), ("add-mine", "mine")):
        p = sub(name, lambda a, w=which: cmd_add(a, w),
                "add a clip of " + ("the reference" if which == "references" else "your version") + " to an effect")
        p.add_argument("effect"); p.add_argument("video"); p.add_argument("range")
        p.add_argument("--origin", help="where it is from: a URL, or 'video-id 1:23'"); p.add_argument("--note")
        p.add_argument("--label"); p.add_argument("--video-id", help="catalogue video this clip comes from")
    p = sub("build", cmd_build, "check every record and rebuild index.json and the sheets' data.js")
    p.add_argument("--quiet", action="store_true")
    p = sub("find", cmd_find, "find effects by name, other name or words")
    p.add_argument("query", nargs="+"); p.add_argument("--limit", type=int, default=10)
    p = sub("list", cmd_list, "list effects (filter by status, category, theme)")
    p.add_argument("--status"); p.add_argument("--category"); p.add_argument("--theme")
    p = sub("show", cmd_show, "everything about one effect")
    p.add_argument("effect")
    p = sub("status", cmd_status, "mark an effect final, change or draft (final needs a passing check)")
    p.add_argument("effect"); p.add_argument("status", choices=catalogue.STATUSES); p.add_argument("--note")
    p.add_argument("--force", action="store_true")
    p = sub("check", cmd_check, "measure ours against the reference: length, timing, position, colour, text, sound")
    p.add_argument("effect"); p.add_argument("--ref", type=int, default=1); p.add_argument("--mine", type=int, default=1)
    p.add_argument("--offset", help="ours minus reference, if the automatic line-up is wrong")
    p.add_argument("--text", choices=["ours", "exact"], help="ours: our own words by design; exact: must match")
    p.add_argument("--region", help="x,y,w,h fractions: measure only this area (overlays on different footage)")

    p = sub("project", cmd_project, "start or update an edit project on a piece of footage")
    p.add_argument("name"); p.add_argument("--source"); p.add_argument("--size"); p.add_argument("--cut")
    p.add_argument("--link", action="store_true", help="link the footage instead of copying it into 01_Footage")
    p.add_argument("--kind", default="A-Roll", choices=["A-Roll", "B-Roll", "Screen"])
    p = sub("init", cmd_init, "make the work folder's standard layout (projects, footage, assets, references, exports)")
    p.add_argument("--work", help="put the work folder here (remembered)")
    p.add_argument("--move-old", action="store_true", help="move folders from the old flat layout into the new one")
    p = sub("export", cmd_export, "finished file in a platform's spec, named and versioned, into the project's 06_Exports")
    p.add_argument("name"); p.add_argument("--for", dest="platform", required=True, choices=list(export.SPECS))
    p.add_argument("--from", dest="src", help="a finished render (e.g. a HyperFrames template render); default: compose")
    p.add_argument("--fit", default="auto", choices=list(export.FIT), help="other shape: crop, black bars, or blurred fill")
    p.add_argument("--version", type=int, help="overwrite this version number instead of making the next one")
    p = sub("exports", cmd_exports, "list finished files (all projects, or one)")
    p.add_argument("name", nargs="?")
    p = sub("apply", cmd_apply, "put an effect, by name, on a project at a time range with its settings")
    p.add_argument("effect"); p.add_argument("--project", required=True); p.add_argument("--at", required=True)
    p.add_argument("--set", action="append", help="setting=value (repeat)"); p.add_argument("--source")
    p.add_argument("--layer"); p.add_argument("--note")
    p = sub("sound", cmd_sound, "put a sound effect on a project at a time (gain in dB)")
    p.add_argument("project"); p.add_argument("file"); p.add_argument("--at", required=True)
    p.add_argument("--gain", type=float, default=-14.0); p.add_argument("--kind")
    p.add_argument("--from-start", action="store_true", help="place the file's first sample at --at, not its hit")
    p = sub("preview", cmd_preview, "render one effect on its own with its settings")
    p.add_argument("effect"); p.add_argument("--set", action="append"); p.add_argument("--length"); p.add_argument("--out")
    p = sub("compose", cmd_compose, "render a project preview: cut, effects, sounds, loudness")
    p.add_argument("project"); p.add_argument("--out"); p.add_argument("--height", type=int)
    p.add_argument("--no-loudness", action="store_true")
    p = sub("record", cmd_record, "save a finished project into the catalogue as a video (for the video sheet)")
    p.add_argument("project"); p.add_argument("--id"); p.add_argument("--title"); p.add_argument("--kind", default="mine")
    p.add_argument("--theme")
    p = sub("sheet", cmd_sheet, "rebuild and print (or --open) the sheet, optionally at a video/time, effect or theme")
    p.add_argument("page", nargs="?", default="common", choices=["common", "video", "theme"]); p.add_argument("--id")
    p.add_argument("--video", help="open with this video or reel picked"); p.add_argument("--at", help="and at this time")
    p.add_argument("--effect", help="open with this effect shown (id or name)"); p.add_argument("--theme")
    p.add_argument("--open", action="store_true")
    p = sub("pack", cmd_pack, "zip the skill to share: no one else's footage, no private profile unless asked")
    p.add_argument("--out", default=str(Path.home() / "Desktop" / "video-replicate.zip"))
    p.add_argument("--with-references", action="store_true"); p.add_argument("--profile")
    p.add_argument("--no-templates", action="store_true")
    p.add_argument("--keep-audio", action="store_true", help="keep the sound in your clips (default: shared without sound)")

    a = ap.parse_args()
    if not getattr(a, "fn", None):
        cmd_help(a)
        return
    a.fn(a)


if __name__ == "__main__":
    main()
