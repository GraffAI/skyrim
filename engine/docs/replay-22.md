# The twenty-second pass: the timer modifier (GUESS 53-56)

006 M78. `hkbTimerModifier` was a no-op, so the engine missed most `IdleOffsetStop`. It now runs,
by class. Clean side (D289): the converted behavior XML, the two animation and speed data files,
`engine/`, `model/` and the fifteen crossed traces in `~/skyrim-data-extracted/clean/`.

**All fifteen traces informed these rules; none is held out.** Besides aggregate counts, this page
holds node, state, event, variable and behavior file names, frame numbers and offsets, and the
alarm times, blend durations and a variable's initial value as the stock data stores them (I152).
No traced variable value is repeated.

**Result.** `IdleOffsetStop` on the trace's frame goes from 16 of 86 to 86 of 86 with animation
data (none extra), and from 15 to 83 without (none extra). No other event name and no variable
changes on any trace, in either mode, and no footstep moves.

## The bar (fixed before any change)

- Replay all fifteen crossed traces, plain and full, before and after.
- No trace's same-frame non-footstep `out.evt` total and no trace's var-ok count may fall.
- Footsteps are reported separately, as per-walk offsets.
- Each sub-rule's effect is reported on its own.
- If the rule fails the bar, adopt nothing.

It is met.

## What the data says

- `hkbTimerModifier` (59 instances in 54 files, `model` census) has `enable`,
  `alarmTimeSeconds` and `alarmEvent`. It has **no field** for reset on activation or for what
  happens on deactivation: both are guesses, chosen below by measurement.
- In the character behaviors they are unbound, enabled and without payload: `mt_behavior`
  `IdleOffsetStopTimer` 0.4 s (`IdleOffsetStop`); `0_master` `GetUpTimerMod` 0.5 s
  (`GetUpStart`); `1hm_behavior` and `horsebehavior` `BowRelease` and `BowReleaseFast` at 0 s;
  `blockbehavior` `blockStopInstant` at 0 s.
- `IdleOffsetStopTimer` is on state `MT_LocomotionType_State` of machine `MT_Default_Behavior`.
  `moveStart` enters the state and `moveStop` leaves it.
- **The `moveStop` blend is not 0 s.** Both transitions store `duration` 0.0 on their effect, but
  each effect binds `duration` to a variable: `blendMoveStop` (stored initial value 0.3 s,
  condition `IsFirstPerson == 0`) and `blendMove1stP` (first person). `mt_behavior` stores 0.25 s
  for `blendMove1stP` and `0_master`, the root, 0.35 s; the root's value wins (GUESS 21). The
  engine already reads that binding (GUESS 28). Both effects process all events (`EVENT_MODE_PROCESS_ALL`). So
  there is a blend for the timer to run through, and no other explanation was needed.
- `BSTimerModifier` (1 instance, `dragonbehavior.xml`) is another class, with a `resetAlarm`
  field. It stays a no-op.

## The rules

- **GUESS 53: a timer raises `alarmEvent` once per activation**, on the step whose `dt` takes the
  time it has been active to `alarmTimeSeconds`; the activating step counts, so a 0 s timer fires
  on it. Time is summed in float32. A disabled timer (`enable`) does not count.
- **GUESS 54: a timer that stops loses its count**, and starts over when activated again.
- **GUESS 55: a timer left through a blend that processes all events runs on while that blend's
  deactivate events wait**, as an event-driven modifier does (GUESS 40, 41), and can fire there.
- **GUESS 56: a timer reached again while it runs on goes on**: neither its count nor a raised
  alarm starts over. (An event-driven modifier starts over, GUESS 40.)

From the data: the class, its three fields, the alarm times, the events, and the blend's duration
and mode. From the traces alone: every one of the four rules.

## Each rule, and what else was tried

The fifteen traces summed. `IdleOffsetStop` is same frame / engine / trace; "all" is same-frame /
engine non-footstep `out.evt` (the traces have 1630). Var ok and footsteps are the same in every
row, and in no row does a trace fall below the "no timer" counts.

