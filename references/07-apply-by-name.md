# Applying an effect by name

The owner says something like *"Aura hook on 0:00-0:03, word AURA"* or *"put the newspaper marker at 1:12 for the
quote"*. Do this:

1. **Find it.** `python3 scripts/vr.py find aura hook`. Names and other names (aliases) match; spelling can be loose.
   If two effects match, ask which (show both ids and names). If none, say so and offer to add it from a reference.
2. **Read its settings.** `python3 scripts/vr.py show E019`: `params` (ids, types, limits, defaults), `timing.length`,
   `status`. Map what the owner said onto the settings ("word AURA" → the title setting). Ask only for a setting that
   has no sensible default.
3. **Start the project once** (if there isn't one): `python3 scripts/vr.py project NAME --source FOOTAGE.mp4`
   (`--cut cut-list.json` to cut first).
4. **Place it.**
   ```bash
   python3 scripts/vr.py apply "aura hook" --project NAME --at 0:00-0:03 --set "ttl=If you've got *aura*" --set lab=Nvidia
   ```
   `apply` checks every value (type, length, allowed options) and warns about overlaps and non-Final effects.
5. **Sounds** the effect needs: its `sound` list says what and when; place them with `vr.py sound` relative to the
   placement's start.
6. **Preview.** `python3 scripts/vr.py compose NAME --height 540`. Give the owner the file and the times to look at.
   Full size only after they've watched it.
7. **Record** when it is done: `vr.py record NAME --id VIDEO-ID --theme THEME`; the video sheet then shows it.

Template kinds: `hyperframes` and `ffmpeg` effects render inside `compose`. An `external` effect is listed with a
warning: follow its `template.notes` (for example, add it in the owner's editor) and tell the owner it isn't in the
preview.

## Rendering just one effect

`python3 scripts/vr.py preview "big figure card" --set "figText=$1.16 trillion" --length 4.5` renders it alone (cached
by its settings), to show the owner a look before placing it.

## The owner's own editor

If the profile says finished work must end in an editor (for example a template in their video editor), `compose` is
the preview only: after the owner approves, put the same placements and values into their editor the way the profile
describes.
