# The twenty-third pass: attack inputs and their windows (GUESS 60-64)

006 M78. Clean side (D289): the converted behavior XML, `docs/`, `engine/` and the crossed traces in
`~/skyrim-data-extracted/clean/`. This page holds counts, names, frame numbers and frame offsets
(I152), no traced variable value. **All fifteen traces informed this pass; none is held out.**
`replay-21.md` was not in the export. Begun by one author, paused, and finished by another, who
reproduced the baseline below on all thirty outputs.

An attack input now waits for its transition window. It moves one trace: `9e334864`, full mode,
48 to 63 of 65 same-frame non-footstep events. No other trace's output changes at all.

## Stock data (`meshes/actors/character/behaviors/*.xml`)

Transitions by interval and interrupt flags:

| flags | transitions |
|---|---|
| none of these | 2352 |
| `USE_INITIATE_INTERVAL` | 69 |
| `USE_INITIATE_INTERVAL`, `DELAY_STATE_CHANGE` | 2 |
| `USE_TRIGGER_INTERVAL`, `USE_INITIATE_INTERVAL` | 10 |
| `USE_TRIGGER_INTERVAL` | 2 |
| `UNINTERRUPTIBLE_WHILE_PLAYING` | 34 |
| `UNINTERRUPTIBLE_WHILE_PLAYING`, `DELAY_STATE_CHANGE` | 2 |
| `DELAY_STATE_CHANGE` | 3 |

Every flagged interval seen is given by events (`enterEventId`, `exitEventId`), with both times 0.
In `1hm_behavior.xml`'s `1HM_AttackBehavior`, `AttackRight_State` takes `attackStart`,
`AttackStartH2HRight` and `attackStartLeftHand` with trigger interval `weaponSwing`..`AttackWinEnd`
and initiate interval `AttackWinStart`..`AttackWinEnd`. `AttackLeft_State` and
`LeftHandAttack_State` have the matching left-hand forms; the H2H cross-hand ones open the trigger
interval at `preHitFrame`.

**The reading tested here:** an event inside the trigger interval but before the initiate interval is
held until the initiate interval opens; one outside the trigger interval is dropped; with the
initiate flag alone, the transition is not taken outside the interval.

The 81 transitions with the initiate flag sit in `1hm_behavior.xml` (38), `mt_behavior.xml` (12),
`idlebehavior.xml` (8), `0_master.xml` (8), `horsebehavior.xml` (7) and the two magic graphs (4
each). Two transitions have the trigger flag alone (`blockStart` in `1HM_Behavior`'s
`AttackState`).

## Before (export `ec92dff`, fifteen traces)

Non-footstep `out.evt` `same / engine / trace`; names that differ (footsteps included); variables
ok / wrong; footsteps `same / engine / trace` (per walk under "After"). Commands as
`replay-9.md`.
The plain variables and footsteps first printed here came from runs without `--speed-data`; the
rows below are with it. Events and names were the same either way.

