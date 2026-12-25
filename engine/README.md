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
- **What is active** is re-derived from the current states (GUESS 22): at the start, at every
  step and after every transition. A machine, clip, modifier or referenced behavior that stops
  being reachable is dropped, and starts over if it is reached again.
- **`hkbStateMachine`**: each machine holds a current state, initially its start state (GUESS
  8, 23, 29). On an event, it tries that state's own `transitions`, then the machine's
  `wildcardTransitions`, the first matching transition only whose `condition` (if any) this
  package can evaluate and finds true (see "Transition conditions"). `exitNotifyEvents` fire on
  the state left, the state changes, `enterNotifyEvents` fire on the state entered, then
  `eventToSendWhenStateOrTransitionChanges` fires if set.
- **`hkbClipGenerator`**: tracks local time (`startTime` plus elapsed, scaled by
  `playbackSpeed`), which accumulates without bound (GUESS 6); nothing reads the pose. Each
  trigger fires its event when local time crosses the trigger's time (GUESS 11, 12), from the
  clip's own array or from the animation data (GUESS 19, 30).
- **Variable bindings** (`hkbVariableBindingSet`): the bound members this package steps
  (`hkbClipGenerator.playbackSpeed`, `hkbStateMachine.startStateId`,
  `hkbManualSelectorGenerator.selectedGeneratorIndex`, `hkbBlenderGenerator.blendParameter`,
  `BSCyclicBlendTransitionGenerator.fBlendParameter`, `hkbClipGenerator.startTime`,
  `hkbBlendingTransitionEffect.duration` and a few modifier fields) read the bound
  variable's current value instead of the field's own stored constant (GUESS 8). Every other bindable member, and every
  `BINDING_TYPE_CHARACTER_PROPERTY` binding, is read but not applied. A machine's `isActive`
  and `currentStateId` and a `BSIsActiveModifier`'s `bIsActiveN` are written (GUESS 44-46).
