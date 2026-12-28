# Talk scenes (Vivek Mishra's scene code)

The scenes of the "3 AI side hustles" video and its reels, as drawn in HTML/CSS/JS. Each effect in the catalogue
that says `kits/talk-scenes/...` names the file and the scene function (`TK.beats.<name>`).

- `engine.js` draws any time `t` from an edit's data: sections (`from`, `to`, `layout`: split / full / graphic) and
  their scenes (`beats`, each with a `type` and its settings). The speaker card, captions and timing live there.
- `kit.js` holds the shared helpers (`window.TK`: easing, `words()` for words arriving from a blur, `put()` for
  timed motion).
- `beats/h0.js`, `beats/h1.js`: the 16:9 teaching-video scenes (screen window, rings, blur, cards, chapter, ...).
- `beats/j0.js`, `beats/r0.js`: the 9:16 reel scenes (screen clip, picture with ring, count-up, comment end card, ...).
- `css/*.css`: their looks.

These files are the reference for how each scene is built (layers, timing, settings). They run inside Vivek's
talk-edit page; outside it, rebuild a scene as a HyperFrames template (`templates/hyperframes-starter/`) using the
same layers, times and settings, then check it against the clip with `vr.py check`.
