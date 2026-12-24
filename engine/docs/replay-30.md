# Which inputs does the game refuse? (2026-12-24, research, no engine change)

`in.evt.ok` is recorded for every input. The engine feeds every input, refused ones too, and some of
its errors go when a refused one is left out (`replay-24.md`, `replay-27.md`). Can the engine work
the refusal out from the stock data and its own state?

**Answer: not settled.** Run 1 (section 8) scored the rule on the engine's own state (the engine before GUESS 66 and 67), and
the outcome fixed beforehand came out **undecided**: all 549 refused inputs and 1212 of 1214 accepted
ones are predicted right, with no mismatch classed as the rule's fault, but the Turn family is just
under its 99% bar. The two misses escape "against" only through outputs this engine never raises
(section 8). These traces built the rule, so none of this is a test of it. The flag lead alone
explains 7 of the 549.

Sources: the 25 traces under `~/skyrim-data-extracted/clean/` (all used) and the stock graph loaded
through `model` (`DefaultMale`). Sections 2 to 5 were written from reading, before any replay;
`python3 -I tools/slice/refused.py --ablate` gives their counts. Section 8 has the replays.

## 1. What `ok` means

Said by the docs:

- `docs/trace-format.md`: "whether the graph accepted it". What accepted means beyond the bare value
  is open (its OQ5 and glossary).
- `src/replay.ts` and `replay-23.md`: the harness does not act on it; skipping `ok:false` inputs
  would read the game's own decision, an output of the run.

Guesses of this page, from how the values fall:

- Using an event is more than taking a transition: 140 accepted `CyclicFreeze` and
  `CyclicCrossBlend` have no transition anywhere in the graph. Only
  `BSCyclicBlendTransitionGenerator` names them.
- A press that is only held (GUESS 62) counts as accepted: 43 accepted attack presses arrive before
  their attack window opens.
- A state still blending out can accept: 10 accepted inputs arrive just after the state that hears
  them was left.

## 2. The refused inputs

549 of 1763. "State" is read from earlier inputs and outputs, not from a graph. "R/L/LH" is a normal
right, left or left-hand attack; "P" a power attack. Data facts are what the graph holds; that the
state named is the one the graph is in is inferred.

| event | refused | state | what the data suggests |
|---|---|---|---|
| `CyclicFreeze`, `CyclicCrossBlend` | 177 + 177 | standing still (no `moveStart` outstanding: 176 of each; 63 of them weapon drawn) | no listener active. The cyclic generators sit in locomotion, attack, jump and swim-moving states. 1 of each comes after an attack ended a walk (`82423f40` 893, 894) |
| `attackRelease` | 121 | R 82, L 15, LH 5, P 19 | one-handed release transitions leave the attack's intro state, and those with only an initiate interval (`InitiateWinBegin`/`End`) never have it open at a release in these traces; the others leave bow, crossbow or mounted states |
| `attackStart` | 15 | R, L, LH before the swing or outside the window | trigger interval closed |
| `attackStart` | 5 | R, swung, attack window not open (`7313f2cc` 900, 1186, 3081, 3497; `9c127790` 2721) | the same transition is already held |
| `attackStartLeftHand` | 2 | R before its swing | trigger interval closed |
| `blockStart` | 2 | R or L, attack window not open | trigger interval closed |
| `moveStart`, `moveStop` | 6 + 9 | in an attack (R 4 + 4, P 2 + 5) | no listener under `AttackState` |
| `SprintStop` | 3 | power attack | no listener |
| `TurnLeft`, `TurnRight`, `turnStop` | 3 + 6 + 9 | 10 on land, 35 frames or more after `moveStart`; 8 swimming, from 1 frame after it | the turn states sit under `MT_Standing_State`; `Swim_State` holds none |
| `bashRelease` | 2 | after `bashPowerStart` | no listener: only `BlockBashIntro_State` hears it |
| `attackPowerStartRight`, `attackPowerStartBackward`, `SprintStart`, `SneakStart` | 1 each | swimming | `Swim_State` holds no transition for them |
| `attackPowerStartInPlaceLeftHand` | 1 | right-hand attack | `AttackRight_State` has no transition for it |
| `JumpFall`, `JumpFallDirectional`, `SwimStart` | 2 + 4 + 1 | already in the state the event enters | only a wildcard into that state, without `FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE` |

