# 006 M78 — the stepper v0: a minimal behavior-graph runtime

The operator wants engine progress after a run of safeguard work (the wall, the trace checker,
`SCOPE.md`). This starts the clean-room engine itself: a `Graph` runtime, `projects/skyrim/engine`,
over the typed objects `model` already loads.

## Scope

`Graph` loads one `BehaviorFile` and runs it frame by frame: variable storage (initialised
from `hkbBehaviorGraphData.variableInitialValues`), an event queue, `hkbStateMachine` stepping
(a state's own transitions, then the machine's wildcard transitions, enter/exit notify events,
`eventToSendWhenStateOrTransitionChanges`), and `step(dt, inputs)` returning the out
events/variables it produced. `hkbClipGenerator` is opaque: it accumulates local time and has
no pose. Every other generator and modifier class is opaque — present in the tree, inert.
Variable bindings, transition conditions, blending transition effects, nested state machines
reached through `hkbBehaviorReferenceGenerator`, and multi-actor scenarios are out of scope for
v0 (`engine/README.md` "Not done").

## Clean side (D289)

Written only from `model`'s typed objects (the XML structure the loader exposes) and from
`docs/trace-format.md`. No file here reads `ORACLE.md`, `semantics/`, `tools/contract`, the
M44 record, `HANDOFF.md`, `tools/trace/cross`, or the plugin repository. `tools/wall/check`
passes over it (no marker needed: it is clean, not exempted).

## Semantics guessed so far

Everywhere the loaded data does not state a rule, `engine/src/graph.ts` states a specific
guess rather than a gap, each marked `GUESS` in the code (full text: `engine/README.md`
"Guessed semantics"):

1. A state's own transitions are tried before the machine's wildcard transitions; first match
   wins (`SCOPE.md` itself calls this inferred).
2. At most one transition fires per event per machine per frame (`maxSimultaneousTransitions`
   is read but not enforced beyond 1).
3. A matching transition fires immediately: `triggerInterval`/`initiateInterval` and any
   `condition`/blending `transition` are ignored; no blend.
4. Exit notify events of the state being left fire before the state changes; enter notify
   events of the state being entered fire after.
5. A `FLAG_IS_GLOBAL_WILDCARD` transition is treated the same as `FLAG_IS_LOCAL_WILDCARD`
   (within one state machine only; cross-machine wildcard scope is not implemented).
6. `hkbClipGenerator` local time never resets or clamps: unbounded accumulation scaled by
   `playbackSpeed` (no clip length is in the loaded data; animation decoding is out of scope).
7. A variable write from `inputs.vars` is applied before events are delivered within one
   `step` call.

None of these is measured against the real engine; each is a specific, falsifiable guess a
trace can test later.

## How traces will check it later

