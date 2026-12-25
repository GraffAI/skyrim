# tools/slice — the first slice's names, measured (006 M44)

Measurement scripts behind `docs/design/evidence/006-m44-slice-names.md`: which graph variables
and events the player's locomotion and one-handed light attack touch, read from the stock
behaviour graphs' XML (the serde-hkx conversion, `TOOLCHAIN.md`). Standard library only, run with
`python3 -I`. They read `~/skyrim-data-extracted/xml/meshes/actors/character/behaviors/` (I152: the
data never enters git; names and counts do) — on 2026-10-19 that tree existed on `aubron-mini`
only, so each script was piped over ssh:

```sh
cd projects/skyrim/tools/slice
(cat lib.py; echo "sys.argv=['x','<file>.xml','<args>']"; cat <script>.py) | ssh mini python3 -I -
(cat lib.py; echo "SPEC=[]"; cat slice.py comps.py) | ssh mini python3 -I - | tail -1 > comps.json
python3 -I final.py     # the unions, the counts and the classification columns
```

`final.py` also reads `cls.json` and `contract_min.json`, cut from `semantics/`'s output JSON
on mini (DIRTY-SIDE: the engine-input / engine-sent classes); without them it still prints the
names. These are one night's measurement scripts, kept so the numbers in the record can be
re-derived, not a maintained tool. `names.json` (the 53 variables and 88 events, the exit's
coverage list; written 2026-11-01 in M44 Part 3 from a fresh `comps.json` on mini and
`final.py`'s `collect()`, names only — its `_source` says how) is what the coverage report reads.

`heldout.ts` is separate from the M44 scripts: it computes the measures of
`engine/docs/replay-24.md` and `replay-27.md` (header of the file for usage; Node, not piped over
ssh). `bar.ts` beside it computes `replay-25.md`'s bar, with the rules it judges as `align.patch`
and `wrap.patch`.

The rule `bar.ts` judged, `align`, is now in the engine (GUESS 67), so neither patch applies and
`bar.ts` stops at patching. To reproduce `replay-25.md`'s bar and `replay-27.md`, run both scripts
in a checkout of `7e21bfdd`, which has the scripts and engine `replay-27.md` ran. `heldout.ts` still runs on the engine as
it is now, but its "unchanged" figures include GUESS 67 and are not those of `replay-24.md` or
`replay-27.md`.

`refused.py` is `engine/docs/replay-30.md`'s probe: it predicts each input's `ok` from event names
alone, over the clean traces.
Its replay runs were made with `refused-run.sh` (steps and patches in the page's section 6) and
`refused-score.py` (section 7); run 1 came out undecided.
The `refused-*.patch` files fit the engine of `7e21bfdd`, not today's: here `refused-flag.patch`
still applies (not replayed), but `inputs` and `probe` stop at patching, and `blend` with them,
since it applies the probe first.

`self-run.sh`, `self-variant.py` and `self-compare.py` are `engine/docs/replay-34.md`'s runs.

`nested-count.ts`, `nested-run.sh`, `nested-variant.py` and `nested-compare.py` are
`engine/docs/replay-35.md`'s data count and runs.

`repeat-run.sh`, `repeat-variant.py` and `repeat-compare.py` are `engine/docs/replay-37.md`'s runs, and
`repeat-notify.patch` the narrowing from the code they ran.

`heldout.ts` now computes `engine/docs/replay-38.md`'s measures (its used traces are the 25), run by
`heldout4-run.sh`. `bar.ts` is unchanged and still only reproduces at `7e21bfdd`.

`attack-stop.ts` is `engine/docs/replay-39.md`'s patched runs; it runs only on the engine before GUESS
75 and 76. `return-run.sh`, `return-variant.py` and `return-compare.py` are `engine/docs/replay-40.md`'s
runs.
