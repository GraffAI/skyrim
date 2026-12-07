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