- **Behavior references** (`hkbBehaviorReferenceGenerator`): a reachable reference loads its
  target file (already resolved by `model`'s `Loader`) as a child `Graph` with its own event
  names and the root's variables (GUESS 9, 21). A cycle of references is stepped once per file
  along one path, not re-entered.
- **Transition conditions**: a transition's `condition`, where it is an `hkbExpressionCondition`
  whose `expression` is built of simple forms — `name op constant` (`op` one of
  `== != < <= > >=`) or a bare (optionally negated) boolean variable name — gates whether the
  transition fires. Any other condition (an unrecognised expression shape, an
  `hkbStringCondition`, or none at all) is treated as always true, same as v0 always did.
- **Modifiers** (`hkbModifierGenerator`, `hkbModifierList`): `hkbModifierGenerator` wires one
  modifier object (or an `hkbModifierList`'s nested list of them) in beside its own
  `generator`; neither it nor `hkbModifierList` is itself a modifier with behavior, only
  wiring (see "Modifiers" below). A modifier reached this way, from a stepped state's current
  generator, is stepped once every frame. Ten modifier classes are
  implemented (`hkbTimerModifier`, GUESS 53-56; `BSInterpValueModifier`, GUESS 37;
  `BSIsActiveModifier`, GUESS 46; `BSModifyOnceModifier`, GUESS 69;
  `BSEventOnDeactivateModifier`, GUESS 22), each marked GUESS (see "Modifiers"): `hkbEvaluateExpressionModifier`,
  `BSEventOnFalseToTrueModifier`, `BSEventEveryNEventsModifier`, `BSSpeedSamplerModifier`
  (GUESS 17, `engine/docs/replay-2.md`), `hkbEventDrivenModifier` (GUESS 18,
  `engine/docs/replay-3.md`: itself wiring around an activate/deactivate gate, not a modifier
  with its own behavior, the same way `hkbModifierGenerator`/`hkbModifierList` are). Every
  other modifier class this package's data shows is a no-op (see "Not done").
- A parametric blender plays the two children either side of its parameter (GUESS 25), a
  synchronised one on one common cycle (GUESS 34-36, 67); a manual selector follows one
  branch (GUESS 16), a bone switch its default generator and every child (GUESS 52). Every other generator class is walked through its own child
  fields, with no behavior of its own.
- **Blending transition effects** are not blended: a state changes at once. Only the blend's
  duration is used, to delay deactivate events (GUESS 28), to run a left state's
  interpolation on (GUESS 37), to keep a dropped blend's cycle (GUESS 38), to keep a left
  event-driven modifier stepping (GUESS 40, 41), to keep a left timer counting (GUESS 55) and to
  keep what it leaves writing its bound variables (GUESS 48).

`step(dt, inputs)` applies `inputs.vars` (by name), delivers `inputs.events` in order, steps
every active modifier, then advances every active clip by `dt` and fires the triggers it
crosses. Every event the graph raises on the way is delivered back to the whole tree in the
same step (GUESS 20). It returns the out events and out variable changes, in the shape the
trace format's `out.evt`/`out.var` kinds record.

## Guessed semantics

Everywhere the model's data does not say how the graph behaves, this package states a specific
guess rather than leaving a gap, so a later trace can show it wrong. Marked `GUESS` in the code
too:

1. **Transition order: the state's own transitions before the machine's wildcard
   transitions**, first match wins. `SCOPE.md` itself says this is inferred, not known.
2. **Only one transition fires per event per machine per frame** (`maxSimultaneousTransitions`
   is read but not enforced beyond 1); a real graph may allow more.
3. **A transition fires immediately** on a matching event (once its `condition`, if one of the
   simple forms, holds — see below): any blending `transition` effect is not blended — the state
   changes the frame the event arrives. ~~`triggerInterval`/`initiateInterval` are ignored.~~
   Since GUESS 60-64 a transition with an interval flag may be dropped or held.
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
9. **Events cross behavior references by name (GUESS 31), both ways**: every event, fed in or
   raised anywhere in the tree, reaches every active modifier and machine whose graph declares
   the name, outer machines first. Nothing in the loaded data states this.
9b. ~~A behavior-reference child keeps stepping after its parent leaves the state that held the
   reference.~~ Replaced by GUESS 22 (`engine/docs/replay-4.md`).
10. **Transition conditions**: only `hkbExpressionCondition.expression` in the forms
    `evalExpression` recognises (a variable compared with a numeric constant; a bare,
    optionally negated, boolean variable name; GUESS 24) is evaluated; every other condition — any other
    expression shape, `hkbStringCondition` (the model gives this package no rule for what that
    class means at runtime: its own fields carry only a string, `conditionString`), or none —
    is treated as always true, exactly as v0 already treated every condition before this
    change (GUESS 3: still no blend; intervals are GUESS 60-64).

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
    One exception (GUESS 42): a generator that keeps its XML array in place of a shared list
    places these by the clip's length, where it has one.

### Modifiers (addendum item 2)

13. **`hkbEvaluateExpressionModifier` evaluates each `expressionsData` entry with the same
    grammar transition conditions use** (`evalExpression`: a variable compared with a
    numeric constant, or a bare, optionally negated, boolean variable name) and writes the
    boolean result to the graph variable at `assignmentVariableIndex` (GUESS: a boolean 0/1,
    since the field carries no type hint beyond being an index into the same variable array
    `evalExpression` already reads); `assignmentEventIndex`, when non-negative, fires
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
    the count to 0**; an event the graph raised counts as much as one fed in (GUESS: "events" in the class's own name are read as graph events, the
    only kind this package's event queue carries; `minimumNumberOfEventsBeforeSend` and
    `randomizeNumberOfEvents` state a randomised threshold between the two fields that this
    package has no rule to pick within — no data states the distribution — so the fixed
    `numberOfEventsBeforeSend` is used every time, unconditionally, the simplest reading that
    ignores a random element it cannot reproduce deterministically anyway).

17. **`BSSpeedSamplerModifier` looks `goalSpeed` up in the project's speed table and writes
    `speedOut`, while `enable` holds** (`engine/docs/replay-8.md`). The table is the project's
    block of `meshes/speeddatasinglefile.txt` (`src/speeddata.ts`; `--speed-data`): per `iState`
    (the node's `state`), curves at directions 0 to 0.9 (the node's `direction`), each a list of
    (out, in) speeds. From the data: the framing and the points. Inferred, and matching all 1,133
    `SpeedSampled` values of the six traces bit for bit: the curve is the first at or above the
    direction (else the first); it is linear from (0, 0) through its points; a speed past the last
    point, or a state the table lacks, passes unchanged; float32 arithmetic, weighted as
    `out0 * w + out1 * (1 - w)`. Without the table the goal speed is relayed.
18. **`hkbEventDrivenModifier` is wiring, not a modifier with its own behavior** (GUESS,
    `engine/docs/replay-3.md`): like `hkbModifierGenerator`/`hkbModifierList`, it only gates
    whether its own `modifier` steps and counts, by an active flag starting from
    `activeByDefault`, set by `activateEventId`'s event and cleared by `deactivateEventId`'s,
    whether fed in or raised by the graph (GUESS 20).
19. **A clip listed in `meshes/animationdatasinglefile.txt` takes its triggers from there**,
    by clip generator name, in place of the behavior XML's array (`engine/docs/blend-1.md`,
    revised by `engine/docs/replay-4.md`). The list carries what the XML lacks (the animation's
    own `FootLeft`, `BeginWeaponDraw`, `weaponDraw` and so on) and gives an end-of-clip trigger
    an absolute time, so GUESS 12 no longer costs anything where the list is loaded. Without
    the file, or for an unlisted clip, the XML's array is used. A shared name's list can be
    another generator's (GUESS 42).

### The attack events (`engine/docs/replay-4.md`)

Each was chosen because the full combat trace did not come out without it; the ablation table
there shows what each one is worth on the four traces.

20. **An event the graph raises (a clip trigger, a notify, a modifier's) is delivered back to
    the whole tree in the same step**, in the order raised, at most 200 per step. It is how a
    clip's `attackStop` or `00NextClip` moves its own machine on.
21. **Variables are one set by name, shared by the root and every referenced behavior**: the
    root's initial value wins, a child adds only the names the root lacks. A trace writes
    variables once, and child graphs select branches by them (`iRightHandType`).
22. **Only what is reachable through current states is active.** A state dropped that way fires
    its `exitNotifyEvents`, a modifier dropped fires `BSEventOnDeactivateModifier`'s event and
    forgets its counts, a new machine fires its start state's `enterNotifyEvents`. What a
    graph starts in is read after the first step's variable writes, silently.
23. **A transition with `FLAG_TO_NESTED_STATE_ID_IS_VALID` starts the machine under the entered
    state at `toNestedStateId`.** No count on the four traces depends on it; it is the field's
    own name.
24. **A condition joins comparisons with `&&`, `||` and parentheses**, `&&` binding tighter.
25. **A blender with `flags` bit 16 is parametric**: each child sits at its `weight` on the
    `blendParameter` axis (bit 32: the axis wraps at `max - min`), and the two either side of the
    parameter are blended, linearly by distance. On a child, or beyond the last one of an axis
    that does not wrap, that child alone. Every blender in the character behaviors with a bound
    `blendParameter` has bit 16. Other blenders keep every child at once. No pose is made.
    (Until `engine/docs/replay-7.md`: only the nearest child.) A blender without bit 1 plays both
    children of the pair, each on its own clock; no count on the six traces depends on that.
26. **A blender with `flags` bit 1 starts its clips together**, at the smallest `startTime`
    (bound or stored, GUESS 33) among its clips, nested blenders' included.
27. **A name is raised once per step.** The four traces carry one same-frame repeat of a name in
    478 `out.evt` records.
28. **A transition with a blending effect delays the deactivate events of what it leaves by
    the effect's `duration`**, read through its binding where it has one.
29. **A `START_STATE_MODE_SYNC` machine starts in the state its `syncVariableIndex` variable
    names** (`iIsInSneak`), where it has such a state.
30. **A motion-data entry of `animationdatasinglefile.txt` is a clip id and that clip's length**,
    joined to the clip blocks by id. With a length, a looping clip's triggers fire every loop
    (GUESS 11).

### Case and direction (`engine/docs/replay-6.md`)

31. **Event names match whatever their letter case** (`docs/trace-format.md` "Case"): inputs,
    clip triggers from the animation data and the once-per-step rule (GUESS 27). What the engine
    emits keeps the spelling of the graph that raises it. Variable names still match
    exactly (no crossed trace differs from the data in a variable's case). A graph that declares
    the very spelling that arrives, or that a clip trigger names, takes it as that event alone:
    `mt_behavior.xml` declares `idleFreaSorrowLoopEnter` and `IdleFreaSorrowLoopEnter` as two
    event ids, each with its own transition.
32. **A `BSCyclicBlendTransitionGenerator`'s `fBlendParameter` (bound or stored) is the blend
    parameter of its `pBlenderGenerator`**, in place of the blender's own. All 45 instances in the
    character behaviors bind it to `Direction`, over a parametric cyclic blender (`flags` 49) whose
    own `blendParameter` is unbound and 0. Its events and `fTransitionDuration` are not used.
    Without GUESS 33 four of the six traces score slightly lower (`engine/docs/replay-6.md`).
33. **A bound `hkbClipGenerator.startTime` is the variable's value when the clip becomes
    active**, not the stored number. The character behaviors bind it on 21 clips: 17 to
    `attackIntroLength` (stored 0.333; 0 on all six traces) and 4 to `attackPowerStartTime`
    (0.367 on all six).
    The strafe attack clips are among them: started at the stored 0.333 they skip `preHitFrame`
    (0.233 s) and raise `HitFrame` early.

### The speed blend (`engine/docs/replay-7.md`)

34. **A synchronised parametric blender (`flags` bits 1 and 16) runs its blended children on one
    cycle.** The cycle's length is the children's cycle lengths (clip length / `playbackSpeed`)
    mixed by GUESS 25's shares; every child is at the same fraction of its own clip (round a
    wrapping axis, one child's events are turned, GUESS 67). Evidence:
    221 of the 222 blenders bound to `SpeedSampled` have `flags` 17, and on `f88384db` the trace's
    footstep period at a steady speed, 0.961 s and 0.965 s, is that mix (0.961 s, 0.967 s;
    `replay-6.md`). `indexOfSyncMasterChild` (-1 on these) is not read. The clock is the
    outermost such blender's: a synchronised blender or cyclic blend generator under it mixes
    into the same cycle. The cycle starts at GUESS 26's start time, a place in clip time (before
    `playbackSpeed`) among the children's mixed clip lengths. A pair with no common
    timeline (a child that is not a looping or single-play clip of known length, or one of each;
    so every clip without the animation data) plays the nearer child alone, as before.
35. **A blended cycle holds each event once**: the nth occurrence of an event in one child is the
    nth in the other, at their fractions mixed by the same shares, the shorter way round the
    cycle. An occurrence only one child has stays at its own fraction. Round a wrapping axis one
    child is turned first (GUESS 67), so these are the fractions after the turn. Evidence: the data marks
    `FootLeft`/`FootRight` `FLAG_SYNC_POINT` in 15 character behaviors, and the walk and run clips put them at different fractions; a blend that raised
    both children's would double every step. That the fraction is mixed linearly is not given
    by the data.
36. **A step keeps the place it had when it joined the running blend** (`engine/docs/replay-11.md`):
    GUESS 35's mix is taken once, on the step where the occurrence first appears, and later changes
    of speed or direction change only the cycle's length. An occurrence that leaves the mix is
    forgotten; one that joins mid-cycle waits for the clock to reach it, as does a `once` event at
    the end of the cycle when the blend starts. Evidence: on `02b0e384`, recorded after the rule
    was written down (`replay-10.md`, "D"), the walks that turn from backward to forward or the
    reverse keep every step 1 to 4 frames early; with each direction's own places most of the steps
    after the turn have no engine step within 20 frames or one 19 frames off. Not given by the data.

### Damped speed (`engine/docs/replay-8.md`)

37. **`BSInterpValueModifier` writes `source + (target - source) * gain * dt * 30` to `result`**,
    each frame it is stepped while `enable` holds, and is still stepped for the blend's `duration`
    after a transition leaves its state (only modifiers under a machine that changes state; a
    whole behavior reference that is dropped does not run on). The fields are the data's (`gain`
    0.1, source and result `SpeedDamped`, target `Speed`); the factor `dt * 30` is inferred from
    the traces, where `SpeedDamped`'s step is that share of the gap on each frame length seen.
    No clamp at 1 is applied: the data gives none.

### The kept blend (`engine/docs/replay-11.md`)

38. **A synchronised blend that a blending transition drops keeps its clock and step places for
    the transition's `duration`** (`blendMoveStop` on a stop), also where a whole referenced
    behavior is dropped. It advances as the running blends do, its events unraised; a start of the
    same blender node in that time continues it. Evidence: on `02b0e384`, restarts 0.03 and
    0.13 s after a stop carry the walk's cycle on (18 steps, all within 4 frames with it, none
    without), and restarts 0.435 and 0.94 s after start a new one. The duration is GUESS 28's; that
    the clock is picked up again is not in the data.

