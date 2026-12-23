# The twenty-first pass: two held-out traces

006 M78. A prediction test of GUESS 1-52. Two crossed traces, `91a8322e…` (walks at new
diagonal directions, with combat, blocking and a bash) and `9e334864…` (left- and right-hand
attacks in quick succession, then a walk), were recorded after every rule was made and no rule saw
them. They are replayed with **no engine change**. The measures and the comparison rates below were
written and committed before either trace was opened (only their file names and sizes had been
seen, in a directory listing).

**Result.** With both data files, 266 of 292 `out.evt` instances other than footsteps are on the
trace's frame (91.1%, against 92.9% fitted); on `91a8322e` alone 214 of 223, on `9e334864` alone
52 of 69 (75.4%). Without `IdleOffsetStop` (cause 4) the rate is 93.6% (263 of 281), against 97.1%
(1295 of 1333) fitted. Footsteps are worse than on the fitted traces: 2 of 110 on the frame and 42
within 4 (38.2%, against 82.7%), and the drop depends on the walk (below). Variables
without `SpeedDamped` are 494 ok / 17 wrong (96.7%, against 99.7%). The three main failures are
the footsteps of diagonal walks (GUESS 35), an attack input the graph holds until a window opens
(GUESS 3), and assignments at a combo blend (GUESS 50). Nothing is adopted here.