No refused input was found to need a false condition or a `FLAG_DISABLED` transition. The turn and sprint transitions' conditions were checked and are not what refuses; the attack transitions'
conditions were not evaluated.

## 3. Accepted inputs the simple reasons would refuse

| reason taken alone | accepted inputs it wrongly refuses | so |
|---|---|---|
| no transition for the event is active | 140 (`Cyclic*`) | wrong: generators count |
| the transition cannot fire yet (initiate interval closed) | the 43 held presses | wrong: holding is accepting |
| the state that hears it is no longer current | 10, all in a blend out | wrong or incomplete: the engine drops the left state at once (`deliver`) |
| trigger interval closed | 0 in the model; switching it off loses 19 refused and wrongly refuses 5 later presses | holds |
| wildcard into the current state without the flag | 0 | holds, but has only 7 refusals and no accepted input to contradict it |

The blends are in the data. The engine takes `blendMoveStart` and `blendMoveStop` from the root
file, both 0.3 s, over `mt_behavior.xml`'s 0.2 s and 0.3 s (GUESS 21). In the model, any start blend
from 12 to 35 frames and any stop blend from 17 to 25 frames gives the same verdicts; 0.3 s is 18
frames.

## 4. The candidate rule

An input event is **accepted** if, when it is delivered, at least one of these holds, and **refused**
otherwise:

1. A state machine that is active, or belongs to a state still blending out, has a transition for the
   event from its current state or as a wildcard, and that transition
   - is not `FLAG_DISABLED` and its condition holds,
   - if it has `FLAG_FROM_NESTED_STATE_ID_IS_VALID`, finds the machine nested under the current
     state in `fromNestedStateId`,
   - has its trigger interval open, if it uses one,
   - if it uses an initiate interval **without** a trigger interval, has it open,
   - is not the one the machine already holds, and
   - is not a wildcard into the current state without
     `FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE`.
2. A `BSCyclicBlendTransitionGenerator` that is active, or blending out, names the event.

Modifiers that listen (`hkbEventDrivenModifier`, `BSEventEveryNEventsModifier`) are left out: the
traces do not show whether they make an input accepted. `FLAG_UNINTERRUPTIBLE_WHILE_PLAYING` is left
out too (one `attackStart` transition out of `1HM_Ready_State` has it).

**The nested-state clause was added before any run, after a review**, because the data has the flag
and because of one input. Two `blockStart` transitions out of `AttackState` use a trigger interval
and this flag (nested 0, the right attack, and 1, the left). At `9c127790` 9412 the trace has two
accepted `attackStart` before it, so the nested machine should be in the left attack, and an
`AttackWinStart` that opens the right attack's interval: without the clause the rule says accepted,
and the game refused. So 9412 is fitted and is not evidence for the clause. Nothing tests the clause
from the accepted side: no accepted `blockStart` arrives in an attack. The model tracks one attack
state, which amounts to the clause, so its counts below are for the rule with it.

| rule (25 traces) | refused explained | refused missed | accepted wrongly refused |
|---|---|---|---|
| refuse nothing (today) | 0 | 549 | 0 |
| the flag alone | 7 | 542 | 0 |
| **candidate, as modelled** (model adjusted on these same 1763 inputs: a fit) | **549** | **0** | **0** |
| without: the flag | 542 | 7 | 0 |
| without: "something active listens" | 30 | 519 | 2 |
| without: intervals | 530 | 19 | 5 |
| without: "already held" | 544 | 5 | 0 |
| without: blending out | 549 | 0 | 10 |
| without: locomotion restarts standing after an attack | 547 | 2 | 0 |

