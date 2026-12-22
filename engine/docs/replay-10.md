# The tenth pass: where a walk's footsteps come from

006 M78. `replay-7.md` to `replay-9.md` left one question: the step rate is right, but each walking
stretch is off by its own, fairly constant number of frames. This pass looked in the stock data for
what sets a cycle's start. **It does not say, and no engine code changes.** Several rules would
remove most of the offsets; none is stated by the data, none fits every stretch, and all seven
crossed traces have been used before, so choosing one here would be a fit.

Clean side (D289): sources are the converted behavior XML, the animation and speed data, `model/`,
`census/`, `engine/`, `docs/trace-format.md` and the seven crossed traces in
`~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, node, clip and
variable names, state-machine settings, direction values, blend shares, clip trigger places in a
cycle from the stock data, the blend time of a stop (`blendMoveStop`, 0.3 s, the same in the stock
data and the traces) and gaps between inputs (I152). No other traced variable value is repeated.

## What the stock data says

| looked at | found | says where a cycle starts? |
|---|---|---|
| `toGeneratorStartTimeFraction`, 230 blending transition effects | 0 on all but one (`BleedOutEarlyExit`, 0.8) | no: 0 on the walk's |
| effect `flags` | `FLAG_SYNC` on 19, among them `DefaultSyncBlendTransition` (sneak, sprint). `moveStartTransition` and `moveStopTransition` do not have it | no for a walk's start |
| `endMode` | `END_MODE_NONE` on all but one | no |
| `selfTransitionMode` of the effects | `moveStart`'s is `CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC` | only for a state entering itself; a walk is entered from the standing state |
| `startStateMode`, `wrapAroundStateId` | the walk's machines are `DEFAULT` or `SYNC` (which picks a state, not a time); `wrapAroundStateId` is false on all 1,140 | no |
| `BSCyclicBlendTransitionGenerator`, all 45 | a blender, a freeze event, a cross-blend event, a parameter, a 0.2 s smooth cross blend | no field for a phase |
| `hkbBlenderGenerator` | `flags` 17 or 49 (synchronised); `indexOfSyncMasterChild` is -1 on 356 of the 359 synchronised parametric ones, 0 on 3; no reset or phase field | no |
| the walk clips | `startTime` 0, looping. `cropStartAmountLocalTime` 0.010 or 0.018 on a few backward runs (the engine does not read it) | no |
| `hkbBehaviorGraphData.eventInfos` | `FootLeft` and `FootRight` carry `FLAG_SYNC_POINT` | marks the steps as points to synchronise on (by its name), not where they sit in the blended cycle |

The last row is the opening. GUESS 35 puts a blended step at the two children's places mixed by
their shares, and `engine/README.md` already says the data does not give that.

## The offset is mostly the step's place, not the cycle's start

The engine starts a blend at 0 on the frame of `moveStart`. With the mixed places, the long walks
are about 8 frames early. With the places of the lower child on the speed axis (the walk, not the
run) they are about 2 early. This holds even where that child is a few percent of the mix:
`c9b20381` from f1106 has `MT_WalkForwardFast` at 0.04 and `MT_RunForward` at 0.96, and the trace's
left steps come at 0.22 of the engine's cycle: the walk clip has its own at 0.18, the run clip at 0.

## Candidates

Each was run as a throwaway change to the engine, not committed, with animation and speed data.

- **now**: GUESS 35 as it stands.
- **A, lower**: a blended step sits where the lower child has it.
- **B, upper**; **C, heavier**: the same with the other child, or the one with the larger share.
- **D, held**: a step keeps the place it had when it first joined the running blend, through later
  changes of speed and of direction. On a start the speed ramps up from low, so at first this is
  nearly A.
- **E, kept**: when a transition with a blend time (GUESS 28's; a stop's is `blendMoveStop`)
  drops a synchronised blend, its clock and step marks are kept for that long, also where a whole
  referenced behavior is dropped. Each frame the time left goes down by `dt` first (gone at 0.0001 s
  or less); after the running blends, the kept one advances as they do, with `Direction` and the
  speed as they are then, and its events are thrown away. A start of the same blender node in that
  time continues the kept state in place of a new one. The effect and its duration are in the data,
  and GUESS 28 and 37 already keep a left state alive that long; that the clock is picked up again
  is not. (Letting the kept blend also raise its events adds extra steps.)

A step is a `FootLeft` or `FootRight`. Each trace step, in frame order, takes the nearest engine
step of the same name within 20 frames that no earlier one has taken (the earlier of two equally
near). A stretch pairs its own trace steps only; the totals pair over the whole trace. The median
is the middle value, the upper of the two on an even count.

Engine frame minus trace frame, median of the stretch (range where over 2 frames; `[n]` where only
n of the steps have an engine step within 20 frames):

| trace, frames | steps | now | A lower | B upper | C heavier | D held | E kept | A+E | D+E |
|---|---|---|---|---|---|---|---|---|---|
| `c9b20381` 385–509 | 5 | -2 | -2 | -10 | -2 | -2 | -2 | -2 | -2 |
| `c9b20381` 566–689 | 4 | -2 | -2 | +1 (-2…+1) | -2 | -2 | -2 | -2 | -2 |
| `c9b20381` 746–869 | 4 | -2 | -2 | -3 | -2 | -2 | -2 | -2 | -2 |
| `c9b20381` 926–1049 | 4 | -2 | -2 | -2 | -2 | -2 | -2 | -2 | -2 |
| `c9b20381` 1106–1479 | 19 | -8 (-9…-5) | -2 | -8 | -8 (-9…-4) | -2 | -8 (-9…-5) | -2 | -2 |
| `c9b20381` 1525–1639 | 6 | -8 (-9…-5) | -2 | -8 | -8 (-10…-4) | -2 | -8 (-9…-5) | -2 | -2 |
| `bac6f175` 627–811 | 4 | -5 (-8…-5) | +3 (-1…+3) | -10 (-20…-10) [3] | +3 (-1…+3) | +3 (-1…+3) | -5 (-8…-5) | +3 (-1…+3) | +3 (-1…+3) |
| `bac6f175` 928–1111 | 4 | +11 | -1 | +17 (+13…+19) | +17 (+11…+19) | -1 | +11 | -1 | -1 |
| `bac6f175` 1768–1885 | 4 | -2 | -2 | -10 (-12…-9) | -2 | -2 | -2 | -2 | -2 |
| `bac6f175` 1886–2012, direction changed mid-walk | 5 | +20 [3] | +19 [3] | +20 (-12…+20) [3] | +19 [3] | **-2** | +20 [3] | +19 [3] | **-2** |
| `f88384db` 1207–1510 | 10 | -8 | -2 (-4…-1) | -10 | -10 | -2 (-4…-1) | -8 | -2 (-4…-1) | -2 (-4…-1) |
| `d5a5cf50` 1207–1510 | 10 | -8 | -2 | -10 | -10 | -2 | -8 | -2 | -2 |
| `f88384db` 1527–1663, 17 frames after a stop | 5 | +7 [4] | +14 (+11…+14) [4] | +6 (+3…+6) [4] | +6 (+3…+6) [4] | +14 (+10…+14) [4] | -6 | -2 (-2…+2) | -3 |
| `d5a5cf50` 1527–1595, 17 frames after a stop | 2 | +8 | +15 (+11…+15) | +7 (+4…+7) | +7 (+4…+7) | +15 (+11…+15) | -5 | +2 (-2…+2) | -1 |
| `d5a5cf50` 2346–2480 | 4 | -16 (-18…-5) | -1 | none | -1 | -1 | -16 (-18…-5) | -1 | -1 |
| `07910b98` 2805–2918 | 3 | -16 [2] | -1 | none | -1 | **-11** [2] | -16 [2] | -1 | **-11** [2] |

Over all 133 trace footsteps of the seven traces:

| frames off | now | A | B | C | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|---|
| 0 | 18 | 21 | 18 | 19 | 23 | 18 | 21 | 22 |
| at most 1 | 28 | 42 | 27 | 32 | 41 | 28 | 43 | 44 |
| at most 2 | 46 | 94 | 36 | 60 | 97 | 46 | 101 | 100 |
| at most 4 | 52 | 115 | 46 | 70 | 118 | 52 | 122 | 125 |

Same-frame `out.evt` totals barely move, because the best candidates still leave the steps 2 frames
early (`same` / engine / trace, names diverging):

| trace | now | A | B | C | D | E | A+E | D+E |
|---|---|---|---|---|---|---|---|---|
| `07910b98` | 150 / 156 / 166, 7 | 150 / 156 / 166, 7 | 150 / 156 / 166, 7 | 150 / 156 / 166, 7 | 150 / 156 / 166, 7 | 150 / 156 / 166, 7 | 150 / 156 / 166, 7 | 150 / 156 / 166, 7 |
| `c9b20381` | 108 / 153 / 169, 9 | 108 / 153 / 169, 9 | 108 / 154 / 169, 9 | 108 / 153 / 169, 9 | 109 / 154 / 169, 9 | 108 / 153 / 169, 9 | 108 / 153 / 169, 9 | 109 / 154 / 169, 9 |
| `4df1f645` | 51 / 56 / 60, 7 | 52 / 56 / 60, 7 | 51 / 56 / 60, 7 | 52 / 56 / 60, 7 | 52 / 56 / 60, 7 | 51 / 56 / 60, 7 | 52 / 56 / 60, 7 | 51 / 56 / 60, 7 |
| `bac6f175` | 45 / 69 / 83, 8 | 47 / 68 / 83, 8 | 45 / 74 / 83, 8 | 45 / 68 / 83, 8 | 48 / 71 / 83, 8 | 45 / 69 / 83, 8 | 47 / 68 / 83, 8 | 48 / 71 / 83, 8 |
| `82423f40` | 121 / 127 / 128, 6 | 121 / 127 / 128, 6 | 121 / 127 / 128, 6 | 121 / 127 / 128, 6 | 121 / 127 / 128, 6 | 121 / 127 / 128, 6 | 121 / 127 / 128, 6 | 121 / 127 / 128, 6 |
| `f88384db` | 121 / 143 / 142, 6 | 121 / 143 / 142, 6 | 120 / 143 / 142, 7 | 121 / 143 / 142, 6 | 121 / 143 / 142, 6 | 121 / 143 / 142, 6 | 121 / 143 / 142, 6 | 121 / 143 / 142, 6 |
| `d5a5cf50` | 178 / 200 / 200, 3 | 178 / 199 / 200, 3 | 178 / 200 / 200, 3 | 178 / 200 / 200, 3 | 178 / 199 / 200, 3 | 178 / 199 / 200, 3 | 178 / 198 / 200, 3 | 178 / 198 / 200, 3 |

`out.var` is the same under every candidate, and plain runs (no clip lengths) do not change.

## Also ruled out

- **A cycle that carries on from the last walk, or runs from frame 0.** Two clocks, each with the
  mixed places and with the lower child's, scored as above. Carried on: a blender node that starts
  again takes up the clock and step marks it had when it was last dropped (stopped in between, not
  advancing), also across a dropped referenced behavior. From frame 0: a starting blend's cycle
  count is the seconds since the trace's first frame over the blend's length in clip time on that
  frame. At most 17 of the 133 steps are on the frame and 41 within 4, and the long walks' medians
  run from -18 to +19. A walk started after a real stop starts its cycle afresh.
- **The lower child's places shifted so the mix keeps its own spacing** (origin at the lower
  child's first step): 22 on the frame and 113 within 4,
  about as A, but +6 on `bac6f175` 627.

## Why none is taken

- A and D are the two that explain the long walks, and they differ only where the places change
  under a running blend, with speed or direction. Within 4 frames they disagree on the steps of
  `bac6f175` 1886 (D is right) and `07910b98` 2805 (A is right), both in the table, and on three
  single steps that the table leaves out:

  | step | what changes under the running blend | A | D |
  |---|---|---|---|
  | `4df1f645` f1017 `FootRight` | `Direction` 0 to 0.5 at f985 | +1 | +7 |
  | `bac6f175` f2713 `FootRight` | the speed, falling, in a walk that starts when a swim ends (f2689) | none | 0 |
  | `c9b20381` f1956 `FootRight` | the speed, falling after `SprintStop` (f1937) | none | 0 |

  ("none": no engine step within 20 frames.) The two mid-walk direction changes with a later step
  split one each: `bac6f175` 1886 goes to D, `4df1f645` to A. So at least one of the two rules is
  wrong.
- "The lower child" has no support in the data: `indexOfSyncMasterChild` is -1, which names no
  child. It was found by comparing with the traces.
- A steady 2 frames early remains under every good candidate, also on stretches the present rule
  already has at -2. Nothing above explains it: it may be the frame the clocks start on.

## Recordings that would tell them apart

One scripted scenario, third person, on flat open ground, each walk at least 4 s (8 or more steps):

| # | inputs | tells apart |
|---|---|---|
| 1 | weapon sheathed: walk backward; without stopping turn to forward, then left | D keeps the backward places; A takes each direction's own. The left foot is at 0.53 of the cycle on the backward walk and 0.18 on the forward one, about 20 frames apart |
| 2 | the same order reversed: forward first, then backward | as 1, and shows whether what is held is the first direction's |
| 3 | walk forward; raise the speed to a run without stopping, then back (walk toggle or stick) | mixed places move with the speed; D does not. A does not while the sampled speed stays below the run clip's place on the blender's axis; past it the run is the lower child and A takes the run's places, which also tells A from D |
| 4 | stop and restart after 0.1, 0.2, 0.5 and 1.0 s, same direction | E: the cycle carries over only inside `blendMoveStop` (0.3 s) |
| 5 | start from rest on the four diagonals and between them (directions no trace has walked) | A against the mixed places on clips no rule was looked at with; the 2 frames |

A rule picked before that recording and then scored on it would be the first test of it.
