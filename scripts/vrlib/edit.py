"""Applying effects by name to a project, rendering a preview of one effect, and composing a project preview.

A project is WORK/projects/NAME/edit.json:
  {"name": "...", "source": "/path/to/footage.mp4", "cut": "cut-list.json (optional)", "size": "1080x1920",
   "fps": 30, "target": -14.5,
   "placements": [{"effect": "E019", "name": "Punch-in hook", "from": 0.0, "to": 1.6, "values": {...}}],
   "sounds": [{"file": "...", "at": 1.2, "gain": -16, "kind": "whoosh"}]}
"""

import hashlib
import json
import shutil
import subprocess
from pathlib import Path

from .common import clock, die, ffmpeg, media_info, need, project_dir, read_json, settings, slugify, warn, work_dir, work_root, write_json
from . import catalogue, media, measure

HF_VERSION_DEFAULT = "0.8.138"

# ----------------------------------------------------------------------------------------------- projects

def project_path(name):
    """edit.json of a project: 01_Projects/<name>/04_Edit/edit.json (older work folders: projects/<name>/edit.json)."""
    p = Path(name).expanduser()
    if p.suffix == ".json" and p.exists():
        return p
    for cand in (p / "04_Edit" / "edit.json", p / "edit.json"):
        if p.is_dir() and cand.exists():
            return cand
    old = work_root() / "projects" / slugify(name) / "edit.json"
    if old.exists():
        return old
    return project_dir(name) / "04_Edit" / "edit.json"


def project_home(path):
    """The project folder that holds 01_Footage ... 06_Exports for an edit.json path."""
    path = Path(path)
    return path.parent.parent if path.parent.name == "04_Edit" else path.parent


def source_path(proj, path):
    src = Path(proj["source"]).expanduser()
    return src if src.is_absolute() else project_home(path) / src


def ingest(src, home, kind="A-Roll", link=False):
    """Copy (or link) footage into the project's 01_Footage/<kind>/ and return its path relative to the project."""
    import shutil
    src = Path(src).expanduser().resolve()
    if not src.exists():
        die(f"file not found: {src}")
    dest = Path(home) / "01_Footage" / kind / src.name
    dest.parent.mkdir(parents=True, exist_ok=True)
    if src != dest.resolve() and not dest.exists():
        if link:
            dest.symlink_to(src)
        else:
            shutil.copy2(src, dest)
    return str(dest.relative_to(home))


def load_project(name, create_with=None, link=False, kind="A-Roll"):
    path = project_path(name)
    if path.exists():
        return path, read_json(path)
    if not create_with:
        die(f"no project '{name}'. Start one: python3 scripts/vr.py project {name} --source FOOTAGE.mp4")
    home = project_home(path)
    rel = ingest(create_with, home, kind, link)
    info = media_info(home / rel)
    proj = {"name": slugify(name), "source": rel, "size": f"{info['width']}x{info['height']}",
            "fps": info["fps"] or settings()["fps"], "target": settings()["voiceLUFS"], "length": info["duration"],
            "placements": [], "sounds": []}
    write_json(path, proj)
    readme = home / "README.md"
    if not readme.exists():
        readme.write_text(f"# {proj['name']}\n\n01_Footage  raw clips (A-Roll = talking head, B-Roll, Screen)\n"
                          "02_Audio    voice, music, sound effects\n03_Graphics stills, logos, overlays\n"
                          "04_Edit     edit.json (effects, sounds, cut) and its working files\n"
                          "05_Previews compose output, for checking\n06_Exports  finished files: vr.py export\n")
    return path, proj


# ----------------------------------------------------------------------------------------------- values

