# engine: a minimal behavior-graph stepper

006 M78, extended by a follow-up (issue #682; addendum in `docs/design/006-m78-stepper-v0.md`).
Clean side (D289): written only from `model`'s typed objects — the structure the XML loader
exposes — and from `docs/trace-format.md`. No reverse-engineered source was read for this
package. Where a rule of the real game's behavior is not given by the data itself, this code
states a guess and marks it as one (see "Guessed semantics" below); it is not meant to match
the real engine yet, only to give a graph somewhere to run and a trace to check it against
later.

This package has no runtime dependencies and no install step (`model`'s conventions): Node
runs the `.ts` files directly through type stripping, erasable syntax only.

## What it does

`Graph` loads one `BehaviorFile` (from `model`) into a runnable instance:

- **Variables**: one slot per `hkbBehaviorGraphData.variableInfos` entry, named by
  `stringData.variableNames`, initialised from `variableInitialValues` (`model`'s own decoding:
  a scalar for `REAL`/`BOOL`/integer types, the resolved quad for `VECTOR4`/`QUATERNION`).
- **Events**: named by `stringData.eventNames`; a queue the caller feeds and the graph drains
  on `step`.
- **`hkbStateMachine`**: each machine holds a current state (`startStateId`'s state, initially,
  itself read through a variable binding where one is present — see "Variable bindings"). On an
  event, it tries that state's own `transitions`, then the machine's `wildcardTransitions`, in
  that order, the first matching transition only (`maxSimultaneousTransitions` is not honoured
  — a guessed simplification, see below) whose `condition` (if any) this package can evaluate
  and finds true (see "Transition conditions"). A matching transition moves the state's
  `generator` out and `exitNotifyEvents` fire on the state left, the state changes,
  `enterNotifyEvents` fire on the state entered, then `eventToSendWhenStateOrTransitionChanges`
  fires if set.
- **`hkbClipGenerator`**: opaque. It tracks local time (`startTime` plus elapsed, scaled by
  `playbackSpeed`, itself read through a variable binding where one is present), and loops
  modulo nothing in particular — there is no clip length in the loaded data (animation
  decoding is out of scope, `SCOPE.md`), so "loop" here means local time accumulates without
  bound; nothing reads it yet.
- **Variable bindings** (`hkbVariableBindingSet`): the two bound members v0 steps,
  `hkbClipGenerator.playbackSpeed` and `hkbStateMachine.startStateId`, read the bound
  variable's current value instead of the field's own stored constant (see "Guessed
  semantics"). Every other bindable member, and every `BINDING_TYPE_CHARACTER_PROPERTY`
  binding, is read but not applied — present in the data, inert, like every other
  unimplemented field.
- **Behavior references** (`hkbBehaviorReferenceGenerator`): a reference reached directly
  under one of a stepped state machine's states loads its target file (already resolved by
  `model`'s `Loader` when the behavior was loaded) and steps it as a child `Graph`, with its
  own variable and event namespaces. Every child found this way is stepped every frame for as
  long as the parent `Graph` exists, whether or not the parent's state machine is still in the
  state that held the reference (GUESS, see "Guessed semantics" below: this package has no
  rule for stopping a child when its parent leaves that state). `inputs.events` delivered to
  the parent's `step` are also delivered to every child by name; an event a child emits is
  delivered back up to the parent's own machines by name too, after the parent's own clips
  have already advanced for the frame, so it can trigger a parent transition the same frame but
  too late to affect that frame's own clip advance (see "Guessed semantics"). A cycle of
  references (file A reaches file B reaches file A) is stepped once per file along one path,
  not re-entered.
- **Transition conditions**: a transition's `condition`, where it is an `hkbExpressionCondition`
  whose `expression` is one of two simple forms — `name op constant` (`op` one of
  `== != < <= > >=`) or a bare (optionally negated) boolean variable name — gates whether the
  transition fires. Any other condition (an unrecognised expression shape, an
  `hkbStringCondition`, or none at all) is treated as always true, same as v0 always did.
- Every other generator and modifier class is opaque: present as a node with no behavior.
- **Blending transition effects** and nested state machines reached without a behavior
  reference (a state's generator subtree containing another `hkbStateMachine` directly, not
  through `hkbBehaviorReferenceGenerator`) are still not evaluated by v0 (see "Not done").

`step(dt, inputs)` advances every state machine in the graph, and every behavior-reference
child graph, by one frame: applies `inputs.vars` (by name) as `in.var` writes, delivers
`inputs.events` (by name) in order to this graph and to every child, lets each delivered event
try every active state machine's transitions, advances every active `hkbClipGenerator`'s local
time by `dt`, and returns the out events and out variable changes produced (this graph's own,
plus every child's), in the shape the trace format's `out.evt`/`out.var` kinds record.

## Guessed semantics

Everywhere the model's data does not say how the graph behaves, this package states a specific
guess rather than leaving a gap, so a later trace can show it wrong. Marked `GUESS` in the code
too:

1. **Transition order: the state's own transitions before the machine's wildcard
   transitions**, first match wins. `SCOPE.md` itself says this is inferred, not known.
2. **Only one transition fires per event per machine per frame** (`maxSimultaneousTransitions`
   is read but not enforced beyond 1); a real graph may allow more.
3. **A transition fires immediately** on a matching event (once its `condition`, if one of the
   two simple forms, holds — see below): `triggerInterval`/`initiateInterval` and any blending
   `transition` effect are still ignored by v0 — the state changes the frame the event
   arrives, with no blend.
4. **Exit-then-enter order**: exit notify events of the state being left fire before the state
   changes; enter notify events of the state being entered fire after. Whether the real engine
   interleaves these with the transition's own event differently is open.
5. **Wildcard transitions apply within one state machine only**: a `FLAG_IS_GLOBAL_WILDCARD`
   transition is treated the same as `FLAG_IS_LOCAL_WILDCARD` here — nested/global wildcard
   scope across state machines is not implemented (see "Not done"). Tested for both flags
   (`test/graph.test.ts`, `test/fixtures/stepper-local-wildcard`).
6. **`hkbClipGenerator` local time never resets or clamps**: "loop" is not implemented (no clip
   length is in the loaded data); it is simply unbounded accumulation scaled by `playbackSpeed`
   (itself read through a binding, where one applies — see 8 below).
7. **A variable write from `inputs.vars` is applied before events are delivered** within one
   `step` call; an event delivered the same frame observes the new value.
8. **Variable bindings apply only to the two members v0 itself reads**
   (`hkbClipGenerator.playbackSpeed`, `hkbStateMachine.startStateId`), by exact `memberPath`
   match, `BINDING_TYPE_VARIABLE` only; `BINDING_TYPE_CHARACTER_PROPERTY` and every other
   member are read but not applied. A bound value out of range for the member (e.g. a
   non-integer bound to `startStateId`) is used as-is, with no rounding or clamping: the data
   gives no rule for either.
9. **Behavior-reference event propagation is by exact name, both directions, one level deep**:
   an event delivered to a parent graph is also delivered to every direct behavior-reference
   child; an event a child's own machines emit is delivered back to the parent's machines the
   same frame. Nothing in the loaded data states this is how events cross a behavior reference
   — it is the most direct reading of "two graphs share an event by name" and nothing more
   structured (no scoping, no filtering by the reference's own fields, none of which this
   class carries any data for beyond `behaviorName`). A child's own variables are never shared
   with its parent (no data suggests otherwise either). Within one `step`, every machine's
   clips advance for `dt` before any child is stepped and its returned events delivered back,
   so a child event arriving this frame can still trigger a parent transition this frame, but
   arrives after that frame's own clip advance, not before it (GUESS: this ordering is not
   measured against the real engine either).
9b. **A behavior-reference child keeps stepping after its parent leaves the state that held
   the reference**: `Graph`'s children are the fixed set of `hkbBehaviorReferenceGenerator`s
   found once, by walking every stepped state machine's states at construction (see
   `behaviorRefsUnder`), not re-derived from the parent's *current* state each frame. So once
   found, a child is stepped every frame for the life of the parent `Graph`, whether or not the
   parent state machine is still in the state whose generator subtree contained that reference.
   The alternative — step only the children reachable from each machine's current state — is
   equally unmeasured; this package picked "keep stepping every child found" as the simpler
   rule, and states it as a guess rather than leaving the question open.
10. **Transition conditions**: only `hkbExpressionCondition.expression` in the two forms
    `evalSimpleExpression` recognises (a variable compared with a numeric constant; a bare,
    optionally negated, boolean variable name) is evaluated; every other condition — any other
    expression shape, `hkbStringCondition` (the model gives this package no rule for what that
    class means at runtime: its own fields carry only a string, `conditionString`), or none —
    is treated as always true, exactly as v0 already treated every condition before this
    change (GUESS 3, unchanged: still no blend, no interval).

None of these is measured against the real engine; each is a specific, falsifiable guess a
trace can test later.

## Not done (v0, as extended)

- Generator trees other than `hkbStateMachine`/`hkbClipGenerator`/`hkbBehaviorReferenceGenerator`
  (blenders, modifier lists, manual selectors) do not run; a state whose generator is one of
  these has no pose and produces no node-local output, and a behavior reference reached only
  through one of them (not directly under a stepped state's own generator) is not found or
  stepped.
- Blending transition effects on a transition are read but not evaluated; a condition is now
  evaluated for its two simple forms (see "Guessed semantics" 10), everything else about a
  transition's `condition` stays unevaluated.
- Nested state machines reached without a behavior reference (a state's generator subtree
  containing another `hkbStateMachine` directly) are not stepped; only state machines directly
  reachable from the graph's `rootGenerator`, or from a behavior reference's own root, without
  passing through an unimplemented generator or another nested state machine, are stepped.
  (`nestedMachines()` in `src/graph.ts` walks through every generator except
  `hkbStateMachine`/`hkbBehaviorReferenceGenerator` itself to find a directly-nested machine —
  so a machine under, say, an unstepped blender is still found and stepped; a machine nested
  under *another* state machine this package already stepped is not, by the same walk.)
- Multiple actors/graphs are out of scope: one root `Graph` steps its own tree plus every
  behavior-reference child reachable from it; two unrelated `Graph`s never interact.
- Variable bindings apply to two members only (`playbackSpeed`, `startStateId`); every other
  bindable member, and every character-property binding, is read but not applied.

## How this will be checked later

`Graph.step` returns `{vars, events}` keyed and shaped like the trace format's `in.var`/
`out.var`/`in.evt`/`out.evt` records (`docs/trace-format.md`). `src/trace.ts` turns a run (a
sequence of `step` calls over one `Graph`) into trace-format JSON Lines: one `run` record, one
`graph` record naming the loaded behavior's variables and events, then per frame a `frame`
line (a placeholder position/cell — this package has no actor state), a `dt` line, `in.var`/
`in.evt` lines for what was fed in — filtered to names the graph actually declares, so an
undeclared name never reaches the trace (see `docs/design/006-m78-stepper-v0.md`'s addendum) —
`out.evt`/`out.var` lines for what `step` returned. Every trace this package writes passes
`tools/trace/check` in default mode (`test/trace.test.ts` runs it). A variable's trace type is
always `real`/`bool` even for a vector/int-typed variable (`declaredVariables()`): the trace
format's own `graph.vars` closed set names only those two (`docs/trace-format.md`, OQ5;
`tools/trace/check`'s `VAR_TYPE_NAMES`), so there is no other label this package could emit
that the checker would accept. Comparing this stepper's own trace against a crossed trace of
the real engine, line by line, is future work — not part of v0 — but the shared format is what
will make that comparison possible once a crossed trace exists.

## Gates (run from `projects/skyrim`)

```sh
nix shell --inputs-from ../.. nixpkgs#typescript -c tsc -p engine
(cd engine && node --test 'test/*.test.ts')   # corpus-dependent tests skip without ~/skyrim-data-extracted/xml
```

## Layout

| path | what |
|---|---|
| `src/graph.ts` | `Graph`: variable storage (plus bindings), event queue, state-machine stepping (plus transition conditions), behavior-reference child graphs, `step(dt, inputs)` |
| `src/trace.ts` | Turns a sequence of `step` results into trace-format JSON Lines |
| `test/graph.test.ts` | Hand-written fixtures (reuses `model`'s `test/fixtures/tiny`, extended) |
| `test/trace.test.ts` | Checks emitted traces with `tools/trace/check` |
| `test/fixtures/stepper*` | Hand-written behavior graphs for each v0/follow-up feature (not game data) |
