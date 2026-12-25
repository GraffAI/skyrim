# replay-39: why a new attack is cut off

A study. No engine change. `replay-38.md` found that accepted attack starts 1 to 10 frames after an
`attackStop` in `796fef31` get no `preHitFrame` on time. All 29 recordings are used traces now.

The commits named on this page are commits of the author's export and don't exist in the real tree. The
engines are identified by `engine/src/graph.ts`'s blob: `5f278ad` before GUESS 75 and 76, `79addde`
after (the runs used
`5a4f56c`, the same but for a type annotation).

## What the recordings show (read before the predictions)

`AttackState`'s exit is marked by an `attackStop` on the frame of `HeadTrackingOn` (the state's exit
notify) and of `1HM_Ready_State`'s enter notifies. Over all 29 recordings:

| after an exit from `AttackState` | exits | second, lone `attackStop` |
|---|---|---|
| `AttackState` not entered again within 11 frames | 92 | 12 (78) or 13 (14) frames later, every time |
| entered again 1 to 10 frames later (all `796fef31`) | 14 | **never** |

The 14 are the 14 failing starts. The second stop is GUESS 28's: `attackStop_OnDeactivateMod` in
`AttackState`'s modifier list, raised when the 0.2 s blend into `1HM_Ready_State` ends.

The 5 starts that are right never had one waiting:

| start | the `attackStop` before it | what raised it |
|---|---|---|
| `91a8322e` 5744 | 5 frames before, with `blockStop` input and `tailCombatState` | `1HM_Ready_State`'s enter, out of `BlockState`; no `HeadTrackingOn` |
| `91a8322e` 5759 | 20 frames before | the same; a power attack taken inside the attack that began at 5744 |
| `d4028199` 1812, 1905, 1998 | 6, 5, 6 frames before | the lone one: the previous attack's blend had ended |

So "frames since the last `attackStop`" was the wrong measure. What separates the groups is whether
the attack state's own blend out was still running.

## Readings and what each predicts

| | reading | the 14 | the 5 | GUESS 28's 92 |
|---|---|---|---|---|
| now | the deactivate event waits out the blend whatever happens (the engine) | a second stop 12 frames after the exit ends the new attack: no hit on time | right | right |
| A | **reached again before the blend ends, the modifier was never dropped**: its event is forgotten (as GUESS 69 does for `BSModifyOnceModifier`, GUESS 56 for a timer) | no second stop; hit on the trace's frame | unchanged | unchanged |
| B | the event waits, and is raised only if the modifier is off when the blend ends | as A | unchanged | unchanged |
| C | the event is raised, and the attack just begun does not take it | hit on time, but a recorded second stop | unchanged | unchanged |
| D | the event is raised at once when the state is entered again | a recorded stop on the start's frame | unchanged | unchanged |
| E | GUESS 28 is wrong and deactivate events never wait | hit on time | unchanged | **the second stops are lost** |
| F | the second stop is a clip trigger of the left attack, which starts over on re-entry (GUESS 66) | as A | unchanged | timed by the clip, not by the blend |

Against the recordings already: **C** and **D** need a stop the 14 do not have. **E** cannot give the
92. **F**: the second stop comes 0.2 s after the exit whatever attack clip was playing, the blend's
length. **A** and **B** cannot be told apart on these recordings. Two neighbours of A cannot either:
forgetting on any new transition of the machine, and forgetting only when the same state is entered
(the one modifier object is listed by the melee, bow, crossbow and kill-move attack states).

## Predictions, committed before the run

`tools/slice/attack-stop.ts`, full mode, all 29 recordings, patches on a temporary copy. (It runs
only on the engine before GUESS 75 and 76: its patches no longer match this tree.)

1. The logging leaves the engine's output unchanged on 29 of 29.
2. **engine:** on each of the 14, an `attackStop` is pushed before the start, none cancelled, and the
   engine raises it 12 or 13 frames after the trace's exit; the 5 have none waiting.
3. **A:** 14 cancels, all `attackStop`, all on `796fef31`; no other recording's output changes. All
   14 get `preHitFrame` on the trace's frame, and so do the four after them (5592, 6013, 6435, 6857).
4. **A on `796fef31`:** of 192 missed, 142 extra and 104 wrong now, fewer than 20 missed, 20 extra and
   30 wrong are left.
5. **B:** the same output as A on all 29.
6. **no wait:** the 14 fixed, `attackStop` on the frame falls by most of the 92 second stops, on many
   recordings.

## Second round: the hit's timing