Clean side (D289): sources are the converted behavior XML, the animation and speed data, `model/`,
`engine/`, `docs/trace-format.md` and the crossed traces in `~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and offsets, node, clip, state,
variable and modifier names, transition flags and interval events, blend durations, a timer's alarm
time and the form of one expression from the stock data, which walks are between two direction
children or on one, and the largest difference between the two sides' `SpeedDamped` values (I152).
No traced variable value is repeated.

## The measures, fixed before the traces were opened

"Fitted" is the thirteen older crossed traces on the engine of `replay-20.md`, pooled. Commands as
`replay-20.md` (those of `replay-9.md`): "plain" has no data file, "full" has `--speed-data` and
`--anim-data`.

1. **Events on the exact frame:** same-frame `out.evt` over the trace's count, in two parts:
   footsteps (`FootLeft`, `FootRight`) and all other names (`FootSprintLeft`/`Right` among them).
2. **Footsteps by offset:** `replay-10.md`'s pairing: each trace step, in frame order, takes the
   nearest engine step of the same name within 20 frames that no earlier one has taken (the
   earlier of two equally near). A walk is the trace's steps from one `moveStart` input to the
   next; its offset is the median of engine frame minus trace frame over its paired steps (the
   upper of the two middle ones on an even count). Counts of steps on the frame and within 1, 2
   and 4 frames are over all trace steps, paired or not.
3. **Values:** `out.var` ok / wrong as the replay harness counts them (a frame where only one side
   writes, or the values differ, is wrong), and the wrong ones by variable name.
4. **Comparison:** each rate above against the same rate on the fitted traces.

### Fitted rates

| measure | plain | full |
|---|---|---|
| events, same frame, all | 451 / 2078 (21.7%) | 1344 / 2078 (64.7%) |
| events, same frame, footsteps | 14 / 670 (2.1%) | 36 / 670 (5.4%) |
| events, same frame, not footsteps | 437 / 1408 (31.0%) | 1308 / 1408 (92.9%) |
| events the engine raises | 563 | 1991 |
| trace steps paired | 56 / 670 (8.4%) | 662 / 670 (98.8%) |
| steps on the frame | 13 (1.9%) | 36 (5.4%) |
| within 1 frame | 31 (4.6%) | 176 (26.3%) |
| within 2 frames | 32 (4.8%) | 463 (69.1%) |
| within 4 frames | 34 (5.1%) | 554 (82.7%) |
| walks with a median | 35 / 98 | 98 / 98 |
| walks with median 0 | 5 | 8 |
| walks with median within 1 / 2 / 4 | 16 / 17 / 19 | 23 / 79 / 83 |
| `out.var` ok / wrong | 1397 / 2059 (40.4% ok) | 3114 / 283 (91.7% ok) |
| the same without `SpeedDamped` | 1368 / 1620 (45.8% ok) | 2921 / 8 (99.7% ok) |

The pairing counts steps the plain mode cannot raise: without clip lengths few footsteps fire.
(The pairing also differs from the same-frame count: a step is paired to one engine step, the
same-frame count is per frame and name.)

Wrong `out.var` by name on the fitted traces, full: `SpeedDamped` 193 / 275, `IsAttacking`
27 / 2, `bAllowRotation` 21 / 2, `bVoiceReady` 22 / 2, `bIdleBeforeConversation` 71 / 2 (ok /
wrong); every other variable is right.

## The held-out traces

"Both" pools the two.

| measure | `91a8322e` plain | `9e334864` plain | both, plain | fitted, plain | `91a8322e` full | `9e334864` full | both, full | fitted, full |
|---|---|---|---|---|---|---|---|---|
| same frame, all | 33 / 324 | 17 / 78 | 12.4% | 21.7% | 216 / 324 | 52 / 78 | 66.7% | 64.7% |
| same frame, footsteps | 0 / 101 | 0 / 9 | 0% | 2.1% | 2 / 101 | 0 / 9 | 1.8% | 5.4% |
| same frame, not footsteps | 33 / 223 | 17 / 69 | 17.1% | 31.0% | 214 / 223 | 52 / 69 | 91.1% | 92.9% |
| events the engine raises | 76 | 19 | 95 | 563 | 315 | 80 | 395 | 1991 |
| steps paired | 24 / 101 | 1 / 9 | 22.7% | 8.4% | 97 / 101 | 9 / 9 | 96.4% | 98.8% |
| steps on the frame | 0 | 0 | 0% | 1.9% | 2 | 0 | 1.8% | 5.4% |
| within 1 frame | 6 | 0 | 5.5% | 4.6% | 10 | 0 | 9.1% | 26.3% |
| within 2 frames | 6 | 0 | 5.5% | 4.8% | 31 | 2 | 30.0% | 69.1% |
| within 4 frames | 7 | 0 | 6.4% | 5.1% | 38 | 4 | 38.2% | 82.7% |
| walks with a median | 11 / 15 | 1 / 3 | 12 / 18 | 35 / 98 | 15 / 15 | 3 / 3 | 18 / 18 | 98 / 98 |
| walk medians 0 / within 1 / 2 / 4 | 0 / 5 / 5 / 5 | 0 / 0 / 0 / 0 | 0 / 5 / 5 / 5 | 5 / 16 / 17 / 19 | 0 / 1 / 8 / 8 | 0 / 0 / 2 / 2 | 0 / 1 / 10 / 10 | 8 / 23 / 79 / 83 |
| `out.var` ok / wrong | 176 / 322 | 10 / 49 | 33.4% ok | 40.4% ok | 452 / 35 | 54 / 11 | 91.7% ok | 91.7% ok |
| the same without `SpeedDamped` | 176 / 281 | 10 / 49 | 36.0% ok | 45.8% ok | 440 / 6 | 54 / 11 | 96.7% ok | 99.7% ok |

### Footsteps by walk (full)

Median offset, with the steps within 4 frames over the walk's steps. "Between" is a walk between two
direction children, "on" one on a single child.

| trace, `moveStart` | direction | median | within 4 |
|---|---|---|---|
| `91a8322e` 388 | on | -2 | 1 / 1 |
| `91a8322e` 468 | on | -2 | 1 / 1 |
| `91a8322e` 688 | between, changes | -2 | 3 / 3 |
| `91a8322e` 918 | between | -2 | 17 / 17 |
| `91a8322e` 1937 | between, changes | -6 | 0 / 2 |
| `91a8322e` 2168 | between | -5 | 4 / 12 |
| `91a8322e` 3128 | between, changes | +12 | 0 / 3 |
| `91a8322e` 3358 | between | +12 | 0 / 14 |
| `91a8322e` 4303 | on | -2 | 1 / 1 |
| `91a8322e` 4423 | on | -2 | 2 / 4 |
| `91a8322e` 4618 | between, changes | +13 | 1 / 15 |
| `91a8322e` 5447 | on | -2 | 2 / 4 |
| `91a8322e` 5628 | on | -1 | 6 / 7 |
| `91a8322e` 6078 | between, changes | -15 | 0 / 3 |
| `91a8322e` 6308 | between | -18 | 0 / 14 |
| `9e334864` 387 | on | -2 | 1 / 1 |
| `9e334864` 467 | on | -2 | 1 / 1 |
| `9e334864` 1107 | between | -6 | 2 / 7 |

Split by walk type, steps within 4 frames:

| walks | fitted | held out |
|---|---|---|
| between two direction children | 159 / 266 (59.8%) | 27 / 90 (30.0%) |
| on one child | 395 / 404 (97.8%) | 15 / 20 (75.0%) |

The held-out traces have more steps between children (90 of 110, against 266 of 670): at the fitted
rates their mix alone would give 66.7%, so about 16 of the 44.5 points between 82.7% and 38.2% come
from the mix. The split was computed later, on the engine with GUESS 1-56 and 60-64, whose pooled counts
within 4 frames are those above (554 of 670 fitted, 42 of 110 held out). The rates without
`IdleOffsetStop` are from this page's own figures, so from the engine it tested.

### Events by name (full, trace / engine / same)

Only names that differ. Every other name is on the trace's frame in full.

| event | `91a8322e` | `9e334864` |
|---|---|---|
| `FootLeft` | 54 / 55 / 1 | 6 / 6 / 0 |
| `FootRight` | 47 / 44 / 1 | 3 / 3 / 0 |
| `IdleOffsetStop` | 8 / 2 / 2 | 3 / 1 / 1 |
| `blockStop` | 4 / 4 / 3 | |
| `SoundPlay.NPCHumanCombatShieldBlock` | 4 / 3 / 3 | |
| `BeginWeaponSheathe` | 2 / 2 / 1 | |
| `AttackWinStart` | | 2 / 0 / 0 |
| `AttackWinStartLeft` | | 1 / 0 / 0 |
| `AttackWinEnd` | | 1 / 0 / 0 |
| `preHitFrame` | | 2 / 4 / 1 |
| `weaponSwing` | | 1 / 1 / 0 |
| `weaponLeftSwing` | | 1 / 2 / 1 |
| `HitFrame` | | 2 / 3 / 1 |
| `attackStop` | | 3 / 3 / 1 |
| `CastOKStart` | | 2 / 2 / 1 |
| `CastOKStop` | | 2 / 3 / 0 |
| `InterruptCast` | | 1 / 2 / 1 |
| `HeadTrackingOn` | | 4 / 4 / 3 |
| `tailCombatState` | | 2 / 2 / 1 |
| `tailCombatIdle` | | 4 / 4 / 3 |
| `FootScuffLeft` | | 2 / 4 / 2 |

### Wrong variables by name (ok / wrong)

A variable not listed has no wrong value in full. "Fitted" is full.

| variable | `91a8322e` full | `9e334864` full | fitted |
|---|---|---|---|
| `SpeedDamped` | 12 / 29 | – | 193 / 275 |
| `iRegularAttack` | 2 / 2 | 0 / 2 | no wrong value |
| `bLeftHandAttack` | – | 1 / 3 | no wrong value |
| `i1HMState` | 14 / 0 | 1 / 2 | no wrong value |
| `IsAttacking` | 3 / 0 | 0 / 2 | 27 / 2 |
| `bAllowRotation` | 3 / 0 | 0 / 2 | 21 / 2 |
| `IsBlocking` | 3 / 2 | – | no wrong value |
| `bHeadTrackSpine` | 9 / 2 | 2 / 0 | 69 / 0 |

`SpeedSampled` is right on all 379 full instances. The 29 `SpeedDamped` values differ in the last
bits only (at most 0.000004), and both sides write it on the same frames: `replay-20.md`'s open
float order. Plain has no speed or animation data, so `SpeedSampled` is wrong there too, and the
variables written by what clips raise are never written.

## Where it fails

Each cause below was checked against the stock data; where a throwaway was used it was on a copy
of the engine or of the trace outside the repository, not committed. A throwaway that uses a
held-out trace is a diagnosis: a rule made from it is no longer tested by these two.

### 1. Diagonal walks: GUESS 35

The walks on one direction child read -2 or -1, the usual lateness, and so do two between two
children (688 and 918). The other walks between two, 1937, 2168, 3128, 3358, 4618, 6078, 6308 and
`9e334864`'s 1107, are off by up to 18 frames, mostly steadily for the walk (where the direction
changes partway, the steps keep the first places, GUESS 36). Within 4 frames falls from 82.7%
fitted to 38.2%.

`replay-12.md` wrote down, before these recordings, that at a synchronised direction blend an event
sits where the child below the value on the axis has it, and `replay-13.md` refuted that only
between forward-left and forward. Neither trace walks there. The same switch as `replay-13.md`'s
was rebuilt on a copy (it reproduces that page's figures on `cc37eda7` and `9dfe1c91`), and scored
on the two held-out traces, both pooled, full:

| places | on the frame | within 1 | 2 | 4 | `out.evt` same, `91a8322e` / `9e334864` |
|---|---|---|---|---|---|
| mix by shares (GUESS 35, now) | 2 | 10 | 33 | 42 | 216 / 52 |
| lower child | 5 | 26 | 84 | 97 | 218 / 53 |
| upper child | 2 | 10 | 29 | 36 | 216 / 52 |
| larger share | 5 | 20 | 49 | 66 | 218 / 53 |
| forward wins the wrap (`replay-15.md`) | 5 | 26 | 84 | 97 | 218 / 53 |

With the lower child every walk's median on `91a8322e` is -2 or -1, and `9e334864`'s 1107 is -3.
So GUESS 35's mix fails held out, and the lower child's places predict these walks. It is not
adopted: it is already refuted between forward-left and forward and fails the bar on `02b0e384`
and `cc37eda7`, and these traces cannot tell it from "forward wins the wrap".

Left over under every candidate: the lateness of 2 frames, and uneven feet, where one foot is -2
and the other -5 to -9 (4423 and 5447, both on one child, and under "lower child" 6308). Not
explained; whether GUESS 36's held place is behind it was not checked.

### 2. An attack input held for its window: GUESS 3

`9e334864` feeds `attackStart` at f898, during a left-hand attack, and the game accepts it. The
engine changes state on that frame; in the trace the right-hand attack starts at f920, 22 frames
later. The stock transition `LeftHandAttack_State` to `AttackRight_State` has
`FLAG_USE_TRIGGER_INTERVAL` and `FLAG_USE_INITIATE_INTERVAL`: its trigger interval opens at
`weaponLeftSwing` and its initiate interval at `AttackWinStartLeft`, both closing at
`AttackWinEndLeft`. The input falls after the swing and before the window, and the right attack
starts just after `AttackWinStartLeft`. GUESS 3 ignores both intervals. No fitted trace has an
accepted attack input between a swing and its window.

Three later inputs of that trace are refused by the game (`ok: false`): `attackRelease`,
`attackStartLeftHand` at f933 (before the right attack's `weaponSwing`, so outside both intervals of
its transition) and `attackPowerStartInPlaceLeftHand` at f948 (no transition from the right attack).
The replay harness feeds refused inputs all the same, and the engine takes the last two. (Leaving
refused inputs out of `91a8322e` changes none of its figures.)

Throwaway traces, `9e334864` full:

| trace as fed | `out.evt` same / engine / trace | var ok / wrong |
|---|---|---|
| as recorded | 52 / 80 / 78 | 54 / 11 |
| refused inputs left out | 52 / 74 / 78 | 54 / 9 |
| f898's `attackStart` fed at f920 | 54 / 78 / 78 | 55 / 9 |
| both | 66 / 76 / 78 | 57 / 2 |

With both, what is left is `IdleOffsetStop` (cause 4), one `CastOKStop` a frame late,
`bLeftHandAttack` (cause 3) and the footsteps.

### 3. Assignments at a combo blend: GUESS 50

Two combo transitions, both through `attackComboTransition` (duration bound to `blendAttackCombo`,
0.15 s):

- `91a8322e`: right to left at f1633. The entered state assigns `iRegularAttack`; the engine writes
  it at f1633, the trace at f1642.
- `9e334864`: left to right, entered at f920 (cause 2; these figures are from the throwaway that
  feeds the input there). The entered state assigns `bLeftHandAttack`; the engine writes it at f920,
  the trace at f929. Its `iRegularAttack`, which the left-hand state does not assign, is written at
  f920 by both.

Both late writes are 9 frames after entry, the blend's length, and both are variables the state
being left also assigns. So the trace does not let the entered state's value stand at once: the
old one holds for the blend. GUESS 50 puts the dropped modifier's assignments before the step's
modifiers, "so what the entered state assigns stands"; `replay-20.md` says no trace showed that
order and only a hand-made test held it. Here it is wrong. Reversing the order alone would not do:
something must still write the entered value when the blend ends, and what does is not settled by
two instances.

### 4. `IdleOffsetStop`: not a GUESS

8 of the 11 are missed, each 23 or 24 frames after `moveStart`. That fits `IdleOffsetStopTimer`, an
`hkbTimerModifier` with an alarm of 0.4 s on `MT_LocomotionType_State`, which raises it. The engine
does not implement that modifier (`engine/README.md` "Not done"). On the fitted traces too the
engine has 13 of 75.

### 5. Smaller ones

- **`blockStop` cut short (`91a8322e` f5746): GUESS 28, with 41 and 48.** `blockStop` at f5739, then
  `attackStart` at f5744. The other `blockStop`s on this trace fire 11 frames after the input; this
  one fires at f5746, 3 frames counting the second input's, which is `blendFast` (0.05 s), the
  second transition's blend. The engine keeps the first blend's 0.2 s and fires at f5750, and
  writes `IsBlocking` and `bHeadTrackSpine` 4 frames late with it. It suggests a later transition
  ends an earlier blend; one instance.
- **A block sound missed (`91a8322e` f5183): GUESS 39's condition.** The sound's expression reads
  `bAllowRotation`, which the bash set and which both sides write back at f5185, 2 frames after
  the sound. With the variable cleared by a throwaway input at f5182, all 4 sounds are on the
  frame. The same shape as the two cases `replay-17.md` left open.
- **`BeginWeaponSheathe` one frame early (`91a8322e` f2850).** Not diagnosed.