def coerce(param, raw):
    t = param.get("type", "string")
    pid = param["id"]
    if t == "number":
        try:
            v = float(raw)
        except (TypeError, ValueError):
            die(f"'{pid}' takes a number, not {raw!r}")
        if "min" in param and v < param["min"] or "max" in param and v > param["max"]:
            die(f"'{pid}' must be between {param.get('min')} and {param.get('max')} (got {v})")
        return v
    if t == "boolean":
        if isinstance(raw, bool):
            return raw
        if str(raw).lower() in ("1", "true", "yes", "on"):
            return True
        if str(raw).lower() in ("0", "false", "no", "off"):
            return False
        die(f"'{pid}' takes yes or no, not {raw!r}")
    if t == "color":
        s = str(raw)
        if not (s.startswith("#") and len(s) in (4, 7, 9)):
            die(f"'{pid}' takes a colour like #ff3b30, not {raw!r}")
        return s
    if t == "enum":
        opts = param.get("options", [])
        if raw not in opts:
            die(f"'{pid}' takes one of: {', '.join(map(str, opts))}")
        return raw
    s = str(raw)
    if param.get("maxLength") and len(s) > param["maxLength"]:
        die(f"'{pid}' is limited to {param['maxLength']} characters (got {len(s)}). Shorten it.")
    return s


def resolve_values(effect, given):
    params = {p["id"]: p for p in effect.get("params", [])}
    out = {}
    for k, v in given.items():
        if k not in params:
            die(f"{effect['id']} has no setting '{k}'. Its settings: " +
                (", ".join(f"{p['id']} ({p.get('label', '')})" for p in params.values()) or "none"))
        out[k] = coerce(params[k], v)
    for p in params.values():
        if p.get("required") and p["id"] not in out:
            die(f"{effect['id']} needs '{p['id']}' ({p.get('label', '')}). Add --set {p['id']}=...")
    return out


def variables_for(effect, values, length=None):
    """Map our setting ids to the template's own variable ids (template.variables), plus the length."""
    mapping = effect.get("template", {}).get("variables", {}) or {}
    out = {}
    for k, v in values.items():
        out[mapping.get(k, k)] = v
    if length and effect.get("template", {}).get("lengthVariable"):
        out[effect["template"]["lengthVariable"]] = length
    return out


# ----------------------------------------------------------------------------------------------- apply

def apply(effect_key, project, at, values, source=None, layer=None, note=""):
    d, e = catalogue.find_effect_dir(effect_key)
    path, proj = load_project(project, create_with=source)
    start, end = at
    vals = resolve_values(e, values)
    length = proj.get("length")
    if length and end > length + 0.01:
        die(f"{clock(end)} is past the end of the footage ({clock(length)})")
    fixed = e.get("timing", {}).get("length")
    if fixed and e.get("timing", {}).get("fixedLength") and abs((end - start) - fixed) > 0.05:
        warn(f"{e['name']} is made for {fixed}s; you gave {end - start:.2f}s. It will be cut or held.")
    layer = layer or ("camera" if e["template"].get("kind") == "ffmpeg" else "graphics")
    for p in proj["placements"]:
        if p.get("layer", "graphics") == layer and p["from"] < end and start < p["to"]:
            warn(f"overlaps {p['effect']} {p.get('name', '')} at {clock(p['from'])}-{clock(p['to'])} on the {layer} layer")
    item = {"effect": e["id"], "name": e["name"], "from": round(start, 3), "to": round(end, 3), "layer": layer,
            "values": vals}
    if note:
        item["note"] = note
    proj["placements"].append(item)
    proj["placements"].sort(key=lambda p: (p["from"], p.get("layer", "")))
    write_json(path, proj)
    return path, item, e


def add_sound(project, file, at, gain=-14.0, kind=None, on_hit=True):
    """on_hit: line up the sound's own first hit (not its first sample) with `at`. Most effect files start with a
    few milliseconds to a tenth of a second of near-silence, which makes a sound placed by its start land late."""
    path, proj = load_project(project)
    f = Path(file).expanduser().resolve()
    if not f.exists():
        die(f"sound not found: {f}")
    lead = 0.0
    if on_hit:
        h = measure.hits(f, 0, min(2.0, media_info(f)["duration"]), rise_db=12, floor_db=-40)
        lead = h[0]["t"] if h else 0.0
        at = max(0.0, at - lead)
    if gain > -3:
        warn(f"{gain} dB is very loud for an effect; most effects sit 10-20 dB under the voice")
    item = {"file": str(f), "at": round(at, 3), "gain": gain, "kind": kind or f.stem, "hitLead": round(lead, 3)}
    proj.setdefault("sounds", []).append(item)
    proj["sounds"].sort(key=lambda x: x["at"])
    write_json(path, proj)
    return path, item


