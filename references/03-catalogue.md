# The catalogue: effects, videos and themes

```
catalogue/
  effects/E001-short-name/
    effect.json      the record (schema/effect.md)
    references/      r01.mp4 + r01.jpg ...   clips of other people's videos showing the effect (sheet and check only)
    mine/            m01.mp4 + m01.jpg ...   our versions, one per use
    compare.json     the last cross-check: every measured difference, pass or fail
    compare.mp4      reference left, ours right, lined up (for the owner to watch)
    template/        optional: a bundled template folder (pack puts it here when sharing)
  videos/<id>/video.json      one video: where each effect sits (placements), sounds, notes, optional preview.mp4
                              (540p, no sound, private text blurred; a long video is stored as a showreel of one
                              short moment per effect, with each section's `orig` time in the full video)
  themes/<id>/theme.json      one look: colours, fonts, captions, sounds, rules; its effects
  index.json                  built by `vr.py build` from all of the above (don't edit)
```

The **common sheet** (`sheet/index.html`) shows every effect: reference playing left, ours right, its checks, and the
line to say to apply it. The **video sheet** shows one video's timeline. The **theme sheet** shows one look and all
its effects. All three read `sheet/data.js`, which `build` writes from the same data as `index.json` (a page opened
by double-click can't read JSON files, so the data is copied into a script).

## Adding an effect

```bash
python3 scripts/vr.py find marker highlight                  # does it exist?
python3 scripts/vr.py new effect "Newspaper marker" --category proof --aliases "highlighter,marker on paper" \
        --themes paper-desk --summary "A column of newsprint, close; a marker runs over the key words."
python3 scripts/vr.py add-ref "Newspaper marker" WORK/sources/idk/video.mp4 0:27.0-0:32.0 --origin "https://... 0:27"
```

Then fill `effect.json` (schema in `schema/effect.md`):
- `timing.length`, `timing.beats` from `motion` and `frames`;
- `look.colours` from `colour`, fonts by name (ask the owner if unsure);
- `sound`: each hit from `hits`, with the kind (whoosh, click, impact...) and its level against the voice;
- `params`: every visible thing the owner might change (text, colours, pictures, numbers, timings), with defaults
  equal to the reference and `maxLength` for text;
- `template`: how ours is made (below);
- `steps`: how to build it, in short numbered lines, for someone redoing it by hand.

## Names

- Plain words for what you see: "Head rising over card", "Count-up number", "Flash cut".
- `aliases`: every other name the owner might say ("aura hook", "punch in", "zoom cut"). `find` and `apply` match these.
- Ids are permanent (E001...). Rename by changing `name`; the folder keeps its id prefix.

## Templates (how ours is made)

| kind | What | Rendered by |
|---|---|---|
| `hyperframes` | An HTML composition with `data-composition-variables` (one variable per setting) | `npx hyperframes render DIR --variables-file` (Node.js) |
| `ffmpeg` | A move on the footage itself: `punch-in`, `shake`, `flash` | vr.py directly, no other software |
| `external` | Made in another tool (an editor template, After Effects, CapCut...); `notes` says where and how | not by vr.py |
| `none` | Not built yet | |

`template.path` is a folder (relative paths are looked up in the skill and in `templateRoots` from `vr.py config`).
`template.variables` maps our setting ids to the template's variable ids when they differ. `template.overlay: true`
renders with transparency and lays it over the footage; otherwise it fills the frame for its time range.

A new HyperFrames template: copy `templates/hyperframes-starter/`, build the look, declare every setting in
`data-composition-variables`, read them with `window.__hyperframes.getVariables()`, and make every frame a pure
function of time.

## Statuses

`draft` (being made) → `change` (owner asked for changes; `statusNote` says what) → `final` (checks pass and the owner
watched it). Only `final` effects should be applied without a warning; `apply` says when one isn't.

## Videos and themes

```bash
python3 scripts/vr.py new video idk-show --title "IDK Show film" --kind reference --url https://... --theme dark-archive
python3 scripts/vr.py new theme news-red-black --title "News red/black" --summary "..."
python3 scripts/vr.py record PROJECT --id my-video --theme news-red-black   # a finished project becomes a video record
```

Fill `video.json` placements (`{"effect": "E013", "from": 12.0, "to": 16.5, "values": {...}}`) for reference videos as
you study them: the video sheet then shows the whole edit as a timeline.

After any change: `python3 scripts/vr.py build`. It lists problems (missing clips, unknown effect ids, bad types).
