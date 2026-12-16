# The second replay (stepper v3)

The same stepper (`engine/src/graph.ts`) against the same real behavior graph and the same
first crossed trace as `engine/docs/replay-1.md` (`DefaultMale`, `Behaviors\0_Master.hkx`,
`~/skyrim-data-extracted/clean/c9b20381e7d2f87e1fb0f736052886714e99cceb28372313465c56b15c2bc872.jsonl`),
via the same `engine/src/replay.ts`. Clean side (D289): every number below is an aggregate
count this package's own `replay.ts` computed; no raw trace line and no value copied from the
trace appears below.

Command (from `projects/skyrim`, unchanged from replay-1):

```sh
node engine/src/replay.ts --trace ~/skyrim-data-extracted/clean/c9b20381e7d2f87e1fb0f736052886714e99cceb28372313465c56b15c2bc872.jsonl \
  --data-root ~/skyrim-data-extracted/xml --behavior meshes/actors/character/behaviors/0_master.xml
```

## Starting point: replay-1's own "after every fix" numbers

- 180 of 180 compared `out.var` instances mismatch, across 15 distinct names, 147 of which
  (`SpeedSampled`) trace to `BSSpeedSamplerModifier` being a no-op (replay-1 "Remaining gap").
- 45 of 48 compared event names show a divergence, 3 fully match; the trace carries 169
  `out.evt` instances, the engine produces 12, 11 land on the same frame.
- First divergence: frame 385, `out.var SpeedSampled`, engine `undefined`.

## This pass's investigation of `BSSpeedSamplerModifier`

