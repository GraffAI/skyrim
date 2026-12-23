# The fifteenth pass: the readings left open, on a sword recording

006 M78. `replay-13.md`, "What is left, after looking", named two readings, "first listed" and
"forward wins the wrap", and the recording that tells them apart: sword walks near straight forward.
That recording is the crossed trace `8b84f0f0…`: drawn-sword walks near forward and near backward.
The candidates and their predictions below were committed (switches `db9cd38f`, predictions
`4988212d`) before it was opened, and nothing in a candidate was changed afterwards.

**Result. Nothing is adopted, and no engine code changes.** "Forward wins the wrap" comes first
overall and no walk refutes it, but the bar fixed beforehand does not let it in: besides
`02b0e384`'s same-frame total falling from 141 to 132, which the bar allowed, it lowers
`cc37eda7`'s from 87 to 86. "First listed" is refuted. Near forward the trace sits closer to the
share-weighted mix than to any one child's places; between backward-right and backward the mix is
far off and one child's places fit.

Clean side (D289): sources are the converted behavior XML, the animation and speed data, `model/`,
`engine/`, `docs/trace-format.md` and the eleven crossed traces in
`~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, node names and
settings, direction values, blend shares, places in a cycle from the stock data and a sword walk's
cycle length in frames (I152). No other
traced variable value is repeated.

## Candidates

`GraphOptions.directionPlace` changes only blenders with `flags` bit 32. At a synchronised direction
blend an event takes one child's place; the speed pair under it and the cycle's length stay mixed.

| name | the child whose places are used |
|---|---|
| mix (baseline, unset) | both, by shares (GUESS 35, 36) |
| `lower` | the one below the value on the axis |
| `larger` | the one with the larger share; the lower only on an exact tie |
| `first` | the one listed first in the blender |
| `wrap` | the one at 0 or 1 on the axis (forward) where it is one of the two, else the lower |

`H2H_1HM_Direction_Blend` lists forward-right (0.125) first and forward (1.0) last.

## The switches against the published numbers

On the ten older traces, both data files loaded, `replay-11.md`'s scoring (the brushed frames of
`02b0e384` left out). `mix`, `lower` and `larger` give `replay-12.md`'s and `replay-13.md`'s
footstep counts and `out.evt` totals exactly, and `first` gives `replay-13.md`'s on `cc37eda7` and
`9dfe1c91`. `wrap` had no published numbers; it equals `first` on those two.

On the eight earlier traces `first` is `lower` in every same-frame total (`replay-13.md`) but not in
every footstep: it differs on one step, `4df1f645` f1017 `FootRight` (-3, `lower` +6), a sword walk
whose direction is a hair past forward, where "first listed" takes forward-right at a share that
rounds to 0.000. Within 4 frames the seven earliest traces then give 126, not 125.

## Predictions

Places in the cycle of `FootLeft` / `FootRight`, from the stock walk clips of the sword's blender, at
the values shown. The trace's values will differ; the child each rule picks holds across the whole
interval, except where `larger` changes at a midpoint (0.0625, 0.9375, 0.4375, 0.5625).

| direction | side | mix | lower | larger | first | wrap |
|---|---|---|---|---|---|---|
| 0.03 | right of forward | 0.021 / 0.586 | 0.021 / 0.617 (F) | 0.021 / 0.617 (F) | 0.022 / 0.489 (FR) | 0.021 / 0.617 (F) |
| 0.09 | right of forward | 0.022 / 0.525 | 0.021 / 0.617 (F) | 0.022 / 0.489 (FR) | 0.022 / 0.489 (FR) | 0.021 / 0.617 (F) |
| 0.91 | left of forward | 0.022 / 0.557 | 0.022 / 0.533 (FL) | 0.022 / 0.533 (FL) | 0.022 / 0.533 (FL) | 0.021 / 0.617 (F) |
| 0.97 | left of forward | 0.021 / 0.597 | 0.022 / 0.533 (FL) | 0.021 / 0.617 (F) | 0.022 / 0.533 (FL) | 0.021 / 0.617 (F) |
| 0.44 | back right | 0.215 / 0.685 | 0.387 / 0.855 (BR) | 0.057 / 0.528 (B) | 0.387 / 0.855 (BR) | 0.387 / 0.855 (BR) |
| 0.47 | back right | 0.136 / 0.606 | 0.387 / 0.855 (BR) | 0.057 / 0.528 (B) | 0.387 / 0.855 (BR) | 0.387 / 0.855 (BR) |
| 0.53 | back left | 0.043 / 0.523 | 0.057 / 0.528 (B) | 0.057 / 0.528 (B) | 0.057 / 0.528 (B) | 0.057 / 0.528 (B) |
| 0.56 | back left | 0.030 / 0.519 | 0.057 / 0.528 (B) | 0.057 / 0.528 (B) | 0.057 / 0.528 (B) | 0.057 / 0.528 (B) |

What that means in frames. A sword walk's cycle is about 90 to 106 frames at 60 fps, and a candidate
with the right places reads about -2 (engine minus trace).

- **Right of forward:** the right foot separates `first` from `lower` and `wrap` by 0.128 of a cycle,
  about 12 frames; the left foot says nothing.
- **Left of forward:** the right foot separates `wrap` from `first` and `lower` by 0.084, about 8
  frames; the left foot says nothing.
- **Back right:** `lower`, `first` and `wrap` agree; `larger` is 0.33 of a cycle (over 30 frames,
  so no step within 20) from them on both feet.
- **Back left:** every rule but the mix agrees: the test is only of one child against the mix.
- So `first` and `wrap` disagree on both sides of forward and nowhere else. `lower` equals `wrap`
  right of forward and `first` left of it.
- A walk "straight" forward whose value is a hair off 0 or 1 tells them apart too: a hair past 0,
  `first` alone takes forward-right; a hair short of 1, `lower` and `first` take forward-left.

## The bar, as fixed before the trace

A candidate wins only if it is best or tied on every walk of the new trace and no walk refutes it
(median more than 4 frames off), and no walk of `cc37eda7`, `9dfe1c91` or `02b0e384` refutes it.
`02b0e384`'s published fall of the same-frame total, 141 to 132, does not block. Any other fall in
a same-frame total does.

**Seen before the trace was opened:** `lower`, `first` and `wrap` all have a second fall, `cc37eda7`
from 87 to 86 (`replay-13.md` "Scores"), and `larger` has it too. Read as written, the bar therefore
blocks every candidate whatever the new recording shows.

## Scores on `8b84f0f0`

Both data files loaded (`replay-9.md` "Commands"). Footsteps scored as in `replay-11.md`; offsets
are engine minus trace. On the frame / within 1 / 2 / 4, and `out.evt` same / engine / trace:

| | mix (now) | lower | larger | first | wrap |
|---|---|---|---|---|---|
| steps, 108 | 3/55/85/92 | 8/50/81/92 | 9/52/85/92 | 8/44/74/78 | 11/57/95/104 |
| `out.evt` | 80/188/188 | 85/187/188 | 86/189/188 | 85/187/188 | 88/187/188 |

Four event names diverge under every candidate and `out.var` is 160 same, 29 wrong. Plain, every
candidate gives 28/56/188.

### Per walk

Median offset of the steps that have an engine step within 20 frames (the upper of the two middle
values; bold: more than 4 off), then steps on the frame / within 1 / 2 / 4. A walk runs from its
`moveStart` to the next. The sword is drawn from frame 559. The walks that turn do so by half a
turn partway and stop.

| from | direction | steps | mix | lower | larger | first | wrap |
|---|---|---|---|---|---|---|---|
| 388 | 0.25, sheathed | 1 | -2; 0/0/1/1 | -2; 0/0/1/1 | -2; 0/0/1/1 | -2; 0/0/1/1 | -2; 0/0/1/1 |
| 468 | 0, sheathed | 2 | -1; 0/1/2/2 | -1; 0/1/2/2 | -1; 0/1/2/2 | -1; 0/1/2/2 | -1; 0/1/2/2 |
| 867 | 0.94, turns to 0.44 | 3 | -2; 0/0/2/2 | **-5**; 0/0/1/1 | -2; 0/1/2/2 | **-5**; 0/0/1/1 | -2; 0/1/2/2 |
| 1098 | 0.94 | 16 | -1; 1/12/16/16 | -2; 1/7/10/12 | -1; 1/7/16/16 | -2; 1/7/10/12 | -1; 1/7/16/16 |
| 1757 | 0.06, turns to 0.56 | 3 | -2; 0/0/2/2 | -2; 0/0/1/2 | -2; 0/0/1/2 | **-6**; 0/0/1/1 | -2; 0/0/1/2 |
| 1988 | 0.06 | 15 | -1; 0/8/15/15 | -1; 0/5/9/15 | -1; 0/5/9/15 | -2; 0/5/9/9 | -1; 0/5/9/15 |
| 2647 | 0.97, turns to 0.47 | 2 | 0; 1/1/2/2 | -2; 0/0/1/1 | +1; 0/1/2/2 | -2; 0/0/1/1 | +1; 0/1/2/2 |
| 2878 | 0.97 | 16 | -1; 0/12/16/16 | -2; 0/7/10/10 | -1; 3/12/16/16 | -2; 0/7/10/10 | -1; 3/12/16/16 |
| 3537 | 0.03, turns to 0.53 | 3 | -2; 0/1/2/2 | -2; 0/0/2/2 | -2; 0/0/2/2 | **-8**; 0/0/1/1 | -2; 0/0/2/2 |
| 3768 | 0.03 | 15 | -1; 0/10/15/15 | -1; 0/11/15/15 | -1; 0/11/15/15 | -2; 0/5/9/9 | -1; 0/11/15/15 |
| 4428 | 0.44, turns to 0.94 | 2 | **-15**; 0/0/0/0 | -3; 0/0/0/1 | none within 20 | -3; 0/0/0/1 | -3; 0/0/0/1 |
| 4658 | 0.44 | 15 | **-13**; 1/3/4/4 | -1; 3/8/14/15 | -1; 1/3/4/4 | -1; 3/8/14/15 | -1; 3/8/14/15 |
| 5317 | 0.56, turns to 0.06 | 3 | -1; 0/2/2/3 | -1; 0/1/3/3 | -1; 0/1/3/3 | -1; 0/1/3/3 | -1; 0/1/3/3 |
| 5548 | 0.56 | 12 | -2; 0/5/6/12 | -1; 4/10/12/12 | -1; 4/10/12/12 | -1; 4/10/12/12 | -1; 4/10/12/12 |

`larger`'s -1 on the 0.44 walk (4658) stands for 4 of its 15 steps: the other 11 have no engine
step within 20 frames, so it is refuted there too.

### Per foot on the long walks

Median of the left foot, then of the right. The predictions said the left foot says nothing near
forward and the right foot separates the rules.

| from | direction | mix | lower | larger | first | wrap |
|---|---|---|---|---|---|---|
| 1098 | 0.94 | -1, -1 | -1, -4 | -1, +2 | -1, -4 | -1, +2 |
| 1988 | 0.06 | -1, -1 | -1, +3 | -1, +3 | -1, -6 | -1, +3 |
| 2878 | 0.97 | -1, -1 | -1, -6 | -1, 0 | -1, -6 | -1, 0 |
| 3768 | 0.03 | -2, -1 | -2, +1 | -2, +1 | -2, -8 | -2, +1 |
| 4658 | 0.44 | -14, -13 | -2, -1 | -1, 0 | -2, -1 | -2, -1 |
| 5548 | 0.56 | -3, -1 | -1, 0 | -1, 0 | -1, 0 | -1, 0 |

## Against the predictions

The cycle at this speed is 73 to 75 frames (left step to left step), not the 90 to 106 the predictions assumed, so the gaps
in frames are smaller than written: 0.128 of a cycle is 9, 0.084 is 6, 0.33 is 24.

| predicted | what happened |
|---|---|
| right of forward: the right foot separates `first` from `lower` and `wrap` | 9 frames apart, the trace between them: `first` -6 and -8, `wrap` +3 and +1, where -2 is a fit. The mix reads -1 |
| left of forward: `wrap` from `first` and `lower` | 6 frames apart, the trace between them: `wrap` +2 and 0, `lower` -4 and -6. The mix reads -1 |
| back right: `lower`, `first`, `wrap` agree; `larger` has no step near them | as predicted: on the 0.44 walk the three read -1, `larger` finds an engine step for 4 of 15 steps; the mix reads -13 |
| back left: every rule but the mix agrees | as predicted: all four -1; the mix -2 |

`wrap` does better than `first` near forward because forward's place is the nearer of the two
children's to the trace's, not because the trace takes it: the mix is nearer still on the right
foot on all four values, on 0.97 by only a frame.

## Against the bar

| | mix | lower | larger | first | wrap |
|---|---|---|---|---|---|
| walks of `8b84f0f0` that refute it | 4428, 4658 | 867 | 4428, 4658 | 867, 1757, 3537 | none |
| refuted by `cc37eda7` | yes | yes (`replay-13.md`) | yes | no | no |
| refuted by `9dfe1c91` | yes | no | yes | no | no |
| refuted by `02b0e384` | yes (8825) | no | yes (8825) | no | no |
| `02b0e384` same-frame total (141 now) | | 132 | 138 | 132 | 132 |
| `cc37eda7` same-frame total (87 now) | | 86 | 86 | 86 | 86 |

Only `wrap` is refuted by no walk. It is not adopted:

- **Same-frame totals.** `02b0e384`'s fall from 141 to 132 was allowed for: under `wrap` none of
  its footsteps is on its frame, where 9 were. `cc37eda7`'s from 87 to 86, one `FootLeft` that was
  on its frame, was not allowed for, and blocks. This was written here before the trace was opened.
- **"Best or tied on every walk"** depends on the measure, which the bar did not name. Within 4
  frames `wrap` is best or tied on all 14 walks. Within 2 it is not: on the 0.06 walk (1988) the
  mix has 15 of 15 against `wrap`'s 9, and on 1757 it has 2 of 3 against 1.
- A median can hide a foot: near forward only the right foot tells the rules apart, so half a walk's
  steps fit under any rule. On 2878 `lower` and `first` put six of
  the eight right steps 5 or 6 frames early with a walk median of -2.

The engine is as on `main`. The switches that were scored are in `db9cd38f`.

## What is left

No rule is made from this recording. What it shows, to be tested on another: on the sword walk the
mix fits between forward and its two neighbors (right foot within a frame of the usual lateness on
four values) and does not fit between backward-right and backward, where the lower child (equally
the first listed) does, as the lower child did between forward-right and right (`replay-13.md`).
Nothing in the stock data read so far says why one pair of children would be mixed and another not.