### Block and bash (`engine/docs/replay-18.md`)

All thirteen crossed traces informed these four; none is held out.

39. **An expression `<event> if <condition>` sends the event while the condition holds, as its
    `eventMode` says**: every step, on false to true, or once while the modifier stays active.
    Switching an `hkbEventDrivenModifier` off and on does not reset it; resetting gives the same
    counts, so that is untested.
    191 expressions on 117 `hkbEvaluateExpressionModifier` nodes have the form, none with an
    assignment index. A number alone is true unless 0. The condition grammar (GUESS 24) reads
    165; 6 test a bare integer variable and 20 need more grammar, and an unread condition never
    holds. Limit: the traces need a mode but do not separate once from false-to-true.
40. **An `hkbEventDrivenModifier` left through a blend whose `eventMode` is
    `EVENT_MODE_PROCESS_ALL` is still stepped while that blend's deactivate events wait**, its
    gate and state kept; reached again, it starts over (untested: removing that changes no trace). It is how the release sound that
    `blockStop` switches on while leaving the block state is raised. Limit: the condition on the
    mode is not tested (the counts are the same without it, or with one more step only).
41. **A blend an input starts counts that input's frame**: deactivate events, and what GUESS 40
    keeps, wait the duration less that frame's `dt`. GUESS 37's interpolation and GUESS 38's
    kept blend keep the whole duration. Blends started by events the graph raises while it handles
    an input do not count it (GUESS 70). Limit: the timing is taken from the traces (11
    `blockStop` and one `attackStop`), not from the data.
