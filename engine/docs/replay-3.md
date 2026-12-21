# The third and fourth replays: the two newer clean traces

The same stepper (`engine/src/graph.ts`) against the same real behavior graph (`DefaultMale`,
`Behaviors\0_Master.hkx`) as `engine/docs/replay-1.md`/`replay-2.md`, via the same
`engine/src/replay.ts`, driven by the two newer clean traces instead of the first one:

- `4df1f64581f603dee7bb47aa4f9fc8e62ca4913ce2d029fa8316b71980ee8d39.jsonl` — a combat trace,
  1,117 frames, one actor, one graph.
- `bac6f175408aef50b9a12a9c7a3bed6681c160c0be0aa0c1f10bf579ec473a8f.jsonl` — a sneak-and-turn
  trace, 4,219 frames, one actor, one graph.

Clean side (D289): every number below is an aggregate count this package's own `replay.ts`
computed; no raw trace line and no value copied from a trace appears below. Same tolerance as
`replay-1.md`/`replay-2.md`: a variable compares after rounding both sides to float32, a bool/
int compares exactly, an event's frame must match exactly (no separate ±1-frame bucket is
measured — every mismatch below is either exact-frame or `engine=undefined`/`enginePresent: 0`,
not an off-by-one, the same situation `replay-1.md` already found).

Command (from `projects/skyrim`, trace swapped per run):

```sh
node engine/src/replay.ts --trace ~/skyrim-data-extracted/clean/<trace>.jsonl \
  --data-root ~/skyrim-data-extracted/xml --behavior meshes/actors/character/behaviors/0_master.xml
```

## Baseline: both new traces against replay-2's stepper (before this pass's fix)

| trace | frames compared | `out.var` matches / mismatches | distinct mismatching var names | event names with a divergence | first divergence |
|---|---|---|---|---|---|
| c9b20381… (for comparison, unchanged from replay-2) | 2,597 | 28 / 152 | 14 | 45 | frame 385, `out.var SpeedSampled` |
| 4df1f645… (combat) | 1,117 | 126 / 80 | 15 | 33 | frame 377, `out.evt IdleOffsetStop` (trace×1, engine×0) |
| bac6f175… (sneak/turn) | 4,219 | 10 / 135 | 7 | 17 | frame 390, `out.var bIdleBeforeConversation` (trace=false, engine=undefined) |

Per-name detail for the two new traces, baseline (aggregate counts only):

**Combat trace, `out.var` mismatches by name (frames/matches/mismatches):** `bAllowRotation`
1/0/1, `bAttached` 2/0/2, `bHeadTrackSpine` 1/0/1, `bIdleBeforeConversation` 1/0/1,
`bInMoveState` 2/0/2, `bIsInMT` 1/0/1, `bVoiceReady` 1/0/1, `i1HMState` 5/0/5, `iRegularAttack`
1/0/1, `IsAttacking` 1/0/1, `IsAttackReady` 6/0/6, `IsBlocking` 1/0/1, `IsEquipping` 1/0/1,
`SpeedDamped` 41/0/41, `SpeedSampled` 141/126/15 — every name but `SpeedSampled` is
`engine=undefined` in every mismatching frame (the same no-rule-to-reproduce-it shape
`replay-1.md`/`replay-2.md` already found, not a new kind of gap).

**Combat trace, `out.evt`** (trace×/engine×/both, 33 names diverge of the frame's own total
event names seen): the biggest trace-only names are `tailCombatIdle` (5), `IsAttackReady`-
adjacent transition events (`AttackWinStart` 2, `blockStartOut`/`blockStop`/`CastOKStop` 1
each), `FootLeft`/`FootRight` (2 each, both 0 on the engine side before this pass, 30/27
*produced* by the engine but on the wrong frames — see "Not a new finding" below),
`weaponSwing` 2, `HitFrame` 2, `preHitFrame` 4.

**Sneak/turn trace, `out.var` mismatches:** `bHeadTrackSpine` 2/0/2, `bHumanoidFootIKDisable`
1/0/1, `bIdleBeforeConversation` 4/0/4, `bIsInMT` 2/0/2, `bVoiceReady` 2/0/2, `IsSneaking`
15/0/15, `SpeedSampled` 119/10/109 — again every name but `SpeedSampled` is `engine=undefined`
throughout.

