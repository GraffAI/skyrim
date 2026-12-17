# Footsteps: where `FootLeft`/`FootRight` actually come from

006 M78, follow-up. `engine/docs/replay-2.md` located the second replay's biggest named gap
— `FootLeft`/`FootRight`, 34% of the first crossed trace's own `out.evt` instances, both at
`engine x0` — to clip triggers under `MT_Behavior.hkx`'s own `hkbBlenderGenerator` trees, and
found that even this package's existing generic field walk (which already reaches every
blender child's clip) finds `triggers: null` on every forward-locomotion clip the trace's own
scenario (a straight run) plays. This pass answers "where do the events actually come from,
then" and implements it (GUESS 19).

## Where the trigger data actually lives

Measured directly against the real data, `python3 -I` only, no reverse-engineered source:

- **The behavior XML's own clip triggers are a dead end for this case.** Every clip under
  `MT_Behavior.hkx`'s `MT_ForwardBlend` blender (`#0399`, one of five `hkbBlenderGeneratorChild`
  clips: `MT_WalkForwardSlow`/`MT_WalkForward`/`MT_WalkForwardFast`/`MT_RunForward`/
  `MT_RunForwardFast`) has `triggers: null` — confirmed by reading each clip object
  (`#0402`/`#0404`/`#0406`/`#0408`/`#0410`) directly. This matches `replay-2.md`'s own finding,
  measured again here on the same five objects.
- **`meshes/animationdatasinglefile.txt`** — the game's own per-clip timing/trigger text file,
  already read by this project's census (`tools/census/census.py`'s `animationdata_triggers`,
  `tools/census/README.md`'s own framing check) for aggregate counts only — carries exactly the
  missing data, keyed by **clip generator name**, not by `animationName`: `DefaultMale.txt`'s
  own project block (block 9 of 429, matching this package's trace's own `graph.project`) has a
  `MT_WalkForwardSlow`/`MT_WalkForward`/`MT_WalkForwardFast`/`MT_RunForward`/
  `MT_RunForwardFast` clip entry each, every one carrying exactly two triggers, `FootLeft` and
  `FootRight`, each with its own local time in seconds (the aggregate shape only; no clip's own
  times are quoted here, per I152). Read with `tools/census/census.py`'s own documented framing (re-parsed
  independently here, `engine/src/animdata.ts`, not imported from `tools/`): `N`, `N` project
  names, then per project `L`-line block (path list, a has-motion-data flag, motion data when
  the flag is `1`, skipped — this package has no root-motion model, `SCOPE.md`), then
  blank-line-separated clip blocks: name, clip id, playback speed, cropStart, cropEnd, trigger
  count, that many `eventName:time` lines.
- **No two clips share one name within one project**: checked directly (`DefaultMale.txt`'s
  own block, 2,520 clip entries, 0 duplicate names) — so a clip generator's own `name` field is
  a safe join key into this file, confirmed rather than assumed. Several distinct clip names
  do share one `animationName` (`MT_WalkForward`/`MT_WalkForwardSlow`/`MT_WalkForwardFast` all
  play `Animations\male\MT_WalkForward.hkx` at different `playbackSpeed`), which is exactly why
  `name`, not `animationName`, is the right key: `GraphOptions.clipDurations` (existing, keyed
  by `animationName`) answers a different question ("how long is this clip") than this one
  ("what does this clip trigger").
