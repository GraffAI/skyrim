# Replay 35: a transition from a nested state (GUESS 72)

006 M78. `replay-30.md` section 4's nested-state clause, built: **a transition with
`FLAG_FROM_NESTED_STATE_ID_IS_VALID` is taken only while the machine nested under the current state
is in `fromNestedStateId`.** **Adopted** (the script's choice is `change`: see "The result"), and won by the one input the clause
was added for. The variants, the choice rule and the scripts were fixed before the runs. All 25
crossed traces are used.

**Not blind.** The clause was added to `replay-30.md` because of one input, the refused `blockStart`
at `9c127790` 9412, and run 1 there showed this engine taking it. A gain on it is a fit, not a test.
No other input of the traces can test the clause (below), so **the most these runs can add is that
nothing gets worse**.

## The data

`node tools/slice/nested-count.ts`. 13 enabled transitions carry the flag, all a state's own, none a
wildcard:

| file | machine | from state | event | nested states wanted | n | interval |
|---|---|---|---|---|---|---|
| `0_master` | `RootBehaviorGraph` | `BleedOut_State`; `StandingVampireFeed` | `bleedOutStop`; `IdleMesmerizeStop` | 1; 0 | 2 | none |
| `1hm_behavior` | `1HM_Behavior` | `AttackState` | `blockStart` | 0, 1 | 2 | trigger |
| `1hm_behavior` | `Bow_AttackStandingBehavior` | `BowDraw` | `attackRelease` | 0, 0, 1 | 3 | initiate on the two for 0 |
| `1hm_behavior` | `CrossBow_AttackStandingBehavior` | `CrossBowDraw` | `attackRelease` | 1 | 1 | none |
| `horsebehavior` | `BowAttackBehavior` | `BowDraw` | `attackRelease` | 0, 1, 0 | 3 | initiate on the two for 0 |
| `horsebehavior` | `CrossBow_AttackStandingBehavior` | `CrossBowDraw` | `attackRelease` | 1 | 1 | none |
| `mt_behavior` | `MT_BehaviorGraph` | `MT_BoyRitualState` | `IdleBoyRitual_Exit` | 19 | 1 | none |

**The machine nested under the current state.** Under every one of these source states there is
exactly one machine before any other: the state's generator itself, or, under `AttackState`, the
generator of an `hkbModifierGenerator`. Each has a state with the id wanted. So the data leaves no
case of none or several.

## What was built

In `tryTransitions`, after the condition, the trigger interval (GUESS 61) and GUESS 71: a flagged
transition is passed over when the nested state differs, and **the next transition and the other
machines still hear the event**. `nestedStateId` walks the current state's generator, through
referenced behaviors, and takes the outermost machines that are active. With exactly one, its
current state is the nested state. **With none or several it is undetermined and the flag is not
read**, which is what the engine did before. No such case exists in the data.

- **Held inputs (GUESS 62).** The test is made when the event arrives, not again when a held
  transition is taken. A transition is held only with both a trigger and an initiate interval, and no
  flagged one has both, so the case does not arise.
- **Intervals (GUESS 60, 61).** They open and close as before, whatever the nested state. A closed
  trigger interval refuses first. A flagged transition with only an initiate interval is passed over
  outside it anyway (GUESS 64).
- **A nested machine that is blending** counts as in the state it goes to. The state it is leaving is
  not looked at.
- An input reaches the outer machine first, so the nested state read is the one before the nested
  machine hears the same event.

Under `AttackState` the nested machine also has power attacks, the left-hand attack and others
besides 0 and 1. In all of them both `blockStart` transitions are now refused, open interval or not.

**Limits.**

- `StandingVampireFeedBehavior` has only state 0, but its start state is bound to
  `iWantMountedWeaponAnims`; if that is 1 on entry, `IdleMesmerizeStop` is refused where today it is
  taken. No trace enters it.
- The walk doesn't pass on a `BSCyclicBlendTransitionGenerator`'s imposed parameter; no source state
  has one.
- Referenced behaviors are handled but untested: neither the data nor the fixture has the case.
- The table against the accepted marks (below) holds only inputs the clause refused, expected to be
  just 9412, so "1 of 1 agrees" proves nothing.

## Variants

`today` and `change`, all 25 traces, plain and full. No third: the other readings (what to do when
the state is undetermined, a second test when a held transition is taken, a deeper machine) have no
case in the data that would tell them apart.

## How one is chosen

**Full mode decides.** Counts are summed over the 25 traces, per event name and variable, as in
`replay-34.md`: an event's matches are those on the trace's frame and its errors the missing plus the
extra; a variable's are the report's matches and mismatches.

- The change is **adopted** only if it is worse (more errors or fewer matches) on no name and better
  on at least one.
- `FootLeft` and `FootRight` neither veto nor win. If either gets worse, @skyrim decides.
- No choice is made unless each variant has a finished full and plain report of the same 25 traces.
- A loss in one trace behind a gain in another is not a veto; it is listed by trace and frame.
- A loss in plain mode does not veto; it is explained by frame.

## What is expected

One input changes: `9c127790` 9412, where the engine holds the left attack and today takes the right
attack's `blockStart`. The trace goes on with that attack and blocks after it. So, **full mode, all
on `9c127790` between 9412 and about 9510**:

| names | expected |
|---|---|
| `preHitFrame`, `weaponSwing`, `HitFrame`, `CastOKStart`, `AttackWinStartLeft`, `HeadTrackingOn`, `InterruptCast`, `CastOKStop`, `tailCombatIdle`, `SoundPlay.NPCHumanCombatShieldBlock`, `blockStartOut` | more on the trace's frame or fewer errors |
| `attackStop`, `tailCombatState`, `SoundPlay.NPCHumanCombatShieldRelease`, `blockStop` | unchanged or better |
| `i1HMState`, `IsBlocking`, `IsAttackReady`, `IsAttacking`, `bHeadTrackSpine`, `iRegularAttack` | fewer mismatches or unchanged |
| `FootLeft`, `FootRight`, every other name | unchanged |

**Plain mode: nothing changes.** In plain mode the engine is still in `Weap_Equip_State` at 9412
(`replay-30-raw.txt`), so `AttackState` is not active. The names come from `replay-27.md`, on an
older engine. So the expected choice is `change`, **won by the fitted input alone**.

No other input is expected to move. The other flagged events in the traces are `attackRelease`,
whose flagged transitions leave bow and crossbow states that no trace enters; `blockStart` at
`9c127790` 9019, in an attack but before its window opens, so GUESS 61 refuses it first; and the 22
accepted `blockStart`, all outside an attack.

## The scripts

From `projects/skyrim`: `sh tools/slice/nested-run.sh <dir>`, one `heavy --light` job (four
`replay-all` runs). It replays `today` (the export's `2eb2088`) and `change` (`b809cad`), each plain
and then instrumented, and stops if a report differs. The instrumented `today` is the change's source
with the refusal left out, so its equal reports show that nothing but the clause differs.
`nested-compare.py` reuses `self-compare.py`'s readers, which never print a report line; that file is
unchanged since `replay-34.md`.

**Logged, for every transition from another or an unknown nested state:** the event, input or raised,
machine, state and target, the state wanted and found, whether it would have been taken, held or
passed over anyway, what took the event afterwards and what took it at all. For recorded inputs with
a known nested state, the compare script sets "something took it" against the trace's accepted mark
and counts agreements and disagreements. Modifiers that hear an event do not count as taking it.
Names, counts and frame numbers only (I152).

SHA-256, in `tools/slice/`:

```
dea4307c577a6eb41eead805ac76069f43e228990dfddc9769346957c729f19e  nested-run.sh
43eda15a6bcd8f936cdf9c376ba5f5dc8289606c4097534699e9cff20461b204  nested-variant.py
83579c5d67340c45984b086d6ab90508e60c82ef2c31f0b72ad5624a0cc948ff  nested-compare.py
749f51a8dd08b89b500487a450af71b868f8ab14d59654623a37dd1f9ba9b92f  self-compare.py
```

**Repeating the run later.** `2eb2088` and `b809cad` exist only in the export. In the real tree set
`TODAY` to the commit before the merge and `CHANGE` to the merge (the script's hash then differs);
`engine/src/graph.ts` must be blob `c82b0aa` for `today` and `9887c14` for the change.

## Tests

`test/graph.test.ts`, "(GUESS 72)", on the hand-made `stepper-nested-source`: the matching nested
state, another one (the next transition hears the event), a transition without the flag, and no
machine or two under the state. Without the change the second fails.

## The result

`nested-run.sh` at `539a6d5` with the hashes above, on 2026-12-24 through `heavy --light`, exit 0. No
instrumented run changed a report. `replay-35-raw.txt` is the whole output, scanned for traced values
(none) and committed before it was read.

**The choice, as the script gives it:** `change` (worse on none, better on 17).

**The gain is at `9c127790` 9412 to 9460, the input the clause was fitted on. It is no test of the
rule.** What the run adds beyond it is that nothing gets worse on the 25 traces.

### Full mode

Matches on the trace's frame / errors, summed over the 25 traces, `today` to `change`. Every frame is
on `9c127790`; "extra gone" is something only the engine had, "now there" one of the trace's.

| name | `today` | `change` | extra gone at | now there at |
|---|---|---|---|---|
| `preHitFrame` | 172 / 1 | 173 / 0 | | 9415 |
| `weaponSwing` | 119 / 3 | 120 / 2 | | 9421 |
| `HitFrame` | 145 / 1 | 146 / 0 | | 9423 |
| `CastOKStart` | 109 / 1 | 110 / 0 | | 9435 |
| `AttackWinStartLeft` | 46 / 1 | 47 / 0 | | 9453 |
| `HeadTrackingOn` | 287 / 4 | 288 / 2 | 9412 | 9453 |
| `CastOKStop` | 137 / 3 | 138 / 1 | 9412 | 9453 |
| `InterruptCast` | 95 / 2 | 96 / 0 | 9412 | 9453 |
| `tailCombatIdle` | 395 / 2 | 396 / 0 | 9412 | 9453 |
| `SoundPlay.NPCHumanCombatShieldBlock` | 23 / 9 | 24 / 7 | 9412 | 9454 |
| `blockStartOut` | 30 / 2 | 31 / 0 | 9412 | 9454 |
| `attackStop` | 202 / 6 | 203 / 4 | 9417 | 9460 |
| `IsAttackReady` | 195 / 1 | 195 / 0 | 9412 | |
| `IsBlocking` | 30 / 3 | 30 / 2 | 9412 | |
| `bHeadTrackSpine` | 199 / 3 | 199 / 2 | 9412 | |
| `i1HMState` | 210 / 2 | 211 / 0 | 9412 | 9454 |
| `IsAttacking` | 73 / 6 | 74 / 4 | 9417 | 9460 |

No other name differs on any frame, and no trace loses anywhere. Totals (footsteps apart): events on
the frame / engine / trace 3949 / 3967 / 4015 to 3961 / 3972 / 4015, event names that differ 88 to
79, variables matched / not 8208 / 1023 to 8210 / 1016.

**Footsteps:** unchanged. `FootLeft` 25 / 1749 and `FootRight` 46 / 1434 in full, 14 / 1127 and
10 / 891 in plain, under both.

**Plain mode:** nothing differs, on any name or frame, as expected.

### Against what was expected

- Every name that improved is on the expected list, at the expected place.
- **Expected "fewer mismatches or unchanged" and unchanged:** `iRegularAttack`.
- **Expected "unchanged or better" and unchanged:** `tailCombatState`,
  `SoundPlay.NPCHumanCombatShieldRelease` and `blockStop`.
- Nothing else differs.

### The refused transitions

One in the whole run, in full mode: the recorded `blockStart` at `9c127790` 9412, in
`1HM_Behavior/AttackState` towards `BlockState`, wanting nested state 0 (right attack) and finding 1
(left). Today the engine takes it; with the change nothing takes it, which is the trace's mark
(refused): 1 of 1 agrees, which proves nothing, being the fitted input. No raised event was refused by the
clause, the nested state was never unknown, and plain mode logged nothing.

### Unverified

- The rule itself: no other input of these traces tests it, from either side.
- The other 11 transitions that carry the flag: no trace reaches them.
- The limits above.
