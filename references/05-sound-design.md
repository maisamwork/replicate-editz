# Sound design

You can't hear. Every level here is measured (`vr.py loud`, `vr.py hits`); every choice of sound comes from the owner's
ears. Say "measured, not heard" when you report a mix.

## Copying a reference's sound

1. `vr.py hits REF.mp4 --start A --end B`: the time of every sound in the effect.
2. Match each hit to the picture event at that time (`frames`): what moved, appeared, landed.
3. Name the kind of sound (whoosh, click, shutter, impact, boom, paper, stroke, riser...) and its level relative to the
   voice (`loud --start --end` on a moment where only it plays).
4. Write them into the effect's `sound` list: `{"at": 0.42, "kind": "whoosh", "gain": -18}` (seconds from the effect's start).
5. Pick our sounds from the owner's liked library (or a sound connector), never by file name alone. No library yet:
   `assets/sounds/` (15 sounds made by this skill, CC0; `assets/assets.json` says what each is for). The owner still
   listens before anything is Final.

## Placing sounds

```bash
python3 scripts/vr.py sound PROJECT whoosh.wav --at 12.40 --gain -16 --kind whoosh
```
`sound` lines up the **hit** of the file (its first loud moment) with `--at`, not its first sample: many files start with
a little silence, which makes sounds land late. Use `--from-start` for risers and swells whose build-up should start
at `--at`.

## What goes with what

| Picture | Sound |
|---|---|
| Something travels across | whoosh, as long as the move (a bit longer), loudest in its first third |
| Text or a card arrives | small whoosh starting just before, or a click/shutter as it lands |
| Something appears (card, logo, number) | shutter or click; several in a row get quieter each time |
| A number counts | soft ticks, one per step, or none |
| A line or highlight draws | stroke, ending when the line ends |
| Paper or a page lands | paper |
| A big reveal or a hard cut on a punchline | impact or boom, after a beat of silence |
| A flash | flash + low impact |

One clean sound per event. Repeats get quieter. No loops under still pictures. A sound lasts while its picture moves.
A busy half-second sounds wrong: keep it sparse.

## Levels

| Layer | Target |
|---|---|
| Voice (the anchor) | finished video about -14 LUFS (the profile may set it, e.g. -14.5) |
| Effects | under the voice: usually 10-20 dB below; peaks never louder than the voice |
| Music bed | about 18 dB under the voice while someone talks; it can rise in gaps |
| True peak of the final | -1 dBFS or lower |

`compose` and `mix` set the final loudness to the profile's target (two-pass, true-peak limited). Check single sounds
alone before mixing: one effect peaking above the voice is the usual mistake.

## Music

**Copyright first.** Never the reference's track or any song the owner has no rights to (YouTube Content ID and
Instagram will mute, block or demonetise). Tell the owner this whenever music comes up, and note the track's source
and licence in the project.

Where to get music that is safe:

| Source | Notes |
|---|---|
| The owner's own or a paid licence (Epidemic Sound, Artlist, Musicbed...) | best; keep the licence |
| YouTube Audio Library (YouTube Studio → Audio library) | free for YouTube; some tracks ask for a credit line |
| Pixabay Music | free to use, no credit needed; check the track page |
| Free Music Archive | only tracks marked CC0 or CC BY (give the credit) |
| Instagram's own music picker | only when posting inside Instagram; business accounts get fewer tracks |
| `assets/music/` (this skill) | 3 simple loopable beds made by `scripts/make_sounds.py`, CC0: drafts and quiet beds |

`mix --music` refuses a file outside `assets/music` until `--music-ok` confirms the owner checked it.

`vr.py mix VIDEO cues.json --out OUT.mp4 --music BED.mp3 --music-db -26` lays a bed that ducks under the voice.
Change music on structure (a new chapter, the turn), dead-stop it on a punchline, and let it carry over cuts: steady
music is a large part of why hard cuts feel smooth.

## Report

Measured: overall LUFS and true peak, each effect's level, hit times against picture events. Not heard: whether it
sounds good. The owner decides that.