42. **A clip generator does not take its name's list from the animation data when the list does
    not hold its XML triggers and does hold those of another generator of the name** (an
    exception to GUESS 19); it keeps its XML array, end-of-clip times placed by the length. 295
    generators on 259 shared names. Limits: for a name with one generator the list holds all its
    XML triggers on 6078 of 6340 only; a generator that drops the list loses the events only the
    list had (in `DefaultMale`, 2 of 119 lose a `weaponDraw`); a generator with no XML triggers is
    skipped, so 15 that share a name whose list is another's still take it.

### Payloads and bound variables (`engine/docs/replay-19.md`)

All thirteen crossed traces informed these six; none is held out.

43. **An event goes out with its `hkbStringEventPayload`'s `data`.** A trigger from the animation
    data, whose lines carry no payload, takes that of the generator's own XML trigger of the same
    event at the same time (1 ms). Limits: the list holds 46 of the 59 XML payload triggers that
    way; the other 13 are on GUESS 42's generators, which keep their XML array and so their
    payload. `SoundPlay`'s swim payload is in neither source and stays empty.
44. **A machine's bound `isActive` is true while the machine is active**, false when it stops.
45. **Its bound `currentStateId` is the current state's id**, written on entry and on a change.
46. **A `BSIsActiveModifier`'s bound `bIsActive0`-`4` are true while it is active**, the opposite
    with `bInvertActiveN`; active as any modifier is, behind an open gate, while `enable` holds.
    Limit of 44-46: written when the node starts, changes or stops, after the modifiers and before
    the clips advance (writing after the clips scores lower), so what a clip trigger starts is
    written the next step, also where that step has left it again; a flag two nodes bind takes the
    last write, not their union (the union scores lower). What a graph starts in writes nothing.
47. **An expression `<variable> = <number>` writes the variable**, once while the modifier stays
    active where its `eventMode` is `EVENT_MODE_SEND_ONCE` (all 15). Writing every step gives the
    same counts.
48. **What a blending transition drops keeps GUESS 44-46's variables until the blend ends**, when
    its deactivate events fire (GUESS 28, 41). Limit: the timing is taken from the traces.

### What is left of the variables (`engine/docs/replay-20.md`)

All thirteen crossed traces informed these four; none is held out.

49. **After a stop has written a bound flag (GUESS 44, 46), every writer that was on and still is
    writes it again on the next step**, before that step's stops. Limit: the timing is taken from
    the traces; rewriting every step scores the same.
50. **An expression modifier that a blending transition drops makes its `<variable> = <number>`
    assignments once more** (GUESS 47), in that step, before the step's modifiers. ~~So what the
    entered state assigns stands.~~ A variable both assign waits (GUESS 65). Limits: the evidence is one variable (only `bAttached = 0` ever
    changes a value); leaving out what is behind an event-driven gate is fitted.
51. **A blend lasts while any of its time is left**, counted in float32; no tolerance (GUESS 28,
    37, 38, 40, 48). Limit: float64 scores the same on the traces.
52. **A `BSBoneSwitchGenerator` runs `pDefaultGenerator` and the `pGenerator` of every
    `ChildrenA` entry** (revises GUESS 16). No pose is made. Limits: the traces reach 2 of the 69
    switches and it moves no event on them; off the traces, `blockHitStart` while moving now
    raises events and writes `IsBlockHit`, which nothing confirms.

### A combo blend (`engine/docs/replay-26.md`)

All nineteen crossed traces informed this one; none is held out.

65. **While a blend that dropped an expression modifier runs, no `<variable> = <number>` entry writes
    a variable that modifier had written**; the entry writes on the step after the blend ends, if
    its modifier is still active. A variable the dropped one did not write is written on the first
    modifier step after entry.
    A hold lasts the dropping transition's blend time, also where a zero-length transition cuts that
    blend short. Limits: the timing is taken from the traces. The stock data also reaches it at
    `bAttached` in both equip directions, unconfirmed: weapon to magic now reads 0 for the blend and
    then 1, magic to weapon 1 for the blend and then 0, and that write is lost if the entered state is
    left inside the blend.

### A state entering itself (`engine/docs/replay-28.md`)

All 25 crossed traces informed this one; none is held out.