| variant | plain `IdleOffsetStop` | plain all | full `IdleOffsetStop` | full all |
|---|---|---|---|---|
| no timer (before) | 15 / 15 / 86 | 487 / 507 | 16 / 16 / 86 | 1507 / 1536 |
| **GUESS 53-56** | **83 / 83 / 86** | **555 / 575** | **86 / 86 / 86** | **1577 / 1606** |
| without 55: stops with its state | 79 / 81 / 86 | 551 / 573 | 82 / 84 / 86 | 1573 / 1604 |
| without 56: reached again, starts over | 83 / 85 / 86 | 555 / 577 | 86 / 88 / 86 | 1577 / 1608 |
| 54 not: the count and a raised alarm are kept | 24 / 24 / 86 | 496 / 516 | 26 / 26 / 86 | 1517 / 1546 |
| 54: only a raised alarm starts over | 83 / 83 / 86 | 555 / 575 | 86 / 86 / 86 | 1577 / 1606 |
| 53: repeats every `alarmTimeSeconds` | 83 / 577 / 86 | 555 / 1069 | 86 / 599 / 86 | 1577 / 2119 |
| 53: the activating step does not count | 18 / 83 / 86 | 490 / 575 | 19 / 86 / 86 | 1510 / 1606 |
| 53: fires only past the time (`>`) | 83 / 83 / 86 | 555 / 575 | 86 / 86 / 86 | 1577 / 1606 |
| 53: float64 sum | 83 / 83 / 86 | 555 / 575 | 86 / 86 / 86 | 1577 / 1606 |
| 55: through any blend, whatever its mode | 83 / 83 / 86 | 555 / 575 | 86 / 86 / 86 | 1577 / 1606 |
| 55: an unfired timer runs on until it fires | 79 / 79 / 86 | 551 / 571 | 82 / 82 / 86 | 1573 / 1602 |
| 55: any timer runs on for good | 24 / 24 / 86 | 496 / 516 | 26 / 26 / 86 | 1517 / 1546 |

Added one at a time: GUESS 53 and 54 give the "without 55" row (82 of 86 in full mode, 2 extra);
adding 55 gives the "without 56" row (86 of 86, 2 extra); adding 56 removes the extras. 56 has
nothing to act on without 55.

### Limits

- **Deactivation (54) is only half chosen.** Keeping a raised alarm for good is refuted, but
  "restart the count" and "keep an unraised count and resume it" score the same.
- **The blend's mode is not tested** (55), nor the input frame's `dt` that GUESS 41 takes off.
  A blend that ends does stop the timer: letting an unfired one run on until it fires loses four.
- **Reset (56)** rests on two extra events, both on `02b0e384` (f3265, f4507), where a
  `moveStart` follows a `moveStop` within the blend.
- `>` against `>=` and float32 against float64 are not separated.
- **A late activation loses a step (53).** A timer activated by what a modifier's event, a clip
  trigger or a held transition (GUESS 62, 63) does is first counted on the next step: modifiers
  have been stepped by then.
- **The count does not survive a rebuilt child graph (56).** If the referenced behavior holding the
  timer is dropped and reached again, it is a new graph, and its timer starts over.
- **46 of the 59 timers in the data sit behind an event-driven gate** (of those above,
  `GetUpTimerMod`). Closing the gate would pause the count, not lose it. Reached again while its
  blend runs, the gate starts over (GUESS 40) and the timer with it, so 56 does not apply to
  them. No test covers a gated timer.

The three misses left in plain mode are on `91a8322e` (f3151, f3382, f3859): without the animation
data the engine's `MT_Default_Behavior` is not active the frame before any of them.

## The other timers

No trace records `BowRelease`, `BowReleaseFast`, `blockStopInstant` or `GetUpStart`, and the
engine steps none of their timers on any trace. So **nothing here is measured against the game.**
Probes on the real graph with animation data, the variables set up by the probe, before and after:

