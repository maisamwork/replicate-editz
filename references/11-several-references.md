# Working from 3-4 references at once

When the owner gives several videos and says "make mine like these":

1. **Get each one** (`fetch` / `adopt`), and keep a one-line note of what the owner likes in each ("the hook of A, the
   screens of B, the end card of C"). Ask once if it is not said.
2. **Study each** (`study --ocr`), read the contact sheets, fill each `breakdown.md`.
3. **Find what already exists**: for every effect you see, `vr.py find "<what it looks like>"` first. Many will
   already be in the catalogue (look at the proven videos in the sheet: 3 AI side hustles and the three reels).
   Add a reference clip to the existing effect instead of making a duplicate (`add-ref`).
4. **New effects only for new things**: `new effect`, `add-ref`, measure (frames, motion, colour, ocr, hits).
5. **One theme per finished look**: if the references share a look, make or extend one theme (`new theme`) and list
   its rules: layers, colours, fonts, layout, motion, sound. The theme page explains it to anyone.
6. **Plan the owner's video** against the references: for each section of their talk, which effect (and from which
   reference). Put it in the project (`vr.py project`), `apply` each, `compose` a 540p preview.
7. **Check each copied effect** against its own reference (`vr.py check`), not against a mix.
8. Owner watches; mark Final only on their word.

Size: keep reference clips short (the effect only, 2-8 s, 480p). Long references are studied from the work folder
and never stored whole in the catalogue.
