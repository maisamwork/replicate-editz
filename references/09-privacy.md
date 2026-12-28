# Privacy: blur that follows the text, and the final check

Every rule here came from a real slip (a phone number visible for a few frames got past still images once).

## What to hide

- The owner's email and phone number, wherever they appear (settings pages, checkout previews, profile pages).
- Personal chat titles in AI-app sidebars (e.g. anything about ID cards, health, family), each as a small box on that
  line. ★ Not the whole sidebar: big sidebar blurs looked wrong.
- Never show: buyer names or emails, bank / card / KYC / ID pages, private DMs, other people's names, sales the owner
  did not earn. Skip those seconds of the recording instead of blurring a whole page.

## Set it once

```bash
python3 scripts/vr.py config --private "their.email@example.com" --private "98765 43210"
```

This list lives only in the owner's own settings (`~/.video-replicate/config.json`), never in the skill or a shared copy.
`blur` and `privacy-check` always look for it, plus any email or 10+ digit phone number by pattern.

## Blur with boxes that follow the text

```bash
python3 scripts/vr.py blur SCREEN.mp4 SCREEN-blurred.mp4 [--find "a chat title"] [--every 0.1] [--start 12 --end 40]
```

- Reads the frames every 0.1 s (macOS Vision; else tesseract), finds each private string, follows it while the page
  scrolls, and blurs only that part of the line.
- Writes `SCREEN-blurred.blur.json` (every box and its time) and re-checks the result; it stops with an error if
  anything is still readable.
- Fast scrolling: lower `--every` to 0.05. Text OCR can't read (tiny, stylised): add a fixed box in the edit instead.
- Blur the screen recording **before** it goes into the edit, then check the finished video again.
- **A whole sidebar of chat titles** (Claude, ChatGPT recents): you can't list every title. Blur a zone instead:
  `--zone 0,0,0.19,1 --zone-when Recents --zone-when Pinned` blurs every line of text whose left edge is in that part
  of the frame (x,y,w,h fractions), across the zone's full width, but only in frames where one of the `--zone-when`
  words shows (so the app's other pages stay sharp). Menu words (New, Search, Projects...) stay sharp; add your own
  with `--keep "Your Name"`. Measure the sidebar's real width first: titles that run past the zone leave letters.
- Many boxes (a zone gives thousands) are drawn as one blurred layer through a mask, so it stays a few minutes long.
- Use the same `--zone` flags on `privacy-check`.

## Check the finished video (always, before sending)

```bash
python3 scripts/vr.py privacy-check FINAL.mp4 [--find "..."] [--out report.json]
```

It reads the finished video every 0.2 s and lists any private text left, with times. Exit code 1 if anything is found.
Never send until it passes. If no text reader is installed, step through `vr.py frames` contact sheets of every
screen section by eye and say that this was a by-eye check.

## Clips stored in the catalogue

The owner's videos inside the skill are references, not material: keep them short and safe.

1. Long video: cut a showreel first, one moment (up to ~4 s) per effect, in time order (1–2 min in total). Never
   store the whole video.
2. Blur at full quality (`vr.py blur FULL.mp4 OUT.mp4`); the re-check must pass.
3. Only then make the small copy: 540p, `-an` (no sound).
4. Posters come from the blurred copy, never from the original.

`video-studio/seed_proven.py` does all four for the proven videos and can be run again.