| input | before | after |
|---|---|---|
| crossbow: `crossbowAttackStart`, then `attackRelease` | neither event | `BowRelease` on `attackRelease`'s step (`BowReleaseFast` with `bPerkQuickDraw`); no other event differs (footsteps and sounds not compared) |
| `blockStart` with `iRightHandType` 12 (crossbow), `iLeftHandType` 12, `IsNPC` 0 | no block | no block |
| the same, `IsNPC` 1 | enters `BlockRoot` and stays until `blockStop` | `blockStopInstant`, and the block is left in the same step, raising `blockStop` |
| crossbow, `iLeftHandType` 0, `IsNPC` 0 or 1 | enters `BlockRoot` and stays until `blockStop` | as the row above |
| `blockStart` with `iRightHandType` 1, `iLeftHandType` 0, `IsNPC` 0 | a block | no difference |
| `RagdollInstant`, then `GetUpBegin` | stays in `FullyRagdoll` | `GetUpStart` 30 steps of 1/60 s later, counting the first, and on to `GetUpFromRagdoll` |

**From `1HM_Ready_State`, `blockStart` lets the player reach this only if `iLeftHandType` is not 12
with a crossbow out.** In `1hm_behavior` the `blockStart` transition from that state into
`BlockState` with `IsNPC == 0` requires `iLeftHandType` to be neither 7 nor 12; the `IsNPC == 1`
one does not, and the probe shows both. So by the data, of `blockStart` from that state, an NPC's
crossbow block is the case the timer changes. Which `iLeftHandType` the game sets with a crossbow
in hand is not recorded. Other routes into `BlockState` are not all closed to 12 (those on
`AttackWinStart` and `AttackWinStartLeft`, from `AttackState`, exclude only hand type 7, and also
require `iWantBlock` 1 and `IsNPC` not 1), and were not probed.

The data gives a 0 s alarm (`blockbehavior`) and a 0 s exit (`blockStopInstant`, `BlockState` to
`1HM_Ready_State`, no condition, `InstantTransitionEffect`). That both happen on the step the block
starts is the engine's ordering: the activating step counts (GUESS 53) and a raised event is
delivered in the same step (GUESS 20). No recording confirms any of it.

## Before and after, by trace

The commands are `replay-9.md` "Commands", for all fifteen. Each column is same frame / engine /
trace. Footsteps are the same before and after on every trace and mode, so they are shown once.
"Names" is the number of event names that differ anywhere, footsteps included.

