---
name: video-replicate
description: Copy the editing of any video precisely. Download or take a reference video, break it into shots, measure its effects frame by frame (timing, position, colour, on-screen text, sound hits), save each effect by name in a catalogue with the reference clip beside our version, apply any saved effect by name to new footage, cut smoothly, design the sound, and cross-check ours against the reference before calling it Final. Use when someone says "copy/replicate this edit", "how was this video edited", "extract the effects", "add this effect to the catalogue", "apply <effect name>", "use the <name> effect at 0:12", "open the effects sheet", "make my video look like this", or pastes a video link with editing intent.
---

# Video replicate

Everything lives in this folder: scripts, reference notes, the catalogue (JSON) and three sheets that show it.
All commands run from this folder: `python3 scripts/vr.py <command>` (`help` lists them, `-h` on any command shows its options).

## Before anything

1. `python3 scripts/vr.py doctor`. It names anything missing and how to install it. Only ffmpeg is required.
2. Read the owner's profile: `profiles/<profile>.md` (the name is in `vr.py config`). It holds their taste rules
   and where their finished work must end up. **The profile wins over the general notes when they disagree.**
3. Read `references/00-rules.md`. It is short, and every rule in it came from a mistake.
4. `python3 scripts/vr.py init` once per machine: it makes the work folder's standard layout (below). Never put
   footage, projects or exports inside the skill folder.

## Work folder (same layout everywhere)

Set with `vr.py config --work PATH` (default `~/VideoReplicate`); move it anywhere and point config at it again.

```
01_Projects/<name>/   01_Footage (A-Roll, B-Roll, Screen) · 02_Audio (Voice, Music, SFX) · 03_Graphics
                      04_Edit (edit.json) · 05_Previews · 06_Exports (finished files only)
02_Footage-Library/   Base (the skill's blurred loops), A-Roll, Screen, B-Roll: reusable recordings
03_Assets/            Music, SFX, Graphics, Fonts, LUTs shared by all projects
04_References/        Downloads (videos to copy from) and Studies. Never shared.
05_Review/            side-by-sides, review pages
99_Cache/             frames, tmp, effect renders: safe to delete
```

- `vr.py project NAME --source FILE` copies the footage into `01_Footage/A-Roll` (`--kind Screen|B-Roll`,
  `--link` to save space), so a project folder can be moved or archived whole.
- **Finished files always go through `vr.py export NAME --for PLATFORM [--from RENDER.mp4]`**: reel, shorts,
  tiktok (1080x1920), feed (1080x1350), square (1080x1080), youtube (1920x1080), youtube-4k. H.264 High 4:2:0,
  AAC 48 kHz stereo, fast start, loudness at the target. Name: `<name>_<platform>_<WxH>_v01.mp4`, the next export
  is v02; a `.json` beside it records spec, length and loudness. Another shape is filled by crop (close shapes) or
  a blurred copy behind (`--fit crop|pad|blur`). `vr.py exports` lists them all.
- An older flat work folder (projects/, renders/, sources/ ...): `vr.py init --move-old` moves it into this layout.

## ⚠ Music: use your own (copyright)

