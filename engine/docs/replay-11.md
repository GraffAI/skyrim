# The eleventh pass: the footstep-phase candidates on their own recording

006 M78. `replay-10.md` wrote down candidate rules for where a walk's footsteps sit, and the
recording that would tell them apart, before that recording existed. This is the first score of
them on it: the crossed trace `02b0e384…`, with the five walk sets replay-10 asked for.

Clean side (D289): sources are the converted behavior XML, the animation and speed data,
`model/`, `engine/`, `docs/trace-format.md` and the eight crossed traces in
`~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, direction
values, the gaps between a stop and the next start, the run clip's place on the speed axis and the
blend time of a stop from the stock data (I152). No traced variable value is repeated.

**Result.** **D+E** comes first on the new trace within 1, 2 and 4 frames and ties D on the frame,
and is now the engine's rule
(GUESS 36 revised, GUESS 38 new in `engine/README.md`): a step keeps the place it had when it
joined the running blend, and a dropped blend keeps its cycle for the stop's blend time. It is not
right everywhere: see "Where it loses".

## Method

A, D, E, A+E and D+E were implemented as `replay-10.md` defines them, behind switches (commit
`a4859489`: `GraphOptions.stepPlace`, `keepBlend`). On the seven earlier traces they give
replay-10's numbers: its 133-step counts for all five and "now", its `out.evt` table and the
stretches re-checked (`07910b98` 2805, `bac6f175` 627, 928 and 1886, `c9b20381` 1106, `d5a5cf50`
2346, `f88384db` 1527). They were
not changed after the new trace was scored. B and C were not run. The new trace's inputs and
footstep frames had been looked at before the switches were written.

A's lower-child rule applies wherever two children's events are mixed: to direction blends as well as
to speed pairs.

Scoring is replay-10's: each trace `FootLeft`/`FootRight`, in frame order, takes the nearest engine
step of the same name within 20 frames that no earlier one has taken; offsets are engine minus
trace; the median is the upper of the two middle values. A walk owns the trace steps from its
`moveStart` to the next one. In the walk-run-walk the character brushed an obstacle from frame 852,
so trace steps from 852 to that walk's end are left out (one step): 272 of 273 are judged. Both the
speed and animation data are loaded (`replay-9.md` "Commands"), except where "plain" is said.

## Scores

| frames off | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|
| 0 | 2 | 0 | 9 | 2 | 0 | 9 |
| at most 1 | 26 | 34 | 45 | 26 | 38 | 49 |
| at most 2 | 151 | 199 | 204 | 156 | 217 | 222 |
| at most 4 | 215 | 239 | 244 | 233 | 257 | 262 |

| | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|
| `out.evt` same / engine / trace | 134 / 404 / 437 | 132 / 404 / 437 | 141 / 404 / 437 | 134 / 404 / 437 | 132 / 404 / 437 | 141 / 404 / 437 |

The whole trace, brushed frames included. Four names diverge under every candidate: `FootLeft`,
`FootRight`, `IdleOffsetStop` (31 in the trace, none in the engine) and `PickNewIdle` (1, none).
`out.var` is 385 same and 64 wrong under every candidate: `bIdleBeforeConversation` (33) and
`bHeadTrackSpine` (31), never written; `SpeedSampled` is same on all its frames. Plain, every
candidate gives 132 / 132 / 437.

## Against replay-10's predictions

Per set, steps on the frame / within 1 / 2 / 4:

| set | steps | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|
| 1 backward, forward, left | 13 | 0/1/4/4 | 0/0/2/4 | 0/0/7/13 | 0/1/4/4 | 0/0/2/4 | 0/0/7/13 |
| 2 forward, backward | 11 | 0/0/1/6 | 0/0/6/6 | 0/3/11/11 | 0/0/1/6 | 0/0/6/6 | 0/3/11/11 |
| 3 walk, run, walk | 15 | 0/0/5/9 | 0/4/15/15 | 0/4/15/15 | 0/0/5/9 | 0/4/15/15 | 0/4/15/15 |
| 4 stop and restart | 72 | 0/0/13/54 | 0/6/54/54 | 0/6/54/54 | 0/0/18/72 | 0/10/72/72 | 0/10/72/72 |
| 5 diagonals and between | 78 | 2/10/46/60 | 0/19/73/78 | 9/27/68/69 | 2/10/46/60 | 0/19/73/78 | 9/27/68/69 |
| other walks | 83 | 0/15/82/82 | 0/5/49/82 | 0/5/49/82 | 0/15/82/82 | 0/5/49/82 | 0/5/49/82 |

| set | replay-10 said it tells apart | what it shows | favors |
|---|---|---|---|
| 1 | D keeps the backward places through the turns; A takes each direction's own | D has all 13 at -2 to -4; A and now find an engine step within 20 frames for 5 | D, D+E |
| 2 | the same, and whether what is held is the first direction's | D has all 11 within 2; A finds 8 and 6 within 4. It is the first direction's | D, D+E |
| 3 | mixed places move with the speed; D does not; A does not while the speed stays below the run clip's (350.987), and takes the run's past it | the speed stays below it, so this walk cannot tell A from D: both have 15 of 15 within 2, now has 5 | A = D (against now) |
| 4 | E: the cycle carries over only inside `blendMoveStop` (0.3 s) | after 0.03 and 0.13 s it carries over (+18 or +19 without E, -2 with E and A or D); after 0.435 and 0.94 s it does not. No gap between 0.13 and 0.435 s was recorded, so 0.3 s itself is bracketed, not measured | E, on both sides of 0.3 s |
| 5 | A against the mixed places on directions no trace had walked; the 2 frames | A has 78 of 78 within 4, D 69, now 60. Medians are -2 or -1 (D: also -6 on one walk, 0 on another) | A, A+E |

So set 1 and 2, the ones made to separate A from D, go to D; set 4 confirms E; set 5 prefers A
over D.

## Where it loses

- **Direction 0.06 (f8825-9068).** D and D+E are 5 or 6 frames early on all 9 steps; A has them at
  -1 or -2. It is the one walk where D+E misses by more than 4 (the only other step is one with no
  engine step near it, f7591).
- **The straight backward walks** outside the five sets (f2471, f3603, f4845, f6105, f7395): the
  present rule had them within 2 (mostly -2, with -1 only on some left steps), every other candidate but E puts every second
  step at -3. Within 2 on the ten walks outside the sets: now 82 of 83, D+E 49; within 4 both 82.
- **The 2 frames** early remain: 9 of 272 steps are on the frame. Nothing here explains them.
- D+E's margin over A+E overall is 5 steps within 2 and 5 within 4. It rests on sets 1 and 2; set 5
  goes the other way (A+E 73 against 68 within 2, 78 against 69 within 4). A rule that is D through a
  change under a running blend and A at its start was not written down before the trace, and is
  not tried here.

## Before and after on all eight traces

Before is `main` at `39ae226e`, after is this change. `out.evt` same / engine / trace, names
diverging. No `same` total falls, and no single name's does. `out.var` is unchanged on every trace.

| trace | plain, before and after | anim, before | anim, after |
|---|---|---|---|
| `07910b98` | 8 / 18 / 166, 44 | 150 / 156 / 166, 7 | 150 / 156 / 166, 7 |
| `c9b20381` | 46 / 46 / 169, 41 | 108 / 153 / 169, 9 | 109 / 154 / 169, 9 |
| `4df1f645` | 9 / 16 / 60, 30 | 51 / 56 / 60, 7 | 51 / 56 / 60, 7 |
| `bac6f175` | 34 / 37 / 83, 9 | 45 / 69 / 83, 8 | 48 / 71 / 83, 8 |
| `82423f40` | 39 / 50 / 128, 40 | 121 / 127 / 128, 6 | 121 / 127 / 128, 6 |
| `f88384db` | 40 / 61 / 142, 36 | 121 / 143 / 142, 6 | 121 / 143 / 142, 6 |
| `d5a5cf50` | 20 / 49 / 200, 43 | 178 / 200 / 200, 3 | 178 / 198 / 200, 3 |
| `02b0e384` | 132 / 132 / 437, 4 | 134 / 404 / 437, 4 | 141 / 404 / 437, 4 |

| footsteps, on the frame / within 1 / 2 / 4 | before | after |
|---|---|---|
| the seven earlier traces, 133 steps | 18 / 28 / 46 / 52 | 22 / 44 / 100 / 125 |
| `02b0e384`, 272 judged steps | 2 / 26 / 151 / 215 | 9 / 49 / 222 / 262 |

## Each walk

Median offset (range where over 2 frames; `[n]` where only n of the steps have an engine step
within 20 frames); then the number of steps within 2 and within 4.

### 1 backward, forward, left

| frames | direction | steps | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|---|
| 1227–1590 | 0.5, 0, 0.75 | 13 | -2 (-5…-1) [5]; 4, 4 | -3 (-5…-2) [5]; 2, 4 | -2; 7, 13 | -2 (-5…-1) [5]; 4, 4 | -3 (-5…-2) [5]; 2, 4 | -2; 7, 13 |

### 2 forward, backward

| frames | direction | steps | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|---|
| 2052–2355 | 0, 0.5 | 11 | -3 [6]; 1, 6 | -2 (-2…+19) [8]; 6, 6 | -2; 11, 11 | -3 [6]; 1, 6 | -2 (-2…+19) [8]; 6, 6 | -2; 11, 11 |

### 3 walk, run, walk

| frames | direction | steps | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|---|
| 475–874 | 0 | 15 | -3 (-8…-2); 5, 9 | -2; 15, 15 | -2; 15, 15 | -3 (-8…-2); 5, 9 | -2; 15, 15 | -2; 15, 15 |

### 4 stop and restart

| frames | direction | steps | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|---|
| 2997–3240 | 0 | 9 | -3; 3, 9 | -2; 9, 9 | -2; 9, 9 | -3; 3, 9 | -2; 9, 9 | -2; 9, 9 |
| 3242–3486 | 0 | 9 | +18 [8]; 0, 0 | +19 [8]; 0, 0 | +19 [8]; 0, 0 | -3; 4, 9 | -2; 9, 9 | -2; 9, 9 |
| 4233–4476 | 0 | 9 | -3; 1, 9 | -2; 9, 9 | -2; 9, 9 | -3; 1, 9 | -2; 9, 9 | -2; 9, 9 |
| 4484–4728 | 0 | 9 | +18 [8]; 0, 0 | +19 [8]; 0, 0 | +19 [8]; 0, 0 | -3; 1, 9 | -2; 9, 9 | -2; 9, 9 |
| 5475–5718 | 0 | 9 | -3; 2, 9 | -2; 9, 9 | -2; 9, 9 | -3; 2, 9 | -2; 9, 9 | -2; 9, 9 |
| 5744–5988 | 0 | 9 | -3; 2, 9 | -2; 9, 9 | -2; 9, 9 | -3; 2, 9 | -2; 9, 9 | -2; 9, 9 |
| 6735–6978 | 0 | 9 | -3; 3, 9 | -2; 9, 9 | -2; 9, 9 | -3; 3, 9 | -2; 9, 9 | -2; 9, 9 |
| 7034–7278 | 0 | 9 | -3; 2, 9 | -2; 9, 9 | -2; 9, 9 | -3; 2, 9 | -2; 9, 9 | -2; 9, 9 |

### 5 diagonals and between

| frames | direction | steps | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|---|
| 7785–7828 | 0.12 | 2 | -2; 2, 2 | -2; 2, 2 | -2; 2, 2 | -2; 2, 2 | -2; 2, 2 | -2; 2, 2 |
| 7855–7898 | 0.62 | 2 | -2; 2, 2 | -1; 2, 2 | -1; 2, 2 | -2; 2, 2 | -1; 2, 2 | -1; 2, 2 |
| 8045–8288 | 0.12 | 8 | -2; 7, 8 | -2; 8, 8 | -2; 8, 8 | -2; 7, 8 | -2; 8, 8 | -2; 8, 8 |
| 8435–8678 | 0.62 | 9 | -2; 8, 9 | -2; 8, 9 | -2; 8, 9 | -2; 8, 9 | -2; 8, 9 | -2; 8, 9 |
| 8825–9068 | 0.06 | 9 | -7; 0, 0 | -2; 9, 9 | -6; 0, 0 | -7; 0, 0 | -2; 9, 9 | -6; 0, 0 |
| 9215–9458 | 0.56 | 9 | -1; 9, 9 | -2; 5, 9 | -1; 9, 9 | -1; 9, 9 | -2; 5, 9 | -1; 9, 9 |
| 9665–9708 | 0.88 | 2 | -2; 2, 2 | -2; 2, 2 | -2; 2, 2 | -2; 2, 2 | -2; 2, 2 | -2; 2, 2 |
| 9735–9778 | 0.38 | 2 | +4 (-4…+4); 0, 2 | -1; 2, 2 | -1; 2, 2 | +4 (-4…+4); 0, 2 | -1; 2, 2 | -1; 2, 2 |
| 9925–10168 | 0.88 | 8 | -2; 8, 8 | -2; 8, 8 | -2; 8, 8 | -2; 8, 8 | -2; 8, 8 | -2; 8, 8 |
| 10315–10558 | 0.38 | 9 | -4 (-10…+6); 0, 1 | -2; 9, 9 | -2; 9, 9 | -4 (-10…+6); 0, 1 | -2; 9, 9 | -2; 9, 9 |
| 10705–10948 | 0.81 | 9 | -2; 7, 9 | -2; 9, 9 | -2; 9, 9 | -2; 7, 9 | -2; 9, 9 | -2; 9, 9 |
| 11095–11338 | 0.31 | 9 | -1 (-5…+4); 1, 8 | -2; 9, 9 | 0; 9, 9 | -1 (-5…+4); 1, 8 | -2; 9, 9 | 0; 9, 9 |

### other walks

| frames | direction | steps | now | A | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|---|
| 388–418 | 0.25 | 1 | -2; 1, 1 | -2; 1, 1 | -2; 1, 1 | -2; 1, 1 | -2; 1, 1 | -2; 1, 1 |
| 991–1080 | 0.5 | 3 | -2; 3, 3 | -2; 2, 3 | -2; 2, 3 | -2; 3, 3 | -2; 2, 3 | -2; 2, 3 |
| 1137–1170 | 0.25 | 1 | -2; 1, 1 | -2; 1, 1 | -2; 1, 1 | -2; 1, 1 | -2; 1, 1 | -2; 1, 1 |
| 1707–1800 | 0.25 | 3 | -2; 3, 3 | -2; 3, 3 | -2; 3, 3 | -2; 3, 3 | -2; 3, 3 | -2; 3, 3 |
| 1857–1965 | 0.5 | 4 | -1; 4, 4 | -2; 2, 4 | -2; 2, 4 | -1; 4, 4 | -2; 2, 4 | -2; 2, 4 |
| 2471–2850 | 0.5 | 13 | -2; 13, 13 | -2; 7, 13 | -2; 7, 13 | -2; 13, 13 | -2; 7, 13 | -2; 7, 13 |
| 3603–4086 | 0.5 | 17 | -2; 17, 17 | -2; 11, 17 | -2; 11, 17 | -2; 17, 17 | -2; 11, 17 | -2; 11, 17 |
| 4845–5328 | 0.5 | 17 | -2; 17, 17 | -2; 10, 17 | -2; 10, 17 | -2; 17, 17 | -2; 10, 17 | -2; 10, 17 |
| 6105–6588 | 0.5 | 17 | -2; 17, 17 | -2; 9, 17 | -2; 9, 17 | -2; 17, 17 | -2; 9, 17 | -2; 9, 17 |
| 7395–7578 | 0.5 | 7 | -2 [6]; 6, 6 | -2 [6]; 3, 6 | -2 [6]; 3, 6 | -2 [6]; 6, 6 | -2 [6]; 3, 6 | -2 [6]; 3, 6 |
