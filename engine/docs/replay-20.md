# The twentieth pass: the variables still wrong

006 M78. `replay-19.md` leaves the thirteen crossed traces, with both data files, at 3052
variables right and 377 wrong. This pass lists all 377, then fixes what the stock data supports a
rule for.

Clean side (D289): sources are the converted behavior XML, the animation and speed data, `model/`,
`engine/`, `docs/trace-format.md` and the thirteen crossed traces in
`~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and offsets, node, variable,
event, state and behavior file names, blend durations, float operation orders, the largest
difference between the two sides' `SpeedDamped` values and the form of expressions from the stock
data (I152). No traced variable value is repeated. **All thirteen traces informed this pass; none
is held out**, so nothing here tests its rules.

## Census

Taken with the engine of `replay-19.md`, full (both data files), before any code change. A wrong
instance is a frame where only one side writes the variable, or the two values differ.

The classes: **(a)** a writer in the stock graph that the engine misses: the trace writes, and the
engine writes neither there nor within 15 frames with that value. **(b)** the engine writes it,
with the wrong value or on the wrong frame, or writes where the trace does not. **(c)** nothing in
the stock data writes it.

| variable | ok / wrong | (a) | (b) | wrong per trace |
|---|---|---|---|---|
| `SpeedDamped` | 193 / 275 | 1 | 274 | `07910b98` 133, `4df1f645` 27, `82423f40` 38, `d5a5cf50` 64, `f88384db` 13 |
| `IsAttackReady` | 47 / 38 | 16 | 22 | `07910b98` 6, `4df1f645` 4, `9fd281bb` 24, `f88384db` 2, `fa30b3ff` 2 |
| `bAttached` | 19 / 28 | 19 | 9 | 3 each on `07910b98`, `82423f40`, `8b84f0f0`, `9fd281bb`, `c9b20381`, `cc37eda7`, `d5a5cf50`, `f88384db`, `fa30b3ff`; 1 on `4df1f645` |
| `IsSneaking` | 6 / 14 | 8 | 6 | `bac6f175` 14 |
| `bHeadTrackSpine` | 67 / 4 | 0 | 4 | `02b0e384` 4 |
| `bInMoveState` | 44 / 4 | 0 | 4 | `4df1f645` 2, `f88384db` 2 |
| `bAllowRotation` | 20 / 4 | 0 | 4 | `9fd281bb` 2, `f88384db` 2 |
| `bIdleBeforeConversation` | 70 / 4 | 0 | 4 | `bac6f175` 2, `c9b20381` 2 |
| `IsBashing` | 1 / 2 | 0 | 2 | `9fd281bb` 2 |
| `IsAttacking` | 27 / 2 | 0 | 2 | `f88384db` 2 |
| `bVoiceReady` | 22 / 2 | 0 | 2 | `f88384db` 2 |
| **all 377** | | **44** | **333** | **(c): 0** |

Every other variable is right wherever either side writes it.

Of (b): 274 are `SpeedDamped` values that differ in the last bits only; 46 are writes both sides
make up to 14 frames apart; 13 are engine writes the trace lacks, 9 of them `bAttached` writes that
follow from its missing ones.

Writers in the stock data: `SpeedDamped` a `BSInterpValueModifier`; `bAttached` two
`<variable> = <number>` expressions; `IsAttackReady`, `IsSneaking`, `bAllowRotation` and
`bVoiceReady` `BSIsActiveModifier`s and state machines' `isActive`; `bHeadTrackSpine`
`BSIsActiveModifier`s only (in the files `0_master.xml` reaches);
`bInMoveState`, `IsAttacking` and `IsBashing` a machine's `isActive`; `bIdleBeforeConversation` a
`BSIsActiveModifier`. So (c) is empty: none of the 377 needs the game's own code to explain who
writes it.

## The bar

Fixed before any change: no trace's same-frame `out.evt` total and no trace's var-ok count may
fall, plain or full, footsteps aside; a rule that lowers either is left out. All four rules pass,
alone, together and with any one of them taken out. No rule changes an `out.evt` record count of
any name on any trace.

With all four, full, seven traces end with no wrong value: `02b0e384`, `8b84f0f0`, `9dfe1c91`
(already at none before), `9fd281bb`, `c9b20381`, `cc37eda7` and `fa30b3ff`.

**Result.** Full: 3052 / 377 to 3114 / 283. Plain: 1385 / 2079 to 1397 / 2059. Of the 283 left,
275 are `SpeedDamped`.

## The rules

### GUESS 49: a writer still on writes a cleared flag again

The stock graph binds one flag on several nodes: `IsAttackReady` on a `BSIsActiveModifier` and on
block machines, `IsSneaking` on many of both. Where one stops, the engine clears the flag although
another is still on. The traces clear it too, and set it again on the next frame. So: after a
stop has written a flag, on the next step every writer that was on and still is writes it again,
before that step's stops. State ids are not rewritten.

Alone, full: `IsAttackReady` 47 / 38 to 68 / 10, `IsSneaking` 6 / 14 to 13 / 3.

Limits: the data gives no such order, the timing is from the traces. Writing every flag of every
writer on every step scores the same, so the traces do not say that a stop is what starts it.
Restricting the rewrite to machines, or to modifiers, lowers var-ok on three traces or more, as
does rewriting in the same step, after the stops. A writer that only lingers in a blend
(GUESS 48) does not rewrite.

### GUESS 50: an assignment made is made again when a blend drops its modifier

`bAttached` is written by two expressions, `bAttached = 0` and `= 1`, both
`EVENT_MODE_SEND_ONCE`, on one modifier list that the equip and unequip states hold. The traces
write it once more on the step a blend leaves either state (the frame after `WeapEquip_Out` and
after `Unequip_Out`, `replay-19.md` "What is left"). So: an `hkbEvaluateExpressionModifier` that a
blending transition drops makes the `<variable> = <number>` assignments it had made once more, in
that step, before the step's modifiers: where the entered state assigns the same variable, its
value stands. In the stock graph attacks blend between states that assign `iRegularAttack` or
`bLeftHandAttack` differently; no trace shows that order, so only a hand-made test holds it.

Alone, full: `bAttached` 19 / 28 to 38 / 0.

Limits: the evidence is one variable (15 such expressions exist): over the full replays only
`bAttached = 0` ever changes a value when made again. Writing when the blend ends instead lowers
var-ok on ten traces. Doing it on a cut too scores the same, so the condition on a blend is
untested. That an assignment behind an `hkbEventDrivenModifier` is not made again is fitted:
remaking those too lowers var-ok on ten traces (full 3095 / 311).

### GUESS 51: a blend lasts while any of its time is left

The engine ended a blend's waits once 0.1 ms or less was left. That tolerance was the engine's
own, from GUESS 28 on, and nothing in the data gives it. Frames are about 16.7 ms, so a blend of a
whole number of frames often has less than it left, and ended a frame early. The time left is now
counted in float32 and the blend is over at zero. It applies to all that waits for a blend:
GUESS 28, 37, 38, 40 and 48.

Alone, full: `bHeadTrackSpine` 67 / 4 to 69 / 0, `bInMoveState` 44 / 4 to 46 / 0, `IsBashing`
1 / 2 to 2 / 0, `bAllowRotation` 20 / 4 to 21 / 2, `bIdleBeforeConversation` 70 / 4 to 71 / 2,
`IsAttackReady` 47 / 38 to 49 / 34, `IsSneaking` 6 / 14 to 7 / 12. Plain, `02b0e384`,
`bac6f175` and `c9b20381` gain.

Limits: counting in float64 with no tolerance scores the same on the traces; float32 is chosen as
the game's number type, and five hand-made tests with blends of whole frames need it.

### GUESS 52: a bone switch runs its `ChildrenA` too

The character behaviors have 69 `BSBoneSwitchGenerator`s with 69 `ChildrenA` entries between
them, each a generator with its own bone weight array: layers over parts of the skeleton, not
alternatives to choose from. The engine ran only `pDefaultGenerator`. `Shd_BlockState_Behavior`,
whose `isActive` writes `IsAttackReady`, sits under such an entry while the character moves.

Alone, full: `IsAttackReady` 47 / 38 to 49 / 38. With 49 to 51 it takes the last four.

Limits: this revises GUESS 16, made on the first trace when branches were not yet selected. It now
moves no event on any trace, so nothing here shows that what a child raises is heard. The full
replays reach only 2 of the 69 switches, `DualWieldShieldBone_BoneSwitchGen` and
`Block_3rdP_BoneSwitch`; the other 67 are untested. No array is all zeros: each of the 69 holds
exactly one non-zero weight.

The risk is in events. Driven by hand on the stock graph, `blockHitStart` while moving now writes
`IsBlockHit` and raises `blockHitStop` (with a shield or the left hand empty also
`InitiateWinBegin`), where it did nothing before. That is plausible, but nothing confirms it.
`bashStart` driven the same way, shield included, gave the same events with and without 52.

## Each rule alone

Variables ok / wrong. "Before" is the engine of `replay-19.md`.

Full:

| trace | before | 49 | 50 | 51 | 52 | all |
|---|---|---|---|---|---|---|
| `02b0e384` | 447 / 4 | 447 / 4 | 447 / 4 | 449 / 0 | 447 / 4 | 449 / 0 |
| `07910b98` | 120 / 142 | 125 / 136 | 122 / 139 | 120 / 142 | 120 / 142 | 127 / 133 |
| `4df1f645` | 174 / 34 | 176 / 32 | 175 / 33 | 175 / 32 | 174 / 34 | 179 / 27 |
| `82423f40` | 426 / 41 | 426 / 41 | 428 / 38 | 426 / 41 | 426 / 41 | 428 / 38 |
| `8b84f0f0` | 187 / 3 | 187 / 3 | 189 / 0 | 187 / 3 | 187 / 3 | 189 / 0 |
| `9dfe1c91` | 50 / 0 | 50 / 0 | 50 / 0 | 50 / 0 | 50 / 0 | 50 / 0 |
| `9fd281bb` | 86 / 31 | 100 / 11 | 88 / 28 | 88 / 27 | 88 / 31 | 107 / 0 |
| `bac6f175` | 135 / 16 | 142 / 5 | 135 / 16 | 136 / 14 | 135 / 16 | 144 / 2 |
| `c9b20381` | 177 / 5 | 177 / 5 | 179 / 2 | 178 / 3 | 177 / 5 | 180 / 0 |
| `cc37eda7` | 195 / 3 | 195 / 3 | 197 / 0 | 195 / 3 | 195 / 3 | 197 / 0 |
| `d5a5cf50` | 577 / 67 | 577 / 67 | 579 / 64 | 577 / 67 | 577 / 67 | 579 / 64 |
| `f88384db` | 450 / 26 | 450 / 26 | 452 / 23 | 452 / 22 | 450 / 26 | 454 / 19 |
| `fa30b3ff` | 28 / 5 | 28 / 5 | 30 / 2 | 29 / 3 | 28 / 5 | 31 / 0 |

Plain:

| trace | before | 49 | 50 | 51 | 52 | all |
|---|---|---|---|---|---|---|
| `02b0e384` | 98 / 353 | 98 / 353 | 98 / 353 | 100 / 349 | 98 / 353 | 100 / 349 |
| `07910b98` | 29 / 240 | 29 / 240 | 29 / 240 | 29 / 240 | 29 / 240 | 29 / 240 |
| `4df1f645` | 129 / 79 | 129 / 79 | 129 / 79 | 129 / 79 | 129 / 79 | 129 / 79 |
| `82423f40` | 299 / 175 | 299 / 175 | 299 / 175 | 299 / 175 | 299 / 175 | 299 / 175 |
| `8b84f0f0` | 21 / 180 | 21 / 180 | 21 / 180 | 21 / 180 | 21 / 180 | 21 / 180 |
| `9dfe1c91` | 18 / 32 | 18 / 32 | 18 / 32 | 18 / 32 | 18 / 32 | 18 / 32 |
| `9fd281bb` | 4 / 104 | 4 / 104 | 4 / 104 | 4 / 104 | 4 / 104 | 4 / 104 |
| `bac6f175` | 26 / 125 | 33 / 114 | 26 / 125 | 27 / 123 | 26 / 125 | 35 / 111 |
| `c9b20381` | 45 / 136 | 45 / 136 | 45 / 136 | 46 / 134 | 45 / 136 | 46 / 134 |
| `cc37eda7` | 37 / 164 | 37 / 164 | 37 / 164 | 37 / 164 | 37 / 164 | 37 / 164 |
| `d5a5cf50` | 394 / 262 | 394 / 262 | 394 / 262 | 394 / 262 | 394 / 262 | 394 / 262 |
| `f88384db` | 282 / 201 | 282 / 201 | 282 / 201 | 282 / 201 | 282 / 201 | 282 / 201 |
| `fa30b3ff` | 3 / 28 | 3 / 28 | 3 / 28 | 3 / 28 | 3 / 28 | 3 / 28 |

## All thirteen traces

`same / engine / trace` `out.evt`, names that differ anywhere, variables ok / wrong. Commands as
`replay-9.md` "Commands": "plain" has no data file, "full" has `--speed-data` and `--anim-data`.
Each rule alone and the variants above were measured with patched copies of the engine, not
committed.

| trace | plain before | plain after | full before | full after |
|---|---|---|---|---|
| `02b0e384` | 132 / 132 / 437, 4, 98 / 353 | 132 / 132 / 437, 4, 100 / 349 | 141 / 404 / 437, 4, 447 / 4 | 141 / 404 / 437, 4, 449 / 0 |
| `07910b98` | 8 / 18 / 166, 44, 29 / 240 | 8 / 18 / 166, 44, 29 / 240 | 158 / 162 / 166, 3, 120 / 142 | 158 / 162 / 166, 3, 127 / 133 |
| `4df1f645` | 9 / 16 / 60, 30, 129 / 79 | 9 / 16 / 60, 30, 129 / 79 | 55 / 59 / 60, 3, 174 / 34 | 55 / 59 / 60, 3, 179 / 27 |
| `82423f40` | 39 / 50 / 128, 40, 299 / 175 | 39 / 50 / 128, 40, 299 / 175 | 122 / 127 / 128, 5, 426 / 41 | 122 / 127 / 128, 5, 428 / 38 |
| `8b84f0f0` | 30 / 51 / 188, 27, 21 / 180 | 30 / 51 / 188, 27, 21 / 180 | 80 / 188 / 188, 4, 187 / 3 | 80 / 188 / 188, 4, 189 / 0 |
| `9dfe1c91` | 24 / 24 / 77, 4, 18 / 32 | 24 / 24 / 77, 4, 18 / 32 | 25 / 71 / 77, 4, 50 / 0 | 25 / 71 / 77, 4, 50 / 0 |
| `9fd281bb` | 8 / 11 / 126, 40, 4 / 104 | 8 / 11 / 126, 40, 4 / 104 | 121 / 124 / 126, 3, 86 / 31 | 121 / 124 / 126, 3, 107 / 0 |
| `bac6f175` | 34 / 37 / 83, 9, 26 / 125 | 34 / 37 / 83, 9, 35 / 111 | 48 / 71 / 83, 8, 135 / 16 | 48 / 71 / 83, 8, 144 / 2 |
| `c9b20381` | 46 / 46 / 169, 41, 45 / 136 | 46 / 46 / 169, 41, 46 / 134 | 109 / 154 / 169, 9, 177 / 5 | 109 / 154 / 169, 9, 180 / 0 |
| `cc37eda7` | 51 / 60 / 203, 27, 37 / 164 | 51 / 60 / 203, 27, 37 / 164 | 87 / 191 / 203, 3, 195 / 3 | 87 / 191 / 203, 3, 197 / 0 |
| `d5a5cf50` | 21 / 48 / 200, 43, 394 / 262 | 21 / 48 / 200, 43, 394 / 262 | 178 / 198 / 200, 3, 577 / 67 | 178 / 198 / 200, 3, 579 / 64 |
| `f88384db` | 41 / 62 / 142, 36, 282 / 201 | 41 / 62 / 142, 36, 282 / 201 | 121 / 143 / 142, 6, 450 / 26 | 121 / 143 / 142, 6, 454 / 19 |
| `fa30b3ff` | 8 / 8 / 99, 37, 3 / 28 | 8 / 8 / 99, 37, 3 / 28 | 99 / 99 / 99, 0, 28 / 5 | 99 / 99 / 99, 0, 31 / 0 |

## The census variables, before and after

| variable | plain before | plain after | full before | full after |
|---|---|---|---|---|
| `SpeedDamped` | 29 / 439 | 29 / 439 | 193 / 275 | 193 / 275 |
| `IsAttackReady` | 2 / 72 | 2 / 72 | 47 / 38 | 74 / 0 |
| `bAttached` | 0 / 38 | 0 / 38 | 19 / 28 | 38 / 0 |
| `IsSneaking` | 6 / 14 | 15 / 0 | 6 / 14 | 15 / 0 |
| `bHeadTrackSpine` | 56 / 15 | 58 / 11 | 67 / 4 | 69 / 0 |
| `bInMoveState` | 2 / 94 | 2 / 94 | 44 / 4 | 46 / 0 |
| `bAllowRotation` | 0 / 24 | 0 / 24 | 20 / 4 | 21 / 2 |
| `bIdleBeforeConversation` | 70 / 4 | 71 / 2 | 70 / 4 | 71 / 2 |
| `IsBashing` | 0 / 2 | 0 / 2 | 1 / 2 | 2 / 0 |
| `IsAttacking` | 0 / 30 | 0 / 30 | 27 / 2 | 27 / 2 |
| `bVoiceReady` | 14 / 9 | 14 / 9 | 22 / 2 | 22 / 2 |
| every other | 1206 / 1338 | 1206 / 1338 | 2536 / 0 | 2536 / 0 |
| **all** | 1385 / 2079 | 1397 / 2059 | 3052 / 377 | 3114 / 283 |

## What is left (full: 283)

All (a) or (b); (c) is still empty.

- **`SpeedDamped`, 275.** 274 are values in the last bits (largest difference 0.000031). From the
  traced previous value no float order tried gives more than 387 of 468 bit for bit, and 38
  samples are given by none, so no rule is made. The other one is `07910b98` f2817, a write after
  `attackStop` that the engine lacks. One more interpolation step as a blend ends does not give
  it and adds wrong writes on other traces, so it is left.
- **`f88384db` f1861, 6** (`IsAttacking`, `bAllowRotation`, `bVoiceReady`): an attack left by a
  jump and then a swim. The trace clears them on the `attackStop` frame, the engine 14 frames
  later, when the 0.5 s jump blend ends. What ends it sooner is not found in the data.
- **`bac6f175` f1780, 2** (`bIdleBeforeConversation`): the engine clears it 5 frames late. Not
  followed up.