**Never use the reference video's music, a song from Spotify/radio, or a trending sound taken from a reel.** YouTube
Content ID and Instagram mute, block or demonetise videos with music you have no right to. Use music you made, bought
a licence for, or that is free to use (CC0, or the platform's own library inside its app). Say this to the owner every
time music comes up, and write the track's source and licence in the project notes.

- **Sound effects are fine:** `assets/sounds/` holds 15 made by this skill (`scripts/make_sounds.py`, CC0), listed
  in `assets/assets.json` with what each is for. The owner's own liked library comes first when there is one.
- **Placeholder music:** `assets/music/` has 3 loopable beds made here (CC0): upbeat, calm lo-fi, slow tension. They are
  simple: fine for drafts and quiet beds, swap in better licensed music for a big release.
- **Not only copying: make your own when it helps.** Replicating copies the reference's timing and kind of sound, never
  its audio. Outside a copy (or when the reference's sound doesn't suit), propose your own creative choice: a new
  sound or a music bed made by code (add it to `scripts/make_sounds.py`: tempo, key, mood, length), play it to the
  owner, and use it only after they say yes. Say which sounds and music are yours and which were asked for.
- `vr.py mix --music FILE` prints the warning and refuses music from outside `assets/music` until `--music-ok` says the
  owner checked they may use it. Free sources: `references/05-sound-design.md`.

## Base footage (when the user has none yet)

`vr.py footage` lists loopable clips of the owner, blurred and silent, for building and showing templates before real
footage exists: `facecam-16x9`, `facecam-9x16`, `cutout-9x16` (transparent background, for effects behind the person)
and `screen-16x9` (busy screen recording). `vr.py footage NAME --length 45 --out clip.mp4` loops one to any length.
They show how an edit looks; the user's own footage replaces them in the real video.

## What the owner asks, and what you do

| They say | You do | Notes |
|---|---|---|
| "Copy this video" / a link | `fetch` (or `adopt` for a file), `study`, then read the contact sheets and fill `breakdown.md` | `references/01-getting-videos.md`, `02-study-a-video.md` |
| "Save this effect" / "add it to the catalogue" | `find` first (it may exist); else `new effect`, `add-ref` its clip, fill effect.json from measurements | `03-catalogue.md` |
| "Apply <name> at 0:12-0:15, word X" | `find` the name, `show` its settings, `apply --set`, `compose`, give the preview | `07-apply-by-name.md` |
| "Make ours match" | build or adjust the template, `add-mine`, `check`, fix what is red, check again | `06-cross-check.md` |
| "Cut it smoothly" | `propose-cut`, read it, `cut` | `04-cutting.md` |
| "Add sound" | pick from the owner's liked sounds (else `assets/sounds`), `sound --at` (lands on the hit), `compose` | `05-sound-design.md` |
| "Add music" | **warn about copyright first**; their own/licensed/free track or an `assets/music` bed; `mix --music` | `05-sound-design.md` |
| "Edit my talk over my screen recording" | the full process: transcribe, cut, map screens to words, graphics, privacy, sound, verify | `08-talk-and-screen-playbook.md` |
| "Make reels from this video" | opening with context, one story, screens 16:9, comment end card | `10-reels-from-a-long-video.md` |
| "Here are 3-4 references" | study each, reuse existing effects, one theme per look, check each copy | `11-several-references.md` |
| "Hide my email/phone" / before sending anything with screens | `blur` (boxes follow the text), then `privacy-check` on the finished video | `09-privacy.md` |
| "Show me the effects" | `sheet --open`; deep links: `sheet --open --video side-hustles --at 132`, `sheet --open --effect E043` | |
| "Share this skill" | `pack` (leaves out other people's footage and private profiles) | `README.md` |

## Proven examples (start here)

The catalogue holds the owner's approved videos, stored small, with every section and effect at its exact time:
`side-hustles` (16:9 teaching video, theme `talk-screen`), the reels `reel-73k`, `reel-ebook`, `reel-auto-dm`
(theme `reel-story`) and `jensen-reel` (news reel, theme `news-split`). A long video is never stored whole: it is kept
as a **showreel**, one short moment per effect (`side-hustles` is about 1.5 min of a 26 min video; each section keeps
`orig`, its time in the full video). Every stored copy has private text blurred (`vr.py blur`, checked again after)
and no sound. Their effects are tagged `proven` and are Final by the owner's approval. Before designing a
scene, look at how the proven one was done (`show EFFECT`: its steps, settings and the scene code in
`kits/talk-scenes/`), and copy that, not a guess.

## The loop for one effect

```
find  ->  (new effect + add-ref)  ->  measure (frames, motion, colour, ocr, hits)  ->  write effect.json
      ->  make the template  ->  add-mine  ->  check  ->  fix red  ->  check  ->  owner watches compare.mp4
      ->  status final (only after the owner says so)  ->  build
```

## Non-negotiables

- **You cannot see motion or hear sound.** Measure (`motion`, `hits`, `loud`, `colour`, `ocr`). Say which numbers were
  measured and which things were judged from stills. Never say a sound is "there" without a measurement.
- **Nothing from a reference goes into an output.** Reference clips exist only for the sheet and the check. Redraw
  everything. `pack` leaves them out unless the owner says they have the rights.
- **Final needs both:** every measurable check passes (`check`), and the owner watched `compare.mp4` and said yes.
  `status final` refuses otherwise; `--force` needs a note in the owner's words. (Effects taken from the owner's
  own approved videos are Final by that approval: tag `proven`.)
- **Privacy before sending.** Any video with screens passes `privacy-check` first (`09-privacy.md`).
- **No connector, no problem.** Every step has a local fallback (`01-getting-videos.md`, `08-...md` §1); say which
  one you used. Missing tools: `doctor` names them and how to install.
- **The JSON is the record.** Edit `catalogue/**/*.json`, then `build`. Never edit `index.json` or `sheet/data.js`.
- **Preview before a long render.** `compose --height 540` first; full size only after the owner has watched it.
- **Ask before** using the owner's browser sign-in (`--cookies-from`), before running more than 2-3 heavy jobs at once,
  and before anything is published. Never get around copy protection, paywalls or CAPTCHAs.
- **Write corrections down.** When the owner corrects you, put the rule in their profile (taste) or in the effect's
  `statusNote`/`steps` (that effect), with the date. Chat is forgotten.

## Files

```
SKILL.md                this file          README.md       install, share, update
scripts/vr.py           every command      scripts/vrlib/  the code (standard library + ffmpeg)
references/*.md         how to work        profiles/*.md   the owner's taste (one active)
schema/*.md             what each JSON field means
catalogue/effects/E001-name/   effect.json, references/, mine/, compare.json, compare.mp4, template/ (optional)
catalogue/videos/<id>/video.json (sections + placements) + preview.mp4 (small, blurred, silent; long videos as a showreel)   catalogue/themes/<id>/theme.json
catalogue/index.json (built)        kits/talk-scenes/   the proven scenes' code (how each is drawn)
assets/sounds/ assets/music/ assets/assets.json   our own sound effects and placeholder music (CC0)
footage/ (+ footage.json)  base clips of the owner: blurred, silent, loopable (vr.py footage)
sheet/index.html: search, pick a video or reel, click a section or effect; links: #video=ID&t=SECONDS, #effect=E043,
                  #theme=ID   (video.html / theme.html open the same page)          sheet/data.js (built)
WORK folder (vr.py config): sources/ studies/ projects/ renders/   big files, never inside the skill
```
