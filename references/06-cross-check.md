# Cross-check: ours against the reference

```bash
python3 scripts/vr.py add-mine "Newspaper marker" OURS.mp4 0:00-0:05     # the clip to compare (same length as the reference)
python3 scripts/vr.py check "Newspaper marker"                          # writes compare.json + compare.mp4
python3 scripts/vr.py stills REF.mp4 OURS.mp4 0.2,0.6,1.0,2.5 cmp.png    # reference over ours at chosen times
```

`check` first lines the two clips up (by when things move), then measures:

| Check | Pass when | How it is measured |
|---|---|---|
| Length | within ±1 frame | file lengths |
| Timing | every motion hit of the reference has one of ours within ±1 frame | peaks of frame-to-frame change |
| Position and size | the moving area's edges within about 6 px at 1080p | box around the pixels that change |
| Colour | each main colour within ΔE 5 (under 2 can't be seen) | palette at the settled frame, CIE Lab |
| Text | same words (only when the words must be the reference's) | on-screen text reader |
| Sound hits | every sound hit within ±1 frame | level jumps in the audio |

Failures appear red on the sheet with the number. "Not measurable" (no sound, no motion, whole frame moving, our own
words by design) is grey: look at `stills` for those.

## Reading the results

- **Length off by many frames:** the reference clip's range may be wrong (re-cut it with `add-ref`), or our template's
  length differs: set `timing.length` and the template's length.
- **Timing off by 2-3 frames:** check the easing and start times in the template against `motion` on both clips.
- **Position off:** compare `ref` and `ours` boxes in compare.json (fractions of the frame); move or scale in the template.
- **Colour off:** compare the `pairs`. Dark backgrounds and compression make ΔE jump; check the frame with `colour --point`.
- **Offset looks wrong:** pass `--offset` (ours minus reference, seconds) yourself.

Fix, `add-mine` the new version (it becomes m02), `check --mine 2`. Old versions stay for history.

## Overlays on different footage (added 2026-12-12)

When our version puts the graphic over the owner's footage and the reference has someone else under it, the
whole-frame numbers mostly measure the footage. Measure only the overlay's area:

```bash
python3 scripts/vr.py check E067 --region 0.16,0.565,0.68,0.395   # x,y,w,h fractions; saved and reused
```

Opaque parts (a white card) then measure cleanly: colour and edges match to a pixel. Parts the footage shows
through (captions, tiles with gaps) still mix in hands and shirts, so timing and colour can stay red for reasons
that are not the effect. Then: compare still crops at fixed times (`stills`), write in `statusNote` which checks
are red because of the footage, and let the owner's watch of `compare.mp4` decide (`status final --force --note`
in his words). The reference has its graphics baked in, so there is no clean footage to render ours over.

## Final

Only when every measurable check passes **and** the owner watched `compare.mp4` and said yes:
`vr.py status "Newspaper marker" final --note "owner: looks the same (2026-11-28)"`.
If the owner accepts a measured difference, `--force` with their words in the note.

## Checking a whole video

1. `cut` drift under one frame; no clicks at joins (`hits` near each join).
2. `loud` on the finished file: at the profile's target, true peak under -1 dBFS.
3. `stills` of reference and ours at every effect's start, middle and end.
4. Each placed effect's status: anything not Final is listed in the report.
