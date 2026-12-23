# The thirteenth pass: the diagonal rule on its own recordings

006 M78. `replay-12.md` wrote a rule down before the recordings that test it existed: at a
synchronised direction blend an event sits where the child below the value on the axis has it; the
length stays mixed. This is its score on the two crossed traces made for that section's walks,
`cc37eda7…` (60 fps) and `9dfe1c91…` (30 fps cap).

Clean side (D289): sources are the converted behavior XML, the animation and speed data, `model/`,
`engine/`, `docs/trace-format.md` and the ten crossed traces in `~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, frame rates
and frame times, node, clip and variable names, node settings (`flags`), direction values, blend
shares and the child order and axis places of the two direction blenders from the stock data
(I152). No other traced variable value is repeated.

**Result. The rule is not adopted, and no engine code changes.** It is best overall and right on
three of the four sets of walks made to place the steps, and on the walk between forward-left and forward it is 10 or 11 frames
early on every step: there the steps sit with the upper child, forward. The lateness is 2 frames at
both frame rates: a count of frames, not a time.

## Method

`GraphOptions.directionPlace` (`lower`, `upper`, `larger`; unset is the mix by shares) was committed
as `26c0a75c` before either new trace was opened, and removed again after scoring. It changes only
blenders with `flags` bit 32 (a wrapping axis). On the eight earlier traces it gives `replay-12.md`'s
two tables exactly. Nothing in it was changed afterwards. "Larger share" is the literal reading: any
excess over half wins.

Scoring is `replay-11.md`'s: each trace `FootLeft`/`FootRight`, in frame order, takes the nearest
engine step of the same name within 20 frames that no earlier one has taken; offsets are engine
minus trace; the median is the upper of the two middle values. A walk owns the trace steps from its
`moveStart` to the next one; the steps of the two standing turns are listed apart. Both data files
are loaded (`replay-9.md` "Commands") except where "plain" is said.

A candidate that has a walk's places right reads about -2 there: the lateness every walk on a single
child shows.

## Scores

Steps on the frame / within 1 / 2 / 4:

| trace, steps | mix (now) | lower | upper | larger share |
|---|---|---|---|---|
| `cc37eda7`, 107 | 1/20/26/43 | 0/27/81/91 | 0/9/39/42 | 0/15/67/74 |
| `9dfe1c91`, 45 | 0/4/25/27 | 0/6/44/45 | 0/4/25/25 | 0/4/25/25 |

Same-frame `out.evt` (same / engine / trace):

| trace | mix (now) | lower | upper | larger share |
|---|---|---|---|---|
| `cc37eda7` | 87/191/203 | 86/193/203 | 86/190/203 | 86/191/203 |
| `9dfe1c91` | 25/71/77 | 25/71/77 | 25/71/77 | 25/71/77 |

Plain, every candidate gives 51/60/203 and 24/24/77. `out.var` is the same under every candidate
(160 same, 37 wrong; 38 and 12). Same-frame totals say little here: every good candidate is still 2
frames early.

## Per walk

Median offset (`[n]` where only n of the steps have an engine step within 20 frames); steps on
the frame / within 1 / 2 / 4. "(a)" walks change direction by half a turn
partway and stop; "(b)" walks hold it for the long stretch. Shares are lower child / upper child.

| walk, shares | steps | mix (now) | lower | upper | larger share | favors |
|---|---|---|---|---|---|---|
| single child (0.25, 0) | 2 | -2; 0/0/2/2 | the same | the same | the same | none |
| 0.09 (a), 0.28 / 0.72 | 3 | -8; 0/0/0/0 | -2; 0/0/2/3 | -10; 0/0/0/0 | -10; 0/0/0/0 | lower |
| 0.09 (b) | 14 | -8; 0/0/0/0 | -2; 0/2/11/14 | -10; 0/0/0/0 | -10; 0/0/0/0 | lower |
| 0.03 (a), 0.76 / 0.24 | 3 | -4; 0/0/0/3 | -2; 0/1/3/3 | -9; 0/0/0/0 | -2; 0/1/3/3 | lower (= larger) |
| 0.03 (b) | 14 | -4; 0/0/0/14 | -2; 0/3/14/14 | -9; 0/0/0/0 | -2; 0/3/14/14 | lower (= larger) |
| **0.94 (a), 0.48 / 0.52** | 3 | -6; 0/0/0/0 | -10; 0/0/0/0 | -2; 0/1/3/3 | -2; 0/1/3/3 | **upper (= larger)** |
| **0.94 (b)** | 13 | -6; 0/0/0/0 | -11; 0/0/0/0 | -2; 0/2/13/13 | -2; 0/2/13/13 | **upper (= larger)** |
| 0.34 (a), 0.28 / 0.72 | 3 | +2; 0/1/3/3 | -1; 0/3/3/3 | +3; 0/0/1/3 | +3; 0/0/1/3 | lower, weakly |
| 0.34 (b) | 14 | +1; 1/13/14/14 | -1; 0/10/14/14 | +2; 0/0/13/14 | +2; 0/0/13/14 | lower, weakly |
| sword 0.16 (a), 0.72 / 0.28 | 3 | +7; 0/0/0/0 | -2; 0/0/3/3 | none within 20 | -2; 0/0/3/3 | lower (= larger) |
| sword 0.16 (b) | 12 | +7; 0/0/0/0 | -2; 0/2/8/12 | none within 20 | -2; 0/2/8/12 | lower (= larger) |
| sword 0.21 (a), 0.32 / 0.68 | 3 | +19 [2]; 0/0/0/0 | -2; 0/0/2/3 | none within 20 | none within 20 | lower |
| sword 0.21 (b) | 13 | +19 [12]; 0/0/0/0 | -2; 0/0/12/13 | none within 20 | none within 20 | lower |
| standing turns | 7 | -1 | the same | the same | the same | none |
| 30 fps single child (0.25, 0) | 4 | -2; 0/0/4/4 | the same | the same | the same | none |
| 30 fps 0.09 (a) | 6 | -5; 0/0/0/0 | -2; 0/0/5/6 | -6; 0/0/0/0 | -6; 0/0/0/0 | lower |
| 30 fps 0.09 (b) | 14 | -5; 0/0/0/2 | -2; 0/2/14/14 | -6; 0/0/0/0 | -6; 0/0/0/0 | lower |
| 30 fps 0, (a) and (b) | 21 | -2; 0/4/21/21 | the same | the same | the same | none |

Against `replay-12.md`'s predictions:

| its walk | predicted to tell apart | what happened |
|---|---|---|
| 1, 0.09 and 0.03 | lower (same places both times) from larger share (8 frames between them) and from the mix (slides) | as the lower child: -2 both times. Larger share moves by 8, the mix by 4 |
| 2, 0.94 | lower on the axis (forward-left) from first listed (forward), 9 frames apart | **forward**: the pre-written rule is refuted; 9 frames between -11 and -2 |
| 3, 0.34 | walk 1 again on another pair | lower -1, mix +1, upper +2: the places are close and it says little |
| 4, sword 0.16 and 0.21 | whether the eight-way sword blender does the same | it does: lower at -2 on both, the mix 9 and 21 frames off |
| 5, 30 fps | 2 frames or 33 ms | 2 frames |

## The 2 frames

Offsets (engine minus trace) of every walk step, with each walk's places taken from the child that
fits it above (the lower, but the upper at 0.94):

| trace | frame time | -3 | -2 | -1 | mean, frames | mean, time |
|---|---|---|---|---|---|---|
| `cc37eda7` | 16.7 ms | 10 | 67 | 30 | -1.81 | 30 ms |
| `9dfe1c91` | 33.3 ms | 1 | 38 | 6 | -1.89 | 63 ms |

A fixed 33 ms would read -1 at 30 fps. The walks on one child, where no candidate is involved, give
the same: -2 on 21 and -1 on 4 of the 25 at 30 fps.

**It is not adopted as a rule.** What is clear is where the trace's footsteps land, not which events
are late: `replay-12.md` already found attack events on the frame. A throwaway change (not
committed) that raises every event of a synchronised blend's clock 2 frames later, on the mix's
places, moves the same-frame totals both ways and fails the bar:

| trace | `out.evt` same, now | delayed |
|---|---|---|
| `02b0e384` | 141 | 305 |
| `c9b20381` | 109 | 124 |
| `9dfe1c91` | 25 | 46 |
| `bac6f175` | 48 | 54 |
| `cc37eda7` | 87 | 88 |
| `4df1f645` | 51 | 50 |
| `f88384db` | 121 | 120 |
| `82423f40` | 121 | 119 |
| `07910b98` | 150 | 134 |
| `d5a5cf50` | 178 | 147 |

What falls is mostly the attack events (`preHitFrame`, `HitFrame`, `weaponSwing`, `attackStop` and
their neighbors), which this engine raises from a blend's clock (or after one that is) and already has on the frame.
A delay for footsteps alone would be picked by name, with nothing in the data behind it; it was not
tried.

## Why nothing is taken

- The rule written down is false on one of the walks made to test it: all 16 steps at 0.94 are 10
  or 11 frames early.
- It also fails the bar on the used traces: `02b0e384`'s same-frame total falls from 141 to 132
  (`replay-12.md`).
- No other candidate comes near: upper and larger share are far off on other walks.

## What is left, after looking

`replay-12.md` named one other reading for walk 2 before the recording: the **first listed** child
in place of the lower one. In `MT_Direction_Blend` the two differ only between 0.875 and 1, where
forward (axis 0) is listed first. It was scored here only after the per-walk results had been seen,
so these traces do not test it: `cc37eda7` 0/30/97/107 and `out.evt` 86/193/203, `9dfe1c91` as
lower. It takes every step within 4 frames on both. On the eight earlier traces its same-frame totals equal
lower's, and so has `02b0e384`'s fall.

A recording that would test it: a **sword** walk at about 0.94. `H2H_1HM_Direction_Blend` lists
forward last (axis 1.0), so "first listed" there is forward-left, where "forward wins the wrap"
(the child at 0 or 1 on the axis) is forward. At about 0.06 the
same blender tells "first listed" (forward-right) from the lower child (forward).