| trace | mode | `IdleOffsetStop` before | after | non-footstep before | after | footsteps | var ok / wrong | names, before > after |
|---|---|---|---|---|---|---|---|---|
| `02b0e384` | plain | 0 / 0 / 31 | 31 / 31 / 31 | 132 / 132 / 164 | 163 / 163 / 164 | 0 / 0 / 273 | 449 / 0 | 4 > 3 |
| `02b0e384` | full | 0 / 0 / 31 | 31 / 31 / 31 | 132 / 132 / 164 | 163 / 163 / 164 | 9 / 272 / 273 | 449 / 0 | 4 > 3 |
| `07910b98` | plain | 1 / 1 / 1 | 1 / 1 / 1 | 8 / 12 / 157 | 8 / 12 / 157 | 0 / 6 / 9 | 49 / 220 | 44 > 44 |
| `07910b98` | full | 1 / 1 / 1 | 1 / 1 / 1 | 154 / 154 / 157 | 154 / 154 / 157 | 4 / 8 / 9 | 127 / 133 | 3 > 3 |
| `4df1f645` | plain | 1 / 1 / 1 | 1 / 1 / 1 | 9 / 9 / 54 | 9 / 9 / 54 | 0 / 7 / 6 | 144 / 64 | 30 > 30 |
| `4df1f645` | full | 1 / 1 / 1 | 1 / 1 / 1 | 53 / 53 / 54 | 53 / 53 / 54 | 2 / 6 / 6 | 179 / 27 | 3 > 3 |
| `82423f40` | plain | 1 / 1 / 1 | 1 / 1 / 1 | 36 / 38 / 117 | 36 / 38 / 117 | 3 / 12 / 11 | 367 / 106 | 40 > 40 |
| `82423f40` | full | 1 / 1 / 1 | 1 / 1 / 1 | 115 / 115 / 117 | 115 / 115 / 117 | 7 / 12 / 11 | 428 / 38 | 5 > 5 |
| `8b84f0f0` | plain | 1 / 1 / 3 | 3 / 3 / 3 | 27 / 27 / 76 | 29 / 29 / 76 | 1 / 29 / 112 | 167 / 34 | 27 > 26 |
| `8b84f0f0` | full | 1 / 1 / 3 | 3 / 3 / 3 | 73 / 74 / 76 | 75 / 76 / 76 | 7 / 114 / 112 | 189 / 0 | 4 > 3 |
| `91a8322e` | plain | 1 / 1 / 8 | 5 / 5 / 8 | 33 / 35 / 215 | 37 / 39 / 215 | 0 / 40 / 109 | 357 / 141 | 53 > 53 |
| `91a8322e` | full | 2 / 2 / 8 | 8 / 8 / 8 | 206 / 208 / 215 | 212 / 214 / 215 | 10 / 107 / 109 | 452 / 35 | 6 > 5 |
| `9dfe1c91` | plain | 0 / 0 / 6 | 6 / 6 / 6 | 24 / 24 / 32 | 30 / 30 / 32 | 0 / 0 / 45 | 50 / 0 | 4 > 3 |
| `9dfe1c91` | full | 0 / 0 / 6 | 6 / 6 / 6 | 25 / 26 / 32 | 31 / 32 / 32 | 0 / 45 / 45 | 50 / 0 | 4 > 3 |
| `9e334864` | plain | 1 / 1 / 3 | 3 / 3 / 3 | 17 / 17 / 65 | 19 / 19 / 65 | 0 / 2 / 13 | 40 / 19 | 39 > 38 |
| `9e334864` | full | 1 / 1 / 3 | 3 / 3 / 3 | 48 / 65 / 65 | 50 / 67 / 65 | 4 / 15 / 13 | 54 / 11 | 18 > 17 |
| `9fd281bb` | plain | 1 / 1 / 1 | 1 / 1 / 1 | 8 / 8 / 118 | 8 / 8 / 118 | 0 / 2 / 8 | 33 / 75 | 40 > 40 |
| `9fd281bb` | full | 1 / 1 / 1 | 1 / 1 / 1 | 116 / 116 / 118 | 116 / 116 / 118 | 5 / 8 / 8 | 107 / 0 | 3 > 3 |
| `bac6f175` | plain | 2 / 2 / 8 | 8 / 8 / 8 | 34 / 37 / 63 | 40 / 43 / 63 | 0 / 0 / 20 | 144 / 2 | 9 > 8 |
| `bac6f175` | full | 2 / 2 / 8 | 8 / 8 / 8 | 45 / 49 / 63 | 51 / 55 / 63 | 3 / 22 / 20 | 144 / 2 | 8 > 7 |
| `c9b20381` | plain | 2 / 2 / 9 | 9 / 9 / 9 | 44 / 44 / 96 | 51 / 51 / 96 | 2 / 2 / 73 | 165 / 15 | 41 > 40 |
| `c9b20381` | full | 2 / 2 / 9 | 9 / 9 / 9 | 81 / 81 / 96 | 88 / 88 / 96 | 28 / 73 / 73 | 180 / 0 | 9 > 8 |
| `cc37eda7` | plain | 1 / 1 / 11 | 11 / 11 / 11 | 51 / 51 / 92 | 61 / 61 / 92 | 0 / 9 / 111 | 183 / 18 | 27 > 26 |
| `cc37eda7` | full | 1 / 1 / 11 | 11 / 11 / 11 | 82 / 82 / 92 | 92 / 92 / 92 | 5 / 109 / 111 | 197 / 0 | 3 > 2 |
| `d5a5cf50` | plain | 1 / 1 / 1 | 1 / 1 / 1 | 18 / 21 / 172 | 18 / 21 / 172 | 2 / 28 / 28 | 479 / 176 | 43 > 43 |
| `d5a5cf50` | full | 1 / 1 / 1 | 1 / 1 / 1 | 170 / 170 / 172 | 170 / 170 / 172 | 8 / 28 / 28 | 579 / 64 | 3 > 3 |
| `f88384db` | plain | 1 / 1 / 1 | 1 / 1 / 1 | 38 / 44 / 116 | 38 / 44 / 116 | 2 / 17 / 26 | 363 / 119 | 36 > 36 |
| `f88384db` | full | 1 / 1 / 1 | 1 / 1 / 1 | 114 / 118 / 116 | 114 / 118 / 116 | 7 / 25 / 26 | 454 / 19 | 6 > 6 |
| `fa30b3ff` | plain | 1 / 1 / 1 | 1 / 1 / 1 | 8 / 8 / 93 | 8 / 8 / 93 | 0 / 0 / 6 | 3 / 28 | 37 > 37 |
| `fa30b3ff` | full | 1 / 1 / 1 | 1 / 1 / 1 | 93 / 93 / 93 | 93 / 93 / 93 | 6 / 6 / 6 | 31 / 0 | 0 > 0 |