66. **A state that enters itself starts the clips and synchronised blends under it over** when the
    transition effect's `selfTransitionMode` is `BLEND` or `RESET` (which transitions enter their own
    state at all is GUESS 71). Nested machines and modifiers keep
    what they have, nested machines their open intervals and held inputs too. Limits: one
    transition of one trace (`BLEND`); restarting every self-transition scores the same; `RESET` is from its name, untested. 18 of the 23 flagged `BLEND`/`RESET` pairs name a nested
    state, which is not entered: the old nested state's clip starts over instead. No trace reaches
    it; entering `toNestedStateId` is a follow-up. Not done: the acyclic half of
    `CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC` (it runs on, like `CONTINUE`), and the state machine's own
    `selfTransitionMode`.

### The direction blend's footsteps (`engine/docs/replay-29.md`)

67. **At a synchronised parametric blender round a wrapping axis (`flags` bits 1, 16 and 32), the
    second-listed child of the blended pair is turned round the cycle until its `FootLeft` is on the
    first-listed child's**, then GUESS 35 mixes the two. "First" and "second" are their order in the
    blender's child list, whatever their shares. Both children loop; `FootLeft` is the lowest place
    any holds, and every event of the turned child moves with it. A child without one leaves the
    pair as GUESS 35 mixes it. Length and shares are untouched, and GUESS 36 holds the turned place.
    The data marks `FootLeft` `FLAG_SYNC_POINT` but does not say what is aligned or which child
    leads. Evidence: the locked bar of `replay-25.md` on six held-out traces (`replay-27.md`).
    Limits:
    - scored only on unarmed and one-handed walks between forward and its two neighbours, at 60 fps;
      sneak, bow, crossbow, two-handed, magic and block blends follow by class, unconfirmed (the rule
      moves events in 23 of the 45 `flags` 49 blends);
    - "adopt" rests on one listed reading of the bar's clause 7; the other gives "not decided";
    - the phase jumps, by up to half a cycle, as `Direction` reaches a child from the side where that
      child is listed second (`replay-25.md` "It jumps"). GUESS 36 hides it within a walk, but a
      state that restarts its blend (GUESS 66) takes the new places at once; no trace is known to
      reach that.

### The timer (`engine/docs/replay-22.md`)

All fifteen crossed traces informed these four; none is held out. The class has `enable`,
`alarmTimeSeconds` and `alarmEvent` and no field for reset or deactivation. The traces reach one
instance, `IdleOffsetStopTimer`; the 0 s `BowRelease`, `BowReleaseFast` and `blockStopInstant`
timers and `GetUpTimerMod` follow by class, unconfirmed.

53. **An `hkbTimerModifier` raises `alarmEvent` once per activation**, on the step whose `dt`
    takes the time it has been active to `alarmTimeSeconds`, the activating step included; summed
    in float32. Limits: `>` for `>=` and a float64 sum score the same; a timer activated by what
    a modifier's event, a clip trigger or a held transition (GUESS 62, 63; taken after the modifiers
    are stepped) does is first counted on the next step.
54. **A timer that stops loses its count** and starts over. Limit: keeping an unraised count to
    resume it scores the same; keeping a raised alarm does not.
55. **A timer left through a blend that processes all events runs on while that blend's deactivate
    events wait** (as GUESS 40, 41), and can fire there. Limits: neither the mode nor the input
    frame is tested.
56. **A timer reached again while it runs on goes on**, count and raised alarm kept. Limits: rests
    on two events of one trace; the count is lost if the child graph holding the timer is dropped
    and rebuilt; a timer behind an event-driven gate (46 of the 59 in the data), reached again
    while its blend runs, starts over with its gate (GUESS 40); its count would pause while the
    gate is closed. No test covers a gated timer.

### Attack windows (`engine/docs/replay-23.md`)

All fifteen crossed traces informed these five; none is held out.

60. **A machine opens a transition's interval on its `enterEventId` and closes it on its
    `exitEventId`**, for the transitions the current state can take; a state change closes all.
61. **A `FLAG_USE_TRIGGER_INTERVAL` transition does not hear its event outside its trigger
    interval.**
62. **A transition with both flags, inside its trigger interval while its initiate interval
    (`FLAG_USE_INITIATE_INTERVAL`) is not open, is held**; it is forgotten when the trigger
    interval closes or the state is left.
63. **A held transition is taken at the end of the step after the one its initiate interval opened
    in.** Each machine holds one input, a later one replacing it, and a held transition whose
    condition is false at release is discarded. Limit of 62 and 63: from one held input on one
    trace.
64. **With the initiate flag alone, a transition outside its interval is passed over** and the next
    one is tried; it is not held. Limit: from the data's list order only; no trace offers such a
    transition.

### Trigger times (`engine/docs/replay-32.md`)