Written while the first run was still waiting for its turn, before any output of it and before any
patch below existed. Prediction 3 above (cancelling the event alone gives the hit) is doubted by it:
a review tried that on made-up inputs and got no hit.

**The timing to explain.** In all 14 the trace's `preHitFrame` comes **14 or 15 frames after the
first stop**, whatever frame the input is on (1 to 10 frames after it), and the later events of the
swing keep their usual spacing from it. An attack started from rest has its hit 13 frames after the
input. So the new swing runs on a clock that started at, or about, the old attack's end.

**In the data.** `1HM_AttackRight` is `MODE_SINGLE_PLAY`, 1.3 s, with `preHitFrame` listed at 0.233
and `attackStop` at 1.287. It plays in a synchronised blend (`flags` 17 and 49, so GUESS 34's one
clock) under `1HM_AttackRight_BSCyclicBlendTransitionGenerator`. The engine keeps such a dropped
blend's clock through the blend out (GUESS 38) and a state entered again picks it up; the clock is
past every single-play event by then, so nothing fires.

Each reading is patched together with A (the late stop forgotten), and concerns only a blend whose
clips are single-play.

| | reading of the kept clock | predicted `preHitFrame` for the 14 |
|---|---|---|
| N (= A alone) | kept, running on past the end | none |
| R | a single-play blend's clock is not kept: it starts over at the input | 13 after the input: right only where the input is 1 or 2 frames after the stop (at most 4 of 14) |
| W1 | **kept, and it wraps like a cycle**: what lies past the end comes round again | 14 or 15 after the stop: on the trace's frame in at least 12 of 14, within one frame in all |
| W2 | it starts over when the state is left, and is picked up | 13 after the stop: on the frame in fewer than half |

Also predicted: under W1 the four starts that follow (5592, 6013, 6435, 6857) get their hit on the
trace's frame; `796fef31` is left with fewer than 20 missed, 20 extra and 30 wrong; no other
recording's output differs from A's. R without A gives no hit (the late stop comes first).

The five starts that are right fit every reading: none of them finds a kept attack clock.

## The first run, against its predictions

`replay-39-raw.txt` (engine, A, B, no wait; 29 recordings; blend times removed).