## Footsteps, by walk (full mode, unchanged by this pass)

A walk is the frames from one `moveStart` input to the next (0: before the first). Engine and
trace steps of one name are paired nearest first, within 20 frames. Each walk gives the number of
pairs, the median of engine frame minus trace frame and its range; `[t/e]` counts the trace's and
the engine's steps left unpaired. Walks without a step are left out.

| trace | walks |
|---|---|
| `02b0e384` | 1: 1 at -2 (-2..-2); 2: 16 at -2 (-2..-1); 3: 3 at -2 (-3..-1); 4: 1 at -2 (-2..-2); 5: 13 at -2 (-4..-2); 6: 3 at -2 (-2..-2); 7: 4 at -3 (-3..-1); 8: 11 at -2 (-2..-1); 9: 13 at -2 (-3..-1); 10: 9 at -2 (-2..-2); 11: 9 at -2 (-2..-1); 12: 17 at -2 (-3..-1); 13: 9 at -2 (-2..-2); 14: 9 at -2 (-2..-1); 15: 17 at -2 (-3..-1); 16: 9 at -2 (-2..-2); 17: 9 at -2 (-2..-1); 18: 17 at -2 (-3..-2); 19: 9 at -2 (-2..-1); 20: 9 at -2 (-2..-1); 21: 6 at -3 (-3..-2) [1/0]; 22: 2 at -2 (-2..-2); 23: 2 at -2 (-2..-1); 24: 8 at -2 (-2..-2); 25: 9 at -2 (-3..-1); 26: 9 at -6 (-6..-5); 27: 9 at -1 (-2..+0); 28: 2 at -2 (-2..-2); 29: 2 at -1 (-1..-1); 30: 8 at -2 (-2..-1); 31: 9 at -2 (-2..-1); 32: 9 at -2 (-2..-1); 33: 9 at +0 (+0..+1) |
| `07910b98` | 0: 2 at +0 (+0..+0); 5: 5 at -2 (-11..+0) [2/1] |
| `4df1f645` | 0: 2 at +0 (+0..+0); 1: 2 at -2 (-2..-1); 2: 2 at -1 (-1..+6) |
| `82423f40` | 0: 2 at +0 (+0..+0); 1: 1 at -2 (-2..-2); 2: none paired [0/1]; 3: 1 at -2 (-2..-2); 5: 7 at +0 (-1..+1) |
| `8b84f0f0` | 1: 1 at -2 (-2..-2); 2: 4 at -1 (-2..+0); 3: 3 at -2 (-8..-2); 4: 16 at -1 (-2..+0); 5: 3 at -2 (-6..-2); 6: 15 at -1 (-2..-1); 7: 2 at -2 (-2..+0) [0/1]; 8: 16 at -1 (-2..-1); 9: 3 at -2 (-9..-1); 10: 15 at -1 (-2..-1); 11: 2 at -18 (-18..-15); 12: 15 at -13 (-15..+0) [0/1]; 13: 3 at -1 (-4..+1); 14: 14 at -2 (-4..+0) |
| `91a8322e` | 1: 1 at -2 (-2..-2); 2: 1 at -2 (-2..-2); 3: 3 at -2 (-3..-2); 4: 19 at -2 (-3..+0); 5: 2 at -7 (-7..-6); 6: 14 at -5 (-7..+0) [0/1]; 7: 3 at +12 (+11..+12); 8: 16 at +12 (+0..+12); 10: 1 at -2 (-2..-2); 11: 4 at -7 (-9..-1); 12: 14 at +13 (-1..+14) [1/0]; 13: 4 at -5 (-6..-2); 14: 6 at -1 (-2..+1) [1/0]; 15: 2 at -18 (-18..-15) [1/1]; 16: 15 at -16 (-19..+0) [1/0] |
| `9dfe1c91` | 1: 2 at -2 (-2..-2); 2: 2 at -2 (-2..-2); 3: 6 at -5 (-5..-5); 4: 14 at -5 (-5..-4); 5: 6 at -2 (-2..-1); 6: 15 at -2 (-2..-1) |
| `9e334864` | 1: 1 at -2 (-2..-2); 2: 3 at +0 (-2..+0) [0/2]; 3: 9 at -5 (-6..+0) |
| `9fd281bb` | 0: 2 at +0 (+0..+0); 1: 6 at +0 (-2..+1) |
| `bac6f175` | 1: 4 at -1 (-1..+3); 2: 4 at -1 (-2..+0) [0/1]; 3: 1 at -2 (-2..-2); 4: 9 at -2 (-2..-1); 5: 1 at +0 (+0..+0); 6: 1 at +0 (+0..+0) [0/1] |
| `c9b20381` | 1: 5 at -2 (-2..-1); 2: 4 at -3 (-3..-2) [1/0]; 3: 4 at -2 (-2..-1); 4: 4 at -2 (-2..-2); 5: 19 at -2 (-3..-1); 6: 6 at -2 (-3..-2); 7: 30 at +0 (-2..+0) [0/1] |
| `cc37eda7` | 1: 1 at -2 (-2..-2); 2: 1 at -2 (-2..-2); 3: 3 at -8 (-8..-8); 4: 14 at -8 (-8..-7); 5: 3 at -4 (-4..-3); 6: 14 at -4 (-4..-3); 7: 3 at -6 (-6..-6); 8: 13 at -6 (-7..-6); 9: 3 at +2 (+1..+2); 10: 19 at +1 (-1..+2); 11: 3 at +7 (+7..+8); 12: 16 at +7 (-2..+8); 13: 2 at +18 (+18..+19) [1/0]; 14: 14 at +18 (+0..+19) [1/0] |
| `d5a5cf50` | 0: 2 at +0 (+0..+0); 2: 1 at -2 (-2..-2); 4: 10 at -3 (-3..-2); 5: 2 at -3 (-3..-1); 6: 1 at -2 (-2..-2) [1/0]; 7: none paired [0/1]; 8: 4 at -2 (-2..-1); 9: 7 at +0 (-2..+0) |
| `f88384db` | 0: 2 at +0 (+0..+0); 2: 1 at -2 (-2..-2); 4: 10 at -3 (-4..-1); 5: 5 at -3 (-3..-1); 6: 1 at -2 (-2..-2); 8: 6 at +0 (-1..+0) [1/0] |
| `fa30b3ff` | 0: 6 at +0 (+0..+0) |

## On top of the attack windows (GUESS 60-64)

The tables above were measured before `replay-23.md`'s change. Both together, on the same fifteen
traces and commands. Same-frame / engine / trace non-footstep `out.evt`, and variables ok / wrong:

| engine | plain events | plain variables | full events | full variables |
|---|---|---|---|---|
| 60-64 alone | 487 / 507 / 1630 | 2993 / 1017 | 1522 / 1534 / 1630 | 3623 / 320 |
| 53-56 alone | 555 / 575 / 1630 | 2993 / 1017 | 1577 / 1606 / 1630 | 3620 / 329 |
| both | 555 / 575 / 1630 | 2993 / 1017 | 1592 / 1604 / 1630 | 3623 / 320 |

No trace's same-frame total or variables-ok count is lower with both than with either alone.
`9e334864` full reaches 65 of 65. All fifteen traces informed both changes; none is held out.
