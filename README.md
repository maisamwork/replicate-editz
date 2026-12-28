# video-replicate

A skill for AI coding assistants (Claude Code, Codex, Cursor and others) that copies the editing of any video:
it breaks a reference into shots, measures each effect frame by frame, keeps every effect by name in a catalogue
(reference clip beside our version), applies any effect by name to new footage, cuts smoothly, places sound, and
cross-checks ours against the reference.

## Install (once per computer)

1. Put this folder somewhere permanent (for example `~/Skills/video-replicate`). Unzip it there if you got a zip.
2. Run:
   ```bash
   bash install.sh
   ```
   It links the folder into `~/.claude/skills/` (Claude Code) and, if present, `~/.codex/skills/` (Codex), so the
   skill is there in **every new chat**, in any folder. Re-run it after moving the folder.
3. Check the tools:
   ```bash
   python3 scripts/vr.py doctor
   ```
   Required: Python 3.9+ and ffmpeg. Optional: yt-dlp (downloads), Node.js (template renders), faster-whisper (word
   timings), a text reader (built into macOS; tesseract elsewhere).
4. Make your profile: `cp profiles/example.md profiles/YOURNAME.md`, fill it in, then
   `python3 scripts/vr.py config --profile YOURNAME`.

**Claude desktop / claude.ai:** Settings → Capabilities → Skills → upload the zip. Scripts run where the app gives the
skill a computer to run them on; the sheets and reference notes work everywhere.

**Other assistants** (Cursor, Windsurf...): point them at `SKILL.md` ("read ~/Skills/video-replicate/SKILL.md and
follow it"), or add that line to the project's `AGENTS.md`.

## Use it

Just talk to the assistant:
- "Copy the editing of this video: <link>"
- "Save the zoom at 0:12 as an effect called 'Snap zoom'"
- "Apply the newspaper marker at 1:05-1:10 with the quote '...'"
- "Open the effects sheet"

Or run the commands yourself: `python3 scripts/vr.py help`.

## The sheets

```bash
python3 scripts/vr.py sheet --open                 # all effects
python3 scripts/vr.py sheet video --id my-video    # one video's timeline
python3 scripts/vr.py sheet theme --id my-theme    # one look
```
They are plain HTML files: double-click `sheet/index.html` to open them. They read `sheet/data.js`, which
`vr.py build` writes from the JSON in `catalogue/`.

## Where things are kept

- The catalogue (small: JSON, 480p clips) lives inside this folder, so it travels with the skill.
- Big files go to the work folder, `~/VideoReplicate` by default (`vr.py config --work FOLDER`), never into the
  skill. `vr.py init` gives it the same layout on every machine: 01_Projects (each with 01_Footage ... 06_Exports),
  02_Footage-Library, 03_Assets, 04_References, 05_Review, 99_Cache. Finished files: `vr.py export NAME --for reel`
  (or shorts, tiktok, feed, square, youtube, youtube-4k). Settings: `~/.video-replicate/config.json`.

## Share it

```bash
python3 scripts/vr.py pack --out ~/Desktop/video-replicate.zip
```
The zip has the skill, the catalogue with your versions of each effect, and the templates they need. It leaves out
clips of other people's videos (add `--with-references` only if you have the rights) and every profile except the
default and example (add `--profile NAME` to include yours).

## Update

Replace the folder with the new one (keep your `catalogue/` and `profiles/` if you changed them), then `bash install.sh`.

## Check that it works

Step-by-step checks for the sheet, the commands, the shared copy and an AI agent: `TESTING.md`.
