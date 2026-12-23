# The twelfth pass: the diagonal walks

006 M78. `replay-11.md` left two things: on `02b0e384`'s walk at direction 0.0625 every step is 5 or
6 frames early, and most walks are about 2 frames early everywhere. This pass asks what the stock
data says about how a direction blend's children share a cycle. **It does not say where the steps
sit, and no engine code changes.** The traces point at one answer for the diagonals; it is written
down here to be tested on a recording that does not exist yet.

Clean side (D289): sources are the converted behavior XML, the animation and speed data, the stock
`.hkx` clips' footstep annotations, `model/`, `engine/`, `docs/trace-format.md` and the eight
crossed traces in `~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, node, clip and
variable names, node settings (`flags`, `indexOfSyncMasterChild`), direction values, blend shares,
places in a cycle measured from the traces' footstep frames, clip trigger places, clip lengths and
the direction blend's duration (0.2 s) from the stock data, cycle lengths and gaps in seconds
measured from the traces' footstep and input frames (I152).
No other traced variable value is repeated.

## What the stock data says

| looked at | found | settles it? |
|---|---|---|
| `BSCyclicBlendTransitionGenerator`, the 45 in `actors/character/behaviors/` | a blender, two events, a parameter, `fTransitionDuration` 0.2 and a blend curve | no field for sync, a master or a phase |
| the blenders under them | all `flags` 49 (synchronised, parametric, cyclic); each child weight is its place on the direction axis, ascending in child order | a value between two children weighs them linearly (GUESS 25); nothing about event places |
| `indexOfSyncMasterChild` on those | -1 on 42; 0 on 3 (the jump direction blends) | the format can name a master child and the walk's and the sword's blenders name none. What -1 does is not stated |
| `MT_Direction_Blend`'s children | eight speed blenders, `flags` 17, `indexOfSyncMasterChild` -1 | no |
| `H2H_1HM_Direction_Blend` (`1hm_locomotion.xml`), which the sword walk uses | `flags` 49, `indexOfSyncMasterChild` -1; eight speed blenders at 0.125 to 1.0, `flags` 17, -1 | no |
| `eventInfos` | `FootLeft`, `FootRight`, `syncPoint` carry `FLAG_SYNC_POINT` | the steps are points to align; not where the aligned point lands |
| the clips' footstep places (`DefaultMale`) | the walks differ by direction: left foot 0.029 to 0.581 of a cycle | this is why the rule shows |
| the same for `DefaultFemale` | the walks put the two feet at about 0.2 and 0.7 in every direction | a female recording could hardly tell the rules apart |

## What the traces say

Only `02b0e384` walks steadily between two direction children. Every walk on the seven earlier
traces is on one (they score the same under the first-child rule below), apart from changes of
direction mid-walk. So everything in this section rests on one recording, which earlier passes have
already used.

### The cycle's length is the mix

Cycle length in seconds, measured from a walk's second step to its last, per foot, against the
rules. `lower` and `upper` are the two children on the direction axis, each already mixed over its
speed pair; `rates` mixes cycles per second instead.

| walk from | direction | trace | mixed lengths (GUESS 34) | lower | upper | rates |
|---|---|---|---|---|---|---|
| 8825 | 0.0625 | 0.945 | 0.942 | 0.880 | 1.004 | 0.904 |
| 9215 | 0.5625 | 0.960 | 0.963 | 0.984 | 0.943 | 0.918 |
| 10705 | 0.8125 | 0.979 | 0.981 | 0.928 | 1.035 | 0.919 |
| 11095 | 0.3125 | 0.980 | 0.981 | 1.029 | 0.933 | 0.934 |

A synchronised direction blend takes the weighted length, not one child's. GUESS 34 holds.

### The steps sit with the lower child

Frames by which the trace's step is later than each candidate place (left, right; the engine's
clock, median of the walk). The clock is right about a candidate when its figure equals the lateness
the walks on a single child show, about 2.

| walk from | direction | lower child's places | upper child's | mixed by shares (now) |
|---|---|---|---|---|
| 8825 | 0.0625 | 1.8, 2.3 | 10.1, 9.7 | 6.0, 6.0 |
| 9215 | 0.5625 | 3.0, 1.7 | 0.0, -0.5 | 1.5, 0.6 |
| 11095 | 0.3125 | 1.7, 1.3 | -2.3, -1.7 | -0.3, -0.2 |
| 10705 | 0.8125 | 1.8, 1.6 | 1.8, 2.5 | 2.2, 2.1 |

10705's two children have nearly the same places, so it says nothing. The other three agree on the
lower child. 9215 even repeats the straight backward walk's uneven pair (3.1, 1.7), its lower
child's own walk.

All four directions are midway between two children: the traced value is 1e-7 or less above the
midpoint. So "the child with the larger share, the lower on a tie" fits as well as "the lower", but
only if that difference counts as a tie; read literally, the upper child is the larger on all four.
And none lies between the last child and the first (0.875 to 1), where "lower on the axis" and "first listed"
differ.

### Scores

Throwaway changes to `mixTimelines`, not committed: at a direction blend an event takes one child's
place; the speed pair under it and the cycle's length stay mixed. "Larger share" is the literal
reading (any excess over half wins). Footsteps scored as in `replay-11.md`, on the frame / within 1 / 2 / 4:

| steps | now | lower | upper | larger share |
|---|---|---|---|---|
| seven earlier traces, 133 | 22/44/100/125 | 22/44/100/125 | 24/46/100/124 | 22/44/100/125 |
| `02b0e384`, 272 | 9/49/222/262 | 0/41/227/271 | 68/127/257/261 | 6/42/218/261 |

Same-frame `out.evt`, both data files loaded (engine totals move by at most 2):

| trace | now | lower | upper | larger share |
|---|---|---|---|---|
| `07910b98` | 150 | 150 | 150 | 150 |
| `c9b20381` | 109 | 109 | 111 | 109 |
| `4df1f645` | 51 | 51 | 51 | 51 |
| `bac6f175` | 48 | 48 | 48 | 48 |
| `82423f40` | 121 | 121 | 121 | 121 |
| `f88384db` | 121 | 121 | 120 | 121 |
| `d5a5cf50` | 178 | 178 | 178 | 178 |
| `02b0e384` | 141 | 132 | 200 | 138 |

**"Upper" scores high for a wrong reason.** The straight backward walks start at a direction 1e-7
above 0.5, so the "upper" child there is the backward-left one at a share under 1e-6, and its places
are 2 to 3 frames later. That cancels the lateness on those walks; on 8825 the same rule is 9 or 10
frames early on every step.

## The 2 frames

- It does not scale with the cycle on the unarmed walks along one direction child: with cycles from 39 to 62 frames it stays
  about 2 frames. The longer sword and sneak cycles (75 to 93 frames) are less regular: many sit
  between 0 and 2, some steps are several frames off either way.
- It is not a delay on every clip event. Over the eight traces, events matched by name are on the
  frame, among them `attackStop` (58 of 60), `preHitFrame` (44 of 44), `HitFrame` and `weaponSwing`
  (23 of 23 each).
- Nothing in the data names a delay: the walk's start transition has no sync flag and the walk
  clips' `startTime` is 0 (`replay-10.md`).

**The straight backward walk's uneven steps** are a second thing on top of it. The traces put the
two feet 0.49 of a cycle apart; `MT_WalkBackward` has them 0.470 apart (1.4 frames), and the speed
mix with `MT_RunBackward` would have them 0.496 apart. The held place (GUESS 36) is the walk clip's,
taken while the speed is still low. The forward walks at the same speed have so little of the run
in the mix that they hardly show it.

## Why nothing is taken

- The stock data does not say which child's places a synchronised blend with no master uses. "Lower"
  comes from three walks of one used recording: a fit.
- It does not pass the bar either. It removes the 0.0625 error (all 9 steps within 2; 271 of 272
  within 4), but it puts no step of `02b0e384` on its frame, and the same-frame total there falls
  from 141 to 132, because the mix's places happen to cancel the 2 frames on 9215 and 11095.
- The 2 frames have no source at all.

## A recording that would tell them apart

Male character, third person, flat open ground, weapon sheathed unless said, a stick held so that
`Direction` stays put, each walk at least 6 s.

| # | walk | tells apart |
|---|---|---|
| 1 | direction about 0.09 and about 0.03 (three quarters and one quarter from forward to forward-right) | the lower child (the same places both times, the forward walk's) from the larger share (changes between them, 8 frames) and from the mix (slides with the share) |
| 2 | direction about 0.94 (between forward-left and forward) | lower on the axis (forward-left's places) from first listed (forward's), 9 frames apart |
| 3 | backward-right to right at an off-middle value, about 0.34 | 1 again on another pair |
| 4 | weapon drawn, directions about 0.16 and 0.21 (either side of 0.1875, between forward-right and right) | whether the sword's eight-way blender does the same. With the engine's places at the sword walk's speed: at 0.16, where the lower child is the larger, its places are about 7 frames from the mix's and 26 from the upper child's; at 0.21, where the upper is the larger, the lower child's are about 23 frames from the upper's and 16 from the mix's, and the mix's about 8 from the upper's |
| 5 | walks 1 and a straight forward walk, with the frame rate capped at 30 | whether the lateness is 2 frames (67 ms then) or 33 ms (1 frame) |

The rule to score on it, written now: at a synchronised direction blend an event sits where the
child below the value on the axis has it; the length stays mixed.