68. **A trigger time of the animation data printed as `k / 30` to six significant digits is the
    float32 of `k / 30`, except a time printed as its clip's length, which stays with that length**
    (`src/animdata.ts`). Replayed on all 25 traces (`engine/docs/replay-32.md`), all used, none held
    out: `BeginWeaponSheathe` and `FootSprintLeft` are on the frame on all cases, and no other
    name's or variable's counts change (one `FootRight`, on `44ae2707`, moves a frame closer to the
    trace's, seen on the engine before GUESS 66 and 67). Those two are at 1/30 s, printed below, so
    no other `k` and no time printed above is checked, and `k / 30` is likely, not shown. The
    exception for a clip's end is a choice, not a finding: on two walk starts in one trace the
    engine raises a `FootRight` the game does not, and moving the end times too (but not the
    lengths) removes both.

### The modify-once modifier (`engine/docs/replay-33.md`)

All 25 crossed traces are used; none is held out.

69. **A `BSModifyOnceModifier` makes its `pOnActivateModifier`'s `<variable> = <number>` assignments
    on its first step, and its `pOnDeactivateModifier`'s once it is dropped, at the end of the blend
    that drops it** (where GUESS 48's flags are written). Reached again before that, it was never
    dropped; one dropped before its first step assigns nothing. Limits: the timing is from one
    landing; re-entry within the blend is untested; one behind an `hkbEventDrivenModifier` (none in
    the data) would never be deactivated.

70. **What an event the graph raises enters while an input is handled counts from the next step**:
    its blend keeps that frame's `dt`, a timer it activates does not count the step, and its bound
    variables (GUESS 44-46) are written the step after. An input's own transition counts its frame
    as before. Limits: of the 25 traces, all used, only one landing tells it from the old reading,
    and the rule was made from that landing (`replay-33.md`); no other input's chain shows it; enter
    and exit notifies and every other raised event are treated alike, nothing showing that exit
    notifies belong; clips and expression modifiers it enters are stepped at once; a flag passed
    from a node that stops without a blend to one so entered is off for one step.

### A wildcard into the current state (`engine/docs/replay-34.md`)

71. **A wildcard transition into the state its machine is in is not taken without
    `FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE`**: no notify events, no cleared
    intervals or held input, no blend. The next transition still hears the event, and so does every
    other machine. A state's own transition into itself needs no flag. Limits: the flag is read from
    its name; all 25 traces are used ones; a recorded refusal exists only for 7 inputs; of the 212
    it skips on them, 206 change nothing a report shows, the 205 raised `IdleStop` among them, so
    whether the game treats raised events the same is not known. 194 of the 740 unflagged wildcards
    name a nested state, and are refused also when another nested state is active; untested.

### A transition from a nested state (`engine/docs/replay-35.md`)

72. **A transition with `FLAG_FROM_NESTED_STATE_ID_IS_VALID` is taken only while the machine nested
    under the current state is in `fromNestedStateId`**; otherwise the next transition hears the
    event. That machine is the one outermost active machine under the state's generator, in
    referenced behaviors too; with none or several the flag is not read (no such case in the data).
    Limits: the flag is read from its name; it was added for one refused input on a used trace, and
    the runs that adopted it gain only there, so nothing has tested it; 11 of the 13 transitions
    that carry it (bows, crossbows, bleeding out, feeding, a ritual) are on no trace; a nested
    machine that is blending counts as in the state it goes to.

### A payload event raised twice (`engine/docs/replay-37.md`)

74. **An event with a payload that is raised again in the same step is reported again where it and
    the first of its name both come from a state's enter or exit notifies**, and only the first is
    fed back (otherwise GUESS 27 merges it). The name decides what a repeat is, in any letter case;
    the payloads may differ. Limits: from three sprint frames of two used traces, two of which the
    rule was made from; a repeat within one state's list is reported too, which no trace shows (44
    cases in the data); clip repeats stay merged, nothing showing them either way.

### A state entered again while blending out (`engine/docs/replay-40.md`)

Adopted by `replay-40.md`'s run. A fit on one used trace, not yet tested on an unseen one.

75. **A state entered again while its blend out runs drops the waiting event of each deactivate
    modifier (GUESS 28) that transition reaches again.** What it does not reach is raised as before,
    as is everything when another state is entered. Limits: from one recording's 14 attacks (a used
    trace, `replay-39.md`); no other state is recorded re-entering.
76. **A kept synchronised blend of single-play clips (GUESS 38) that such a transition takes up again
    runs on round**: its events come again with each cycle of its clock, as a looping blend's, and
    those passed while it was away stay unraised. Another state that takes up the same blender node
    gets the kept clock as before. Limits: from the same 14 attacks, where the trace's hit comes about
    one clip length after the last. That the clock wraps is the weaker step: starting over when the
    state is left differs by about a frame here (12 of 14 hits on the frame against 6). For both, bash,
    block, bow, furniture, kill move, horse, stagger, jump, unarmed and two-handed states are never
    re-entered inside their blend on any recording (76 has no block, bow or furniture blend to act on).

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
    bone applies). (Its children run since GUESS 52.) Measured in isolation on top of the other two fixes: the engine's own
    `out.evt` total drops from 35 (50 names) to 12 (48 names, matching the trace's own
    distinct-name count) — a reduction in over-production, not the sole cause of every
    spurious event the first replay reported (that bug was latent until the nesting fix above
    made the real selector reachable at all). Motivated by each class's own name and fields
    (exactly one alternative is ever "selected"/"default"), not by a direct trace
    counter-example beyond this measured reduction.

### Confirmed/refuted by the second replay (`engine/docs/replay-2.md`)

- **GUESS 17 (the relay, since replaced by the table lookup above), partially confirmed**: `BSSpeedSamplerModifier`'s relay reproduces the trace's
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

- Poses, and every blend weight but the parametric pair's (GUESS 25, 34-36): `boneWeights`,
  `worldFromModelWeight` and `referencePoseWeightThreshold` are not read. A manual selector's unselected branches do not run.
- Blending transition effects on a transition are not evaluated beyond GUESS 28, 37, 38, 40, 41, 48 and 55; everything
  about a transition's `condition` beyond "Guessed semantics" 10 and 24 stays unevaluated.
- Multiple actors/graphs are out of scope: one root `Graph` steps its own tree plus every
  behavior-reference child reachable from it; two unrelated `Graph`s never interact.
- Variable bindings apply only to the members named above; every other
  bindable member, and every character-property binding, is read but not applied.
- A behavior-XML `relativeToEndOfClip` clip trigger is never fired (GUESS 19 covers it where
  the animation data is loaded, and GUESS 42's generators place theirs by the clip's length);
  `isAnnotation` is read but not distinguished from any other trigger (see "Guessed semantics" 12).
