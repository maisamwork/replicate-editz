# Playbook: a talking-head video over a screen recording (start to finish)

How Vivek Mishra's approved "3 AI side hustles" video (16:9, 26:39) was edited, written so anyone can do the same
kind of edit again. Open the sheet's **video picker → 3 AI side hustles** to see every effect named here at its exact
time. Rules marked ★ came from the owner's corrections.

---

## 0. What to ask for first

| Input | Why |
|---|---|
| The talk (A-roll), whole, with retakes | Retakes are cut by you; the owner often says "cut here" before one |
| The screen recording(s) (B-roll) | The real value: show it, don't replace it with graphics |
| Their own assets: analytics screenshots, their other videos' links, product files, logos | Real numbers and real cards beat made-up graphs ★ |
| What is private on screen (email, phone, names) | Set once: `vr.py config --private "text"` (kept only in their settings) |
| References (1-4 videos whose look to copy) | `01-getting-videos.md`; several at once: `11-several-references.md` |

Work in **chunks of 3-9 minutes** of the finished video. Send each chunk for review before the next, and only that chunk ★.

---

## 1. Transcribe (word times are the clock of the whole edit)

Use the first that works here, and say which one you used:

| Try | Command / note |
|---|---|
| faster-whisper (any OS) | `vr.py words VOICE.wav --language hi --out words.json` |
| mlx-whisper (Apple silicon) | large-v3-turbo, in **≤ 20 s pieces**; full-length runs drop words |
| A connector that returns a transcript (YouTube captions, a speech API the owner has) | only for timing hints: captions are 0.3-1 s off |
| Nothing installed | `vr.py silences` gives the pauses; place cuts on silences and read words off the owner's own subtitles |

Hinglish: transcribe in Hindi mode for the words, English mode (small model) only for cut times. Whisper word times
are often 0.2-0.6 s off: **cut on silences in the loudness envelope** (`vr.py silences`, `vr.py hits`), not on word
times alone.

---

## 2. When to cut (the A-roll)

Cut, in this order:

1. **Retakes**: keep the last good take of each sentence.
2. ★ **Stumbles and restarts** in every part, not only the obvious retakes ("lekin… lekin", "button click button
   click", "aap aap aap"). Find them with the repeat detector (§9) and **long words** (a word over 0.8 s hides
   untranscribed speech). Re-transcribe each window to be sure. Cut silence to silence, usually keeping the second take.
   Lists ("events bhi, discord bhi") are not stumbles.
3. **Pauses** over 0.3 s down to 0.2 s (`propose-cut`), unless the pause is the point.
4. **Tangents** that the chunk does not need (agree these with the owner).

Never cut: the end of a word (keep 0.12 s after), a breath that starts a strong line, the owner's deliberate beat.

★ **Lip sync**: cut the voice on exactly the video frames each piece keeps. Each piece covers
`[ceil(in*fps)/fps, (floor(out*fps)+1)/fps]`. Rounding each piece separately drifted 0.29 s over 129 pieces and
the owner saw it. `vr.py cut` does this and reports the drift; it must stay under one frame.

After cutting, **re-transcribe the cut** and use those times for everything that follows.

---

## 3. Map every screen moment to their words

1. OCR the screen recording once into an index (`vr.py study REC --ocr`, or one read per second).
2. For each sentence, find the recording second that shows it (search the index for the words on screen).
3. Write **speed-ramp keys** `[(edit second, recording second), ...]`: the clip speeds up or slows down so each
   moment lands on the word. Keys may jump back (an instant cut). Never show "2x".
4. ★ Never show an action before it is said (click, new chat, test message).
5. ★ Show the whole flow even if a step is not said; if needed, **pause their video** (freeze + silence) and show the
   steps (effect *Pause and show the steps*).
6. ★ No blank screens: use the process screens (tool calls, scrolling generations, downloads).

---

## 4. How screens look

- ★ **Whole screen** in a window shaped like the recording; zoom (≤ 1.3) only where they point, only then.
- ★ **Rings follow the words** they name (OCR boxes tracked every 0.1 s) and disappear the moment the target goes.
- ★ **Labels never over the UI**: a column beside the window, 1-2 lines, no icons; the red step label has space above.
- ★ **Prompts as readable cards** with a bar that empties over 3-4 s; shutter sound on "take a screenshot".
- ★ **Before/after** side by side, ringed, with a curved arrow.
- ★ **No slow push-in** on long screen scenes (it crops the edges).
- Real logos as vectors, sized to fill their tiles; show apps and features when they are named.