**What the 549 is worth.**

- The model is not the rule. `refused.py` is a few hand-written states standing for the graph, built
  from the data's transitions and then adjusted until the misses on these traces were gone ("already
  held", the restart after an attack and the blends came from misses).
- `attackRelease` (121) is one hard-coded "refused". No trace has an accepted release, so nothing
  can contradict it.
- 354 are the two `Cyclic*` events, decided by moving, attacking or in a blend: a coarser test than
  which generator is active.
- It covers one-handed, shield, jump, swim and sneak only as far as these traces go.
- The engine would need its own active set to agree. `replay-27.md` shows it takes the refused
  `blockStart` at `9c127790` 9412 although the attack state's `blockStart` transitions use trigger
  intervals (GUESS 61). From reading, not run: the engine does not read
  `FLAG_FROM_NESTED_STATE_ID_IS_VALID`, so the right attack's open interval would let it through
  (the nested-state paragraph above).

For the engine, the parts that are new are the self-wildcard test, the nested-state clause (the
engine does not read the flag) and keeping a left state listening during its blend. `replay-27.md`
shows it takes the refused `blockStart` at 9412; the missing clause would explain that (run 1 shows it: section 8).

## 5. The 205 `IdleStop` self-transitions

Run 3 (section 8) found no output that depends on them.

