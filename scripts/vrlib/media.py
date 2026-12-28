"""Getting and shaping media: download, clip, frame strips, side-by-side, smooth cuts, loudness, sound mix."""

import json
import shutil
import subprocess
import tempfile
from datetime import date
from pathlib import Path

from .common import die, ffmpeg, frames_of, media_info, need, run, slugify, warn, work_dir, write_json
from . import measure

# ----------------------------------------------------------------------------------------------- download

def fetch(url, name=None, cookies_from=None, max_height=1080):
    """Download a public video with yt-dlp into WORK/sources/NAME/ with its page info and subtitles.

    No copy protection is broken here. If a site refuses, the answer is the owner's own copy, a screen
    recording the owner makes, or (with the owner's OK) the owner's own browser sign-in via --cookies-from."""
    if not shutil.which("yt-dlp"):
        die("yt-dlp is not installed. Mac: brew install yt-dlp. Any system: python3 -m pip install -U yt-dlp")
    probe_cmd = ["yt-dlp", "--dump-single-json", "--no-playlist", url]
    if cookies_from:
        probe_cmd[1:1] = ["--cookies-from-browser", cookies_from]
    res = subprocess.run(probe_cmd, capture_output=True)
    if res.returncode != 0:
        err = res.stderr.decode(errors="replace")[-1200:]
        hint = explain_fetch_error(err)
        die(f"yt-dlp could not read {url}\n{err}\n{hint}")
    meta = json.loads(res.stdout.decode())
    slug = slugify(name or meta.get("title") or meta.get("id"))[:60]
    out = work_dir("04_References", "Downloads", slug)
    fmt = f"bv*[height<={max_height}][ext=mp4]+ba[ext=m4a]/b[height<={max_height}][ext=mp4]/bv*[height<={max_height}]+ba/b"
    cmd = ["yt-dlp", "--no-playlist", "-f", fmt, "--merge-output-format", "mp4",
           "--write-subs", "--write-auto-subs", "--sub-langs", "en.*,hi.*,orig", "--convert-subs", "srt",
           "--ignore-errors", "-o", str(out / "video.%(ext)s"), url]
    if cookies_from:
        cmd[1:1] = ["--cookies-from-browser", cookies_from]
    res = subprocess.run(cmd, capture_output=True)
    video = out / "video.mp4"
    if not video.exists():
        err = res.stderr.decode(errors="replace")[-1200:]
        die(f"download failed\n{err}\n{explain_fetch_error(err)}")
    info = media_info(video)
    record = {
        "url": url, "title": meta.get("title"), "channel": meta.get("channel") or meta.get("uploader"),
        "uploaded": meta.get("upload_date"), "id": meta.get("id"), "site": meta.get("extractor_key"),
        "license": meta.get("license"), "downloaded": date.today().isoformat(), "file": "video.mp4",
        "subtitles": sorted(p.name for p in out.glob("video.*.srt")), **info,
        "rights": "reference for study only: never put its pixels or sound in an output",
    }
    write_json(out / "source.json", record)
    return out, record


def explain_fetch_error(err):
    e = err.lower()
    if "403" in e or "forbidden" in e or "nsig" in e or "signature" in e:
        return ("Try first: update yt-dlp (brew upgrade yt-dlp, or python3 -m pip install -U yt-dlp). Sites change "
                "often and an old yt-dlp is the usual cause.")
    if "sign in" in e or "login" in e or "private" in e or "age" in e or "cookies" in e:
        return ("The site wants a signed-in viewer. Ask the owner before using their browser sign-in "
                "(--cookies-from chrome|safari|firefox), or ask them to save the video themselves.")
    if "unsupported url" in e:
        return "yt-dlp does not know this site. Ask the owner for the file, or a screen recording of it."
    if "drm" in e:
        return "This video is DRM protected. It cannot be downloaded; ask the owner for their own copy."
    return "Ask the owner for the file itself (Downloads folder, AirDrop, a screen recording)."


def adopt(path, name=None):
    """Use a file the owner already has: record it in WORK/sources/NAME/ (linked, not copied)."""
    src = Path(path).expanduser().resolve()
    if not src.exists():
        die(f"file not found: {src}")
    slug = slugify(name or src.stem)[:60]
    out = work_dir("04_References", "Downloads", slug)
    link = out / ("video" + src.suffix.lower())
    if not link.exists():
        try:
            link.symlink_to(src)
        except OSError:
            shutil.copy2(src, link)
    record = {"url": None, "title": src.stem, "file": link.name, "original": str(src),
              "added": date.today().isoformat(), **media_info(src)}
    write_json(out / "source.json", record)
    return out, record


