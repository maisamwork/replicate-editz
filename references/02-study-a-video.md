# Studying a video: from a link to a list of named effects

## 1. Break it down

```bash
python3 scripts/vr.py study WORK/sources/NAME/video.mp4 --name NAME --ocr --words
```

Writes `WORK/studies/NAME/`:
- `study.json`: every shot (start, end, length, hard or soft change, keyframe, three main colours, on-screen text),
  pace (shots a minute, median shot, shots under 1 s and over 6 s), loudness, sound hits.
- `keyframes/0001.jpg` one per shot, and `sheets/sheet-01.jpg` grids of 30 (left to right, top to bottom).
- `breakdown.md`: one row per shot for you to fill.
- `words.json` (with `--words`): every spoken word with its time.

Soft changes (dissolves, zoom blurs, flashes, slides) are found separately from hard cuts; check the shots marked
`soft` on the frames, because a slow move can look like one too.

**One-take reels (a talking head with graphics on top).** `study` finds few or no shots, because nothing is cut:
everything happens in overlays. Use `layers` instead (added 2026-12-12 after the YouTube-cards reel test):

```bash
python3 scripts/vr.py layers WORK/sources/NAME/video.mp4 --every 0.1 --out WORK/studies/NAME/layers.json
```

It reads the text every 0.1 s and lists each on-screen element with when it appears and goes and where it sits
(`from-to  centre  text`), with the spoken captions separated out. That list *is* the breakdown for such a reel.
Portrait videos get portrait contact sheets (3 rows) automatically. For things without text (tiles, thumbnails,
cards), measure their edges on still crops: grab the same moment from the reference scaled to 1080 and from ours,
stack them, and compare (`stills` does this for a list of times).

## 2. Read the sheets and fill the breakdown

Open each sheet image and fill `breakdown.md`: what the shot shows, the effect, the sound, notes. For every effect:
- `python3 scripts/vr.py find WORDS` first. If the catalogue has it, use its name (same effect, new example).
- If not, write `NEW: short plain name` (what it looks like, not a jargon label: "Head rising over card", not "Parallax 3").

Then show the owner the list of NEW effects and ask which to build. Don't build everything.

## 3. Measure each effect you will build

For the effect's time range (from the breakdown):

| What | Command | Gives |
|---|---|---|
| Every frame | `vr.py frames VIDEO 12.0 15.0` | numbered frames + sheets; frame k is at start + (k-1)/fps |
| Movement timing | `vr.py motion VIDEO 12.0 15.0` | first moving frame, last moving frame, peak, the area that moves |
| Movement of one part | `vr.py motion VIDEO 12.0 15.0 --box x,y,w,h` | the same, only inside the box |
| Exact colours | `vr.py colour VIDEO 13.2 --point 540,300 --box 0,0,1080,200` | hex values and a palette |
| Exact words and where | `vr.py ocr VIDEO 13.2` | each line of text with its box |
| Sound hits | `vr.py hits VIDEO --start 12 --end 15` | the time of every effect sound and word start |
| Loudness | `vr.py loud VIDEO --start 12 --end 15` | LUFS and true peak |

How to time an animation: run `motion` for the range, read `startsFrame`, `peakFrame`, `settlesFrame`; then look at
those frames in `frames` to see *what* moved. Write each beat into `timing.beats` as
`{"at": seconds from the effect's start, "what": "..."}`. Fit the easing from the positions on the frames when the
move matters (where the object is on each frame): fast-in/slow-out, linear, overshoot.

Write in `measured` what came from a command and in `statusNote` what was judged from stills.

## 4. Save it

`03-catalogue.md`: `new effect`, `add-ref` with the exact range, fill `effect.json`.

## Pace notes worth saving per video

Put these in the video's `video.json` `notes`: shots a minute, median shot length, how often the host returns, how
long the hook is, where the music changes. They are what make "the same feel" on a different topic.