**Sneak/turn trace, `out.evt`** (17 names diverge): `FootLeft` 11/0/0, `FootRight` 9/0/0,
`IdleOffsetStop` 8/0/0, `HeadTrackingOn` 5/0/0, `IdleStop` 7/8/5, `tailSneakIdle` 5/2/2,
`tailSneakLocomotion` 4/1/0, `tailMTIdle` 3/1/1, `turnLeftSlow` 2/0/0, `SoundPlay.FSTSwimSwim`
8/7/0, `AnimObjectUnequip` 2/0/0, `arrowDetach` 1/0/0, `MTState` 1/0/0, `tailMTLocomotion`
2/0/0, `tailMTState` 1/0/0, `turnLeftFast` 1/0/0, `SoundPlay` 11/0/0.

## GUESS 18: `hkbEventDrivenModifier` is wiring, gated on an activate/deactivate event pair

`hkbEventDrivenModifier`'s own fields (`model/src/generated/classes.ts`): `modifier` (a ref to
one `BSEventEveryNEventsModifier`/`BSIsActiveModifier`/`hkbEvaluateExpressionModifier`/
`hkbModifierList`/`hkbPoweredRagdollControlsModifier`), `activateEventId`/`deactivateEventId`
(event ids), `activeByDefault` (bool), `enable` (bool) — `isActive` itself is
`SERIALIZE_IGNORED`, not in the loaded data. Before this pass this class was not recognised by
`modifiersUnder`/`stepModifier` at all, so every `modifier` it wrapped was unreachable — a gap
the same shape as `hkbModifierGenerator`/`hkbModifierList` before those were implemented
(wiring mistaken for an opaque leaf).

158 is the census total for this class across 67 files project-wide; the graph these traces
replay against holds far fewer: `0_master.xml` has 5 instances (`#0078`/`Unequip_EDM`,
`#0257`/`weaponDrawEDM`, `#0261`/`weaponSheatheEDM`, `#2288`, `#2292`), `mt_behavior.xml` has
3 (`#4524`/`HeadTrackOn_EDM`, `#4526`/`HeadTrackOff_EDM`, `#4654`), read with `python3 -I`
directly against the XML, no reverse-engineered source.

Two of these sit directly behind two of the sneak/turn trace's own named gaps:
`mt_behavior.xml`'s `#4524`/`#4526` (`HeadTrackOn_EDM`/`HeadTrackOff_EDM`,
`activateEventId`/`deactivateEventId` reading `HeadTrackingOn`'s/`HeadTrackingOff`'s own
event ids both ways) each wrap a `BSEventEveryNEventsModifier` that counts a different
checked event and fires `HeadTrackingOn`/`HeadTrackingOff` once the threshold is reached —
exactly the two events the baseline measurement above shows the engine never producing
(`HeadTrackingOn` 5/0/0 in the sneak trace). `0_master.xml`'s `#0078` (`Unequip_EDM`) and
`1hm_behavior.xml`'s `#0756` (`CastOKTrueEDM`) are built the same way, wrapping an
`hkbEvaluateExpressionModifier` each.

Implemented (`engine/src/graph.ts`, `stepModifier`, a new case before the no-op fallback): a
per-node `boolean` (`Graph.eventDrivenActive`, the mirror of `falseToTrue`/`eventCounts`'s own
per-node state for the other event-remembering modifiers) starts at `activeByDefault`, flips to
`true` the step `activateEventId`'s own event name is in `inputs.events`, to `false` the step
`deactivateEventId`'s is (checked after activate, so a deactivate in the same step as an
activate wins — GUESS, no data states an order); while active, the wrapped `modifier`
(unwrapped through `hkbModifierList` too, the same `collectModifiers` helper
`modifiersUnder` already uses) is stepped once through the same `stepModifier` function, so a
wrapped `BSEventEveryNEventsModifier` only counts an occurrence on a step where the gate is
open.