# ----------------------------------------------------------------------------------------------- clips and frames

def clip(video, start, end, out, height=480, audio=True, fps=None):
    """A small, frame-exact copy of start..end (re-encoded, so it starts on the exact frame)."""
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    vf = f"scale=-2:{height}:flags=lanczos"
    if fps:
        vf += f",fps={fps}"
    args = ["-ss", f"{start:.4f}", "-i", video, "-t", f"{end - start:.4f}", "-map", "0:v:0"]
    if audio:
        args += ["-map", "0:a:0?", "-c:a", "aac", "-b:a", "128k"]
    else:
        args += ["-an"]
    args += ["-vf", vf, "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p",
             "-movflags", "+faststart", out]
    ffmpeg(*args)
    return out


def poster(video, t, out, height=360):
    ffmpeg("-ss", f"{t:.4f}", "-i", video, "-frames:v", "1", "-vf", f"scale=-2:{height}", "-q:v", "4", out)
    return out


def frame_strip(video, start, end, out_dir, fps=None):
    """Every frame of start..end as numbered jpgs plus contact sheets: for reading motion frame by frame."""
    info = media_info(video)
    fps = fps or info["fps"] or 30
    out_dir = Path(out_dir)
    frames = out_dir / "frames"
    if frames.exists():
        shutil.rmtree(frames)
    frames.mkdir(parents=True)
    ffmpeg("-ss", f"{start:.4f}", "-i", video, "-t", f"{end - start:.4f}", "-vf", f"fps={fps},scale=-2:360",
           "-q:v", "4", frames / "%04d.jpg")
    count = len(list(frames.glob("*.jpg")))
    sheets = measure.contact_sheets(frames, out_dir, count, cols=6, rows=4, label="frame")
    index = {"video": str(video), "from": start, "to": end, "fps": fps, "frames": count,
             "frameTime": "frame k is at from + (k - 1) / fps", "sheets": sheets}
    write_json(out_dir / "frames.json", index)
    return index


def side_by_side(ref, ours, out, offset=0.0, length=None, height=480, labels=True):
    """Reference on the left, ours on the right, same height, in sync. offset = reference time minus ours."""
    ri, oi = media_info(ref), media_info(ours)
    length = length or min(ri["duration"] - max(offset, 0), oi["duration"] - max(-offset, 0))
    pre = []
    if offset >= 0:
        pre = [["-ss", f"{offset:.4f}", "-i", ref], ["-i", ours]]
    else:
        pre = [["-i", ref], ["-ss", f"{-offset:.4f}", "-i", ours]]
    vf = (f"[0:v]scale=-2:{height},setsar=1,fps=30[a];[1:v]scale=-2:{height},setsar=1,fps=30[b];"
          f"[a][b]hstack=inputs=2:shortest=1[v]")
    args = []
    for p in pre:
        args += p
    args += ["-t", f"{length:.4f}", "-filter_complex", vf, "-map", "[v]", "-an",
             "-c:v", "libx264", "-crf", "23", "-pix_fmt", "yuv420p", out]
    ffmpeg(*args)
    return out


