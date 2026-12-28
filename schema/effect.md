# What each field means

`vr.py build` checks these and lists problems. Times are seconds. Colours are `#rrggbb`.

## effect.json (catalogue/effects/E001-name/effect.json)

| Field | Type | Meaning |
|---|---|---|
| `id` | "E001" | Permanent. The folder starts with it. |
| `slug` | text | Folder-safe name, made from the first name. |
| `name` | text | Plain name of what you see. What the owner says to apply it. |
| `aliases` | [text] | Every other name the owner might use. `find` and `apply` match them. |
| `category` | one of hook, title, caption, card, proof, data, photo, layout, camera, transition, story, sound, end | For filtering. |
| `summary` | text | One or two sentences: what happens on screen. |
| `useFor` | text | When to use it. |
| `themes` | [theme id] | Looks it belongs to (each needs catalogue/themes/<id>/theme.json). |
| `tags` | [text] | Free words for search. |
| `status` | draft / change / final | Final only after a passing check and the owner's watch. |
| `statusNote` | text | Why it has this status, what to change, in the owner's words where possible. |
| `timing.length` | seconds | Length of the effect as made. |
| `timing.fixedLength` | true/false | true: it is made for exactly this length (apply warns otherwise). |
| `timing.fps` | number | Frame rate it was measured at. |
| `timing.beats` | [{at, what}] | What happens when, from the effect's start. |
| `look.colours` | {name: hex} | Measured colours. |
| `look.fonts` | [text] | Fonts by name. |
| `look.placement` | text | Where on screen (full screen, top two thirds, lower third...). |
| `sound` | [{at, kind, gain}] | Each sound: time from the effect's start, kind (whoosh, click...), level in dB. |
| `params` | [param] | Every setting the owner can change (below). |
| `template.kind` | hyperframes / ffmpeg / external / none | How ours is made. |
| `template.path` | text | hyperframes: template folder (relative to the skill or a templateRoot); ffmpeg: punch-in, shake or flash; external: where it lives. |
| `template.variables` | {our id: template id} | Only when a setting's id differs from the template's variable id. |
| `template.lengthVariable` | text | Template variable that takes the placement's length (optional). |
| `template.overlay` | true/false | true: rendered with transparency and laid over the footage. |
| `template.notes` | text | How to make or use it, especially for `external`. |
| `references` | [clip] | Clips of other people's videos showing it (sheet and check only). |
| `mine` | [clip] | Our versions. |
| `steps` | [text] | How to build it by hand, short numbered steps. |
| `measured` | object | Raw numbers you want to keep (motion summary, palette...). |
| `textIsOurs` | true/false | true: the words are ours by design, so the text check is skipped. |

A **param**: `{"id": "title", "type": "string|number|boolean|color|enum|file", "label": "...", "default": ...,
"maxLength": 60, "min": 0, "max": 1, "options": [...], "required": false}`.

A **clip**: `{"file": "references/r01.mp4", "poster": "references/r01.jpg", "from": "URL or video id and time",
"at": "0:27.00-0:32.00", "length": 5.0, "note": "", "label": "", "video": "catalogue video id"}`.

## compare.json (written by `vr.py check`)

`{"effect", "ref", "mine", "offset" (ours minus reference, s), "checks": [{"id", "label", "pass" (true/false/null),
"value", "limit", ...details}], "sideBySide": "compare.mp4", "watched": {"verdict", "note", "date"} or null}`.
`pass: null` means it could not be measured (grey on the sheet).

## video.json (catalogue/videos/<id>/video.json)

`{"id", "title", "kind": "mine|reference", "theme", "format": "9:16|16:9|1:1", "source": {"url", "file"},
"length", "preview": "preview.mp4 (optional, next to video.json)", "notes",
"placements": [{"effect": "E013", "from": 12.0, "to": 16.5, "values": {...}, "layer": "graphics|camera", "note"}],
"sounds": [{"at", "kind", "gain"}]}`

## theme.json (catalogue/themes/<id>/theme.json)

`{"id", "name", "summary", "colours": {name: hex}, "fonts": [...], "captions": "how captions look",
"sound": ["kinds used"], "rules": ["..."], "effects": ["E001" (optional; effects listing this theme are added)]}`

## edit.json (WORK/projects/<name>/edit.json, a working project)

`{"name", "source": "footage file", "cut": "cut-list.json (optional)", "size": "1080x1920", "fps", "target": LUFS,
"length", "placements": [...as in video.json], "sounds": [{"file", "at", "gain", "kind", "hitLead"}]}`
