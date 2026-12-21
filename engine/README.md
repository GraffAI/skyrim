# engine: a minimal behavior-graph stepper

006 M78, extended by a follow-up (issue #682), then by a second follow-up adding clip
triggers and modifier stepping (addenda in `docs/design/006-m78-stepper-v0.md`).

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
- **`hkbClipGenerator`**: tracks local time (`startTime` plus elapsed, scaled by
  `playbackSpeed`, itself read through a variable binding where one is present), and loops
  modulo nothing in particular — there is no clip length in the loaded data (animation
  decoding is out of scope, `SCOPE.md`), so local time itself accumulates without bound
  regardless of `mode`; nothing reads the pose. **Clip triggers** (`triggers.triggers`): each
  trigger fires its own `event` by id when the clip's local time crosses the trigger's
  `localTime` this frame (see "Clip triggers" below) — the caller may supply the clip's
  animation a duration through `GraphOptions.clipDurations` (by `animationName`), since no
  duration is in the loaded data; with one, and `mode: MODE_LOOPING`, a non-`acyclic` trigger
  fires once per loop it crosses (more than once in a frame that crosses more than one loop);
  without one, or `acyclic`, or any other `mode`, a trigger fires at most once, ever
  (GUESS, see "Clip triggers"). A `relativeToEndOfClip` trigger is never fired: there is no
  clean-side rule for "end of clip" without a measured length (see "Not done"). A clip whose
  own `triggers` is `null` instead reads from `GraphOptions.animTriggers` (by clip generator
  name), when the caller supplies one: `meshes/animationdatasinglefile.txt`'s own per-clip
  trigger data, the source `MT_Behavior.hkx`'s forward-locomotion clips actually carry their
  `FootLeft`/`FootRight` triggers in (GUESS 19, `engine/docs/blend-1.md`).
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
- **Modifiers** (`hkbModifierGenerator`, `hkbModifierList`): `hkbModifierGenerator` wires one
  modifier object (or an `hkbModifierList`'s nested list of them) in beside its own
  `generator`; neither it nor `hkbModifierList` is itself a modifier with behavior, only
  wiring (see "Modifiers" below). A modifier reached this way, from a stepped state's current
  generator, is stepped once every frame (its own data, not a fixed set from construction —
  a modifier found under a state the machine has since left is not stepped, unlike a
  behavior-reference child, see "Guessed semantics" 9b). Five modifier classes are
  implemented, each marked GUESS (see "Modifiers"): `hkbEvaluateExpressionModifier`,
  `BSEventOnFalseToTrueModifier`, `BSEventEveryNEventsModifier`, `BSSpeedSamplerModifier`
  (GUESS 17, `engine/docs/replay-2.md`), `hkbEventDrivenModifier` (GUESS 18,
  `engine/docs/replay-3.md`: itself wiring around an activate/deactivate gate, not a modifier
  with its own behavior, the same way `hkbModifierGenerator`/`hkbModifierList` are). Every
  other modifier class this package's data shows is a no-op (see "Not done").
- Every other generator class (blenders, bone switches, manual selectors, and the rest) is
  opaque: present as a node with no behavior; a clip, modifier or behavior reference reached
  only through one of these is not found or stepped (see "Not done").
- **Blending transition effects** and nested state machines reached without a behavior
  reference (a state's generator subtree containing another `hkbStateMachine` directly, not
  through `hkbBehaviorReferenceGenerator`) are still not evaluated by v0 (see "Not done").

`step(dt, inputs)` advances every state machine in the graph, and every behavior-reference
child graph, by one frame: applies `inputs.vars` (by name) as `in.var` writes, delivers
`inputs.events` (by name) in order to this graph and to every child, lets each delivered event
try every active state machine's transitions, steps every modifier reachable from each
machine's current state (GUESS, "Modifiers"), advances every active `hkbClipGenerator`'s local
time by `dt` and fires any clip trigger it crosses (GUESS, "Clip triggers"), and returns the
out events and out variable changes produced (this graph's own, plus every child's), in the
shape the trace format's `out.evt`/`out.var` kinds record.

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

### Clip triggers (addendum item 1)

11. **A clip trigger fires once per period it crosses, but only when the caller supplies that
    clip's duration**: nothing in the loaded behavior XML states a clip's length (`SCOPE.md`);
    `GraphOptions.clipDurations` (by `animationName`) lets a future caller (a replay) supply
    one. Given a duration and `mode: MODE_LOOPING`, a non-`acyclic` trigger fires once for each
    multiple of that duration the clip's local time crosses this frame, `countCrossings`
    (`src/graph.ts`) — including more than once if `dt` crossed more than one period. Without a
    known duration, or for an `acyclic` trigger, or any `mode` other than `MODE_LOOPING`, the
    trigger instead fires at most once, ever, the first time local time crosses its `localTime`
    (tracked per clip instance in `ClipState.firedOnce`) — the only rule this package can state
    without a period to repeat the crossing on: "loop" is not knowable without a length, so a
    trigger with no known length is read as happening once, not never and not forever.
12. **A `relativeToEndOfClip` trigger is never fired.** This package has no clean-side rule for
    what "end of clip" means without a measured clip length (no data gives one), so these
    triggers stay opaque, the same as `isAnnotation` (read, not distinguished from any other
    trigger — this package has no rule for what an annotation trigger does differently).

### Modifiers (addendum item 2)

13. **`hkbEvaluateExpressionModifier` evaluates each `expressionsData` entry with the same
    grammar transition conditions use** (`evalSimpleExpression`: a variable compared with a
    numeric constant, or a bare, optionally negated, boolean variable name) and writes the
    boolean result to the graph variable at `assignmentVariableIndex` (GUESS: a boolean 0/1,
    since the field carries no type hint beyond being an index into the same variable array
    `evalSimpleExpression` already reads); `assignmentEventIndex`, when non-negative, fires
    unconditionally every frame the modifier is stepped (GUESS: `eventMode`'s four stated
    send-timing variants — every frame once true, once, on false-to-true, while true — are
    read but not honoured; this package picks the simplest reading, firing every time, over
    tracking a history per expression entry it has no further data to justify). An expression
    this package cannot parse is a no-op for that entry, the same as an unparseable transition
    condition is always true.
14. **`BSEventOnFalseToTrueModifier` fires each of its (up to three) paired events the frame
    its own test variable (`bVariableToTestN`) goes from false to true**, when that pair's own
    `bEnableEventN` is set (GUESS: tracked per node, across steps, as the pair's previous
    value — the class's own name states exactly this transition, not a one-shot condition, so
    the modifier must remember the prior frame's value to detect it).
15. **`BSEventEveryNEventsModifier` counts a delivered occurrence of `eventToCheckFor` and
    fires `eventToSend` once the running count reaches `numberOfEventsBeforeSend`, then resets
    the count to 0** (GUESS: "events" in the class's own name are read as graph events, the
    only kind this package's event queue carries; `minimumNumberOfEventsBeforeSend` and
    `randomizeNumberOfEvents` state a randomised threshold between the two fields that this
    package has no rule to pick within — no data states the distribution — so the fixed
    `numberOfEventsBeforeSend` is used every time, unconditionally, the simplest reading that
    ignores a random element it cannot reproduce deterministically anyway).

17. **`BSSpeedSamplerModifier` relays `goalSpeed` to `speedOut`, each read/written through its
    own `variableBindingSet`, while `enable` holds** (GUESS, `engine/docs/replay-2.md`: the
    only hypothesis this package's data supports without inventing a physics/filter constant
    SCOPE.md already names an open, high-risk unknown — no cutoff frequency, spring constant,
    or history-buffer field is present in the class's own data; `state`/`direction` are read
    through their own bindings too but not otherwise used, since nothing in the data states
    what either one should gate). Settled by the first crossed trace: see "Confirmed/refuted"
    below.
18. **`hkbEventDrivenModifier` is wiring, not a modifier with its own behavior** (GUESS,
    `engine/docs/replay-3.md`): like `hkbModifierGenerator`/`hkbModifierList`, it only gates
    whether its own `modifier` steps, tracked as a per-node active flag (`isActive` itself is
    `SERIALIZE_IGNORED`, not in the loaded data) starting from `activeByDefault`, flipped to
    `true` the step `activateEventId`'s own event is delivered, to `false` the step
    `deactivateEventId`'s is (both checked by exact id; a deactivate in the same step as an
    activate wins — GUESS, no data states an order). While active, the wrapped `modifier`
    (unwrapped through `hkbModifierList` too) steps once, through the same per-class dispatch
    every other modifier uses. Two new traces checked this class is reachable and does not
    regress anything; the branch does run on two of the three traces (`weaponDrawEDM`/
    `weaponSheatheEDM` in `0_master.xml`, 1,200/1,480 activations), but the gate never opens
    on any trace available, since `activateEventId`/`deactivateEventId` read only
    `inputs.events`, never an event the graph itself just emitted — see `engine/docs/
    replay-3.md`'s own "Open question for the next pass".
19. **A clip generator with `triggers: null` fires from `meshes/animationdatasinglefile.txt`
    instead, keyed by the clip generator's own `name`** (GUESS 19, `engine/docs/blend-1.md`):
    every forward-locomotion clip under `MT_Behavior.hkx`'s blenders has no trigger array of
    its own in the behavior XML, but this text file (already read elsewhere in this project
    for aggregate census counts only) carries the same `FootLeft`/`FootRight` triggers with
    their own local times, keyed by the clip's own generator name rather than `animationName`
    (several distinct clip names share one animation at different `playbackSpeed`s, each its
    own distinct entry in this file). Read with `acyclic: false`, `relativeToEndOfClip:
    false`, `isAnnotation: false` (GUESS: this file carries none of the three), through the
    same `clipTriggerCount` rule as a behavior-XML trigger (GUESS 11/12 apply unchanged). Does
    not implement blend-weight selection among a blender's children (still "Not done"): every
    child this package's existing generic walk already reaches fires on its own schedule, so
    this measurably over-produces `FootLeft`/`FootRight` rather than picking the one clip a
    real forward run would actually play — see `engine/docs/blend-1.md`.

None of these is measured against the real engine; each is a specific, falsifiable guess a
trace can test later.

### Confirmed/refuted by the first crossed trace (`engine/docs/replay-1.md`)

The first full replay against the real graph (`DefaultMale`, `Behaviors\0_Master.hkx`),
driven by the first crossed trace, settled three of the above and added one new guess, each
with counts only in `engine/docs/replay-1.md` (no raw trace line or value is repeated here):

- **GUESS 7, refuted, restated**: an `inputs.vars` write no longer produces its own `out.var`
  (it still updates storage) — the first crossed trace never carries both an `in.var` and an
  `out.var` for the same variable in one frame, so an input write and a graph-computed change
  cannot be the same kind of thing the trace format records. Measured in isolation, this fix
  alone drops `out.var` mismatches from 2,097 to 180 — the whole drop; the next two fixes
  change that number no further.
- **"Not done" item 3, partially addressed**: a state machine nested directly under another
  state's own generator subtree (no behavior reference in between) is now found and stepped,
  gated on that containing state being current (`Graph.activateState`) — found once, the first
  time its containing state is entered, then kept for the Graph's life (GUESS, extending GUESS
  9b's "kept forever once found" rule to this case too; not measured either). Before this fix,
  the engine's construction-time walk found and stepped only the outermost state machine in
  the real graph (1); after it, 15 — and, measured in isolation on top of the GUESS 7 fix, the
  engine's own `out.evt` total goes from 0 to 35 (across 50 distinct names, more than the
  trace's own 48: this fix alone does not stop a manual selector's every branch firing at
  once, see the next item).
16. **A new guess: `hkbManualSelectorGenerator` steps only its `selectedGeneratorIndex`
    branch** (read through its own `variableBindingSet` where one binds that member, the same
    way `playbackSpeed`/`startStateId` already are), not every branch in `generators`; a
    `BSBoneSwitchGenerator` steps only its own `pDefaultGenerator`, never any of its
    per-bone-weighted `ChildrenA` (this package has no pose/skeleton model to resolve which
    bone applies). Measured in isolation on top of the other two fixes: the engine's own
    `out.evt` total drops from 35 (50 names) to 12 (48 names, matching the trace's own
    distinct-name count) — a reduction in over-production, not the sole cause of every
    spurious event the first replay reported (that bug was latent until the nesting fix above
    made the real selector reachable at all). Motivated by each class's own name and fields
    (exactly one alternative is ever "selected"/"default"), not by a direct trace
    counter-example beyond this measured reduction.

### Confirmed/refuted by the second replay (`engine/docs/replay-2.md`)

- **GUESS 17, partially confirmed**: `BSSpeedSamplerModifier`'s relay reproduces the trace's
  own `SpeedSampled` value exactly on 28 of 147 compared instances (0 before this fix, when
  the class was a no-op) — the first time this package ever produces a value for this
  variable at all. Not the complete rule: 119 instances still mismatch, and no simpler or
  more complex smoothing filter this pass tried (swept over its own free parameters) improved
  on relay's own exact-match count, so the remaining 119 are reported as a gap, not guessed
  away with an unmeasured constant.
- **A gap located more precisely, not newly found**: `FootLeft`/`FootRight`, the two biggest
  single `out.evt` names by trace instance count (29 and 28 of the trace's own 169, 34%
  together), trace to `hkbClipGenerator` triggers reached only through `MT_Behavior.hkx`'s own
  `hkbBlenderGenerator` trees — `engine/README.md` "Not done" already named blenders as
  opaque for their blend weight; this pass's own reading of `mt_behavior.xml` found that even
  this package's existing generic field walk (which already reaches every blender child's
  clip, since a blender's own fields are ordinary refs) finds no clip-trigger array at all on
  the forward-locomotion clips this trace's own scenario (a straight run) actually plays —
  the `id 35` ("FootLeft") triggers this pass did find all belong to turn clips, not forward
  locomotion. Not attempted this pass (see `engine/docs/replay-2.md`'s own "second gap"
  section); `SCOPE.md`'s own "medium-low confidence" estimate for `hkbBlenderGenerator`
  already flags this as more than a one-fix gap.

### Confirmed/refuted by the combat and sneak/turn traces (`engine/docs/replay-3.md`)

- **New guess, GUESS 18, confirmed by construction, not by a moved count**:
  `hkbEventDrivenModifier` is wiring around an activate/deactivate event gate, not a modifier
  with its own behavior — the only reading its own fields admit
  (`activateEventId`/`deactivateEventId`/`activeByDefault` name exactly an on/off gate, and
  `isActive` itself is `SERIALIZE_IGNORED`, not loaded data this package could read a rule
  from instead). Implemented and re-measured on all three traces (`c9b20381…`, the combat
  trace, the sneak/turn trace): no regression on any of the three (`node --test
  'test/*.test.ts'`, 42/42, including this pass's own new `stepper-modifier-eventdriven`
  fixture and test; every trace's own `out.var`/`out.evt` summary unchanged from before the
  fix). The branch does run: `0_master.xml`'s `#0257`/`weaponDrawEDM` and
  `#0261`/`weaponSheatheEDM` activate/deactivate 1,200 times on `c9b20381…` and 1,480 times
  on the combat trace, but the gate never opens on any trace available to this pass, since
  `weaponDraw`/`weaponSheathe` reach the graph in both only as `out.evt` (an event the graph
  itself produced), never as `inputs.events` (what `activateEventId`/`deactivateEventId` read)
  — see `engine/docs/replay-3.md`'s own "Open question for the next pass": should an event the
  graph emits this same step also reach this gate, and in what order relative to clip
  triggers? `mt_behavior.xml`'s `HeadTrackOn_EDM`/`HeadTrackOff_EDM` sit under a state neither
  new trace's own scenario enters at all (the separate, structural reason). So no trace
  available to this pass shows the fix changing a measured count — kept because the class's
  own data settles the question unambiguously, the same standard every other numbered GUESS
  here holds to, not because a trace confirmed the gate opening.
- **`IsSneaking`/`bAllowRotation`/`SpeedDamped` (0_master's own instance) checked specifically,
  not a one-fix gap**: searched (clean side, `python3 -I` over every character behavior file)
  for an `hkbEvaluateExpressionModifier`/`BSEventOnFalseToTrueModifier`/
  `BSEventEveryNEventsModifier` assignment target naming any of these three — none exists
  anywhere in the loaded data reachable from this package's current implementation. Each
  traces to the same already-named generator-class gap (a blender's blend weight, a manual
  selector/bone switch branch this package has no pose model to pick, or a state this
  package's walk does not reach), not a second wiring omission the way `hkbEventDrivenModifier`
  was — see `engine/docs/replay-3.md`.

### Confirmed/located by a third pass (`engine/docs/blend-1.md`)

- **GUESS 19 (new): the missing trigger data is in `meshes/animationdatasinglefile.txt`, keyed
  by clip generator name, not in any `.hkx`/behavior-XML source this package can reach** —
  confirmed directly against the real text file for `DefaultMale.txt`'s own project block: all
  five `MT_*Forward*` clips under `MT_ForwardBlend` carry exactly `FootLeft`/`FootRight` there,
  with times, matching `replay-2.md`'s own finding that the behavior XML's own trigger arrays
  are null for these clips. Implemented and measured: the engine now produces `FootLeft`/
  `FootRight` at all (0 before), but over-produces (35 of each vs the trace's 29/28, 0 frames
  matched). The 35 is not five forward-locomotion clips looping at different speeds (no
  `clipDurations` is passed, so GUESS 11 — "fires at most once, ever" — applies to every
  trigger this pass's source supplies): it is 35 distinct locomotion clip generators (every
  direction `MT_Run*`/`MT_Walk*` reaches, not only `MT_ForwardBlend`'s five children), each
  firing its own trigger exactly once, confirmed by instrumenting the stepped graph directly,
  all landing in a 16-frame span (frame 385–843). This package still has no blend-weight
  selection among a blender's children, so every reachable clip fires — the closeness of 35
  to the trace's own 29/28 is a coincidence of how many clips this trace's locomotion state
  happens to make reachable, not a rate this pass derived; see `engine/docs/blend-1.md`. The
  var-comparison totals (28 matches, 152 mismatches) and the first divergence (frame 385,
  `SpeedSampled`, GUESS 17's own gap) are unchanged: this fix writes no variable.

## Not done (v0, as extended)

- Generator trees other than `hkbStateMachine`/`hkbClipGenerator`/`hkbBehaviorReferenceGenerator`/
  `hkbModifierGenerator`/`hkbManualSelectorGenerator`/`BSBoneSwitchGenerator` (a blender, a
  manual selector's own unselected branches, a bone switch's own bone-weighted `ChildrenA`) do
  not run; a state whose generator is one of these has no pose and produces no node-local
  output, and a behavior reference or nested state machine reached only through one of them
  (not directly under a stepped state's own generator, or under a manual selector's selected
  branch/a bone switch's `pDefaultGenerator`) is not found or stepped.
- Blending transition effects on a transition are read but not evaluated; a condition is now
  evaluated for its two simple forms (see "Guessed semantics" 10), everything else about a
  transition's `condition` stays unevaluated.
- A nested state machine's own lifetime is not re-derived from its parent's *current* state
  each frame, only from the state that first held it (same GUESS 9b extension as a behavior
  reference's own child lifetime, "Guessed semantics" above, "first crossed trace" section):
  once found, a nested machine keeps stepping for the Graph's life, whether or not the
  containing state is still current.
- Multiple actors/graphs are out of scope: one root `Graph` steps its own tree plus every
  behavior-reference child reachable from it; two unrelated `Graph`s never interact.
- Variable bindings apply to two members only (`playbackSpeed`, `startStateId`); every other
  bindable member, and every character-property binding, is read but not applied.
- A `relativeToEndOfClip` clip trigger is never fired; `isAnnotation` is read but not
  distinguished from any other trigger (see "Guessed semantics" 12).
- **Every modifier class other than the five implemented
  (`hkbEvaluateExpressionModifier`, `BSEventOnFalseToTrueModifier`,
  `BSEventEveryNEventsModifier`, see "Guessed semantics" 13–15; `BSSpeedSamplerModifier`, see
  "Guessed semantics" 17 and `engine/docs/replay-2.md`; `hkbEventDrivenModifier`, itself only
  wiring around a gate rather than a modifier with its own behavior, see "Guessed semantics"
  18 and `engine/docs/replay-3.md`) is a no-op**: present as a
  node, inert, because its own fields carry no rule this package can read cleanly for *when*
  or *what* it would write to a graph variable or event without a reverse-engineered source —
  a PID gain, a ragdoll control block, a bone index and IK gain, a look-at target, and the
  rest, all need either a physics/animation computation this package does not implement or a
  runtime concept (a character's world position, a bone transform) this package has no model
  for at all:
  `BSDecomposeVectorModifier`, `BSDirectAtModifier`, `BSEventOnDeactivateModifier`,
  `BSGetTimeStepModifier`, `BSInterpValueModifier`, `BSIsActiveModifier`,
  `BSIStateManagerModifier`, `BSLimbIKModifier`, `BSLookAtModifier`, `BSModifyOnceModifier`,
  `BSPassByTargetTriggerModifier`, `BSRagdollContactListenerModifier`,
  `BSTimerModifier`, `BSTweenerModifier`, `hkbDampingModifier`,
  `hkbEventsFromRangeModifier`, `hkbFootIkControlsModifier`,
  `hkbFootIkModifier`, `hkbGetUpModifier`, `hkbKeyframeBonesModifier`,
  `hkbPoweredRagdollControlsModifier`, `hkbRigidBodyRagdollControlsModifier`,
  `hkbRotateCharacterModifier`, `hkbTimerModifier`, `hkbTransformVectorModifier`,
  `hkbTwistModifier`.
  Blenders/bone switches/manual selectors' own unreached branches remain the biggest named
  gap behind the trace's own two biggest missing `out.evt` names (`FootLeft`/`FootRight`,
  34% of all `out.evt` instances the first crossed trace carries) — see
  `engine/docs/replay-2.md`'s own "second gap" section.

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
that the checker would accept. **`src/replay.ts`** is that comparison, now built: given a
crossed trace and the real behavior graph (loaded through `model`'s `Loader`), it drives this
package's `Graph` frame by frame with the trace's own `in.var`/`in.evt`/`dt`, and reports how
many of the trace's own `out.var`/`out.evt` instances the engine reproduces, per name, plus the
first divergence. `engine/docs/replay-1.md` is the first such run's own numbers (counts and
percentages only, per the project's no-raw-trace-data rule); `engine/docs/replay-2.md` is the
second pass's own numbers, measured cumulatively on top of replay-1's own "after every fix"
state; `engine/docs/replay-3.md` replays the two newer clean traces (a combat trace and a
sneak/turn trace) through the same stepper, alongside the first trace for comparison.

## Gates (run from `projects/skyrim`)

```sh
nix shell --inputs-from ../.. nixpkgs#typescript -c tsc -p engine
(cd engine && node --test 'test/*.test.ts')   # corpus-dependent tests skip without ~/skyrim-data-extracted/xml
```

## Layout

| path | what |
|---|---|
| `src/graph.ts` | `Graph`: variable storage (plus bindings), event queue, state-machine stepping (plus transition conditions, state-gated nested machines and behavior references), manual-selector/bone-switch branch selection, clip triggers, modifier stepping, `step(dt, inputs)` |
| `src/trace.ts` | Turns a sequence of `step` results into trace-format JSON Lines, in the format's own canonical (round-half-even) number formatting |
| `src/replay.ts` | Drives a `Graph` with a crossed trace's own `in.var`/`in.evt`/`dt`, compares its `out.var`/`out.evt` against the trace's, per variable/event name; a CLI (`--trace`/`--data-root`/`--project`\|`--behavior`/`--anim-data`/`--anim-data-project`) |
| `src/animdata.ts` | `parseAnimationData`: reads `meshes/animationdatasinglefile.txt`'s own per-clip trigger data (GUESS 19), keyed by clip generator name |
| `test/graph.test.ts` | Hand-written fixtures (reuses `model`'s `test/fixtures/tiny`, extended) |
| `test/animdata.test.ts` | Hand-written `animationdatasinglefile.txt` framing, checked against `parseAnimationData` |
| `test/trace.test.ts` | Checks emitted traces with `tools/trace/check`, including round-half-even formatting |
| `test/replay.test.ts` | Checks the replay harness itself against this package's own traces |
| `test/corpus.test.ts` | Loads the real master graph and steps it a few frames; skips without `~/skyrim-data-extracted/xml` |
| `test/fixtures/stepper*` | Hand-written behavior graphs for each v0/follow-up feature (not game data) |
| `docs/first-trace-observations.md` | The first crossed trace's own shape, measured with no graph loaded |
| `docs/replay-1.md` | The first full replay against the real graph: aggregate counts only |
| `docs/replay-2.md` | The second replay (stepper v3): `BSSpeedSamplerModifier` (GUESS 17) measured, and the `FootLeft`/`FootRight` gap located; aggregate counts only |
| `docs/replay-3.md` | The third/fourth replays: the combat and sneak/turn traces, alongside the first trace, and later the full combat trace; `hkbEventDrivenModifier` (GUESS 18) fixed; aggregate counts only |
| `docs/blend-1.md` | Where `FootLeft`/`FootRight` actually come from (GUESS 19) and the third re-run's before/after |