def compare_stills(ref, ours, times, out, offset=0.0, height=270):
    """One image: for each time, the reference frame on top and ours underneath (cells keep the reference's shape)."""
    info = media_info(ref)
    portrait = info["height"] > info["width"]
    cw, ch = (int(height * 1.2) // 2 * 2, int(height * 1.2 * 16 / 9) // 2 * 2) if portrait else \
        (int(height * 16 / 9) // 2 * 2, height)
    cell = f"scale={cw}:{ch}:force_original_aspect_ratio=decrease,pad={cw}:{ch}:(ow-iw)/2:(oh-ih)/2:color=black"
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        cols = []
        for i, t in enumerate(times):
            a, b = tmp / f"a{i}.png", tmp / f"b{i}.png"
            ffmpeg("-ss", f"{max(0.0, t + offset):.4f}", "-i", ref, "-frames:v", "1", "-vf", cell, a)
            ffmpeg("-ss", f"{max(0.0, t):.4f}", "-i", ours, "-frames:v", "1", "-vf", cell, b)
            c = tmp / f"c{i}.png"
            ffmpeg("-i", a, "-i", b, "-filter_complex", "[0:v][1:v]vstack=inputs=2", c)
            cols.append(c)
        inputs = []
        for c in cols:
            inputs += ["-i", c]
        if len(cols) == 1:
            shutil.copy(cols[0], out)
        else:
            ffmpeg(*inputs, "-filter_complex", "".join(f"[{i}:v]" for i in range(len(cols))) +
                   f"hstack=inputs={len(cols)}", out)
    return out


# ----------------------------------------------------------------------------------------------- smooth cut

def cut(spec, out, fps=None, fade_ms=15, size=None, room_tone=None):
    """Join named pieces of one or more sources, each exact to the frame, with a short sound fade at every edge.

    spec: {"source": FILE, "fps": 30, "size": "1080x1920",
           "segments": [{"name": "hook", "in": 1.20, "out": 4.85, "source": OPTIONAL_OTHER_FILE,
                         "zoom": 1.0}]}
    A segment's own "zoom" (1.0-1.4) punches in to hide a jump cut between two takes of the same shot.
    Returns the plan: where each segment starts and ends in the new file (for placing effects and sounds)."""
    segs = spec.get("segments") or die("the cut list has no segments")
    first = Path(spec.get("source") or segs[0].get("source") or die("no source in the cut list")).expanduser()
    info = media_info(first)
    fps = float(fps or spec.get("fps") or info["fps"] or 30)
    if size or spec.get("size"):
        W, H = (int(v) for v in str(size or spec["size"]).lower().split("x"))
    else:
        W, H = info["width"], info["height"]
    fade = fade_ms / 1000.0
    plan, cursor = [], 0.0
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        parts = []
        for i, s in enumerate(segs):
            src = Path(s.get("source") or first).expanduser()
            a, b = float(s["in"]), float(s["out"])
            si = media_info(src)
            if not (0 <= a < b <= si["duration"] + 0.01):
                die(f"segment {i + 1} ({s.get('name', '')}): {a}-{b} is outside {src.name} ({si['duration']}s)")
            n = frames_of(b - a, fps)
            if n < 1:
                die(f"segment {i + 1} is shorter than one frame")
            length = n / fps
            z = float(s.get("zoom", 1.0))
            vf = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}"
            if z != 1.0:
                vf = (f"scale={int(W * z) // 2 * 2}:{int(H * z) // 2 * 2}:force_original_aspect_ratio=increase,"
                      f"crop={W}:{H}")
            vf += f",setsar=1,fps={fps}"
            af = (f"aresample=48000,afade=t=in:d={fade:.3f},"
                  f"afade=t=out:st={max(0.0, length - fade):.4f}:d={fade:.3f}")
            part = tmp / f"p{i:03d}.mp4"
            has_audio = si["audio"]
            args = ["-ss", f"{a:.4f}", "-i", src]
            if not has_audio:
                args += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
            args += ["-t", f"{length:.4f}", "-map", "0:v:0", "-map", "0:a:0" if has_audio else "1:a:0",
                     "-vf", vf, "-af", af, "-c:v", "libx264", "-preset", "medium", "-crf", "17",
                     "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", part]
            ffmpeg(*args)
            parts.append(part)
            plan.append({"n": i + 1, "name": s.get("name", f"seg{i + 1}"), "source": str(src), "in": a,
                         "length": round(length, 4), "start": round(cursor, 4), "end": round(cursor + length, 4),
                         "zoom": z})
            cursor += length
        listing = tmp / "list.txt"
        listing.write_text("".join(f"file '{p}'\n" for p in parts))
        out = Path(out)
        out.parent.mkdir(parents=True, exist_ok=True)
        joined = tmp / "joined.mp4"
        ffmpeg("-f", "concat", "-safe", "0", "-i", listing, "-c", "copy", joined)
        if room_tone:
            ffmpeg("-i", joined, "-stream_loop", "-1", "-i", room_tone, "-filter_complex",
                   "[1:a]volume=0.25[r];[0:a][r]amix=inputs=2:duration=first:normalize=0[a]",
                   "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", out)
        else:
            shutil.copy(joined, out)
    got = media_info(out)["duration"]
    result = {"file": str(out), "fps": fps, "size": f"{W}x{H}", "length": round(cursor, 4),
              "measured": got, "drift": round(got - cursor, 4), "fadeMs": fade_ms, "segments": plan}
    write_json(Path(out).with_suffix(".cut.json"), result)
    return result


def propose_cut(video, noise_db=-35, min_pause=0.45, keep_pad=0.12, lead_pad=0.06):
    """A cut list that takes out pauses but keeps the tail of the last word (keep_pad) and the breath in."""
    info = media_info(video)
    quiet = measure.silences(video, noise_db, min_pause)
    segs, t = [], 0.0
    for q in quiet:
        a = q["from"] + keep_pad
        if a - t > 0.25:
            segs.append({"name": f"take {len(segs) + 1}", "in": round(t, 3), "out": round(a, 3)})
        t = max(t, q["to"] - lead_pad)
    if info["duration"] - t > 0.25:
        segs.append({"name": f"take {len(segs) + 1}", "in": round(t, 3), "out": round(info["duration"], 3)})
    removed = info["duration"] - sum(s["out"] - s["in"] for s in segs)
    return {"source": str(video), "fps": info["fps"], "segments": segs,
            "note": f"{len(quiet)} pauses over {min_pause}s found; {removed:.1f}s would come out. "
                    "Read it before cutting: a pause can be a deliberate beat."}


# ----------------------------------------------------------------------------------------------- loudness and mix

def normalise(src, out, target=-14.5, peak=-1.0):
    """Two-pass loudness normalisation to the target (LUFS) with a true-peak ceiling. Video stream copied."""
    first = run(["ffmpeg", "-hide_banner", "-nostats", "-i", src, "-vn", "-af",
                 f"loudnorm=I={target}:TP={peak}:LRA=11:print_format=json", "-f", "null", "-"])
    text = first.stderr.decode(errors="replace")
    blob = text[text.rfind("{"):text.rfind("}") + 1]
    m = json.loads(blob)
    if str(m.get("input_i", "")).startswith("-inf"):       # silent: nothing to level, keep the file as it is
        warn("silent sound track: loudness left as is")
        ffmpeg("-i", src, "-c", "copy", out)
        return None
    af = (f"loudnorm=I={target}:TP={peak}:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
          f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    has_video = media_info(src)["width"] is not None
    args = ["-i", src, "-af", af, "-ar", "48000"]
    args += (["-c:v", "copy"] if has_video else []) + ["-c:a", "aac", "-b:a", "192k", out]
    ffmpeg(*args)
    return measure.loudness(out)


def mix(video, cues, out, music=None, music_db=-26.0, duck_db=8.0, target=None):
    """Lay sound effects (and an optional music bed ducked under the voice) on a video.

    cues: [{"file": PATH, "at": SECONDS, "gain": DB, "fadeOut": SECONDS(optional)}]"""
    inputs = ["-i", video]
    chains, labels = [], []
    for i, c in enumerate(cues):
        f = Path(c["file"]).expanduser()
        if not f.exists():
            die(f"sound not found: {f}")
        inputs += ["-i", f]
        d = int(round(float(c["at"]) * 1000))
        chain = f"[{i + 1}:a]aresample=48000,volume={float(c.get('gain', -12))}dB"
        if c.get("fadeOut"):
            chain += f",afade=t=out:st={max(0, float(c.get('length', 1)) - float(c['fadeOut'])):.3f}:d={float(c['fadeOut']):.3f}"
        chain += f",adelay={d}|{d}[s{i}]"
        chains.append(chain)
        labels.append(f"[s{i}]")
    graph = "[0:a]aresample=48000[voice];"
    if music:
        inputs += ["-stream_loop", "-1", "-i", music]
        m = len(cues) + 1
        graph += (f"[{m}:a]aresample=48000,volume={music_db}dB[bed];[voice]asplit=2[v1][v2];"
                  f"[bed][v2]sidechaincompress=threshold=0.03:ratio={duck_db}:attack=20:release=300[ducked];")
        voice = "[v1]"
        labels.append("[ducked]")
    else:
        voice = "[voice]"
    graph += ";".join(chains) + (";" if chains else "")
    graph += f"{voice}{''.join(labels)}amix=inputs={1 + len(labels)}:duration=first:normalize=0[mix]"
    tmp_out = Path(out) if target is None else Path(out).with_suffix(".premix.mp4")
    ffmpeg(*inputs, "-filter_complex", graph, "-map", "0:v", "-map", "[mix]", "-c:v", "copy",
           "-c:a", "aac", "-b:a", "192k", tmp_out)
    if target is not None:
        result = normalise(tmp_out, out, target)
        tmp_out.unlink()
        return result
    return measure.loudness(out)
