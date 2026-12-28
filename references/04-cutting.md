# Cutting smoothly and exactly

## Tools

```bash
python3 scripts/vr.py propose-cut RAW.mp4 --out cut-list.json      # takes out pauses, keeps word endings
python3 scripts/vr.py cut cut-list.json --out CUT.mp4                # frame-exact, 15 ms fades at every edge
python3 scripts/vr.py words RAW.mp4 --out words.json                 # every word with its time (for filler words)
```

`cut-list.json`:
```json
{"source": "/path/raw.mp4", "fps": 30, "size": "1080x1920",
 "segments": [{"name": "hook", "in": 1.20, "out": 4.85},
              {"name": "line 2", "in": 6.10, "out": 9.40, "zoom": 1.2}]}
```
`cut` writes `CUT.cut.json`: where every segment starts and ends in the new file. Place effects and sounds against those
names, so a re-trim carries them along.

## What makes a cut smooth

- **Re-encode, never stream-copy.** Stream copy snaps to keyframes and drifts. Lengths are rounded to whole frames;
  `cut` reports the drift (should be under one frame).
- **Fade the sound 10-20 ms at every edge.** Without it every cut clicks. `cut` does it (`--fade 15`).
- **Keep the end of the last word.** End a take about 0.12 s after the word (`propose-cut --keep 0.12`) and start it
  about 0.06 s before (`--lead`). Clipped word endings are the most common complaint.
- **No dead air between takes**, but don't make the speaker breathless: keep a deliberate pause as a beat. Read the
  proposed list; a pause can be the point.
- **Room tone under the gaps** (`--room-tone FILE`: a few seconds of the same room with nobody talking) stops the
  background from switching on and off.
- **Hide a jump cut** in a talking head by changing the framing on the cut: alternate zoom 1.0 / 1.2 / 1.32
  (`"zoom"` per segment), or put a graphic over the join.
- **Filler words** ("um", "you know", repeated starts): find them in `words.json`, cut from the end of the word before to
  the start of the word after, same padding rules.
- **J and L cuts:** let the next shot's sound start under the current picture (J) or the current sound carry over the
  next picture (L). Do these in the compose step by placing the picture change a few frames off the sound change.

## Timing graphics against speech

- A graphic covers the frame about **0.25 s before** the footage under it changes, so the change happens hidden.
- It lands **on its word**: start about 10 frames early, arrive over 18-24 frames.
- Anchor events to **words** (`words.json`), not typed frame numbers.

## Checks before calling a cut done

1. `cut` drift under one frame.
2. `vr.py hits CUT.mp4` near each join: no hit right on the join (a click) unless a word starts there.
3. `vr.py loud CUT.mp4`: voice level steady (range under about 8 LU for talk).
4. Frames either side of every join (`frames`): no flash frame, no repeated frame.
5. The owner listens. Say that you measured and did not hear it.
