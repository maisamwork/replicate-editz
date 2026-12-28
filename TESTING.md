# Check that it works (about 10 minutes)

Do these in order. Each step says what you should see. If a step fails, note the step number and what you saw.

## A. The sheet

Open it: `python3 scripts/vr.py sheet` (opens in your browser). Or, from this folder, run
`python3 -m http.server 3127` and go to `http://localhost:3127/sheet/`.

1. **Opens on All effects.** Top left shows your initials and "Vivek Mishra · Effects catalogue". The left list has
   Videos (3 AI side hustles, a 1-minute showreel), Reels (five, including Jensen), References and Themes.
2. **Search.** Press `/`, type `blur`. The cards narrow to the blur effects, and "Moments in the videos" shows the
   sections whose names match. Clear it. Type `coupon`: one card, and a chip at 26:09.5. Click the chip: the long
   video opens at the coupon card.
3. **Filters.** Clear the search. Click the `Screen` pill, then `9:16 reels` in the format buttons. Only screen
   effects used in reels remain. The count on the right changes. Click `All` to reset.
4. **Hover a clip.** It plays the exact moment from your video, on a loop, without sound. The caption under it
   says where it is from (video name and time).
5. **How it's made.** Click it on any card. A panel slides in: steps, where the scene code lives, settings, every
   place it appears (click a time to jump there), and a line to copy for the AI. `Esc` closes it.
6. **Pick a video.** Click `3 AI side hustles (showreel)` on the left. You get the player (about 1 minute: one moment
   for each of its 25 effects), "Effects here" on the right, a timeline below and the list of sections; each section
   says where it is in the full 26:39 video. Nothing plays and nothing makes a sound until you click.
7. **Reveal an effect.** Click `Privacy blur that follows the text` in "Effects here". The video jumps to its first
   place, its lane lights up in the timeline, and a panel lists all its places. Press `Next →` and `← Previous`:
   the video steps through them.
8. **Timeline.** Click `4×` to zoom. Click any block: the video jumps there. The red line follows the video
   while it plays.
9. **Sections.** Click a row in the section list: the video jumps there and the row lights up while it plays.
   Type `prompt` in the top search: the list keeps only the sections about prompts.
10. **A reel.** Click `Reel: comment to auto-DM`. The player is tall and the effects list sits beside it. Open the
    Jensen reel: it is the approved version ("11 Days Ago" titles, no FACT CHECK cards).
11. **Exact links.** Click `Copy link`, open a new tab, and paste. The same video, time and effect open. Also try
    typing these yourself:
    - `…/sheet/index.html#video=side-hustles&t=132&effect=E043` (rings on his words, at 2:12)
    - `…/sheet/index.html#effect=E053` (the coupon card with its details open)
    - `…/sheet/index.html#theme=talk-screen` (the look explained)
    From the terminal: `python3 scripts/vr.py sheet --video side-hustles --at 2:12 --effect "rings on his words"`.
12. **Theme page.** Click `Talk + screen` under Themes. You see "How it's done" (layers, zoom, rings, blur,
    voice level), the colours with their codes, type, sound, the videos in this look and its effects.
13. **Light and dark.** The ◐ button switches between them. Both should use only black/white and blue, never brown.
14. **Back button.** Browser Back returns to each earlier view.

## B. The commands (Terminal, in this folder)

15. `python3 scripts/vr.py doctor`: every tool shows `ok`, or a one-line fix.
16. `python3 scripts/vr.py find "blur that follows"`: E044 comes first.
17. `python3 scripts/vr.py show E053`: the coupon effect's full record (steps, settings, where it is used).
18. **Privacy check on a recording** (use any screen recording that shows your email):
    `python3 scripts/vr.py privacy-check REC.mp4`. It lists the times where private text shows and ends with
    "PRIVATE TEXT FOUND" (or `"pass": true` if there is none).
    Then `python3 scripts/vr.py blur REC.mp4 --out REC.blur.mp4`. It blurs only those boxes, following them
    while the page scrolls, then checks again. The result must show `"check": {"pass": true}`; if anything is
    still readable it stops with an error and says which times. Watch REC.blur.mp4
    yourself: only the email or phone is blurred, not the whole screen.
    Add your own words to always hide: `python3 scripts/vr.py config --private "text"`. They stay on this Mac
    only (`~/.video-replicate/config.json`), never in the skill or a shared copy.