| fix | combat: `out.var`/distinct names/events diverging | sneak/turn: `out.var`/distinct names/events diverging | c9b20381 (regression check) |
|---|---|---|---|
| baseline (replay-2's stepper) | 80 / 15 / 33 | 135 / 7 / 17 | 152 / 14 / 45 |
| + GUESS 18 (`hkbEventDrivenModifier`) | 80 / 15 / 33 (unchanged) | 135 / 7 / 17 (unchanged) | 152 / 14 / 45 (unchanged) |

Reading the table: **GUESS 18 changes no trace's own measured counts in this pass, but the new
branch does run.** `0_master.xml`'s `#0257`/`weaponDrawEDM` and `#0261`/`weaponSheatheEDM`
fire 1,200 times on c9b20381 and 1,480 times on 4df1f645 (counted by instrumenting
`stepModifier`'s own `hkbEventDrivenModifier` case for this check, clean side: a count of how
many times the branch is entered, not a raw trace value), and never on bac6f175 — so the code
path this fix adds is exercised on two of the three traces, just not in a way any of the three
replay comparisons above can see. The reason: `activateEventId`/`deactivateEventId` are read
only against `inputs.events` (the events a trace delivers *to* the graph, `in.evt` in the trace
format), but `weaponDraw` appears in both traces that exercise this branch only as `out.evt`
— an event the real engine's own transitions/notify events/clip triggers produced, not one the
trace ever delivers as input. Reading `inputs.events` only is the same choice `tryTransitions`
already makes for every other gate in this package (a modifier's own binding/activate check
never currently sees an event this same `step` call's own transitions or clip triggers just
produced), so `#0257`/`#0261` activate and deactivate only on the trace's own externally-fed
`weaponDraw`/`weaponSheathe` deliveries — which this corpus's own two traces never carry (every
`weaponDraw`/`weaponSheathe` instance in both is `out.evt`) — leaving the gate permanently
closed (`activeByDefault: false` on both nodes) for every frame replayed. `#4524`'s own
`HeadTrackOn_EDM`/`#4522`'s `AnimObjectSweepingIdleVar1_MG` sit under a
`hkbStateMachineStateInfo` (`#4519`) that this package's construction-time walk never finds at
all in either new trace's own run, for the separate reason replay-3 already gave: the
containing state is never current in either scenario. So two distinct reasons keep every
instance this package's own search found from changing a measured count — one structural
(unreached state), one about event routing (the gate reads only `inputs.events`, never an
event the graph itself just emitted) — and the fix is still correct and still kept, since it is
the right reading of the class's own fields; it closes a real wiring gap (`hkbEventDrivenModifier`
was entirely unreachable before this pass) without regressing anything.