`BSSpeedSamplerModifier`'s own fields (`model/src/generated/classes.ts`): `enable` (bool),
`state`/`direction`/`goalSpeed`/`speedOut` (all `number`, all stored `0`/`-1` in the real
master graph's one instance, `#0011` in `0_master.xml`). Its own `variableBindingSet`
(`#0012`) binds all four to graph variables by exact `memberPath`: `state`→`iState` (var 94),
`direction`→`Direction` (var 1), `goalSpeed`→`Speed` (var 0), `speedOut`→`SpeedSampled` (var
40) — read with `python3 -I` directly against the XML and the trace's own `graph.vars`
dictionary, no reverse-engineered source. The node sits in `#0010` (`RootModifierList`), wired
in by `hkbModifierGenerator` directly under the root generator — always active, not gated on
any state, confirmed by `modifiersUnder`'s own restricted walk already reaching it today for
every frame this package steps.

Measured against the first crossed trace (`docs/first-trace-observations.md`'s own method,
`python3 -I` reading the trace file only, no engine involved): every one of the 147 frames
carrying an `out.var SpeedSampled` is a frame where `Speed` itself carries an `in.var` that
same frame, with one exception (frame 1727, where `iState` changes instead, with no `Speed`
write at all) — and the single frame where `Speed` has an `in.var` but `SpeedSampled` has no
`out.var` is frame 0 (the initial `via: "init"` frame, not a live write). This is the same
shape `first-trace-observations.md` observation 6 already established for variables in
general (`in.var`/`out.var` never share a frame) applied to this specific pair: `SpeedSampled`
changes if and only if `Speed` does (plus the one `iState`-driven exception this package's
relay cannot reproduce, having no state/direction rule at all — see below).

Fitting the 147 (frame, `Speed`, `SpeedSampled`) triples against every smoothing model this
package could justify from the class's own fields and SCOPE.md's stated unknowns — direct
relay, a fixed-time exponential or critically-damped-spring filter (`SmoothDamp`-style, swept
over its own two free parameters), a rate-limited ramp, a lookahead/extrapolation on
`Speed`'s own rate of change, and a running maximum — found no filter with an un-measured
constant that improves on direct relay's own exact-match count; every swept fit converged to
its own boundary (the filter degenerating toward relay) or produced a strictly worse
exact-match count than relay. Direct relay (`speedOut = goalSpeed`, gated on `enable`) is the
only hypothesis this package's data supports without inventing a physics constant SCOPE.md
already names an open, high-risk unknown (SCOPE.md "Biggest unknowns in the engine contract"
#1): it needs no constant at all, reads only the node's own four fields, and is the simplest
reading of a class named "sampler" with no filter-shaped field (no cutoff frequency, no
spring constant, no history buffer size) anywhere in its own data.

## GUESS 17: `BSSpeedSamplerModifier` relays `goalSpeed` to `speedOut`

Implemented (`engine/src/graph.ts`, `stepModifier`): while `enable` (read through its own
binding) holds, writes `speedOut`'s bound variable to `goalSpeed`'s bound variable's current
value, every frame, unconditionally — the same way `hkbEvaluateExpressionModifier` already
writes its own assignment target through `setVariable`. A new helper,
`boundMemberVariableName`, resolves which graph variable a `BINDING_TYPE_VARIABLE` binding on
a given member names (the mirror of `boundNumber`/`boundBool`, for a member this package
*writes* rather than reads).

| fix | `out.var` mismatches | distinct var names | `SpeedSampled`: frames / exact matches | first divergence |
|---|---|---|---|---|
| replay-1's "after every fix" (baseline for this pass) | 180 | 15 | 147 / 0 (engine always `undefined`) | frame 385, `SpeedSampled`, engine=undefined |
| + GUESS 17 (`BSSpeedSamplerModifier` relay) | **152** | **14** | 147 / **28** | frame 385, `SpeedSampled`, engine now produces a value instead of `undefined` |

Reading the table: the relay alone removes `SpeedSampled` from the list of variables the
engine *never* reproduces (14 distinct mismatching names now, down from 15 — every other
remaining variable is still `engine=undefined`, unaffected by this fix) and turns 28 of its
147 instances into exact float32 matches, 0 before. `out.var` mismatches overall fall from 180
to 152 (147 `SpeedSampled` instances minus the 28 that now match leaves 119 `SpeedSampled`
mismatches, plus the other 33 unrelated mismatches already present in replay-1 for a total of
152). The first divergence frame does not move (385 is still the first frame this package's
output disagrees with the trace at all), but its *character* changes: before this fix the
engine produced no value whatsoever; after it, the engine now produces a value for every one
of the 147 frames, 119 of them still wrong. `out.evt` numbers are unchanged by this fix (12
engine-produced, 11 on the same frame as the trace, 45 event names with a divergence): this
modifier writes no event, only `speedOut`.

## The 119 remaining `SpeedSampled` mismatches: not a new finding

No evidence this pass gathered distinguishes a specific smoothing curve from the alternatives
already ruled out above; the remaining gap is the same one replay-1 already named
(`BSSpeedSamplerModifier` needing "a physics/sampling computation outside SCOPE.md's stated
reach") in sharper form: *which* computation, not merely that one is missing. Picking a
further guess here would mean inventing a constant (a cutoff frequency, a spring stiffness)
nothing in the loaded data states, the same objection SCOPE.md's own item 1 already raises for
this exact variable — not attempted this pass.

## The second gap looked at: events the engine never produces

Per-name counts, `out.evt` (replay-1's final state, unchanged by GUESS 17): the two biggest
single names by trace instance count are `FootLeft` (29 of the trace's own 169 `out.evt`
instances, 17%) and `FootRight` (28, 17%) — together 34% of every `out.evt` instance in the
trace, both still at `engine x0` after GUESS 17. Traced (clean side, `python3 -I` against the
XML only) to clip-level triggers (`hkbClipTriggerArray`) on `hkbClipGenerator` nodes reached
through `MT_Behavior.hkx`'s own `hkbBlenderGenerator` trees (e.g. `#0399`, "MT_ForwardBlend",
one of eight `hkbBlenderGenerator.children` under the locomotion state's
`BSCyclicBlendTransitionGenerator.pBlenderGenerator`) — a generator class
`engine/README.md` "Not done" already lists as opaque for its *blend weight* (this package's
generic field walk already reaches every blender child's clip, since a blender's fields are
ordinary refs the restricted walk's generic branch visits; the fields with `FootLeft`'s own
clip trigger (e.g. `#0076`/`#0077`'s own neighbours, the forward-locomotion clips directly
under `MT_ForwardBlend`'s five children) carry no trigger at all on the clips this package
finds there — `triggers: null` on every one of `#0402`/`#0404`/`#0406`/`#0408`/`#0410`
checked). The foot-strike triggers this package did find (10 matching `id` 35, "FootLeft",
across ten distinct clip-trigger arrays) belong to turn clips
(`MT_TurnLeftSlow`/`MT_TurnLeft60`/… and their sneak counterparts), not the forward-locomotion
clips this trace's own scenario (a straight run) actually exercises — so even a full blend
(weighted selection across a blender's children, picking the clip a real character's forward
speed would select) would still need the *right* clip among a blender's children to carry
`FootLeft`'s own trigger, which this pass's reading of `mt_behavior.xml` did not locate for
the forward-run case this trace drives. Picking among the generator classes this would need
(full `hkbBlenderGenerator` weighted blending, or the specific locomotion clip a real forward
run plays and that clip's own annotation data, wherever it is) was not something this pass's
evidence settled into one fix the way GUESS 17 did; `SCOPE.md`'s own estimate for
`hkbBlenderGenerator` ("medium-low confidence", "1,493 are parametric and 1,358 sync cycles")
already flags this as more than a one-fix gap. Not attempted this pass; left as the next
biggest named gap for a future pass, not a new finding beyond locating it more precisely than
replay-1's "a blender... hiding a clip" already did.

## Guesses confirmed/refuted this pass

- **GUESS 17 (new): `BSSpeedSamplerModifier` relays `goalSpeed` to `speedOut`, gated on
  `enable`, each read/written through its own variable binding.** Partially confirmed: the
  relay reproduces the trace's own `SpeedSampled` value exactly on 28 of 147 instances (0
  before this fix, when the class was a no-op); it is not shown to be the complete rule — 119
  instances still mismatch, and no simpler or more complex filter this pass tried (exponential,
  critically-damped spring, rate limit, extrapolation, running maximum, each swept over its own
  free parameter) improved on relay's own exact-match count, so the remaining gap is reported,
  not guessed away with an unmeasured constant.
- Every other guess from `engine/README.md`'s "Guessed semantics" and replay-1's own
  confirmed/refuted list is unchanged by this pass: GUESS 17 touches only
  `BSSpeedSamplerModifier`, a class none of the others describe.