| trace | mode | events | names | variables | footsteps |
|---|---|---|---|---|---|
| `02b0e384` | plain | 132 / 132 / 164 | 4 | 449 / 0 | 0 / 0 / 273 |
| `02b0e384` | full | 132 / 132 / 164 | 4 | 449 / 0 | 9 / 272 / 273 |
| `07910b98` | plain | 8 / 12 / 157 | 44 | 49 / 220 | 0 / 6 / 9 |
| `07910b98` | full | 154 / 154 / 157 | 3 | 127 / 133 | 4 / 8 / 9 |
| `4df1f645` | plain | 9 / 9 / 54 | 30 | 144 / 64 | 0 / 7 / 6 |
| `4df1f645` | full | 53 / 53 / 54 | 3 | 179 / 27 | 2 / 6 / 6 |
| `82423f40` | plain | 36 / 38 / 117 | 40 | 367 / 106 | 3 / 12 / 11 |
| `82423f40` | full | 115 / 115 / 117 | 5 | 428 / 38 | 7 / 12 / 11 |
| `8b84f0f0` | plain | 27 / 27 / 76 | 27 | 167 / 34 | 1 / 29 / 112 |
| `8b84f0f0` | full | 73 / 74 / 76 | 4 | 189 / 0 | 7 / 114 / 112 |
| `91a8322e` | plain | 33 / 35 / 215 | 53 | 357 / 141 | 0 / 40 / 109 |
| `91a8322e` | full | 206 / 208 / 215 | 6 | 452 / 35 | 10 / 107 / 109 |
| `9dfe1c91` | plain | 24 / 24 / 32 | 4 | 50 / 0 | 0 / 0 / 45 |
| `9dfe1c91` | full | 25 / 26 / 32 | 4 | 50 / 0 | 0 / 45 / 45 |
| `9e334864` | plain | 17 / 17 / 65 | 39 | 40 / 19 | 0 / 2 / 13 |
| `9e334864` | full | 48 / 65 / 65 | 18 | 54 / 11 | 4 / 15 / 13 |
| `9fd281bb` | plain | 8 / 8 / 118 | 40 | 33 / 75 | 0 / 2 / 8 |
| `9fd281bb` | full | 116 / 116 / 118 | 3 | 107 / 0 | 5 / 8 / 8 |
| `bac6f175` | plain | 34 / 37 / 63 | 9 | 144 / 2 | 0 / 0 / 20 |
| `bac6f175` | full | 45 / 49 / 63 | 8 | 144 / 2 | 3 / 22 / 20 |
| `c9b20381` | plain | 44 / 44 / 96 | 41 | 165 / 15 | 2 / 2 / 73 |
| `c9b20381` | full | 81 / 81 / 96 | 9 | 180 / 0 | 28 / 73 / 73 |
| `cc37eda7` | plain | 51 / 51 / 92 | 27 | 183 / 18 | 0 / 9 / 111 |
| `cc37eda7` | full | 82 / 82 / 92 | 3 | 197 / 0 | 5 / 109 / 111 |
| `d5a5cf50` | plain | 18 / 21 / 172 | 43 | 479 / 176 | 2 / 28 / 28 |
| `d5a5cf50` | full | 170 / 170 / 172 | 3 | 579 / 64 | 8 / 28 / 28 |
| `f88384db` | plain | 38 / 44 / 116 | 36 | 363 / 119 | 2 / 17 / 26 |
| `f88384db` | full | 114 / 118 / 116 | 6 | 454 / 19 | 7 / 25 / 26 |
| `fa30b3ff` | plain | 8 / 8 / 93 | 37 | 3 / 28 | 0 / 0 / 6 |
| `fa30b3ff` | full | 93 / 93 / 93 | 0 | 31 / 0 | 6 / 6 / 6 |

## The rules

| GUESS | rule | from the data | from the traces |
|---|---|---|---|
| 60 | a machine opens an interval on `enterEventId` and closes it on `exitEventId`, for the transitions its current state can take; a state change closes all | the two event ids of each interval | nothing; that a state change closes them is assumed |
| 61 | outside its trigger interval a `USE_TRIGGER_INTERVAL` transition does not hear its event | the flag and the field | it matters: without it 51 of 65, with it 63 |
| 62 | a transition with both flags, inside its trigger interval while its initiate interval is not open, is held; it is forgotten when the trigger interval closes or the state is left | that the two intervals differ: the trigger one opens earlier | that the game waits at all |
| 63 | the held transition is taken at the end of the step after the one its initiate interval opened in, its condition read again; if false then, it is discarded | nothing | all of it, from **one** held input on one trace |
| 64 | with the initiate flag alone, outside the interval the transition is passed over and the next one is tried; it is not held | `BlockState` lists a flagged `attackStart` ahead of an unflagged one with another condition, which holding would shut out | nothing: no trace ever offers such a transition |

Each machine holds one input: a later one that is held replaces it. No trace tests that, or the
discarding.

Limits:

- **One held input carries GUESS 62 and 63** (`9e334864`, f898). Release at the end of the opening
  step, or of the second step after it, gives 50 of 65. Release before that step's inputs instead
  of after them gives 62.
- **GUESS 64 is unmeasured.** Ignoring the flag, passing over and holding give identical output on
  all fifteen. Passing over is chosen from the list order above; on the bow's `attackRelease` it
  would ignore an early release, which nothing here can check. An idle chain whose `00NextClip`
  arrives outside `InitiateStart`..`InitiateEnd` now stays where it is.
- The intervals are opened by events, and most of those come from the animation data. In plain
  mode a flagged transition may never be taken; no plain count moves.
