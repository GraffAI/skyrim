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
