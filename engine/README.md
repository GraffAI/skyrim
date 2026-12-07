# engine: a minimal behavior-graph stepper

006 M78. Clean side (D289): written only from `model`'s typed objects — the structure the XML
loader exposes — and from `docs/trace-format.md`. No reverse-engineered source was read for
this package. Where a rule of the real game's behavior is not given by the data itself, this
code states a guess and marks it as one (see "Guessed semantics" below); it is not meant to
match the real engine yet, only to give a graph somewhere to run and a trace to check it
against later.

This package has no runtime dependencies and no install step (`model`'s conventions): Node
runs the `.ts` files directly through type stripping, erasable syntax only.

## What it does

`Graph` loads one `BehaviorFile` (from `model`) into a runnable instance:

- **Variables**: one slot per `hkbBehaviorGraphData.variableInfos` entry, named by
  `stringData.variableNames`, initialised from `variableInitialValues` (`model`'s own decoding:
  a scalar for `REAL`/`BOOL`/integer types, the resolved quad for `VECTOR4`/`QUATERNION`).
- **Events**: named by `stringData.eventNames`; a queue the caller feeds and the graph drains
  on `step`.
- **`hkbStateMachine`**: each machine holds a current state (`startStateId`'s state, initially).
  On an event, it tries that state's own `transitions`, then the machine's
  `wildcardTransitions`, in that order, the first matching transition only (`maxSimultaneous
  Transitions` is not honoured — a guessed simplification, see below). A matching transition
  moves the state's `generator` out and `exitNotifyEvents` fire on the state left, the state
  changes, `enterNotifyEvents` fire on the state entered, then `eventToSendWhenState
  OrTransitionChanges` fires if set.
- **`hkbClipGenerator`**: opaque. It tracks local time (`startTime` plus elapsed, scaled by
  `playbackSpeed`), and loops modulo nothing in particular — there is no clip length in the
  loaded data (animation decoding is out of scope, `SCOPE.md`), so "loop" here means local
  time accumulates without bound; nothing reads it yet.
- Every other generator and modifier class is opaque: present as a node with no behavior.
- **Variable bindings** (`hkbVariableBindingSet`), **conditions** on transitions
  (`hkbExpressionCondition`/`hkbStringCondition`), **blending transition effects**, and nested
  state machines reached only through a referenced behavior file (`hkbBehaviorReferenceGenerator`)
  are not evaluated by v0 (see "Not done").

`step(dt, inputs)` advances every state machine in the graph by one frame: applies `inputs.vars`
(by name) as `in.var` writes, delivers `inputs.events` (by name) in order, lets each delivered
event try every active state machine's transitions, advances every active `hkbClipGenerator`'s
local time by `dt`, and returns the out events and out variable changes produced, in the shape
the trace format's `out.evt`/`out.var` kinds record.

## Guessed semantics

Everywhere the model's data does not say how the graph behaves, this package states a specific
guess rather than leaving a gap, so a later trace can show it wrong. Marked `GUESS` in the code
too:

1. **Transition order: the state's own transitions before the machine's wildcard
   transitions**, first match wins. `SCOPE.md` itself says this is inferred, not known.
2. **Only one transition fires per event per machine per frame** (`maxSimultaneousTransitions`
   is read but not enforced beyond 1); a real graph may allow more.
3. **A transition fires immediately** on a matching event: `triggerInterval`/`initiateInterval`
   and any `condition`/`transition` (blending effect) are ignored by v0 — the state changes the
   frame the event arrives, with no blend.
4. **Exit-then-enter order**: exit notify events of the state being left fire before the state
   changes; enter notify events of the state being entered fire after. Whether the real engine
   interleaves these with the transition's own event differently is open.
5. **Wildcard transitions apply within one state machine only**: a `FLAG_IS_GLOBAL_WILDCARD`
   transition is treated the same as `FLAG_IS_LOCAL_WILDCARD` here — nested/global wildcard
   scope across state machines is not implemented (see "Not done").
6. **`hkbClipGenerator` local time never resets or clamps**: "loop" is not implemented (no clip
   length is in the loaded data); it is simply unbounded accumulation scaled by `playbackSpeed`.
7. **A variable write from `inputs.vars` is applied before events are delivered** within one
   `step` call; an event delivered the same frame observes the new value.

## Not done (v0)

- Generator trees other than `hkbStateMachine`/`hkbClipGenerator` (blenders, modifier lists,
  manual selectors, behavior references) do not run; a state whose generator is one of these
  has no pose and produces no node-local output.
- Conditions, variable bindings and blending transition effects on a transition are read but
  not evaluated.
- Nested state machines (a state's generator subtree containing another `hkbStateMachine`) are
  not stepped; only state machines directly reachable from the graph's `rootGenerator` without
  passing through an unimplemented generator are stepped.
- Multiple actors/graphs, and `hkbBehaviorReferenceGenerator` crossing into another file, are
  out of scope for v0 (one `Graph` steps one loaded `BehaviorFile`'s own tree only).

## How this will be checked later

`Graph.step` returns `{vars, events}` keyed and shaped like the trace format's `in.var`/
`out.var`/`in.evt`/`out.evt` records (`docs/trace-format.md`). `src/trace.ts` turns a run (a
sequence of `step` calls over one `Graph`) into trace-format JSON Lines: one `run` record, one
`graph` record naming the loaded behavior's variables and events, then per frame a `frame`
line (a placeholder position/cell — this package has no actor state), a `dt` line, `in.var`/
`in.evt` lines for what was fed in, `out.evt`/`out.var` lines for what `step` returned. Every
trace this package writes passes `tools/trace/check` in default mode (`test/trace.test.ts`
runs it). Comparing this stepper's own trace against a crossed trace of the real engine, line
by line, is future work — not part of v0 — but the shared format is what will make that
comparison possible once a crossed trace exists.

## Gates (run from `projects/skyrim`)

```sh
nix shell --inputs-from ../.. nixpkgs#typescript -c tsc -p engine
(cd engine && node --test 'test/*.test.ts')   # corpus-dependent tests skip without ~/skyrim-data-extracted/xml
```

## Layout

| path | what |
|---|---|
| `src/graph.ts` | `Graph`: variable storage, event queue, state-machine stepping, `step(dt, inputs)` |
| `src/trace.ts` | Turns a sequence of `step` results into trace-format JSON Lines |
| `test/graph.test.ts` | Hand-written fixtures (reuses `model`'s `test/fixtures/tiny`, extended) |
| `test/trace.test.ts` | Checks emitted traces with `tools/trace/check` |
