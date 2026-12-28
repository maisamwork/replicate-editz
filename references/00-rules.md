# Rules (read first)

Each rule is here because breaking it cost a redo.

1. **Measure, then say what you measured.** You can't watch or listen. Timing comes from `motion` and `frames`, sound
   from `hits` and `loud`, colour from `colour`, words from `ocr`. Anything read from stills is marked "judged".
2. **Exact copy means exact.** When the owner says replicate, copy the reference's structure, timing, motion, layout,
   colours and words as shown. Don't "adapt" it to their footage unless they ask. Ask once if it is unclear whether the
   words should be theirs or the reference's.
3. **Redraw everything.** No reference pixels, logos cropped from frames, or reference audio in any output. Use real
   logo files, the owner's footage, fonts the owner has. If a font or logo is missing, ask before substituting and note it.
4. **Frame accuracy.** Cut by re-encoding (the scripts do), never by stream copy. Check against frames
   (`frames`), not `-ss` guesses. Timings are within ±1 frame of the reference or the check fails.
5. **One heavy job at a time, two or three at most.** Renders and headless browsers are heavy; twenty at once hung a Mac.
6. **Preview small, then full.** `compose --height 540`, the owner watches, then the full render.
7. **Every effect is something the owner can change.** Text, colours, timing and pictures are settings (`params`), not
   values buried in code.
8. **Corrections go into files.** Taste → `profiles/<owner>.md`. One effect → its `effect.json` (`statusNote`, `steps`).
   A general method → the right file in `references/`. Date every rule.
9. **Ask before** a fan-out of jobs, the owner's browser sign-in, an account, a purchase, publishing, or deleting.
10. **No getting around protections.** No DRM removal, paywall or CAPTCHA tricks, no typing passwords. If a download is
    refused, ask the owner for the file or a screen recording.