- `enterTime`/`exitTime` are not read (0 wherever a flag is set). One transition names the same
  event to open and close (`InitiateWinBegin`): it is open from that event on.
- `FLAG_DELAY_STATE_CHANGE` and `FLAG_UNINTERRUPTIBLE_WHILE_PLAYING` are not read.

## After

Every row of the table under "Before" is unchanged, in both modes, but this one. Per step, only
`9e334864` full differs from the engine before (f898 to f1017).

| `9e334864` full | events | names | variables | footsteps |
|---|---|---|---|---|
| before | 48 / 65 / 65 | 18 | 54 / 11 | 4 / 15 / 13 |
| after | 63 / 63 / 65 | 3 | 57 / 2 | 4 / 13 / 13 |

The right-hand attack input at f898 now raises `preHitFrame` 35 frames later, on the trace's
frame, and the refused left-hand input at f933 is not heard (outside the trigger interval). Left
over: footstep frames, `IdleOffsetStop` (a timer outside this pass) and two `bLeftHandAttack`
records.

### Footsteps, per walk

A walk runs from one `moveStart` to the next; each trace step is paired with the nearest free
engine step of its name within 30 frames; the offset is engine minus trace.

| walk (`9e334864` full) | trace steps | engine before | engine after | offsets of the paired steps, before and after |
|---|---|---|---|---|
| f387 | 1 | 1 | 1 | -2 |
| f467 | 3 | 5 | 3 | -2, 0, 0 |
| f1107 | 9 | 9 | 9 | -6, -5, -6, -4, -6, -4, -6, 0, 0 |

The two steps lost on f467 had no trace step. No pairing changes. The other fourteen traces'
steps are identical to before.

### Each sub-rule

`9e334864` full, same / engine / trace and variables ok / wrong; the other 29 outputs are unchanged
in every row. GUESS 60 is the bookkeeping the others read.

| rules on | events | variables | footsteps |
|---|---|---|---|
| none | 48 / 65 / 65 | 54 / 11 | 4 / 15 / 13 |
| 61 alone | 48 / 65 / 65 | 54 / 11 | 4 / 15 / 13 |
| 62+63 alone | 51 / 63 / 65 | 55 / 9 | 4 / 15 / 13 |
| 64 alone | 48 / 65 / 65 | 54 / 11 | 4 / 15 / 13 |
| 61+62+63 | 63 / 63 / 65 | 57 / 2 | 4 / 13 / 13 |
| 61+62+63+64 (adopted) | 63 / 63 / 65 | 57 / 2 | 4 / 13 / 13 |

No rule lowers any trace's same-frame total or variables ok.

## Refused inputs: not added

`in.evt.ok` is "whether the graph accepted it" (`docs/trace-format.md`); what a refusal means is
open there, and `replay.ts` feeds every event. Skipping `ok:false` reads the game's own decision,
an output of the run. `attackRelease`, `CyclicFreeze`, `CyclicCrossBlend`, `moveStart`, `moveStop`
and the turn events are among the refused names, not only attacks. Measured with a scratch switch,
reported here only; no number above uses it, and no option was added. The plain rows of this table
were measured without `--speed-data` and have not been re-measured with it, so their variables and
footsteps do not compare with "Before".

| skip alone, against before | events | variables ok / wrong | footsteps |
|---|---|---|---|
| `82423f40` plain | 36 / 38 / 117 to **35** / 37 / 117 | 299 / 175 to 299 / 174 | 3 / 12 / 11 to 3 / 13 / 11 |
| `9e334864` full | 48 / 65 to 48 / 61 | 54 / 11 to 54 / 9 | 4 / 15 to 4 / 13 |
| `07910b98` plain | 8 / 12 to 8 / 8 | 29 / 240 to 29 / 232 | same |
| `d5a5cf50` plain | 18 / 21 to 18 / 18 | 394 / 262 to 394 / 258 | 3 / 27 to 3 / 26 |
| `f88384db` plain | 38 / 44 to 38 / 40 | 282 / 201 to 282 / 199 | 3 / 18 to 3 / 19 |
| `f88384db` full | 114 / 118 to 114 / 115 | same | same |

It lowers `82423f40` plain, and on top of the rules it changes nothing on `9e334864`.
