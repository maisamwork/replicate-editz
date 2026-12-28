# Getting a video from the internet (or from the owner)

## The order to try

1. **The owner's own file.** If they have it (Downloads, AirDrop, phone), use it: `vr.py adopt FILE --name NAME`.
   Best quality, no questions about access.
2. **A public link:** `vr.py fetch URL --name NAME`. Uses yt-dlp (YouTube, Instagram, X, TikTok, Vimeo and about a
   thousand other sites). Saves `WORK/sources/NAME/video.mp4`, `source.json` (title, channel, date, link) and any
   subtitles as `.srt`.
3. **The link fails:** read the error; `fetch` prints what usually fixes it:
   - *403 / signature / nsig*: yt-dlp is out of date. `brew upgrade yt-dlp` or `python3 -m pip install -U yt-dlp`,
     then try again. This is the most common cause.
   - *Sign in / private / age*: the site wants a signed-in viewer. **Ask the owner first**, then
     `--cookies-from chrome` (or safari, firefox) uses their own browser sign-in. Never type their password anywhere.
   - *DRM*: it can't be downloaded. Ask for their own copy, or a screen recording they make.
   - *Unsupported URL*: ask for the file or a screen recording.
4. **Several videos from one creator or a search:** a connector does this better than scraping (below).

Never get around copy protection, paywalls or CAPTCHAs, and never put credentials into a form.

## What to record

`source.json` is written for you. Add anything the owner tells you (why this video, which part matters) to the study's
`breakdown.md`. Keep the link: the catalogue shows where every reference clip came from.

## Rights

A reference is for **study**. Its frames and sound never go into an output, and `pack` leaves reference clips out of a
shared copy unless the owner says they have the rights. Publishing a copy of someone else's video is the rights
holder's decision, not ours.

## Connectors that help (suggest them when they fit; none is required)

| Need | Connector | Without it |
|---|---|---|
| Find videos, a creator's top videos, titles and thumbnails, transcripts | **vidIQ** (YouTube search, transcripts, outliers) | `yt-dlp "ytsearch10:QUERY" --flat-playlist -J`, `--write-auto-subs` |
| Instagram / TikTok profiles and reels in bulk | **Apify** actors (Instagram/TikTok scrapers) or vidIQ IG/TikTok tools | `fetch` one link at a time |
| Sound effects to match a reference's sounds | **ElevenLabs / sound library** search ("SearchSoundEffects", "similar to") | the owner's own liked library |
| Remove a background from a cut-out, clean speech | **Adobe** (remove background, enhance speech) | macOS Vision cut-out, ffmpeg `afftdn` |
| Pictures the reference shows (generated) | the owner's **ChatGPT / Gemini** subscriptions (subscription CLI skill) | ask the owner for pictures |
| Stock clips | vidIQ B-roll search | the owner's footage |

When a connector is configured but failing (for example a 404), say so plainly and use the fallback; don't silently
switch.

## Screen recordings

When nothing can be downloaded, the owner can screen-record the video playing (macOS: Cmd-Shift-5). Ask them to
record at full screen with the player controls hidden, then `adopt` it. Expect softer text and a few dropped frames:
mark timings measured from a recording as ±1 frame looser.