- **Every modifier class other than the ten implemented
  (`hkbEvaluateExpressionModifier`, `BSEventOnFalseToTrueModifier`,
  `BSEventEveryNEventsModifier`, see "Guessed semantics" 13–15; `BSSpeedSamplerModifier`, see
  "Guessed semantics" 17 and `engine/docs/replay-2.md`; `hkbEventDrivenModifier`, itself only
  wiring around a gate rather than a modifier with its own behavior, see "Guessed semantics"
  18 and `engine/docs/replay-3.md`; `BSInterpValueModifier`, GUESS 37; `BSIsActiveModifier`,
  GUESS 46; `hkbTimerModifier`, GUESS 53-56) is a no-op**: present as a
  node, inert, because its own fields carry no rule this package can read cleanly for *when*
  or *what* it would write to a graph variable or event without a reverse-engineered source —
  a PID gain, a ragdoll control block, a bone index and IK gain, a look-at target, and the
  rest, all need either a physics/animation computation this package does not implement or a
  runtime concept (a character's world position, a bone transform) this package has no model
  for at all:
  `BSDecomposeVectorModifier`, `BSDirectAtModifier`,
  `BSGetTimeStepModifier`,
  `BSIStateManagerModifier`, `BSLimbIKModifier`, `BSLookAtModifier`,
  `BSPassByTargetTriggerModifier`, `BSRagdollContactListenerModifier`,
  `BSTimerModifier`, `BSTweenerModifier`, `hkbDampingModifier`,
  `hkbEventsFromRangeModifier`, `hkbFootIkControlsModifier`,
  `hkbFootIkModifier`, `hkbGetUpModifier`, `hkbKeyframeBonesModifier`,
  `hkbPoweredRagdollControlsModifier`, `hkbRigidBodyRagdollControlsModifier`,
  `hkbRotateCharacterModifier`, `hkbTransformVectorModifier`,
  `hkbTwistModifier`.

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

## Replaying the traces

**All multi-trace replays go through `src/replay-all.ts`**, never a loop of your own: its runs
have at most 4 replay processes between them, at low priority. The cap is per user's home folder
and does not cover a loop that calls `src/replay.ts` itself. From `projects/skyrim`:

```sh
node engine/src/replay-all.ts <outdir> [sha-prefix ...]                   # every trace in ~/skyrim-data-extracted/clean
node engine/src/replay-all.ts <after> --compare <before>                  # marks a fall in same-frame events or ok variables
node engine/src/replay-all.ts <before> --engine <other checkout>/projects/skyrim/engine
```

Each trace is replayed plain (`--speed-data`) and full (also `--anim-data`), as `docs/replay-9.md`
"Commands"; each report is `<outdir>/<sha8>.<mode>.txt`. Per trace and mode, and in total, it
prints: `events` (non-footstep `out.evt` same frame / engine / trace), `names` (event names that
differ, footsteps included), `vars` (ok / wrong) and `feet` (footsteps, as `events`). A failed
replay makes the exit code non-zero. `--traces <dir>` reads other traces; `--jobs` lowers the
number of processes and cannot raise it. A second run waits for the first, on a lock on
`~/.skyrim-replay.lock` (macOS `lockf`); a killed one holds it only until its replays end. Never
delete that file while a run is going: the next run would lock a new one and break the cap.

## Gates (run from `projects/skyrim`)

```sh
nix shell --inputs-from ../.. nixpkgs#typescript -c tsc -p engine
(cd engine && node --test 'test/*.test.ts')   # corpus-dependent tests skip without ~/skyrim-data-extracted/xml
```

## Layout

| path | what |
|---|---|
| `src/graph.ts` | `Graph`: variable storage (plus bindings), the active set, event delivery, state-machine stepping (plus transition conditions), branch selection, clip triggers, modifier stepping, `step(dt, inputs)` |
| `src/trace.ts` | Turns a sequence of `step` results into trace-format JSON Lines, in the format's own canonical (round-half-even) number formatting |
| `src/replay.ts` | Drives a `Graph` with a crossed trace's own `in.var`/`in.evt`/`dt`, compares its `out.var`/`out.evt` against the trace's, per variable/event name; a CLI (`--trace`/`--data-root`/`--project`\|`--behavior`/`--anim-data`/`--anim-data-project`) |
| `src/replay-all.ts` | Replays many traces with `src/replay.ts`, plain and full, and sums the reports, at most 4 processes at a time ("Replaying the traces") |
| `src/speeddata.ts` | `parseSpeedData`/`sampleSpeed`: `meshes/speeddatasinglefile.txt` and the lookup `BSSpeedSamplerModifier` makes (GUESS 17) |
| `src/animdata.ts` | `parseAnimationData`/`parseClipDurations`: reads `meshes/animationdatasinglefile.txt`'s per-clip triggers (GUESS 19) and lengths (GUESS 30), keyed by clip generator name |
| `test/graph.test.ts` | Hand-written fixtures (reuses `model`'s `test/fixtures/tiny`, extended) |
| `test/speeddata.test.ts` | Hand-made speed data and fixtures for GUESS 17 and 37 |
| `test/animdata.test.ts` | Hand-written `animationdatasinglefile.txt` framing, checked against `parseAnimationData` |
| `test/trace.test.ts` | Checks emitted traces with `tools/trace/check`, including round-half-even formatting |
| `test/replay.test.ts` | Checks the replay harness itself against this package's own traces |
| `test/replay-all.test.ts` | The runner against a stub engine: the cap, the lock, signals, `--compare` and refused arguments |
| `test/corpus.test.ts` | Loads the real master graph and steps it a few frames; skips without `~/skyrim-data-extracted/xml` |
| `test/fixtures/stepper*` | Hand-written behavior graphs for each v0/follow-up feature (not game data) |
| `docs/first-trace-observations.md` | The first crossed trace's own shape, measured with no graph loaded |
| `docs/replay-1.md` | The first full replay against the real graph: aggregate counts only |
| `docs/replay-2.md` | The second replay (stepper v3): `BSSpeedSamplerModifier` (GUESS 17) measured, and the `FootLeft`/`FootRight` gap located; aggregate counts only |
| `docs/replay-3.md` | The third/fourth replays: the combat and sneak/turn traces, alongside the first trace, and later the full combat trace; `hkbEventDrivenModifier` (GUESS 18) fixed; aggregate counts only |
| `docs/replay-4.md` | The attack events (GUESS 20–30): causes, before/after on all four traces, ablation; aggregate counts only |
| `docs/replay-5.md` | The prediction test of GUESS 20–30 on two traces the rules had not seen; aggregate counts and names |
| `docs/replay-6.md` | Event names by case, the direction blend and bound start times (GUESS 31–33), before/after on all six traces |
| `docs/replay-7.md` | The speed blend (GUESS 25 revised, 34-36), before/after on all six traces |
| `docs/replay-8.md` | The speed tables and the damped speed (GUESS 17 revised, 28 revised, 37), before/after on all six traces |
| `docs/replay-9.md` | The held-out prediction test of GUESS 1-37 on `d5a5cf50`; aggregate counts and names |
| `docs/replay-10.md` | Where a walk's footsteps come from: what the stock data says about a cycle's start, candidate rules and the recording that would tell them apart; no engine change |
| `docs/replay-11.md` | Those candidates scored on the recording made for them; held step places and the kept blend adopted (GUESS 36 revised, 38) |
| `docs/replay-12.md` | The diagonal walks: what the stock data says about a direction blend's cycle, the lower-child pattern in the one recording with diagonals, and the recording that would test it; no engine change |
| `docs/replay-13.md` | The diagonal rule scored on the two recordings made for it: lower child refuted between forward-left and forward, the 2 frames of lateness are frames, not time; no engine change |
| `docs/replay-14.md` | `PickNewIdle`: no trace input records the random start state, and the animation data's empty lists sit under shared clip names; no engine change |
| `docs/replay-15.md` | The readings left open, scored on a sword recording: "forward wins the wrap" is best and no walk refutes it, but it lowers the same-frame total on `02b0e384` (141 to 132, allowed for) and on `cc37eda7` (87 to 86, not); no engine change |
| `docs/replay-16.md` | The one footstep every place candidate loses: a real difference in place that the mix's error happens to hide, not a pairing artefact; no engine change |
| `docs/replay-17.md` | Block, bash and left-hand attacks, behavior no rule was made from: left hand all on the frame, block and bash 82 of 126 and the causes; no engine change |
| `docs/replay-18.md` | The block and bash causes (GUESS 39-42): before/after on all thirteen traces, each rule alone; `9fd281bb` 82 to 120 of 126 |
| `docs/replay-19.md` | Event payloads and bound variables (GUESS 43-48): before/after on all thirteen traces, each rule alone, the left-hand trace's variables |
| `docs/replay-20.md` | The variables still wrong: the census of all 377, GUESS 49-52, before/after on all thirteen traces |
| `docs/replay-21.md` | The held-out prediction test of GUESS 1-52 on two traces; diagonal footsteps, attack input windows and combo assignments fail; no engine change |
| `docs/replay-22.md` | The timer modifier (GUESS 53-56): before/after on all fifteen traces, each rule alone, the 0 s timers |
| `docs/replay-23.md` | Attack inputs and their windows (GUESS 60-64): the interval flags in the data, before/after on all fifteen traces, each rule alone, refused inputs |
| `docs/replay-24.md` | The second held-out test (GUESS 1-56, 60-64) on four traces: hold timing and walk timer survive, diagonal footsteps and combo assignments fail; output in `replay-24-raw.txt`; no engine change |
| `docs/replay-26.md` | The combo writes (GUESS 65): the assignments and transitions in the data, the candidate rules, their timing against the traces |
| `docs/replay-28.md` | A state entering itself (GUESS 66): the two `selfTransitionMode` fields in the data, the traces' 213 self-transitions, alternatives, all 25 traces |
| `docs/replay-29.md` | GUESS 67 adopted: the direction blend turns its second-listed child's footsteps onto the first's; before/after on all 25 traces |
| `docs/replay-30.md` | Which inputs the game refuses: the refused inputs by event and state, a candidate rule fitted on a names-only model, and the runs made on the engine's own state (run 1: undecided); no engine change |
| `docs/replay-32.md` | Trigger times of the animation data as float32 `k / 30` (GUESS 68): the arithmetic on the traces, clip ends, seven variants replayed on all 25; output in `replay-32-raw.txt` |
| `docs/replay-33.md` | The jump fixes (GUESS 69, 70): variants, how one is chosen, and the result on all 25 traces: both adopted |
| `docs/replay-34.md` | A wildcard into the current state (GUESS 71): what stops with a skipped one, the variants, the choice rule, the scripts and the result (adopted; output in `replay-34-raw.txt`) |
| `docs/replay-35.md` | A transition from a nested state (GUESS 72): the flagged transitions in the data, the choice rule, what is expected, the scripts and the result (adopted, on the fitted input; output in `replay-35-raw.txt`) |
| `docs/replay-36.md` | Machines in a state that is blending out (GUESS 73, proposed, not built): how the engine imitates a blend today, what a proper version needs, what the traces can test, and the options; no engine change |
| `docs/replay-37.md` | A payload event raised twice in a step (GUESS 74): the payload events in the data, the variants, the choice rule, what is expected, the scripts and the result (`notify` adopted; output in `replay-37-raw.txt`) |
| `docs/replay-38.md` | The fourth held-out test: measures, the rules' alternatives, walks by cell for GUESS 67, expectations and scripts, written before any recording; then both runs. Held out: 748 of 948 non-footstep events on the frame, a new failure (an attack started just after another ends), GUESS 67 stands, limited |
| `docs/replay-39.md` | Why an attack started just after another ends loses its hit: the recordings, the readings and the patched runs (output in `replay-39-raw.txt`); no engine change |
| `docs/replay-40.md` | A state entered again while blending out (GUESS 75, 76): the code, what it can touch, the variants, choice rule, expectations and scripts, and the result (`wrap` adopted; output in `replay-40-raw.txt`) |
| `docs/blend-1.md` | Where `FootLeft`/`FootRight` actually come from (GUESS 19) and the third re-run's before/after |