# ----------------------------------------------------------------------------------------------- rendering one effect

def hyperframes_cmd():
    need("npx", "Install Node.js (https://nodejs.org) to render HyperFrames templates.")
    return ["npx", "-y", f"hyperframes@{settings().get('hyperframesVersion', HF_VERSION_DEFAULT)}"]


def render_effect(effect_key, values=None, length=None, out=None, overlay=None, quality="draft"):
    """Render one effect with its settings to a file. HyperFrames templates go through `hyperframes render`;
    ffmpeg effects are shown on a test card (they act on footage, so use preview-on for real footage)."""
    d, e = catalogue.find_effect_dir(effect_key)
    vals = resolve_values(e, values or {})
    kind = e["template"].get("kind")
    key = hashlib.sha1(json.dumps([e["id"], vals, length, e.get("updated")], sort_keys=True).encode()).hexdigest()[:10]
    overlay = e["template"].get("overlay", False) if overlay is None else overlay
    out = Path(out) if out else work_dir("99_Cache", "renders") / f"{e['id']}-{key}.{'mov' if overlay else 'mp4'}"
    if out.exists():
        return out, e
    if kind == "hyperframes":
        tdir = catalogue.template_dir(d, e)
        var_file = work_dir("99_Cache", "renders") / f"{e['id']}-{key}.vars.json"
        write_json(var_file, variables_for(e, vals, length))
        cmd = hyperframes_cmd() + ["render", str(tdir), "--variables-file", str(var_file), "-o", str(out),
                                   "--quality", quality, "--quiet"]
        if overlay:
            cmd += ["--format", "mov"]
        res = subprocess.run(cmd, capture_output=True)
        if res.returncode != 0 or not out.exists():
            die("HyperFrames render failed:\n" + (res.stderr or res.stdout).decode(errors="replace")[-2000:])
        return out, e
    if kind == "ffmpeg":
        card = work_dir("99_Cache", "renders") / "test-card.mp4"
        if not card.exists():
            ffmpeg("-f", "lavfi", "-i", "testsrc2=s=1920x1080:r=30:d=4", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
                   "-t", "4", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", card)
        proj = {"source": str(card), "size": "1920x1080", "fps": 30, "target": None, "sounds": [],
                "placements": [{"effect": e["id"], "from": 1.0, "to": 1.0 + (length or 1.5), "values": vals,
                                "layer": "camera"}]}
        compose_project(proj, out, height=540, normalise=False)
        return out, e
    die(f"{e['id']} has no template to render (kind: {kind}). Its notes say how it is made: {e['template'].get('notes', '')}")


# ----------------------------------------------------------------------------------------------- ffmpeg effects

def ease(a, e_len):
    if e_len <= 0:
        return "1"
    return f"min(1,max(0,(it-{a:.4f})/{e_len:.4f}))"


def camera_filter(e, p, W, H, fps):
    """A zoompan filter for punch-in and shake, active only inside the placement."""
    name = e["template"].get("path")
    v = {pp["id"]: pp.get("default") for pp in e.get("params", [])}
    v.update(p.get("values", {}))
    a, b = float(p["from"]), float(p["to"])
    win = f"between(it,{a:.4f},{b:.4f})"
    if name == "punch-in":
        z = float(v.get("zoom", 1.2))
        k = ease(a, float(v.get("ease", 0)))
        fx, fy = float(v.get("focusX", 0.5)), float(v.get("focusY", 0.42))
        zexpr = f"if({win},1+({z - 1:.4f})*{k},1)"
        return (f"zoompan=z='{zexpr}':x='(iw-iw/zoom)*{fx:.3f}':y='(ih-ih/zoom)*{fy:.3f}':d=1:s={W}x{H}:fps={fps}")
    if name == "shake":
        amt = float(v.get("amount", 0.012))
        hz = float(v.get("speed", 14))
        zexpr = f"if({win},{1 + 2 * amt:.4f},1)"
        return (f"zoompan=z='{zexpr}':x='(iw-iw/zoom)/2+if({win},iw*{amt:.4f}*sin(2*PI*{hz}*it),0)'"
                f":y='(ih-ih/zoom)/2+if({win},ih*{amt:.4f}*cos(2*PI*{hz * 0.8:.2f}*it),0)':d=1:s={W}x{H}:fps={fps}")
    return None


def flash_input(e, p, W, H, fps):
    v = {pp["id"]: pp.get("default") for pp in e.get("params", [])}
    v.update(p.get("values", {}))
    d = float(p["to"]) - float(p["from"])
    colour = v.get("colour", "#ffffff").lstrip("#")
    half = d / 2
    src = f"color=c=0x{colour}:s={W}x{H}:r={fps}:d={d:.4f},format=rgba," \
          f"fade=t=in:st=0:d={half:.4f}:alpha=1,fade=t=out:st={half:.4f}:d={half:.4f}:alpha=1"
    return src


# ----------------------------------------------------------------------------------------------- compose

def compose(project, out=None, height=None, normalise=True):
    path, proj = load_project(project)
    home = project_home(path)
    out = Path(out) if out else (home / "05_Previews" / "preview.mp4" if path.parent.name == "04_Edit"
                                 else path.parent / "out" / "preview.mp4")
    proj = dict(proj, source=str(source_path(proj, path)))
    result = compose_project(proj, out, height=height, normalise=normalise, base_dir=path.parent)
    return out, result


def compose_project(proj, out, height=None, normalise=True, base_dir=None):
    """Footage (cut first if a cut list is given), camera effects, graphics on top, sounds, loudness."""
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    src = Path(proj["source"]).expanduser()
    if proj.get("cut"):
        cut_spec = read_json(Path(base_dir or ".") / proj["cut"])
        cut_out = out.parent / "cut.mp4"
        media.cut(cut_spec, cut_out, fps=proj.get("fps"), size=proj.get("size"))
        src = cut_out
    info = media_info(src)
    W, H = (int(x) for x in str(proj.get("size") or f"{info['width']}x{info['height']}").lower().split("x"))
    if height and height < H:
        W, H = int(W * height / H) // 2 * 2, height
    fps = proj.get("fps") or info["fps"] or 30
    inputs = ["-i", str(src)]
    graph = [f"[0:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,fps={fps}[v0]"]
    cur = "v0"
    audio_layers = []
    n_in = 1
    effects = {}
    for p in proj.get("placements", []):
        d, e = catalogue.find_effect_dir(p["effect"])
        effects[p["effect"]] = (d, e)
    # camera effects first (they act on the footage itself)
    for i, p in enumerate(proj.get("placements", [])):
        d, e = effects[p["effect"]]
        if e["template"].get("kind") == "ffmpeg" and e["template"].get("path") in ("punch-in", "shake"):
            f = camera_filter(e, p, W, H, fps)
            graph.append(f"[{cur}]{f}[c{i}]")
            cur = f"c{i}"
    # graphics and flashes, in time order
    for i, p in enumerate(proj.get("placements", [])):
        d, e = effects[p["effect"]]
        kind, tpath = e["template"].get("kind"), e["template"].get("path")
        a, b = float(p["from"]), float(p["to"])
        if kind == "ffmpeg" and tpath == "flash":
            inputs += ["-f", "lavfi", "-i", flash_input(e, p, W, H, fps)]
            graph.append(f"[{n_in}:v]setpts=PTS-STARTPTS+{a:.4f}/TB[f{i}]")
            graph.append(f"[{cur}][f{i}]overlay=eof_action=pass:enable='between(t,{a:.4f},{b:.4f})'[o{i}]")
            cur = f"o{i}"
            n_in += 1
        elif kind == "hyperframes":
            rendered, _ = render_effect(p["effect"], p.get("values"), length=b - a,
                                        overlay=e["template"].get("overlay", False))
            ri = media_info(rendered)
            inputs += ["-i", str(rendered)]
            graph.append(f"[{n_in}:v]scale={W}:{H}:force_original_aspect_ratio=decrease,"
                         f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=black@0,format=rgba,"
                         f"trim=0:{b - a:.4f},setpts=PTS-STARTPTS+{a:.4f}/TB[g{i}]")
            graph.append(f"[{cur}][g{i}]overlay=eof_action=pass:enable='between(t,{a:.4f},{b:.4f})'[o{i}]")
            cur = f"o{i}"
            if ri["audio"]:
                ms = int(round(a * 1000))
                graph.append(f"[{n_in}:a]atrim=0:{b - a:.4f},aresample=48000,adelay={ms}|{ms}[ga{i}]")
                audio_layers.append(f"[ga{i}]")
            n_in += 1
        elif kind in ("external", "none"):
            warn(f"{e['id']} {e['name']} at {clock(a)} is not rendered here (template kind '{kind}'): "
                 f"{e['template'].get('notes', 'see its effect.json')}")
    # sounds placed on the project
    for j, s in enumerate(proj.get("sounds", [])):
        f = Path(s["file"]).expanduser()
        if not f.exists():
            die(f"sound not found: {f}")
        inputs += ["-i", str(f)]
        ms = int(round(float(s["at"]) * 1000))
        graph.append(f"[{n_in}:a]aresample=48000,volume={float(s.get('gain', -14))}dB,adelay={ms}|{ms}[s{j}]")
        audio_layers.append(f"[s{j}]")
        n_in += 1
    if info["audio"]:
        graph.append("[0:a]aresample=48000[voice]")
        base_audio = "[voice]"
    else:
        inputs += ["-f", "lavfi", "-t", str(info["duration"]), "-i", "anullsrc=r=48000:cl=stereo"]
        base_audio = f"[{n_in}:a]"
        n_in += 1
    graph.append(f"{base_audio}{''.join(audio_layers)}amix=inputs={1 + len(audio_layers)}:duration=first:normalize=0[mix]")
    tmp = out.with_suffix(".tmp.mp4")
    ffmpeg(*inputs, "-filter_complex", ";".join(graph), "-map", f"[{cur}]", "-map", "[mix]",
           "-t", f"{info['duration']:.4f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp)
    target = proj.get("target")
    if normalise and target is not None:
        loud = media.normalise(tmp, out, float(target))
        tmp.unlink()
    else:
        tmp.replace(out)
        loud = measure.loudness(out)
    return {"file": str(out), "size": f"{W}x{H}", "fps": fps, "loudness": loud,
            "placements": len(proj.get("placements", [])), "sounds": len(proj.get("sounds", []))}


def record_video(project, video_id=None, title=None, kind="mine", theme=None):
    """Copy a finished project's placements into the catalogue as a video record (for the video sheet)."""
    path, proj = load_project(project)
    vid = slugify(video_id or proj["name"])
    d = catalogue.VIDEOS / vid
    rec = read_json(d / "video.json") if (d / "video.json").exists() else {
        "id": vid, "title": title or proj["name"], "kind": kind, "theme": theme, "source": {"file": proj["source"]},
        "placements": [], "sounds": [], "notes": ""}
    rec["placements"] = [{"effect": p["effect"], "from": p["from"], "to": p["to"], "values": p.get("values", {}),
                          "note": p.get("note", "")} for p in proj["placements"]]
    rec["sounds"] = [{"at": s["at"], "kind": s.get("kind", Path(s["file"]).stem), "gain": s.get("gain")}
                     for s in proj.get("sounds", [])]
    rec["length"] = proj.get("length")
    preview = path.parent / "out" / "preview.mp4"
    if preview.exists():
        d.mkdir(parents=True, exist_ok=True)
        media.clip(preview, 0, media_info(preview)["duration"], d / "preview.mp4", height=480)
        rec["preview"] = "preview.mp4"
    write_json(d / "video.json", rec)
    return d, rec
