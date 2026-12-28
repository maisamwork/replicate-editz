"""Shared helpers: paths, settings, running tools, reading and writing JSON, time parsing.

Standard library only (Python 3.9+). Everything heavy is done by ffmpeg / ffprobe, which must be installed.
"""

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent.parent          # the skill folder (holds SKILL.md)
CATALOGUE = SKILL / "catalogue"
EFFECTS = CATALOGUE / "effects"
VIDEOS = CATALOGUE / "videos"
THEMES = CATALOGUE / "themes"
SHEET = SKILL / "sheet"
PROFILES = SKILL / "profiles"
TEMPLATES = SKILL / "templates"
CONFIG_FILE = Path(os.environ.get("VR_CONFIG", Path.home() / ".video-replicate" / "config.json"))

DEFAULTS = {
    "work": str(Path.home() / "VideoReplicate"),  # downloads, studies, projects, renders (big files, never inside the skill)
    "profile": "default",                        # profiles/<name>.md: the user's taste rules
    "voiceLUFS": -14.5,                          # loudness target for finished videos
    "fps": 30,
    "templateRoots": [],                         # extra folders searched for template sources (relative paths in effect.json)
    "previewHeight": 480,                        # catalogue clips are small: they are for looking, not for output
    "owner": "",                                 # whose clips the "mine" clips are; shared copies credit them by this name
}


def settings():
    data = dict(DEFAULTS)
    if CONFIG_FILE.exists():
        try:
            data.update(json.loads(CONFIG_FILE.read_text()))
        except ValueError as exc:
            die(f"{CONFIG_FILE} is not valid JSON ({exc}). Fix it or delete it to go back to the defaults.")
    if os.environ.get("VR_WORK"):
        data["work"] = os.environ["VR_WORK"]
    return data


def save_settings(data):
    CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
    keep = {k: v for k, v in data.items() if DEFAULTS.get(k) != v}
    CONFIG_FILE.write_text(json.dumps(keep, indent=2) + "\n")


# The work folder has the same layout on every machine, wherever `config --work` puts it (`vr.py init` makes it).
# Numbered so the folders sort in working order, as in most post-production houses.
LAYOUT = {
    "projects": "01_Projects",           # one folder per video (PROJECT_LAYOUT inside)
    "library": "02_Footage-Library",     # reusable recordings: Base (the skill's blurred loops), A-Roll, Screen, B-Roll
    "assets": "03_Assets",               # Music, SFX, Graphics, Fonts, LUTs shared by every project
    "references": "04_References",       # Downloads (fetched / adopted videos) and Studies (their breakdowns)
    "review": "05_Review",               # side-by-sides and review pages
    "cache": "99_Cache",                 # frames, tmp, effect renders: safe to delete at any time
}
LIBRARY_DIRS = ["Base", "A-Roll", "Screen", "B-Roll"]
ASSET_DIRS = ["Music", "SFX", "Graphics", "Fonts", "LUTs"]
PROJECT_LAYOUT = ["01_Footage/A-Roll", "01_Footage/B-Roll", "01_Footage/Screen", "02_Audio/Voice", "02_Audio/Music",
                  "02_Audio/SFX", "03_Graphics", "04_Edit", "05_Previews", "06_Exports"]
OLD_NAMES = {"projects": "01_Projects", "footage": "02_Footage-Library/Base", "sources": "04_References/Downloads",
             "studies": "04_References/Studies", "review": "05_Review", "proven": "05_Review/proven",
             "frames": "99_Cache/frames", "renders": "99_Cache/renders", "tmp": "99_Cache/tmp"}


def work_root():
    return Path(settings()["work"]).expanduser()


def work_dir(*parts):
    p = work_root().joinpath(*parts)
    p.mkdir(parents=True, exist_ok=True)
    return p