The count (205 of the engine's 212 flagless self-wildcards) is a review's; this page did not
re-measure it.

The same flag test applied to events the graph raises would stop them. The data separates the cases:
of the four `IdleStop` wildcards, `LocomotionDefault`'s carries the flag; `InitialIdleState`,
`TurnLeft_Default` and `TurnRight_Default` do not. The three machines without it sit under
`MT_Standing_State`, whose entry raises `IdleStop` as they start.

What would change in this engine, by reading `fireTransition` and `walk`, not measured:

- the state's exit and enter events would not be raised again; `InitialIdleState` raises
  `HeadTrackingOn` on entry;
- the machine's open intervals and held input would not be cleared, and the transition's blend would
  not start;
- clips would not differ: the engine keeps a clip's state while its node stays active.

The traces probably cannot show it. A second `HeadTrackingOn` in the same frame is dropped by
GUESS 27. The test would be an `IdleStop` while `InitialIdleState` is already current and was not
entered that frame: a self-transition raises `HeadTrackingOn` alone, a refusal raises nothing. The traces hold 211 frames with an `IdleStop` output; 205 also have `HeadTrackingOn` and 6 do not. Whether the state was
already current in any of them needs the engine.

Whether the flag governs raised events at all is a guess; `ok` exists only for inputs.

## 6. What needs a replay, and a recording

Run on 2026-12-24 (section 8). Each run changes a scratch copy of `engine` and `model` with a patch from
`tools/slice/`, never the tree. `tools/slice/refused-run.sh <dir> <step>` makes the copy, patches it
and replays all 25 traces, plain and full, through `replay-all.ts`. One step is one `heavy` job.

The patches fit the engine of `7e21bfdd`. On today's, with GUESS 66 and 67, `refused-run.sh` can
still run `before`, and `flag`'s patch applies (not replayed), but `probe`, `inputs` and `blend`
stop at patching: to repeat run 1, use a checkout of `7e21bfdd` with these scripts.

| step | patch | what it does |
|---|---|---|
| `before` | none | the unchanged engine's reports, which the others are compared with |
| `probe` (run 1) | `refused-probe.patch` | logs, per input: what took it (a transition, a hold, a modifier, nothing), the active machines' states, the listeners and why each cannot use it, and the rule's verdict without (`rule`) and with (`nested`) the nested-state clause. Then `refused-score.py`. A report that differs from `before`'s stops the step |
| `flag` (run 2) | `refused-flag.patch` | no wildcard into the current state without the flag. Expected gains: `replay-27.md` cause (f) at `87c29735` 730, 731 and 1211, and `f88384db` 1847-1850; count what the `IdleStop` self-transitions change |
| `inputs` (run 3) | `refused-inputs.patch` | the same, for input events only, to separate the two effects of run 2 |
| `blend` (run 4) | `refused-probe.patch`, then `refused-blend.patch` | a machine of a state blending out takes input events too, as the list stood before the input was delivered. Crude: its notify events go out but the state it moves to is never activated, its intervals follow input events only, and its holds are never released |

A cyclic blend generator makes no transition, so the log names it among the listeners, not under
what took the input. Under a blender that runs on one clock the engine does not say which children
play, so the probe lists every generator there and marks it `coarse`.

## 7. Run 1: what counts, fixed before it runs

**The rule under test is section 4 with the nested-state clause** (`nested` in the log). The rule as
first written (`rule`) is scored and printed beside it and decides nothing. Neither is changed in
this pass to remove a mismatch. `refused-score.py` does all of what follows and prints the outcome.

**A mismatch** is an input where the verdict differs from `ok`, or where the rule accepts it only
through transitions whose nested state the probe cannot name. It gets the first class that fits:

1. **The engine's state is wrong or cannot be trusted:** in the 120 frames before the input's frame,
   a non-footstep output event is on one side only (same name, 2 frames of slack), or the engine took
   or held an earlier input, same frame included, that the game refused. Holding again what was
   already held does not count. A difference on the input's own frame is printed and excuses nothing:
   the input's own outputs would excuse its verdict.
2. **Cannot tell:** the nested state is unknown, as above; or a refused input is predicted accepted
   and every listener that lets it through is `coarse`, has a condition the engine does not read, or
   has an unknown nested state.
3. **The rule is wrong:** everything else.

An input is **clean** if class 1's conditions do not hold for it, whether its verdict is right or
wrong. An input with a mismatch of any class is not predicted right.

| family | events | refused | accepted |
|---|---|---|---|
| `Cyclic*` | `CyclicFreeze`, `CyclicCrossBlend` | 354 | 140 |
| `attackRelease` | | 121 | 0 |
| attack/block/bash | other `attack*`, `block*`, `bash*` | 29 | 234 |
| move/Sprint/Sneak | `move*`, `Sprint*`, `Sneak*` | 20 | 675 |
| Turn | `TurnLeft`, `TurnRight`, `turnStop` | 18 | 106 |
| Jump/Swim | `Jump*`, `Swim*`, `swimStop` | 7 | 12 |
| WeapEquip/Unequip | | 0 | 47 |

In the full mode, which alone decides (the plain mode has no clip triggers, so most of its windows
are not clean):

- **Against**, for a family and for the rule: one or more class 3 mismatches.
- **For**, for a family: none in class 3, at least 90% of its refused and 99% of its accepted inputs
  predicted right, and at least half of its refused inputs clean.
- **Undecided**: anything else.
- **The rule is supported, its self-wildcard clause apart,** only if attack/block/bash,
  move/Sprint/Sneak and Turn are all "for" and no family is "against". Jump/Swim can be "against" but
  not "for": all 7 of its refused inputs are self-wildcards the engine takes, so at most 3 are clean.
  This was known before the run. `attackRelease` can only be "consistent" (no accepted one);
  WeapEquip/Unequip can only show wrong refusals. Supported would still be a fit, on used traces.
- A family needs both refused and accepted inputs to be "for". If any input is missing from the logs,
  there is no outcome.

Class 1 can swallow a real rule error, so the table gives right and wrong for clean and not clean
inputs apart. Equal outputs do not prove equal state, so a class 3 mismatch can still be the engine's
state: each one is listed and looked at. A look is reported beside the result and never changes a
class or the outcome.

**The refused `blockStart` at `9c127790` 9412.** The engine takes it today. The score prints the
listeners, states and what took it. It is fitted (section 4), so it counts for nothing; it is read in
this order:

- `nested` refused, `rule` accepted, and the right attack's transition shows the nested machine in
  state 1: the clause does what it was added for, and a take of that transition is the engine not
  reading the flag;
- `nested` refused and only a modifier takes it: the engine's error comes from a modifier the rule
  leaves out;
- `nested` accepted while `1HM_Behavior` is not in `AttackState`, or the nested machine is in the
  right attack: the engine's state differs from what the trace shows;
- `nested` accepted through another active listener while the attack state matches (the data has a
  `blockStart` transition without any interval in `MRh_Shield_OR_Torch_BehaviorGraph`): the rule is
  wrong or that machine should not be active;
- anything else: cannot tell.

### The files fixed before the run

SHA-256 (`shasum -a 256`, in `tools/slice/`):

```
9152cc016f7e89bce9f9b21c02ff64667a6b4127a29e8106f76052c8e5c67d97  refused-score.py
53d4f0c6e28f37f356a2cd6442dc6aa22d5d9c42664867bb8a2bbc3da830cbe2  refused-run.sh
bdd41fccbd601e3d01f0208b590712830a691b441f4609ffff09a9a0d9671525  refused-probe.patch
c9fdf7cd9fb44daf7a0a13e216e63c6d6a317771c308540ebd90781810d64b04  refused-flag.patch
7ac1b854351e3601449131867ed9104c0b35d35443377de59d37c2115614ad5a  refused-inputs.patch
273cbd96f543386866d84b18482330eb0e5f2bb38d7a78608324a6af8f274297  refused-blend.patch
```

## 8. Results (2026-12-24)

**Engine run:** the `engine/src` and `model/` of `7e21bfdd`, unchanged, which predate GUESS 66 and
67 (both change `graph.ts`). Nothing below is measured on an engine with them. Scorer, runner and
patches are the ones hashed in section 7, run through `heavy --light`; a step took 17 to 23 s. The
scorer's whole output for run 1 is in `replay-30-raw.txt`, committed before any mismatch was looked
at; the log of runs 2 to 4, with run 4's score, is in `replay-30-raw-runs.txt`. `probe`'s reports
are identical to `before`'s.

### Run 1: the outcome is **undecided**

Full mode, the rule under test (`nested`). Cells are right / all, with the clean ones in brackets as
right + wrong. No mismatch was "cannot tell" or "rule".

| family | refused | accepted | verdict |
|---|---|---|---|
| `Cyclic*` | 354/354 (340 + 0) | 140/140 (130 + 0) | for |
| `attackRelease` | 121/121 (110 + 0) | none | consistent |
| attack/block/bash | 29/29 (28 + 0) | 234/234 (206 + 0) | for |
| move/Sprint/Sneak | 20/20 (15 + 0) | 675/675 (639 + 0) | for |
| Turn | 18/18 (13 + 0) | 104/106 (100 + 0) | undecided |
| Jump/Swim | 7/7 (3 + 0) | 12/12 (8 + 0) | undecided |
| WeapEquip/Unequip | none | 47/47 (47 + 0) | no wrong refusal |

Turn has 98.1% of its accepted inputs right, under 99%; that alone keeps the rule from "supported".
Jump/Swim could not be "for" (section 7). The rule as first written is **against**: one class 3
mismatch, the `blockStart` below. The plain mode decides nothing and reads "against" for both.

**Every mismatch of the rule under test** (two, both class 1, "engine state"):

| trace | frame | event | recorded | what differs in the window |
|---|---|---|---|---|
| `bac6f175` | 1419 | `turnStop` | accepted | the trace's `turnLeftFast` at 1418 |
| `c9b20381` | 1528 | `turnStop` | accepted | `turnRightFast` and `turnRightSlow` at 1479, 1480, 1526 |

The look, which changes no class: both follow a `Turn*` sent 2 or 10 frames earlier, itself 1 frame
after a `moveStart`. The standing turn machine is blending out, the engine does not deliver to it, so
it never enters the turn state, and `turnStop` finds no listener. In run 4, where it is delivered,
both `Turn*` and both `turnStop` are taken and the two missing `IdleStop` outputs appear.

The class is right by the definition, but partly by luck. The only differences in these windows are
`turnLeftFast`, `turnRightFast` and `turnRightSlow`, which this engine raises nowhere (with
`turnLeftSlow`, 8 in the traces, 0 in the engine in full mode, by the review's rerun of run 1).
Without them both windows would be clean, both misses would count against the rule, and the outcome
would be "against". The missed delivery itself shows only on the input's own frame, which excuses
nothing. That the engine's state is the real cause rests on this look and on run 4, not on the
class.

**`blockStart` at `9c127790` 9412** (fitted; counts for nothing): `nested` refused, `rule` accepted.
The engine is in `AttackState` with the left attack nested, and takes the right attack's
`blockStart`, whose trigger interval is open and whose nested state does not match. That is the first
reading of section 7's list: the clause does what it was added for, and the engine takes the input
because it does not read the flag.

**What the engine does with refused inputs today:** it takes or holds a transition for 13 of the 549
and no modifier takes any. 5 are a repeated `attackStart` that only holds again what is held, 7 are
the self-wildcards, 1 is the `blockStart` above.

### Runs 2 to 4

Full-mode totals, events same / engine / trace and variables ok / wrong. No trace's same-frame
events or ok variables fall in any run, and variables and footsteps do not change.

| run | events | event names differing | variables |
|---|---|---|---|
| before | 3923 / 3969 / 4015 | 117 | 8201 / 1044 |
| 2, flag | 3923 / 3963 / 4015 | 115 | 8201 / 1044 |
| 3, flag for inputs only | 3923 / 3963 / 4015 | 115 | 8201 / 1044 |
| 4, blending out hears | 3925 / 3971 / 4015 | 115 | 8201 / 1044 |

- **Run 2** removes 6 extra `InterruptCast`: 3 at `87c29735` (`JumpFall` 730, 731,
  `JumpFallDirectional` 1211) and 3 at `f88384db` (1847-1849). Plain: 1 and 3. `SwimStart` 1850
  changes nothing visible.
- **Run 3** gives reports identical to run 2's. So stopping the raised `IdleStop` self-transitions
  changes no output on these traces (how many were skipped was not logged), and the traces cannot say
  whether the flag governs raised events.
- **Run 4** adds 2 `IdleStop` that the trace has, at `bac6f175` and `c9b20381`, and nothing else.
  Scored on its own log, the rule under test reads "for" (Turn 106/106). That is **not** run 1's
  outcome: the engine was changed after the mismatches were known, by a crude patch (section 6).
- Accepted inputs that only a blending-out listener lets through, in the engine: 8 (the names model had 10: the other two are the misses themselves,
  `bac6f175` 1419 and `c9b20381` 1528, because the model enters the turn state and finds their
  listener in the blend). 4 are turns taken only in run 4 (`bac6f175` 1409, 1420 and 1769, and
  `c9b20381` 1526); 4 are `Cyclic*`, which generators hear and no transition takes.

## 9. What an unseen recording would test

An unseen recording would test the rule if it has, each several times:

- `TurnLeft`/`turnStop` at about 6, 12, 18 and 30 frames after a `moveStart`, and the same for a
  stationary `Cyclic*` after a `moveStop`;
- `JumpStandingStart` while already in the standing jump (its wildcard **has** the flag, so it should
  be accepted), and `JumpFall`, `SwimStart` both inside and outside their states;
- an accepted `attackRelease`: a bow or crossbow draw and release, or a release timed into
  `InitiateWinBegin`/`End`;
- `moveStart`, `moveStop`, `SprintStop` at each phase of a normal and a power attack;
- a second identical press while one is held, and a different one;
- a blocked attack, a bash and a power bash with releases;
- weapons the 25 traces do not use (two-handed, bow, magic) and first person, where the model says
  nothing and only the engine-side rule applies.