19. `python3 scripts/vr.py build`: prints "68 effects (…final)" and no problems list.
20. **Base footage:** `python3 scripts/vr.py footage` lists 4 clips (facecam 16:9 and 9:16, cut-out, screen).
    `python3 scripts/vr.py footage facecam-9x16 --length 90 --out /tmp/face90.mp4` gives a 90 s loop of it.
21. **Sounds and music:** open `assets/sounds/` and `assets/music/` and play a few. All are made by
    `scripts/make_sounds.py` (CC0). `python3 scripts/vr.py mix V.mp4 cues.json --out O.mp4 --music song.mp3` must refuse with the
    copyright warning; it runs only with `--music-ok` or a file from `assets/music/`.
22. **One-take reel:** `python3 scripts/vr.py layers REEL.mp4 --every 0.1` prints each on-screen text with its
    times and place; captions are listed apart.
23. **Sidebar blur:** `python3 scripts/vr.py blur REC.mp4 OUT.mp4 --zone 0,0,0.19,1 --zone-when Recents` hides every
    chat title in a Claude/ChatGPT sidebar (only while "Recents" shows); menu words stay sharp.
24. **Check on an area:** `python3 scripts/vr.py check E067 --mine 2 --region 0.16,0.565,0.68,0.395` measures only
    the card (colour passes; timing can stay red because hands move behind it: see references/06).

## C. The shared copy (what a friend gets)

20. `python3 scripts/vr.py pack --out ~/Desktop/video-replicate.zip`, then unzip it somewhere else.
21. Open its `sheet/index.html`. At the top: "By Vivek Mishra · … shared without sound". Clips play with no sound.
    Reference clips (other people's videos) say "left out when shared".
22. In the unzipped folder, search all files for any other creator's name, your email and your phone: nothing.
    No clip anywhere has sound, and no stored video shows your email or phone (they are blurred).

## D. With an AI (Claude Code, Codex, Cursor)

23. Say: "open the effects sheet at the coupon card". It should run the sheet command with `--effect`.
24. Say: "make a reel from my long video like the auto-DM reel". It should read
    `references/10-reels-from-a-long-video.md`, propose the moments and hooks, and wait for your OK before building.
25. Give it 3 reference links and say "copy these edits". It should follow
    `references/11-several-references.md`: study each one, show a table of what is shared and what differs, and ask
    which look leads before building anything.
26. With no internet tools at all (no MCP), say "cut my talking video". It should still work with ffmpeg and the
    built-in speech-to-text, and say plainly what it could only measure (it cannot hear or watch).

## E. Work folder and exports (added 2026-12-18)

27. `VR_WORK=/tmp/vr-test python3 scripts/vr.py init`: the folder has 01_Projects, 02_Footage-Library/Base (four
    loops), 03_Assets/Music and SFX (skill-cc0 copies), 04_References, 05_Review, 99_Cache and a README.
28. `VR_WORK=/tmp/vr-test python3 scripts/vr.py project demo --source footage/facecam-9x16.mp4`: the clip is copied
    into `01_Projects/demo/01_Footage/A-Roll/`, edit.json is in `04_Edit/`.
29. `VR_WORK=/tmp/vr-test python3 scripts/vr.py export demo --for youtube --from footage/facecam-9x16.mp4`: writes
    `demo_youtube_1920x1080_v01.mp4` (blurred fill at the sides, silent stereo track); run it again: `_v02`.
    `ffprobe` shows h264 High yuv420p and aac 48000 2 channels. With a voice, `vr.py loud` reads -14.5 LUFS.
30. `vr.py export demo --for square` with no `--from`: it composes `05_Previews/master.mp4` first (silent footage
    must not fail: "silent sound track: loudness left as is").