`src/trace.ts`'s `TraceWriter` turns a sequence of `Graph.step` calls into the trace format's
JSON Lines (`docs/trace-format.md`): one `run` record, one `graph` record naming the loaded
behavior's own variables and events, then per frame `frame`/`dt`/`in.var`/`in.evt`/`out.evt`/
`out.var` lines. `state`, `nodes`, `clip` and `motion` are not emitted by v0: this engine has
no pose and no actor position. Every trace this package writes passes `tools/trace/check` in
default mode (`engine/test/trace.test.ts` runs it as part of the zone's gates). Comparing this
stepper's own trace against a crossed trace of the real engine, line by line, is future work:
it needs a crossed trace to exist first (`tools/trace/cross`, DIRTY-SIDE, out of this package's
reach), but the shared format is what makes that comparison possible once one does.

## Tests

`engine/test/graph.test.ts` (hand-written fixtures, not game data: `test/fixtures/stepper/`,
plus `model`'s own `test/fixtures/tiny`): an event drives a state transition, a wildcard
transition fires, enter/exit notify events are emitted, variables round-trip (a REAL and a
VECTOR4 initial value), an unknown event/non-declared variable is a no-op. `engine/test/
trace.test.ts`: an emitted trace passes `tools/trace/check` in default mode. `engine/test/
corpus.test.ts`: steps a real graph a few frames without throwing; skips without
`~/skyrim-data-extracted/xml` (absent on this anchor).

## Exit

- `tsc -p engine`, `node --test 'test/*.test.ts'` (engine), `tools/wall/check`,
  `dev gates --run` on `projects/skyrim` all pass.

## Addendum: variable bindings, behavior references, transition conditions (follow-up, #682)

A follow-up to this M's ship (issue #682) fixed five review points (undeclared names in
`TraceWriter`, the vector/int `graph.vars` label, dead code in `trace.ts`, the README's nested-
machine claim, an untested wildcard flag) and extended the stepper with three of the four
items v0 left out:

- **Variable bindings** (`hkbVariableBindingSet`): `Graph` now reads a bound member's current
  value from its graph variable, instead of the field's own stored constant, for the two
  members v0 itself reads at all — `hkbClipGenerator.playbackSpeed` and
  `hkbStateMachine.startStateId` — because those are the only two numeric members this package
  reads from a bound node anywhere; a binding on any other member is still read but not
  applied, same as every other unimplemented field. Matching is exact-string on `memberPath`,
  marked `GUESS`.
- **Behavior references** (`hkbBehaviorReferenceGenerator`): a reference reached directly under
  a stepped state's own generator now loads its target (already resolved transitively by
  `model`'s `Loader` when the behavior file was loaded) and steps it as a child `Graph`, with
  its own variable and event namespaces; a reference cycle is stepped once per file along one
  path. Once found, a child keeps stepping every frame for the parent `Graph`'s whole life,
  whether or not the parent's state machine is still in the state that held the reference
  (GUESS, `engine/README.md` "Guessed semantics" #9b — the alternative, stepping only children
  under the currently active state, is equally unmeasured). Events propagate across the
  reference by exact name, both directions, one level deep, after the parent's own clips have
  already advanced for the frame, so a child event arriving this frame can still trigger a
  parent transition but too late to affect that frame's own clip advance — the most direct
  guess this package could state with the data available (see `engine/README.md` "Guessed
  semantics" #9), explicitly marked `GUESS`.
- **Transition conditions**: a transition's `hkbExpressionCondition` is now evaluated for two
  simple forms — a variable compared with a numeric constant, and a bare (optionally negated)
  boolean variable name — and gates whether the transition fires. Every other condition shape,
  and `hkbStringCondition` (whose own runtime meaning this package has no clean-side rule for:
  its only field is an opaque string), is still treated as always true, same as before this
  follow-up.

New guesses, each marked `GUESS` in `engine/src/graph.ts` and numbered 8–10 (plus 9b) in
`engine/README.md` "Guessed semantics":

8. Variable bindings apply only to `hkbClipGenerator.playbackSpeed` and
   `hkbStateMachine.startStateId`, because those are the two members this package reads from a
   bound node at all; matched by exact `memberPath`, `BINDING_TYPE_VARIABLE` only; a bound
   value out of the member's usual range is used as-is, with no rounding or clamping.
9. A behavior reference's events cross by exact name, in both directions, one level deep, with
   no scoping; a child's variables are never shared with its parent. Within one `step`, a
   child's returned events are delivered back to the parent, and can trigger a parent
   transition, only after that same frame's clips have already advanced.
9b. A behavior-reference child, once found, keeps stepping every frame for as long as its
   parent `Graph` exists, even after the parent's state machine leaves the state that held the
   reference — `Graph`'s children are fixed at construction from a walk of every stepped
   state's generator subtree, not re-derived from the current state each frame.
10. Only the two simple `hkbExpressionCondition` forms above are evaluated; everything else —
    an unrecognised expression, `hkbStringCondition`, or no condition — is always true.

None of these three is measured against the real engine any more than v0's original seven
guesses were; a trace is still the way to test them, once a crossed trace exists (out of this
package's reach, `tools/trace/cross`, DIRTY-SIDE). The fourth item scoped for this follow-up,
blending transition effects and nested state machines reached without a behavior reference,
stays out of scope: `engine/README.md` "Not done" lists it.

Tests: one hand-written fixture per new feature (`engine/test/fixtures/stepper-binding`,
`stepper-behavior-ref`, `stepper-condition`, `stepper-condition-unsupported`), plus
`stepper-local-wildcard` for the previously-untested `FLAG_IS_LOCAL_WILDCARD` case (#682 item
5) — all in `engine/test/graph.test.ts`. Corpus tests still skip without
`~/skyrim-data-extracted/xml` (absent on this anchor).

Ledger: this follow-up adds no new file counts to `SCOPE.md`/`census/CENSUS.md`; it reads the
same corpus M78 already measured (`hkbVariableBindingSet` 6482 instances/142 files,
`hkbBehaviorReferenceGenerator` 97/42, `hkbExpressionCondition` 320/63 — `census/CENSUS.md`).


## Addendum: clip triggers and modifier stepping (second follow-up)

A second follow-up extends the stepper with the two kinds of output the first real trace has
and the stepper otherwise barely produces (180 `out.var`/169 `out.evt` records in the first
trace, measured against the real engine out of this package's reach): clip triggers
(`hkbClipGenerator.triggers`) and a handful of modifier classes (`hkbModifierGenerator`/
`hkbModifierList`'s wired-in `modifier`/`modifiers`).

- **Clip triggers**: each of a clip's `triggers.triggers` fires its own `event` by id when the
  clip's local time crosses the trigger's `localTime` this frame. No behavior XML states a
  clip's duration (`SCOPE.md`, unchanged since v0), so `Graph` takes an optional per-clip
  duration from a new `GraphOptions.clipDurations` (keyed by `animationName`) — a hook a
  replay can fill in later, once it knows each animation's real length; left unset, the clip's
  "loop" stays exactly what v0 already stated (GUESS 6, unchanged: unbounded accumulation).
  Given a duration, and `mode: MODE_LOOPING`, a non-`acyclic` trigger fires once per loop
  boundary of that duration its local time crosses — more than once in one frame if `dt`
  crossed more than one loop; without a duration, or for an `acyclic` trigger, or any other
  `mode`, the trigger instead fires at most once, ever, the first time local time crosses its
  `localTime` — GUESS: without a period to repeat on, "loop" cannot mean anything more than a
  single crossing. A `relativeToEndOfClip` trigger is never fired: this package has no
  clean-side rule for "end of clip" without a measured length (`engine/README.md` "Not done").
- **Modifiers**: `hkbModifierGenerator`/`hkbModifierList` are wiring only — this package
  resolves the actual modifier object(s) they name (recursing through a nested
  `hkbModifierList`) and steps each one found under a state's *current* generator, every
  frame (unlike a behavior-reference child, a modifier is not fixed at construction: see
  `engine/README.md` "Guessed semantics" 9b for the contrast). Three modifier classes, chosen
  from the census's most common modifier classes (`census/CENSUS.md`:
  `hkbModifierGenerator` 1918/118, `hkbModifierList` 710/82, `BSIsActiveModifier` 671/95,
  `hkbEvaluateExpressionModifier` 468/66, `hkbEventDrivenModifier` 158/67,
  `BSEventOnDeactivateModifier` 98/19, `BSEventEveryNEventsModifier` 85/20 — `BSIsActiveModifier`
  and `hkbEventDrivenModifier` were measured but their own fields give no clean rule for *when*
  or *what* they would write, so neither is implemented), whose fields make their job plain
  without any reverse-engineered source, are implemented, each marked GUESS:
  `hkbEvaluateExpressionModifier` (evaluates each `expressionsData` entry with the same simple
  grammar a transition condition uses, writes the boolean result to the variable at
  `assignmentVariableIndex`, fires `assignmentEventIndex` unconditionally every step it runs —
  `eventMode`'s four stated send-timing variants are read but not honoured), and two classes
  whose own name states the rule plainly: `BSEventOnFalseToTrueModifier` (fires a paired event
  the frame its own test variable goes false-to-true, tracked per node across steps) and
  `BSEventEveryNEventsModifier` (counts a delivered event, fires its own event and resets at
  `numberOfEventsBeforeSend`, ignoring the randomised-threshold fields for want of a
  distribution to draw from). Every other modifier class this package's data shows is a
  no-op, listed by name in `engine/README.md` "Not done".

New guesses, each marked `GUESS` in `engine/src/graph.ts` and numbered 11–15 in
`engine/README.md` "Guessed semantics" (11–12 for clip triggers, 13–15 for modifiers).

Tests: one hand-written fixture per feature (`engine/test/fixtures/stepper-clip-trigger`,
`stepper-modifier-expr`, `stepper-modifier-event`), covering an acyclic trigger firing once,
a cyclic trigger with no known duration firing at most once, a cyclic trigger with a supplied
duration firing on each loop, `hkbEvaluateExpressionModifier`'s variable write and event, and
`BSEventEveryNEventsModifier`'s counting and reset — all in `engine/test/graph.test.ts`. Corpus
tests still skip without `~/skyrim-data-extracted/xml` (absent on this anchor).

Ledger: this follow-up adds no new file counts to `SCOPE.md`/`census/CENSUS.md` either; it
reads the same corpus M78 already measured, plus the modifier-class counts cited above
(`census/CENSUS.md`).


## Addendum: the first full replay against the real graph (third follow-up)

`engine/src/replay.ts` (built this follow-up) loads the real graph (`DefaultMale`,
`Behaviors\0_Master.hkx`) through `model`'s `Loader` and drives this package's `Graph` frame
by frame with the first crossed trace's own `in.var`/`in.evt`/`dt`, comparing `out.var`/
`out.evt` per name. Full numbers, aggregate only: `engine/docs/replay-1.md`.

Three defects the first real replay surfaced, fixed this follow-up:

- **GUESS 7, refuted, restated** (confirmed/refuted by the first crossed trace): an
  `inputs.vars` write no longer records its own `out.var` — no variable in the first crossed
  trace ever carries both an `in.var` and an `out.var` in the same frame. Measured in
  isolation: `out.var` mismatches 2,097 → 180 — this fix alone accounts for the whole drop;
  neither of the next two fixes changes that number further.
- **"Not done" item 3, partially addressed** (confirmed/refuted by the first crossed trace):
  a state machine nested directly under another state's own generator subtree, with no
  behavior reference in between, is now found and stepped, gated on that containing state
  being current, the same construction-time-then-kept-forever rule GUESS 9b already states
  for a behavior-reference child. Measured in isolation, on top of the GUESS 7 fix: state
  machines found 1 → **15 at construction, 21 after the full replay** (a nested machine's own
  further-nested machines or behavior-reference children are only discovered as a state
  transition first reaches them, so the count grows as the trace's own scenario enters more
  states); the engine's own `out.evt` total goes from 0 (the one machine it
  found before this fix has no state this trace's scenario leaves, so nothing under it, the
  real locomotion tree's root selector included, was reachable at all) to 35, across 50
  distinct names — two more than the trace's own 48, since this fix alone does not stop a
  manual selector's every branch from being walked at once (see the next item).
- **A new guess, not previously numbered** (16 in `engine/README.md` "Guessed semantics"):
  `hkbManualSelectorGenerator` steps only its `selectedGeneratorIndex` branch (read through
  its own binding); `BSBoneSwitchGenerator` steps only its own `pDefaultGenerator`, never any
  of its bone-weighted `ChildrenA`. Measured in isolation, on top of the other two fixes: the
  engine's own `out.evt` total goes from 35 (50 names) to 12 (48 names, matching the trace's
  own distinct-name count) — a reduction in over-production this fix is shown to cause, not
  the sole cause of every spurious event the first replay reported (that bug was latent until
  the nesting fix above made the real selector reachable at all).

Ship-review hold (#283534 on PR #775) found three further issues, fixed in the same pass:

- **P1: `addMachine` could add the same `hkbStateMachine` twice.** A state re-entered (a
  transition back to a state this machine had already left once) ran `activateState` on it
  again, which found the same already-known nested machine again and pushed a second
  `MachineState` for it — doubling that machine's own clip/modifier/transition stepping from
  the frame of the second entry on. Fixed with a reference-identity guard in `addMachine`,
  tested with a fixture that transitions into, out of, and back into a state holding a nested
  machine, checking both the machine count and that a clip advances by exactly one `dt` per
  step after the re-entry, not two. Re-measured after this fix: the engine's own `out.evt`
  total for the real trace is **12** (not 26, the uncorrected duplicate-counting figure),
  across **15 distinct state machines at construction, 21 after the full replay**.
- **P2: an earlier draft of this addendum and `engine/docs/replay-1.md` credited the
  selector fix with effects the GUESS 7 and nesting fixes actually caused**, measuring only
  the cumulative before/after state rather than each fix's own isolated effect. Both
  documents, and `childrenOf`'s own doc comment in `graph.ts`, now state each fix's measured
  effect separately (the three bullets above; one row per fix in `engine/docs/replay-1.md`
  "Each fix's own measured effect"), and no longer claim the selector fix is the "sole cause"
  of anything.
- **P3: `formatT` collapsed to `"0.000000"` for every `|t|` between 1e-7 and 1e-6**, instead
  of matching Python's own `"%.6f"` (`5.49e-7` must print `"0.000001"`, not `"0.000000"`): the
  earlier version derived its own rounding position (`keep`) from `exactDigits`' normalised
  significant-digit/exponent form, which could run negative for a value whose first
  significant digit falls past the 6th decimal place, silently discarding every digit past it
  instead of rounding on them. Fixed by rounding directly on `rawIntFrac`'s own fixed-point
  digit strings (never normalised), with a test for `5.49e-7`.

Before/after this pass's fixes overall, aggregate counts only (`engine/docs/replay-1.md`'s own
measurement, same trace, same graph): `out.var` mismatches 2,097 → 180 (0 matches either way);
event names showing any divergence 48 → 45 (0 → 3 fully matching); state machines found 1 →
**15 at construction, 21 after the full replay** (4 in the root graph, and 11 and 3 in its
two behavior-reference child graphs, one of which itself has a further child holding 3 more:
4 + 11 + 3 + 3 = 21); engine `out.evt` total 0 → 12; first divergence frame 0 → 385. The
remaining 180 `out.var` mismatches and 45 diverging event names trace to generator classes
`engine/README.md` "Not done" already lists (a modifier this package does not implement, a
generator tree other than the ones this package steps) — not a new finding, and not one of
this pass's chosen fixes.

Tests: `engine/test/fixtures/stepper-nested-machine` (a nested machine found only while its
containing state is current, a sibling nested machine under a never-entered state never
found; extended this review round with a Walking -> Idle transition re-entering Idle, to
catch the P1 duplicate-machine bug), `stepper-selector` (an `hkbManualSelectorGenerator` with
two branches, each with its own trigger, steps only the bound-selected one), plus
`trace.test.ts` cases for the round-half-even formatting fix (`2**-13`, `t = 0.0078125`) and
the P3 fix (`t = 5.49e-7`).

Ledger: this follow-up adds no new file counts to `SCOPE.md`/`census/CENSUS.md`; the real
graph it replays against is the same `0_master.xml` already in `~/skyrim-data-extracted/xml`
(not tracked in git, D358/I152).

## Second follow-up (stepper v3): `BSSpeedSamplerModifier`, and the `FootLeft`/`FootRight` gap located

`engine/docs/replay-2.md` is this pass's own numbers (aggregate counts only, per the
project's no-raw-trace-data rule), measured cumulatively on top of replay-1's own "after
every fix" state (same trace, same graph):

- **GUESS 17 (new, `engine/README.md` "Guessed semantics"): `BSSpeedSamplerModifier` relays
  `goalSpeed` to `speedOut`, each read through its own `variableBindingSet`, while `enable`
  holds.** The only hypothesis the class's own fields support without inventing a physics or
  filter constant `SCOPE.md` already names an open, high-risk unknown — no cutoff frequency,
  spring constant, or history-buffer field is in the data; several smoothing models (a fixed
  exponential or critically-damped-spring filter, a rate-limited ramp, an extrapolation on
  `Speed`'s own rate of change, a running maximum) were swept over their own free parameters
  against the first crossed trace and none improved on direct relay's own exact-match count.
  Measured effect, isolated: `SpeedSampled`'s own 147 compared instances go from 0 exact
  matches (the class was a no-op) to 28; `out.var` mismatches overall 180 → 152; distinct
  mismatching variable names 15 → 14 (`SpeedSampled` is no longer among the names the engine
  *never* produces a value for at all, though 119 of its 147 instances still mismatch — not
  shown to be the complete rule).
- **A gap located more precisely, not a new finding**: the trace's own two biggest single
  `out.evt` names by instance count, `FootLeft` (29 of 169, 17%) and `FootRight` (28, 17%),
  trace to `hkbClipGenerator` triggers reached only through `MT_Behavior.hkx`'s own
  `hkbBlenderGenerator` trees — already named opaque by `engine/README.md` "Not done". This
  pass's own reading of `mt_behavior.xml` (clean side, `python3 -I` against the XML only)
  found the forward-locomotion clips this trace's scenario (a straight run) actually plays
  (`MT_WalkForward.hkx`/`MT_RunForward.hkx`, under one blender's five children) carry no clip
  trigger at all (`triggers: null`), while the `id 35` ("FootLeft") triggers this pass did
  find belong to turn clips, not forward locomotion — so even a full weighted blend would
  still need the foot-strike data to live somewhere this pass's reading did not locate. Not
  attempted this pass; `SCOPE.md`'s own "medium-low confidence" estimate for
  `hkbBlenderGenerator` already flags full blending as more than a one-fix gap.

Before/after this pass's own fix, aggregate counts only: `out.var` mismatches 180 → 152 (28
new exact matches, all `SpeedSampled`); distinct mismatching variable names 15 → 14; `out.evt`
totals unchanged (12 engine-produced, 11 on the same frame as the trace, 45 event names with
a divergence — `BSSpeedSamplerModifier` writes no event); first divergence still frame 385
(`SpeedSampled`), now with the engine producing a value instead of `undefined`.

Tests: `engine/test/fixtures/stepper-modifier-speedsampler` (goalSpeed/speedOut bound to
distinct graph variables, `enable` itself bound too; checks the relay reads/writes through
the bindings, not the node's own always-zero stored fields, and that no write happens, in
either direction, once `enable` is false).

Ledger: this follow-up adds no new file counts to `SCOPE.md`/`census/CENSUS.md`; the real
graph it replays against is the same `0_master.xml`/`mt_behavior.xml` already in
`~/skyrim-data-extracted/xml` (not tracked in git, D358/I152).

## Third follow-up: two newer clean traces, and `hkbEventDrivenModifier` (GUESS 18)

Two more clean traces crossed since replay-2 (`4df1f645…`, a combat trace; `bac6f175…`, a
sneak/turn trace) were replayed with the same `engine/src/replay.ts` against the same real
graph. Full numbers, aggregate only: `engine/docs/replay-3.md`.

- **GUESS 18 (new, `engine/README.md` "Guessed semantics"): `hkbEventDrivenModifier` is
  wiring around an activate/deactivate event gate, not a modifier with its own behavior** —
  the same shape as `hkbModifierGenerator`/`hkbModifierList`. A per-node active flag
  (`isActive` itself is `SERIALIZE_IGNORED`, not loaded data) starts at `activeByDefault`,
  flips `true`/`false` on `activateEventId`/`deactivateEventId`'s own event names (deactivate
  wins when both arrive the same step, GUESS: no data states an order); the wrapped `modifier`
  steps once, through the same per-class dispatch, while active. Before this follow-up the
  class was not recognised by `modifiersUnder`/`stepModifier` at all, so every `modifier` it
  wrapped was unreachable — the same kind of wiring-mistaken-for-a-leaf gap
  `hkbModifierGenerator`/`hkbModifierList` themselves were before the second follow-up. The
  graph these traces replay against holds 5 instances in `0_master.xml`
  (`#0078`/`#0257`/`#0261`/`#2288`/`#2292`) and 3 in `mt_behavior.xml`
  (`#4524`/`#4526`/`#4654`) — 158 is the census total for the class across 67 files
  project-wide, not the count reachable from this graph.
  Re-measured on all three traces (`c9b20381…`, the combat trace, the sneak/turn trace):
  `node --test 'test/*.test.ts'` (42/42, including this pass's own new
  `stepper-modifier-eventdriven` fixture and test) and every trace's own `out.var`/`out.evt`
  summary are unchanged from before the fix — but the new branch does run: `0_master.xml`'s
  `#0257`/`weaponDrawEDM` and `#0261`/`weaponSheatheEDM` activate/deactivate 1,200 times on
  `c9b20381…` and 1,480 times on the combat trace (never on the sneak/turn trace). The gate
  never opens on any of the three, though, because `activateEventId`/`deactivateEventId` are
  read only against `inputs.events`, while `weaponDraw`/`weaponSheathe` appear in both traces
  that exercise this branch only as `out.evt` — an event the graph itself produced (a
  transition, a notify event, a clip trigger), never one the trace delivers as input. Open
  question for the next pass: should an event the graph emits this same step also reach this
  gate (the way `BSEventEveryNEventsModifier`'s own `eventToCheckFor` already counts an event
  the graph emitted earlier the same step, not only `inputs.events`), and in what order
  relative to this frame's own clip triggers (`advanceClips` runs after modifiers today)?
  `mt_behavior.xml`'s `HeadTrackOn_EDM`/`HeadTrackOff_EDM` sit under a state neither new
  trace's own scenario enters at all — a separate, structural reason that also keeps a count
  from moving. Kept because the class's own fields settle the wiring question unambiguously
  (the same falsifiable-guess standard every other numbered GUESS holds to), not because a
  trace confirmed the gate opening.
- **`IsSneaking`/`bAllowRotation`/`SpeedDamped` checked specifically, not a one-fix gap**:
  searched (clean side, `python3 -I` over every character behavior file sharing `0_master
  .xml`'s own variable dictionary) for an `hkbEvaluateExpressionModifier`/
  `BSEventOnFalseToTrueModifier`/`BSEventEveryNEventsModifier` writer targeting any of the
  three — none exists anywhere in the loaded data this package's implementation can reach.
  Each traces to the same already-named generator-class gap (a blender's own blend weight, a
  manual selector/bone switch branch with no pose model to pick, or a state this package's
  walk does not reach in these traces' own scenarios) — not a second wiring omission the way
  `hkbEventDrivenModifier` was. Not attempted this pass; see `engine/docs/replay-3.md`.

Before/after this pass's own fix, aggregate counts only, all three traces: unchanged (no
regression, no moved count — see `engine/docs/replay-3.md`'s own tables for the per-trace
figures).

Tests: `node --test 'test/*.test.ts'` now passes 42/42 — this pass adds
`test/fixtures/stepper-modifier-eventdriven` and its own test, exercising the gate directly
(inactive by default, no count while inactive; activates, counts, fires; deactivates, no
further count; activate+deactivate in the same step leaves it deactivated).

Ledger: this follow-up adds no new file counts to `SCOPE.md`/`census/CENSUS.md`; the two new
traces replayed against are off git (D358, in `~/skyrim-data-extracted/clean/`, not tracked).