Effects: *Screen window with rings on his words*, *Red step label*, *App logo chips*, *Prompt card with emptying bar*,
*Before and after with arrow*, *Pause and show the steps* (theme `talk-screen`).

---

## 5. Privacy (always) → `09-privacy.md`

Blur only the private line, tracked; check the finished render with `vr.py privacy-check`. Never send before it passes.

---

## 6. Graphics between screens

| Moment in the talk | Effect |
|---|---|
| Opening of a list video | *Hook: wall of names with a counter* |
| "It takes time, then it's easy" | *Effort curve* |
| Comparing kinds | *Columns that fill in* |
| The plan of the video / recap | *Three-step roadmap* |
| New part | *Chapter card with giant number* |
| "I made a video on this" | *Your YouTube video card* |
| Their product | *E-book mock-up* |
| 2-4 things in order | *Numbered glass cards* |
| First mention of a linked tool | *Link in the description* |
| "Doing it yourself is a pain" | *Pain pile that collapses* |
| Connecting two apps | *Connector plug* |
| A creator as an example | *Creator profile card* |
| Their real numbers | screenshot with a ring on the number (*Picture with a ring*) |
| Opinion, story | *Cut to full face* |
| One-word turn ("Yes, if done right") | *The twist word* |

★ Not their face on every scene; ★ nothing draws over the face; ★ no bottom subtitles unless essential;
★ keep hands in frame (check stills of the first 7 s).

---

## 7. Sound

Voice at **-14.5 LUFS** (two-pass loudnorm on the whole mix), music bed low under it (about 0.1), one sound per
event: whoosh (chapters, whip-pans), click (clicks they say), shutter (prompt cards), paper (cards), stroke (rings),
impact/boom (big reveals). Only sounds the owner has listened to and tagged. `05-sound-design.md`.

---

## 8. How to verify before sending (every chunk)

| Check | How | Pass |
|---|---|---|
| Length and joins | `vr.py cut` report; re-transcribe 2 s around each join | drift < 1 frame, no clipped words |
| Lip sync | stills at 3 spread-out times, mouth vs. sound hits (`vr.py hits`) | within 1 frame |
| Screen on the words | table of (word time, screen moment) for the chunk | every action at or after its word |
| Rings and labels | stills at each ring's time | ring on the named thing, label in free space |
| First 7 seconds | stills every 0.5 s | context clear, hands and head in frame |
| Privacy | `vr.py privacy-check FINAL.mp4` | pass |
| Loudness | `vr.py loud FINAL.mp4` | -14.5 ± 0.5 LUFS, true peak ≤ -1 dB |
| Copies of a reference | `vr.py check EFFECT` | all measurable checks pass |

Say plainly what was measured and what was only looked at in stills: you cannot watch or listen.

---

## 9. Build, render, deliver

- **Everything ends as an editable template** (HyperFrames) when the owner works in an editor; preview at 480-540p
  before any full render.
- Long renders: free disk space first (frame caches grow ~25 GB per long part); if the renderer's own sound mix
  hangs, mix the sound separately and join it to a picture-only render.
- Phone delivery: 480p, two-pass loudnorm; if there is an upload limit, split into pieces rather than crushing quality.
- Keep renders in a lasting folder, never a temporary one.

Repeat detector (paste-and-run on a cut's words.json as `[[start, end, word], ...]`):

```python
import json, re
W = json.load(open('words.json'))
nz = lambda s: re.sub(r'[^\wऀ-ॿ]', '', s.lower()); w = [nz(x[2]) for x in W]
for i in range(len(W)):
    for n in (1, 2, 3, 4, 5):
        a = w[i:i+n]
        if len(a) < n or not all(a) or (n == 1 and len(a[0]) < 3): continue
        for j in range(i+n, min(len(W)-n+1, i+n+8)):
            if w[j:j+n] == a and W[j][0]-W[i][0] < 7: print(f"{W[i][0]:.2f}", ' '.join(x[2] for x in W[i:j+n])); break
for a, b, t in W:
    if b - a > 0.8: print(f"long word {a:.2f}-{b:.2f} {t}")
```
