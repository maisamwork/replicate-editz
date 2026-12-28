"""Make a zip of the skill that anyone can install: no other people's footage, no private profile, unless asked."""

import fnmatch
import json
import shutil
import tempfile
import zipfile
from pathlib import Path

import subprocess
from datetime import date

from .common import CATALOGUE, PROFILES, SKILL, die, ffmpeg, media_info, read_json, settings, warn, write_json
from . import catalogue

ALWAYS_SKIP = ["__pycache__", "*.pyc", ".DS_Store", ".tmp", "*.tmp", ".git"]


def credit_clip(path, owner, keep_audio):
    """Rewrite one of the owner's clips in place: sound removed (unless kept) and the owner's name in the file."""
    tmp = path.with_suffix(".credit.mp4")
    note = f"{owner}. Shared as an example of the effect; not for reuse." if owner else "Shared as an example; not for reuse."
    args = ["-i", path, "-map", "0:v:0"]
    if keep_audio:
        args += ["-map", "0:a?", "-c:a", "copy"]
    else:
        args += ["-an"]
    args += ["-c:v", "copy", "-map_metadata", "-1", "-metadata", f"artist={owner}", "-metadata", f"copyright=(c) {note}",
             "-metadata", f"comment=Footage by {owner}" if owner else "comment=", "-movflags", "+faststart", tmp]
    ffmpeg(*args)
    tmp.replace(path)


def pack(out, with_references=False, profile=None, templates=True, max_template_mb=60, keep_audio=False):
    out = Path(out).expanduser().resolve()
    if out.suffix != ".zip":
        out = out.with_suffix(".zip")
    with tempfile.TemporaryDirectory() as tmp:
        stage = Path(tmp) / "video-replicate"
        def skip(dirpath, names):
            gone = set()
            for n in names:
                if any(fnmatch.fnmatch(n, pat) for pat in ALWAYS_SKIP):
                    gone.add(n)
            rel = Path(dirpath).resolve().relative_to(SKILL)
            if rel.parts[:1] == ("profiles",):
                keep = {"README.md", "default.md", "example.md"}
                if profile:
                    keep.add(f"{profile}.md")
                gone |= {n for n in names if n.endswith(".md") and n not in keep}
            if rel.name == "references" and "effects" in rel.parts and not with_references:
                gone |= set(names)
            if "effects" in rel.parts and not with_references:
                gone |= {n for n in names if n == "compare.mp4"}   # holds the reference's pixels on the left
            return gone
        shutil.copytree(SKILL, stage, ignore=skip, symlinks=False)
        if not with_references:   # text read off the reference (other people's titles and names) stays local
            def scrub(o):
                if isinstance(o, dict):
                    return {k: ("[reference text left out of the shared copy]"
                                if k == "ref" and isinstance(v, list) and all(isinstance(x, str) for x in v) else scrub(v))
                            for k, v in o.items()}
                return [scrub(x) for x in o] if isinstance(o, list) else o
            for cj in (stage / "catalogue" / "effects").glob("*/compare.json"):
                cj.write_text(json.dumps(scrub(json.loads(cj.read_text())), indent=2, ensure_ascii=False) + "\n")
        bundled, too_big = [], []
        if templates:
            for d, e in catalogue.load_effects():
                if e["template"].get("kind") != "hyperframes":
                    continue
                tdir = catalogue.template_dir(d, e, quiet=True)
                if not tdir or SKILL in tdir.parents:
                    continue
                size = sum(f.stat().st_size for f in tdir.rglob("*") if f.is_file()) / 1e6
                if size > max_template_mb:
                    too_big.append(f"{e['id']} ({size:.0f} MB)")
                    continue
                dest = stage / "catalogue" / "effects" / d.name / "template" / tdir.name
                shutil.copytree(tdir, dest, symlinks=False,
                                ignore=shutil.ignore_patterns("preview.mp4", "renders", "node_modules", ".DS_Store"))
                for clip_file in dest.rglob("*.mp4"):   # sample footage inside a template is the owner's: mute and credit it
                    credit_clip(clip_file, settings().get("owner") or "", keep_audio)
                bundled.append(e["id"])
        # mark what was left out, so the sheet says so instead of showing a broken player;
        # the owner's clips: sound removed, owner's name on each clip and in each file
        owner = settings().get("owner") or ""
        muted = 0
        for ej in (stage / "catalogue" / "effects").glob("*/effect.json"):
            e = json.loads(ej.read_text())
            if not with_references:
                for r in e.get("references", []):
                    r["notIncluded"] = "left out when shared: someone else's video"
            for m in e.get("mine", []):
                f = ej.parent / m["file"] if m.get("file") else None   # a time range of a stored video has no file of its own
                if f and f.exists():
                    if not keep_audio and media_info(f)["audio"]:
                        muted += 1
                    credit_clip(f, owner, keep_audio)
                m["credit"] = owner
                m["muted"] = not keep_audio
            ej.write_text(json.dumps(e, indent=2, ensure_ascii=False) + "\n")
        for vj in (stage / "catalogue" / "videos").glob("*/video.json"):
            v = json.loads(vj.read_text())
            if v.get("source", {}).get("file"):
                v["source"]["file"] = None          # a path on the owner's computer means nothing elsewhere
            if v.get("preview") and (vj.parent / v["preview"]).exists():
                if not keep_audio and media_info(vj.parent / v["preview"])["audio"]:
                    muted += 1
                credit_clip(vj.parent / v["preview"], owner if v.get("kind") == "mine" else "", keep_audio)
                v["credit"] = owner if v.get("kind") == "mine" else None
            vj.write_text(json.dumps(v, indent=2, ensure_ascii=False) + "\n")
        write_json(stage / "catalogue" / "SHARED.json", {
            "owner": owner, "date": date.today().isoformat(), "sound": "kept" if keep_audio else "removed",
            "references": "included" if with_references else "left out",
            "notice": (f"The 'yours' clips are {owner}'s own work and footage, " if owner else "The 'yours' clips are the sharer's own work, ")
                      + ("shared with their sound. " if keep_audio else "shared without sound. ")
                      + "They are examples of each effect, not material to reuse."})
        credits = stage / "CREDITS.md"
        credits.write_text(
            "# Credits\n\n"
            + (f"Catalogue, effects and the clips in `catalogue/**/mine/` and `catalogue/videos/`: **{owner}**.\n\n" if owner else "")
            + ("The clips are shared **without sound** and with the owner's name written into each file. " if not keep_audio else "")
            + "They show what each effect looks like. Don't reuse the footage; make your own version with the "
              "effect's template and your own footage.\n\n"
              "Clips of other people's videos (the references) are left out of shared copies.\n")
        # rebuild the index inside the stage so the shared sheet matches what is in the zip
        import subprocess, sys
        subprocess.run([sys.executable, str(stage / "scripts" / "vr.py"), "build", "--quiet"], check=False)
        out.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
            for f in sorted(stage.rglob("*")):
                if f.is_file():
                    z.write(f, f.relative_to(stage.parent))
    size = out.stat().st_size / 1e6
    return {"zip": str(out), "sizeMB": round(size, 1), "owner": owner or "(not set: vr.py config --owner NAME)",
            "clipsMuted": muted, "sound": "kept" if keep_audio else "removed from the owner's clips", "templatesBundled": bundled, "templatesTooBig": too_big,
            "references": "included (check you have the rights)" if with_references else "left out",
            "profile": profile or "default only"}
