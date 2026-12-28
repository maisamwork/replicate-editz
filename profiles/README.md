# Profiles

One file per person who uses this skill: their taste, their output, their corrections. The active one is set with
`python3 scripts/vr.py config --profile NAME` and read before every job. It overrides the general notes in
`references/` when they disagree.

- `default.md`: used when nobody has made a profile.
- `example.md`: copy it to start your own.

`pack` (sharing the skill) includes only `default.md`, `example.md` and this file, unless `--profile NAME` is given.
