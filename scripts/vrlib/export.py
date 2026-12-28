"""Finished files: one fixed delivery spec per platform, a standard name, always in the project's 06_Exports/.

    <project>_<platform>_<WxH>_v<NN>.mp4  (+ .json with the spec and what was measured)

H.264 High, 4:2:0, constant frame rate, AAC 48 kHz stereo, moov at the front (fast start), loudness at the
configured target (-14.5 LUFS by default, true peak -1 dB). These are the formats Instagram, YouTube and TikTok
accept without re-encoding problems."""
import datetime
import json
import re
from pathlib import Path

from . import edit, measure, media
from .common import die, ffmpeg, media_info, project_dir, settings, slugify, warn, write_json

SPECS = {
    "reel":       {"label": "Instagram Reels",     "size": (1080, 1920), "crf": 18, "maxLen": 180},
    "shorts":     {"label": "YouTube Shorts",      "size": (1080, 1920), "crf": 18, "maxLen": 180},
    "tiktok":     {"label": "TikTok",              "size": (1080, 1920), "crf": 18, "maxLen": 600},
    "feed":       {"label": "Instagram feed 4:5",  "size": (1080, 1350), "crf": 18},
    "square":     {"label": "Square 1:1",          "size": (1080, 1080), "crf": 18},
    "youtube":    {"label": "YouTube 1080p",       "size": (1920, 1080), "crf": 17},
    "youtube-4k": {"label": "YouTube 4K",          "size": (3840, 2160), "crf": 17},
}
FIT = ("auto", "crop", "pad", "blur")


def _fit_filter(fit, sw, sh, W, H):
    src_ar, dst_ar = sw / sh, W / H
    if fit == "auto":
        fit = "crop" if abs(src_ar - dst_ar) / dst_ar < 0.12 else "blur"
    if abs(src_ar - dst_ar) < 0.001 or fit == "crop":
        return (f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},setsar=1", fit)
    if fit == "pad":
        return (f"scale={W}:{H}:force_original_aspect_ratio=decrease:flags=lanczos,"
                f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:black,setsar=1", fit)
    return (f"split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=40:2[bg];"
            f"[b]scale={W}:{H}:force_original_aspect_ratio=decrease:flags=lanczos[fg];"
            f"[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1", fit)


def _next_version(folder, stem):
    nums = [int(m.group(1)) for f in folder.glob(f"{stem}_v*.mp4") if (m := re.search(r"_v(\d+)\.mp4$", f.name))]
    return max(nums, default=0) + 1


def export(project, platform, src=None, fit="auto", version=None):
    if platform not in SPECS:
        die(f"unknown platform '{platform}'. Use one of: {', '.join(SPECS)}")
    spec = SPECS[platform]
    name = slugify(project)
    path = edit.project_path(project)
    home = edit.project_home(path) if path.exists() else project_dir(name)
    if src is None:
        if not path.exists():
            die(f"no project '{project}' and no --from file. Give the finished render: --from FILE.mp4")
        master = home / "05_Previews" / "master.mp4"
        print(f"composing the full-size master first: {master}")
        edit.compose(str(path), str(master))
        src = master
    src = Path(src).expanduser().resolve()
    info = media_info(src)
    if not info.get("width"):
        die(f"{src} has no picture")
    W, H = spec["size"]
    vf, used = _fit_filter(fit, info["width"], info["height"], W, H)
    fps = info.get("fps") or settings()["fps"]
    fps = min((24, 25, 30, 50, 60), key=lambda f: abs(f - fps))
    out_dir = home / "06_Exports"
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = f"{name}_{platform}_{W}x{H}"
    v = version or _next_version(out_dir, stem)
    out = out_dir / f"{stem}_v{v:02d}.mp4"
    tmp = out.with_suffix(".tmp.mp4")
    has_audio = bool(info.get("audio"))
    args = ["-i", str(src)]
    if not has_audio:   # platforms take a silent file better with a silent stereo track
        args += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-shortest"]
    if ";" in vf:
        args += ["-filter_complex", f"[0:v]{vf}[v]", "-map", "[v]"]
    else:
        args += ["-vf", vf, "-map", "0:v"]
    args += ["-map", "0:a:0" if has_audio else "1:a", "-r", str(fps), "-c:v", "libx264", "-profile:v", "high",
             "-pix_fmt", "yuv420p", "-preset", "slow", "-crf", str(spec["crf"]), "-c:a", "aac", "-ar", "48000",
             "-ac", "2", "-b:a", "256k", "-movflags", "+faststart", str(tmp)]
    ffmpeg(*args)
    target = settings()["voiceLUFS"]
    loud = None
    if has_audio:
        loud = media.normalise(str(tmp), str(out), target)
        tmp.unlink()
        fs = out.with_suffix(".fs.mp4")      # normalise rewrites the file: put the index at the front again
        ffmpeg("-i", str(out), "-c", "copy", "-movflags", "+faststart", str(fs))
        fs.replace(out)
    else:
        warn("the source has no sound: exported with a silent track")
        tmp.replace(out)
    got = media_info(out)
    report = {"file": str(out), "platform": spec["label"], "size": f"{got['width']}x{got['height']}", "fps": fps,
              "length": got["duration"], "fit": used, "source": str(src), "video": f"H.264 High yuv420p CRF {spec['crf']}",
              "audio": "AAC 48 kHz stereo", "lufs": (loud or {}).get("lufs"), "targetLUFS": target,
              "made": datetime.datetime.now().isoformat(timespec="seconds")}
    if spec.get("maxLen") and got["duration"] and got["duration"] > spec["maxLen"]:
        report["warning"] = f"{got['duration']:.0f} s is longer than {spec['label']} takes ({spec['maxLen']} s)"
    write_json(out.with_suffix(".json"), report)
    return out, report


def list_exports(project=None):
    from .common import LAYOUT, work_root
    root = work_root() / LAYOUT["projects"]
    dirs = [project_dir(project, create=False)] if project else sorted(p for p in root.glob("*") if p.is_dir())
    rows = []
    for d in dirs:
        for f in sorted((d / "06_Exports").glob("*.mp4")):
            meta = f.with_suffix(".json")
            rows.append(json.loads(meta.read_text()) if meta.exists() else {"file": str(f)})
    return rows