def project_dir(name, create=True):
    """01_Projects/<name>/ with the standard subfolders (made on first use)."""
    d = work_root() / LAYOUT["projects"] / slugify(name)
    if create:
        for sub in PROJECT_LAYOUT:
            (d / sub).mkdir(parents=True, exist_ok=True)
    return d


def die(msg, code=1):
    print(f"error: {msg}", file=sys.stderr)
    raise SystemExit(code)


def warn(msg):
    print(f"note: {msg}", file=sys.stderr)


def need(binary, how=None):
    if shutil.which(binary) is None:
        die(f"{binary} is not installed. {how or 'Run: python3 scripts/vr.py doctor'}")


def run(cmd, check=True, quiet=False):
    """Run a command; return CompletedProcess (bytes). On failure, exit with the tail of stderr."""
    cmd = [str(c) for c in cmd]
    res = subprocess.run(cmd, capture_output=True)
    if check and res.returncode != 0:
        tail = res.stderr.decode(errors="replace")[-2000:]
        die(f"command failed ({res.returncode}): {' '.join(cmd[:4])} ...\n{tail}")
    return res


def ffmpeg(*args):
    need("ffmpeg", "On a Mac: brew install ffmpeg. On Windows: winget install ffmpeg. On Linux: apt install ffmpeg.")
    return run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args])


def probe(path):
    need("ffprobe", "ffprobe comes with ffmpeg.")
    path = Path(path)
    if not path.exists():
        die(f"file not found: {path}")
    res = run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", path])
    return json.loads(res.stdout.decode())


def media_info(path):
    """Size, fps, duration and whether there is sound, in one small dict."""
    info = probe(path)
    v = next((s for s in info["streams"] if s.get("codec_type") == "video"), None)
    a = next((s for s in info["streams"] if s.get("codec_type") == "audio"), None)
    fps = None
    if v:
        num, _, den = v.get("avg_frame_rate", "0/1").partition("/")
        try:
            fps = round(float(num) / float(den or 1), 3) if float(den or 1) else None
        except ValueError:
            fps = None
    return {
        "duration": round(float(info["format"].get("duration", 0) or 0), 3),
        "width": int(v["width"]) if v else None,
        "height": int(v["height"]) if v else None,
        "fps": fps,
        "audio": a is not None,
        "sampleRate": int(a["sample_rate"]) if a else None,
    }


def read_json(path):
    path = Path(path)
    try:
        return json.loads(path.read_text())
    except FileNotFoundError:
        die(f"missing file: {path}")
    except ValueError as exc:
        die(f"{path} is not valid JSON: {exc}")


def write_json(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    tmp.replace(path)  # never leave a half-written file behind


def slugify(text):
    slug = re.sub(r"[^a-z0-9]+", "-", str(text).lower()).strip("-")
    return slug or "untitled"


def seconds(value):
    """'1:02.5' -> 62.5, '0:00:03' -> 3, '12.3' -> 12.3, 12 -> 12.0."""
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).strip()
    if not text:
        die("empty time")
    parts = text.split(":")
    try:
        total = 0.0
        for p in parts:
            total = total * 60 + float(p)
        return total
    except ValueError:
        die(f"not a time: {value!r} (use seconds like 12.5 or m:ss like 1:02.5)")


def span(text):
    """'0:00-0:03' or '12.0-15.5' -> (start, end)."""
    m = re.match(r"^\s*([\d:.]+)\s*[-–]\s*([\d:.]+)\s*$", str(text))
    if not m:
        die(f"not a time range: {text!r} (use 0:00-0:03 or 12.0-15.5)")
    a, b = seconds(m.group(1)), seconds(m.group(2))
    if b <= a:
        die(f"time range ends before it starts: {text}")
    return a, b


def clock(t):
    t = float(t)
    m, s = divmod(t, 60)
    return f"{int(m)}:{s:05.2f}"


def rel(path, start):
    return os.path.relpath(Path(path).resolve(), Path(start).resolve()).replace(os.sep, "/")


def frames_of(t, fps):
    return int(round(float(t) * float(fps)))