- **No `.hkx` animation-annotation data was available to check against.** `~/skyrim-data-
  extracted/xml-anim`/`xml-anim-sample` (the converted animation files `census.py`'s own
  annotation cross-check reads) are not present on this anchor, and `hkxc` is not built here
  (`tools/hkx/bulk_convert.sh`'s own pinned binary is missing) — this pass did not attempt to
  build it, since `animationdatasinglefile.txt` alone already supplies exact trigger names and
  times for every clip this trace's scenario exercises, with no reverse-engineered tool needed.
  So this is reported as unavailable, not measured: whether the `.hkx` animation files' own
  annotation tracks would give the *same* trigger set as this text file (`CENSUS.md` §4b
  already measures this cross-check in aggregate, for the whole corpus, elsewhere) was not
  re-checked for these five clips specifically.

## GUESS 19: a clip with `triggers: null` reads from `animationdatasinglefile.txt` instead

Implemented (`engine/src/graph.ts`'s `advanceClips`; the parser is `engine/src/animdata.ts`,
`parseAnimationData`, independent of `tools/census`): when `hkbClipGenerator.triggers` is
`null`, the clip's own name is looked up in a caller-supplied table
(`GraphOptions.animTriggers`, parallel to the existing `clipDurations`), and each
`eventName:time` pair found there is read exactly like a behavior-XML clip trigger with
`acyclic: false`, `relativeToEndOfClip: false`, `isAnnotation: false` (GUESS: this text file
has neither field, and no clip this package found with `triggers: null` also carries a
conflicting trigger array to weigh against) — reusing `clipTriggerCount` unchanged, so GUESS
11/12 ("a trigger with no known duration fires at most once, ever"; "a `relativeToEndOfClip`
trigger never fires" — moot here, this source has no such flag) apply identically. A clip
whose own `triggers` is non-null is read from there, unchanged: this file's data is only a
fallback for clips that have nothing of their own (confirmed with a fixture test, `graph.test.
ts`, that a clip's own triggers still win when both are present). `replay.ts`'s CLI gained
`--anim-data <path> --anim-data-project <ProjectFile.txt>` to load this table from the real
text file for a replay.

This does not implement weighted blending: `hkbBlenderGenerator` itself is still not stepped
as a blender (`engine/README.md` "Not done" — no selection among its `children` by
`blendParameter`/`weight`, no pose maths); this package's existing generic field walk already
reaches *every* blender child unconditionally (the same walk `replay-2.md` already noted
reaches every clip under a blender), so a clip with animTriggers data fires regardless of
whether a real character's speed would ever select that particular child. That is the source
of this pass's own over-production, measured below.

## Re-run on the first crossed trace (`c9b20381e7d2f87e1fb0f736052886714e99cceb28372313465c56b15c2bc872.jsonl`)

Command (adds `--anim-data`/`--anim-data-project` to replay-2's own command):

```sh
node engine/src/replay.ts --trace ~/skyrim-data-extracted/clean/c9b20381e7d2f87e1fb0f736052886714e99cceb28372313465c56b15c2bc872.jsonl \
  --data-root ~/skyrim-data-extracted/xml --behavior meshes/actors/character/behaviors/0_master.xml \
  --anim-data ~/skyrim-data-extracted/raw/meshes/animationdatasinglefile.txt --anim-data-project DefaultMale.txt
```

| | `FootLeft`: trace / engine / both-same-frame | `FootRight`: trace / engine / both-same-frame | engine's own total `out.evt` instances | var matches / mismatches |
|---|---|---|---|---|
| before this pass (replay-2's own numbers) | 29 / 0 / 0 | 28 / 0 / 0 | 12 | 28 / 152 |
| after GUESS 19 | 29 / **35** / 0 | 28 / **35** / 0 | **82** | 28 / 152 (unchanged: this fix touches only `out.evt`) |

Reading the table: the engine now produces `FootLeft`/`FootRight` at all (0 before, the two
names `replay-2.md` reported as always absent) — 35 of each against the trace's 29/28, and
`bothSameFrame` is still 0 for both: the engine's own instance count overshoots the trace's,
and not one of its instances lands on the very frame the trace's own event does, confirmed by
rerunning the harness and reading its per-event table directly (no raw trace value quoted,
counts only). The engine's own total `out.evt` instance count across every name rises from 12
to 82 (var totals are unaffected — this fix writes no variable, same as `replay-2.md`'s own
accounting for GUESS 17 vs `SpeedSampled`); of that +70, +35 is `FootLeft` and +35 is
`FootRight` (0→35 each) — every other name's own count is unchanged by this fix, so the +70 is
exactly these two names' own rise, not a wider effect.

**Why 35, not 5 (one per `MT_ForwardBlend` child) and not 169 (the trace's own total):** no
`GraphOptions.clipDurations` is passed to this replay at all, so every trigger this pass's own
animTriggers source supplies runs under GUESS 11 ("fires at most once, ever", no known
duration) — not "once per loop". The 35 is not five forward-locomotion clips looping at
different speeds; it is **35 distinct locomotion clip generators, each firing its own
`FootLeft`/`FootRight` trigger exactly once**, confirmed by instrumenting the stepped graph
directly: every one of the 35 `FootLeft` instances and every one of the 35 `FootRight`
instances comes from a different clip object, across every direction this state's own
reference tree reaches (`MT_Run*`/`MT_Walk*`, forward, backward, and the strafe/turn
variants — not only the five `MT_ForwardBlend` children this pass's own write-up elsewhere
describes), not just one blender's own five children; this package's existing generic field
walk reaches all of them unconditionally, the same over-reach `replay-2.md` and the "Not
done" section above already name for blend-weight selection. All 70 instances (35+35) land
in a 16-frame span, frame 385 through frame 843 (measured directly from the stepped graph's
own event log, not asserted) — the first frame any locomotion state's clips are reachable at
all in this trace, each clip firing once as soon as the graph steps it.

That the engine's count (35) comes out close to the trace's own (29/28) is a **coincidence of
how many distinct clip generators this trace's own locomotion state happens to make
reachable, not a rate this pass derived or tuned** — nothing in this fix picks which clips
fire or how often by design; the real engine presumably drives a `blendParameter`-weighted
selection down to the one or two clips an actual forward run plays (not implemented here), so
the trace's own 29/28 are a measured consequence of *that* rule, this pass's 35/35 of *this
package's* "no selection at all, fire once per reachable clip" rule. The two numbers landing
within a few units of each other says nothing about either rule being close to correct.

The first divergence frame is unchanged by this fix: frame 385, `out.var SpeedSampled`
(GUESS 17's own unresolved 119-instance gap, `replay-2.md`) — still the earliest point this
package's output disagrees with the trace at all, since that divergence is a variable
mismatch, and this pass changes no variable.

## Not settled by this pass

**Which of a blender's children is the one a real forward run actually plays** is still not
implemented — the data for the answer exists (`blendParameter`'s own bound variable,
`MT_ForwardBlend`'s `#0400` binding it to the graph's own variable 3 in `MT_Behavior.hkx`'s
namespace, plus each child's `weight`/`worldFromModelWeight`, `classes.ts`'s own fields for
`hkbBlenderGeneratorChild`), but implementing the actual weighted-selection/blend rule
(`SCOPE.md`'s own "medium-low confidence" estimate for `hkbBlenderGenerator`, "1,493 are
parametric and 1,358 sync cycles") is a separate, larger guess than locating this file's own
trigger data was — this pass only wires the trigger *source* in, for whichever clips the
existing (unconditional, every-child) walk already reaches; it does not pick one. That is this
pass's own next-biggest named gap: the measured 35-vs-29/0-matched-frames result above is
exactly what "right trigger data, wrong (every) child selected" looks like.
