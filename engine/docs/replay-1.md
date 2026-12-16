# The first full replay

The stepper (`engine/src/graph.ts`) run against the real behavior graph (`DefaultMale`,
`Behaviors\0_Master.hkx`, loaded from `~/skyrim-data-extracted/xml/meshes/actors/character/
behaviors/0_master.xml`) via `engine/src/replay.ts`, driven frame by frame by the first
crossed trace (`~/skyrim-data-extracted/clean/c9b20381e7d2f87e1fb0f736052886714e99cceb28372313465c56b15c2bc872.jsonl`,
7,787 lines, 2,597 frames, one actor, one graph — see `engine/docs/first-trace-observations.md`).
Clean side (D289): every number below is an aggregate count or percentage this package's own
`replay.ts` computed; no raw trace line and no value copied from the trace appears below.

Command (from `projects/skyrim`):

```sh
node engine/src/replay.ts --trace ~/skyrim-data-extracted/clean/c9b20381e7d2f87e1fb0f736052886714e99cceb28372313465c56b15c2bc872.jsonl \
  --data-root ~/skyrim-data-extracted/xml --behavior meshes/actors/character/behaviors/0_master.xml
```

Tolerance: a variable's value is compared after rounding both sides to float32
(`Math.fround`), on the understanding that every real-trace variable's own value is a
float32 word (`docs/trace-format.md`'s `graph.vars` type), written as `%.9g` text and parsed
back into a JS double that represents that float32 exactly — while this engine's own
arithmetic runs in plain JS doubles throughout, with no float32 rounding after each step. A
bool or int compares exactly. An event name's frame (`f`) must match exactly: this pass did
not measure a separate "within ±1 frame" bucket, since every variable and event mismatch
below is either an exact-frame match or a case the engine never reproduces at all (`engine=
undefined`/`enginePresent: 0`), not an off-by-one.

## Baseline (979db31a, before any fix in this pass)

The stepper could already load and step the real graph without throwing
(`engine/test/corpus.test.ts`), but the first real replay against it showed:

- **All 2,097 compared `out.var` instances mismatched** (0 matched), across **58** distinct
  variable names, across all 2,597 frames.
- **48 of 48 compared event names showed a divergence** (0 fully matching); the engine
  produced **0** `out.evt` instances in total (`enginePresent` summed across every name).
- The engine's construction-time walk found and stepped **1** state machine in the real
  graph (`Master_Behavior`); its own single reachable state's generator subtree nests the
  real locomotion/combat machine (`RootBehaviorGraph`) several further state machines deep,
  never discovered by that walk at all.
- **First divergence: frame 0**, an `out.var` the engine produced that the trace never has.

## Each fix's own measured effect

Four changes went into this pass, each re-measured with *only that change* applied on top of
the baseline (979db31a), so each row is one isolated cause, not a cumulative total:

`state machines found` is reported two ways, since a nested machine's own further-nested
machines or behavior-reference children are only discovered as a state transition first
reaches them (`Graph.activateState`, "Each fix's own measured effect" above the table does
not otherwise change this): **at construction** (before any frame is stepped, the figure a
fresh `Graph` reports) and **after the full replay** (once every frame of this trace has run,
so every state any machine actually entered has had its own nested machines/references
discovered too). The two numbers differ once the nesting fix is in (rows 3–4): after the
full replay the root graph itself holds 4 machines, its two behavior-reference child graphs
hold 11 and 3 of their own, and one of those two children has its own further
behavior-reference child holding 3 more — 4 + 11 + 3 + 3 = 21, against 15 at construction.

| fix | `out.var` mismatches | distinct var names | engine `out.evt` total | event names seen | state machines found (construction → after replay) |
|---|---|---|---|---|---|
| baseline | 2,097 | 58 | 0 | 48 | 1 → 1 |
| + GUESS 7 fix alone (`inputs.vars` no longer echoes an `out.var`) | **180** | **15** | 0 | 48 | 1 → 1 |
| + "Not done" item 3 fix alone, nested machines found and stepped (on top of GUESS 7, before any selector fix) | 180 | 15 | **35** | **50** | **15 → 21** |
| + selector fix too (`hkbManualSelectorGenerator`/`BSBoneSwitchGenerator` step one branch, not all) — this pass's final state | 180 | 15 | **12** | **48** | **15 → 21** |

Reading the table: **dropping the input-var echo (GUESS 7) alone accounts for the entire
drop in `out.var` mismatches, 2,097 → 180** — neither the nesting fix nor the selector fix
changes that number at all (both rows after it stay at 180/15). Before the nesting fix, the
engine produced **0** `out.evt` of any kind, because the only state machine it ever found and
stepped (`Master_Behavior`) has no state this trace's scenario ever leaves, so nothing under
it — clip, modifier, nested machine, or the manual selector at the root of the real locomotion
tree — was ever reachable to begin with; **the selector over-stepping bug was latent until
the nesting fix made the selector reachable at all.** Once nesting is fixed, the engine
over-produces `out.evt` (35 total, across 50 distinct names, two more than the trace's own
48) — every selector branch, not only the selected one, firing its own clip's trigger. The
selector fix then **narrows that back down to 12** `out.evt` total across **48** names (the
same 48 the trace itself has), not 35 across 50: it reduces over-production, it does not by
itself unlock stepping the real graph at all (that is the nesting fix's own effect) and it is
not characterised here as the sole cause of anything, since without the nesting fix its own
bug never had anything to act on.

## After every fix in this pass

- **180 of 180 compared `out.var` instances mismatch (0 matched)**, across **15** distinct
  variable names, none of which the engine reproduces at all in this scenario
  (`enginePresent`/engine value `undefined` in every case but one) — see "Remaining gap"
  below.
- **45 of 48 compared event names show a divergence; 3 fully match** (`AnimObjectUnequip`,
  `BeginWeaponDraw`, `InterruptCast`). Aggregated across every event name: the trace carries
  169 `out.evt` instances in total, the engine produces 12, and 11 of those land on the same
  frame as the trace's own — **6.5% of the trace's own `out.evt` instances are reproduced on
  the same frame.**
- **First divergence: frame 385**, an `out.var` (`SpeedSampled`) the trace has that the engine
  never produces — a real content gap (see below), not an artifact of any defect above.
- **15 distinct state machines found at construction (before any frame is stepped), 21 after
  the full replay** (every state the trace's own scenario actually enters has had its own
  nested machines discovered too) — up from 1 either way before this pass's fixes.

## Remaining gap (not fixed this pass)

Every remaining variable mismatch, and the large majority of remaining event mismatches, trace
to generator classes `engine/README.md` "Not done" already lists as out of scope: a modifier
class this package does not implement (`BSSpeedSamplerModifier`, which `SpeedSampled`'s own
147 mismatches trace to — a no-op in this package, "Not done"'s own list), and a generator tree
other than `hkbStateMachine`/`hkbClipGenerator`/`hkbBehaviorReferenceGenerator`/
`hkbModifierGenerator`/`hkbManualSelectorGenerator`/`BSBoneSwitchGenerator` (a blender, a bone
switch's own per-bone branches, a manual selector reached through something this package does
not step) hiding a clip, modifier or further nested machine this package has no rule to reach.
None of these is a new finding this pass contributes beyond what "Not done" already named;
picking among them for a fourth fix was not one of this pass's chosen gaps, since each would
need either a pose/skeleton model this package does not have (bone switch, blend weights) or a
physics/sampling computation outside `SCOPE.md`'s stated reach (`BSSpeedSamplerModifier`), not
a guess that follows cleanly from the evidence the way the fixes above did.

## Guesses confirmed/refuted by the first crossed trace

- **GUESS 7 (variable writes), refuted, restated**: an `inputs.vars` write does not itself
  produce an `out.var`; consistent with the first crossed trace showing 0 frames where a
  variable carries both an `in.var` and an `out.var` (`first-trace-observations.md`
  observation 6). Measured effect, isolated: `out.var` mismatches 2,097 → 180.
- **"Not done" item 3 (nested state machines without a behavior reference), partially
  addressed**: a state machine nested directly under another state's generator subtree is now
  found and stepped, gated on that containing state being current. Measured effect, isolated
  on top of the GUESS 7 fix: state machines found 1 → **15 at construction, 21 after the full
  replay** (every state the trace's own scenario enters has had its own nested machines
  discovered too by the time the trace ends); engine `out.evt` total 0 → 35 (across 50
  distinct names, more than the trace's own 48 — the selector fix below narrows this).
- **A new guess, not previously numbered**: `hkbManualSelectorGenerator`/
  `BSBoneSwitchGenerator` select exactly one branch, read through `selectedGeneratorIndex`'s
  own variable binding (or, for `BSBoneSwitchGenerator`, always `pDefaultGenerator` — no pose
  model to pick a bone-weighted branch otherwise). Measured effect, isolated on top of the
  other two fixes: engine `out.evt` total 35 → 12, event names seen 50 → 48 (matching the
  trace's own distinct-name count, though not the same instances). No trace evidence yet
  distinguishes this guess from the alternative (stepping every branch) beyond this
  over-production reduction; the fix is motivated by the class's own name and fields, not a
  direct counter-example.