| | predicted | got |
|---|---|---|
| 1 logging changes nothing | 29 of 29 | **held** |
| 2 engine: a stop waiting on each of the 14, raised 12-13 frames after the exit | | **held** |
| 3 A: 14 cancels, all 14 hits | | **wrong**: 1 cancel (2257). The new attack gets no hit, so it never ends, and the engine stays in it |
| 4 A: `796fef31` fewer than 20 / 20 / 30 left | | **wrong**: 459 missed, 3 extra, 124 wrong (engine 192 / 142 / 104) |
| 5 B as A | 29 of 29 | **wrong** (corrected): B differs from A on `82423f40` 1354, a stop the trace has, and `f88384db` 1875, where it removed an extra one (the trace's is at 1861). Its patch was faulty, below |
| 6 no wait: the second stops are lost | | **held**: `attackStop` on the frame 237 to 137 of 267 |

So the late stop is a second fault on the same frames, not the cause of the missing hit: with it gone
there is still no hit.

**What suggested the next readings** (seen in the recordings after the first run started and before the
readings above were written, so it is not a test of them): in all 14, the trace's hit is **77 to 79
frames after the previous attack's hit**, one length of the clip (1.3 s) later.

## Second run: the patches

`A W1`, `A W2`, `A R` as in the table of the second round, and `W1 alone` (prediction: no hit on the
14, the late stop ending the attack first).


## The second run, against its predictions

`replay-39-raw.txt`, second part: all 29 recordings. Offsets are the engine's `preHitFrame` against
the trace's.

| | the 14: on the frame; within 1 | the 4 that follow: on the frame; within 1 | `796fef31` missed / extra / wrong |
|---|---|---|---|
| engine | no hit 10, 35-40 late 4 | 14-19 early | 192 / 142 / 104 |
| A (late stop forgotten) | no hit 14 | no hit 4 | 459 / 3 / 124 |
| **A W1 (kept clock wraps)** | **12; 14** | 2; 4 | **31 / 31 / 10** |
| A W2 (clock starts over when left) | 6; 14 | 2; 3 | 83 / 83 / 24 |
| A R (clock not kept) | 4; 5 | 2; 2 | 133 / 133 / 44 |
| W1 alone | as the engine | | as the engine |

| predicted | got |
|---|---|
| W1: on the frame in at least 12 of 14, within one in all | **held** (12, 14) |
| W1: the 4 that follow on the frame | **wrong**: 2 on the frame, 2 one frame off |
| W1: fewer than 20 missed, 20 extra, 30 wrong left | **wrong** for missed and extra (31, 31); held for wrong (10) |
| W1: no other recording differs from A | **held** |
| W1 alone: no hit on the 14 | **held** |
| W2: on the frame in fewer than half | **held** (6) |
| R: right in at most 4 of 14 | **held** (4) |

## What the cause is

**What separates the groups:** whether the attack state was still blending out when the new attack
came. In all 14 it was (the second stop not yet raised, the swing's clock still kept). None of the five
right starts found either. `796fef31` 5238, one frame after a second stop, is right too.

**Two things happen on such a start, and both are needed:**

1. The old swing's deactivate `attackStop` is **not** raised (reading A). The recordings are clear
   that it is not: 14 of 14, against 92 of 92 where it is raised. The engine raises it and so ends
   the new attack.
2. The new swing does **not** start at the input: its hit comes one clip length after the last
   swing's hit. The engine keeps the dropped blend's clock (GUESS 38), but a single-play event already
   passed never fires again. With the clock wrapping (W1) the hits fall on the trace's frames.

**How sure.** Part 1: high for this attack state; which rule exactly is open (below). Part 2: **that the
timing runs from the old swing's end, not from the input, is clear** (R, 4 of 14). **That the clock
wraps, rather than starts over at the end of the old attack, is the weaker step**: W1 and W2 differ by
about one frame on a one-handed swing, 12 on the frame against 6, on one recording, and W1 was
proposed after the 78-frame spacing had been seen there. "Starts over when it reaches its end, what is past it dropped" is a different rule and was not tested.

| reading of the late stop | status |
|---|---|
| A: forgotten, the state being entered again | stands; no other recording changes under it |
| B: raised only if the modifier is off when the blend ends | **not told apart from A; its patch was faulty.** It asked whether the modifier's graph still listed it, and a referenced graph dropped whole keeps its list: that lost `82423f40` 1354, after a `SwimStart` with no return. (Corrected: `f88384db` 1875 is not a stop the trace has.) |
| C, D: raised but not taken; raised at once on re-entry | out: no such stop is recorded |
| E: deactivate events never wait | out: `attackStop` on the frame falls from 237 to 137 of 267 |
| F: a clip trigger, not the modifier | out by reading: 0.2 s after the exit whatever the swing |
| forgotten on any new transition; only when the same state returns | **not told apart from A** |

## How much it explains

Under A W1, `796fef31` goes from 192 missed, 142 extra and 104 wrong to **31, 31 and 10**: 161, 111 and
94 go away (84%, 78%, 90%). The other 28 recordings are unchanged. What is left there lies on frames
5991-6121, 6463-6464 and 7580-7625, after three of the starts (5978, 6401, 7567); the missed and extra
counts match name by name, so these look like events one frame off (not traced one by one). Carried to
`replay-38.md`'s pooled count, non-footstep events would be 909 of 948 in place of 748. That is a
recording the patch was chosen on, **not a result**.

## What I would build, and how to test it

**One rule, two parts:** a state entered again while its blend out still runs finds what it left: the
waiting deactivate event is dropped, and its single-play synchronised blend's clock runs on round. Not
built here.

**What else it touches in the stock data** (effect only where a state returns inside its own blend):

- The clock: **94 synchronised blends of single-play clips** (75 in `1hm_behavior.xml`, 13 in
  `0_master.xml`, 4 stagger, 2 horse).
- The event: the deactivate modifiers of the melee, bow, crossbow and kill-move attack states
  (`attackStop`), and of bash, block, bow and furniture states. No recording holds a `blockStart`
  within 13 frames of a `blockStop`, so block is untested either way.
- Not checked: unsynchronised clips, and blends of clips with mixed modes.

**A recording that could test it unseen:** a **two-handed weapon** (wrong: see `replay-40.md`). Its swings list `attackStop` about
20 frames before the clip's end (one-handed: within 1), so the readings come apart. Third person,
standing, the next attack pressed 1 to 10 frames after each swing ends, ten or more times, and a few
pressed after the second stop as controls. The hit after the first stop: **wraps, about 34 frames;
starts over when left, about 13; not kept, 13 after the input.** Blocks re-raised inside their blend
would test part 1 elsewhere.

## Not verified

- A and W1 are text patches, not an engine design; `tsc` and the suites were not run (no engine file
  changed).
- Only `796fef31` holds the case: one character, one weapon, one-handed, 60 fps.
- The first run's patches B and "no wait" are in `attack-stop.ts` at `2edd1e5`; the script now holds
  the second run's.
- The frame counts per clip are from the animation data at playback speed 1.