**Open question for the next pass**: should an event the graph itself emits this same `step`
(a transition's own event, an enter/exit notify, a clip trigger) also reach an
`hkbEventDrivenModifier`'s own `activateEventId`/`deactivateEventId` gate, the way
`BSEventEveryNEventsModifier`'s own `eventToCheckFor` already counts both
`inputs.events` and an event the graph emitted earlier the same step (`stepModifier`'s own
`outEvents.map(...)` read)? And if so, in what order relative to this frame's own clip
triggers (`advanceClips` runs after modifiers today, so a clip-triggered `weaponDraw` is not
yet available when modifiers step; reading `outEvents` as `BSEventEveryNEventsModifier` does
would still miss a clip-triggered `weaponDraw`, since clip triggers fire after modifiers, not
before)? Nothing in the loaded data states an answer; `0_master.xml`'s own `weaponDrawEDM`/
`weaponSheatheEDM` are exactly the case that would test it, once a trace exists where the gate
matters for a count this comparison can see.

## The two new traces' own remaining gaps: not a new finding

Every other mismatch both new traces show is the same named gap `replay-1.md`/`replay-2.md`
already report, not a new one:

- **`SpeedSampled`**: both new traces show the same shape as the first trace — a majority of
  `out.var` instances reproduced by the GUESS 17 relay (126 of 141 in combat's own count above
  is `matches`, 10 of 119 in sneak/turn's — the relay's own exact-match rate differs by
  scenario, since it depends on how often `Speed` itself changes smoothly enough for direct
  relay to already equal the real engine's own filtered value, not on anything this pass
  changed), the rest the same unidentified smoothing gap `replay-2.md` already named and
  declined to guess further at.
- **Every other `out.var` mismatch** (`bAllowRotation`, `bAttached`, `bHeadTrackSpine`,
  `bIdleBeforeConversation`, `bInMoveState`, `bIsInMT`, `bVoiceReady`, `i1HMState`,
  `iRegularAttack`, `IsAttacking`, `IsAttackReady`, `IsBlocking`, `IsEquipping`, `SpeedDamped`,
  `bHumanoidFootIKDisable`, `IsSneaking`) is `engine=undefined` throughout both new traces: none
  of these is written by any `hkbEvaluateExpressionModifier`/`BSEventOnFalseToTrueModifier`/
  `BSEventEveryNEventsModifier`/`BSSpeedSamplerModifier` instance this package's own search (
  `python3 -I` over every behavior file sharing `0_master.xml`'s own variable dictionary)
  found anywhere in the loaded data reachable from this package's current implementation —
  checked specifically for `IsSneaking` and `bAllowRotation` (named because the sneak/combat
  scenarios are exactly where this task asked whether a gap the loco trace never exercised
  shows up): no assignment-target writer for either exists in any `hkbEvaluateExpressionModifier`
  across every character behavior file under `meshes/actors/character/behaviors/`, so neither is
  a one-fix gap the way `hkbEventDrivenModifier` was — each needs either a generator class this
  package does not step (the same blender/bone-switch/manual-selector-branch gap
  `replay-2.md`'s own "second gap looked at" already named) or a rule this package has no data
  for at all (a state-entry variable write with no modifier node behind it), not a wiring gap
  this pass's evidence settles into a specific fix.
- **`FootLeft`/`FootRight`**: both new traces show the engine producing 0 instances of either
  before this pass (unchanged after it) — `replay-2.md`'s own located-not-fixed gap
  (`hkbBlenderGenerator`'s own blend-weight selection, needed to find the one child clip among
  several whose own trigger array actually carries the `FootLeft`/`FootRight` id), confirmed
  again by both newer scenarios rather than refuted or newly explained.
- **`SpeedDamped`** (new in this pass's own per-name list, not named in replay-1/2 since the
  loco trace's own 15 mismatching names did not include it): traced (clean side) to
  `0_master.xml`'s one `hkbDampingModifier` instance (`#0690`, bound `rawValue`→`1stPRot`,
  `dampedValue`→`1stPRotDamped` — not `Speed`/`SpeedDamped` at all, contrary to what the
  variable's own name might suggest); the real `Speed`→`SpeedDamped` damping instead lives in
  `magicbehavior.xml`'s `#0316`/`1hm_behavior.xml`'s instances, under states this package's walk
  does not find reachable from `0_master.xml`'s own root in these traces' scenarios either.
  `hkbDampingModifier` itself stays a no-op (`engine/README.md` "Not done": a PID gain this
  package has no filter model for), so even a reachable instance would not close this gap —
  not attempted this pass, the same "needs a physics computation SCOPE.md already flags" reason
  `BSSpeedSamplerModifier`'s own remaining 119/109 mismatches are reported under, not guessed
  at with an unmeasured gain.

No second gap this pass's evidence clearly supports a one-fix answer for was found beyond
GUESS 18 — `IsSneaking`/`bAllowRotation`/`FootLeft`/`FootRight`/`SpeedDamped` were each checked
specifically (as named generator/binding searches, not a general scan) and each traces to the
same already-named generator-class gap (a blender's own blend weight, a manual selector/bone
switch branch, or a state this package's walk does not reach), not a second wiring omission
the way `hkbEventDrivenModifier` was.

## After GUESS 18, re-measured on all three traces (no regression)

| trace | frames | `out.var` matches/mismatches | distinct mismatching names | event names diverging | first divergence |
|---|---|---|---|---|---|
| c9b20381… (loco, replay-1/2's own trace) | 2,597 | 28 / 152 | 14 | 45 | frame 385, `out.var SpeedSampled` |
| 4df1f645… (combat) | 1,117 | 126 / 80 | 15 | 33 | frame 377, `out.evt IdleOffsetStop` |
| bac6f175… (sneak/turn) | 4,219 | 10 / 135 | 7 | 17 | frame 390, `out.var bIdleBeforeConversation` |

Identical to the baseline table above: `node --test 'test/*.test.ts'` (42/42, including this
pass's own new `stepper-modifier-eventdriven` fixture and test) and all three replays confirm
the fix is neutral on every trace available to this pass — correct and kept (a wiring gap this
package's own data unambiguously names), but not shown to move any trace's own count: two of
the three traces' own `#0257`/`#0261` instances do run (1,200/1,480 activations respectively,
see above), just gated shut throughout by the `inputs.events`-only read this pass's
"Open question" names, and the remaining instances (`HeadTrackOn_EDM`/`HeadTrackOff_EDM`) sit
in a state neither new trace's own scenario enters at all.

## Guesses confirmed/refuted by these two traces

- **GUESS 7 (variable writes), reconfirmed**: both new traces continue to show
  `inputs.vars`/`out.var` as disjoint per frame (the same check `first-trace-observations.md`
  ran for the first trace was not independently re-run here, since this pass's scope was
  measuring `replay.ts`'s existing comparison, not re-deriving `first-trace-observations.md`'s
  own per-trace facts — but neither new trace's `out.var` mismatch count moved in a way that
  would indicate `inputs.vars` echo returning, since every mismatch traces to a named
  generator/binding gap above, not a spurious extra `out.var`).
- **GUESS 16 (manual-selector/bone-switch single-branch stepping) and the nesting fix**,
  unchanged: both new traces' own event lists (`tailCombatState`/`tailSneakIdle`/
  `tailSneakLocomotion`/etc. all present with a *nonzero* trace count the engine at least
  partially reproduces, e.g. `tailSneakIdle` 5/2/2, `IdleStop` 7/8/5) show the engine is
  finding and stepping the same selector-gated real locomotion/combat tree these two newer
  scenarios also exercise, not failing to find any state machine at all the way the pre-M78
  baseline did — consistent with, not a new test of, GUESS 16's own narrowing.
- **GUESS 17 (`BSSpeedSamplerModifier` relay)**, reconfirmed on two new scenarios: relay alone
  reproduces 126/141 (89%) of the combat trace's own `SpeedSampled` instances and 10/119 (8%)
  of the sneak/turn trace's — a wide per-scenario spread the loco trace's own 28/147 (19%)
  did not show by itself, consistent with (not refuting) replay-2's own finding that no single
  filter constant swept over either trace improved on relay, since a widely different per-
  scenario exact-match rate is exactly what "relay matches whenever the real filter's own lag
  happens to be small this frame" would predict, with no new filter guess attempted here either.
- **New guess, GUESS 18 (`hkbEventDrivenModifier` is wiring around an activate/deactivate
  gate)**: implemented and kept (`engine/src/graph.ts`); the branch does run on two of the
  three traces (`#0257`/`#0261` activate/deactivate 1,200 times on c9b20381, 1,480 on
  4df1f645), but the gate itself never opens on any trace available to this pass, because
  `weaponDraw`/`weaponSheathe` reach the graph in both only as `out.evt` (events the real
  engine produced), never as `inputs.events` (what this gate reads) — see "Open question for
  the next pass" above. So this pass's evidence shows the fix is *correct by construction*
  (the class's own fields admit no other reading for what
  `activateEventId`/`deactivateEventId`/`activeByDefault` are for) and *not regressing*, and
  the branch is *exercised* (unlike a dead code path), but not *shown to open the gate on any
  available trace* — a narrower claim than GUESS 16's own untested-branch caveat before the
  first crossed trace existed, since here the gate's own closed state, not an unreached code
  path, is what keeps the count unchanged.

## The full combat trace (2026-12-21)

`07910b98393333bb2b0693dd6ee9a9bf9d9a671caae28c7ae003f99209573339.jsonl` — the
`combat-1hm-power` scenario run to its end (`oracle/scenarios/combat-1hm-power/SCENARIO.md`,
"Cause and fix"), 3,398 frames, one actor, one graph. The `4df1f645…` trace above is that
scenario's first, frozen run. Same harness, command, graph and tolerance as above, no
`--anim-data`; no engine change. The three earlier traces, re-run at the same commit, give the
totals and first divergences in the table above unchanged. One correction to it: c9b20381… has
15 distinct mismatching names, not 14 (the same when re-run at #852's merge commit).

| trace | frames | `out.var` matches/mismatches | distinct mismatching names | event names diverging | first divergence |
|---|---|---|---|---|---|
| 4df1f645… (combat, frozen run) | 1,117 | 126 / 80 | 15 | 33 | frame 377, `out.evt IdleOffsetStop` (trace×1, engine×0) |
| 07910b98… (combat, full run) | 3,398 | 26 / 234 | 18 | 44 | frame 258, `out.evt IdleOffsetStop` (trace×1, engine×0) |

- **First divergence, the same in both runs:** the frame the trace delivers `WeapEquip`, the
  weapon draw. Trace and engine both produce `AnimObjectUnequip`, `InterruptCast`, `arrowDetach`
  and `BeginWeaponDraw`; only the trace has `IdleOffsetStop`, `tailCombatIdle` and
  `PitchOverrideStart`; only the engine has `weaponDraw` (the trace has it on another frame).
- **`out.var`:** `SpeedSampled` is 26 matches / 20 mismatches and holds every match. The full
  run's trace carries 46 instances of it; the frozen run's carries 141 (126 / 15). The other 17 names are never
  produced by the engine: `SpeedDamped` is 155 of the 234 mismatches.
- **`out.evt`:** 166 trace instances, 78 engine instances, 4 on the same frame (the four above).
  The attacks are absent from the engine's side: `HitFrame` 6/0, `weaponSwing` 6/0, `preHitFrame`
  11/0, `attackStop` 15/0, `tailCombatIdle` 12/0 (trace/engine). `FootLeft`/`FootRight` are 3/34
  and 2/34 (the blend-weight gap, `engine/docs/blend-1.md`).
