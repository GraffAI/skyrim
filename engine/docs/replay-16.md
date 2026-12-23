# The sixteenth pass: the one footstep every candidate loses

006 M78. `replay-15.md` found that every footstep-place candidate lowers `cc37eda7`'s same-frame
`out.evt` total from 87 to 86, one `FootLeft` at f3617, and that this blocks "forward wins the
wrap". This pass asked why. **No engine code changes.**

Clean side (D289): sources are the converted behavior XML, the animation and speed data, `model/`,
`engine/`, `docs/trace-format.md` and, of the crossed traces in
`~/skyrim-data-extracted/clean/`, the eleven in the table below.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, a frame time,
node and clip names, node settings (axis places), a direction value, blend shares, places in a cycle
from the stock data and as the engine mixes them, a walk's cycle length, and speed-axis places from
the stock data (I152). No other traced variable value is repeated.

**Result.** The step is not a pairing artefact and not at a walk's edge. The candidates really put
it on another frame. The current mix has it on the frame because the mix's place is about 3 frames
later than where the steps of this walk usually sit, which cancels the engine's unexplained 2 frames.
So the loss is no evidence against a candidate. The pairing of `replay-10.md` needs no change; what
misleads is using a same-frame total that includes footsteps as a bar.

## The walk

`moveStart` at f3497, `moveStop` at f3890; f3617 is its fifth step of 14. `Direction` is 0.340
throughout, set before the start. The speed ramps up to f3502, then holds, above the walk clips'
place on the speed axis (about 82) and below the run clips' (285, 351), until it ramps down at the
end.

In `MT_Direction_Blend` the value lies between `MT_RightBlend` (axis 0.25, share 0.28) and
`MT_BackwardRightBlend` (0.375, share 0.72). Neither is at 0 or 1, and the lower is also the one
listed first, so `lower`, `first` and `wrap` are one rule here. Only `larger` differs.

The held places (GUESS 36) are the walk clips', joined while the speed was low:

| rule | child | `FootLeft` / `FootRight` place | step at f3617 fires | walk's offsets, engine minus trace, mean |
|---|---|---|---|---|
| mix (now) | both | 0.0779 / 0.5663 | f3617 | +1.0 |
| `lower`, `first`, `wrap` | `MT_WalkRight` | 0.0294 / 0.5294 | f3615 | -1.3 |
| `larger` | `MT_WalkBackwardRight` | 0.0968 / 0.5806 | f3619 | +2.1 |

Once the speed holds, the cycle is 0.960 s under every rule, 57 or 58 frames of about 16.7 ms. The lower child's left step is
0.0485 of a cycle, 2.8 frames, before the mix's; the larger child's is 1.1 frames after.

## Why the mix has it

A walk on a single child, where no rule is involved, has the engine's steps about 2 frames before
the trace's (`replay-13.md` "The 2 frames"). Right places therefore read about -2, not 0.

| | offsets of the walk's 14 steps, in order |
|---|---|
| mix | +1 +2 +1 +1 **0** +1 +1 +1 +1 +1 +1 +1 +1 +1 |
| `lower` | -1 -1 -2 -1 **-2** -1 -2 -1 -1 -1 -2 -1 -1 -1 |
| `larger` | +3 +2 +2 +2 **+2** +2 +2 +2 +2 +2 +2 +2 +2 +2 |

The mix is a frame or two late on 13 of the 14, about 3 frames later than a fit. f3617 is the one step
of the 14 that falls on the trace's frame: the engine's clock passes the mix's
place 0.05 of a frame before the end of f3617, so any later and it would fire on f3618.

## Not the pairing

- The 87 and 86 are the harness's `out.evt` total: names matched on the same frame. No nearest-match
  pairing and no window enter it.
- Under `replay-11.md`'s pairing the step is unambiguous too: the nearest other `FootLeft` is 57
  frames away and the window is 20. Every rule pairs all 14 steps of the walk, in the same order.
- It is not an edge: 120 frames after the `moveStart`, 273 before the `moveStop`.

## What the same-frame totals are made of

Same-frame `out.evt`, both data files, split into footsteps + all other events. The switches are
`db9cd38f`'s (on `replay-15.md`'s branch, PR #971), applied to a scratch copy; the split is `replay-15.md`'s totals counted by name.

| trace | mix (now) | `lower` | `larger` | `first` | `wrap` |
|---|---|---|---|---|---|
| `07910b98` | 0+150 | 0+150 | 0+150 | 0+150 | 0+150 |
| `c9b20381` | 13+96 | 13+96 | 13+96 | 13+96 | 13+96 |
| `4df1f645` | 0+51 | 0+51 | 0+51 | 0+51 | 0+51 |
| `bac6f175` | 3+45 | 3+45 | 3+45 | 3+45 | 3+45 |
| `82423f40` | 2+119 | 2+119 | 2+119 | 2+119 | 2+119 |
| `f88384db` | 2+119 | 2+119 | 2+119 | 2+119 | 2+119 |
| `d5a5cf50` | 2+176 | 2+176 | 2+176 | 2+176 | 2+176 |
| `02b0e384` | 9+132 | 0+132 | 6+132 | 0+132 | 0+132 |
| `cc37eda7` | 1+86 | 0+86 | 0+86 | 0+86 | 0+86 |
| `9dfe1c91` | 0+25 | 0+25 | 0+25 | 0+25 | 0+25 |
| `8b84f0f0` | 3+77 | 8+77 | 9+77 | 8+77 | 11+77 |

No candidate changes any other event's same-frame count on any trace. Every rise and fall of a total
in `replay-12.md`, `replay-13.md` and `replay-15.md` for these candidates is footsteps.

## What it says about the candidates

- The f3617 loss does not count against `lower`, `first` or `wrap`: on this walk they are under a
  frame from the usual 2, the mix about 3 off and `larger` about 4. Over all of `cc37eda7`, `wrap`
  has 97 of 107 steps within 2 frames and the mix 26 (`replay-15.md`'s method).
- `02b0e384`'s fall from 141 to 132 is 9 footsteps. `replay-12.md` "Why nothing is taken" says why:
  the mix's places happen to cancel the 2 frames on two of its walks. Its steps were not traced one
  by one here.
- It does not adopt `wrap`. `replay-15.md`'s other reserve stands: within 2 frames the mix is better
  than `wrap` on two walks of `8b84f0f0`, and near forward the trace sits nearer the mix than either
  child.

## The scoring method

`replay-10.md`'s pairing is sound here; keep it. A footstep on the trace's frame is not a fit while
the 2 frames are unexplained: it needs a place about 2 frames wrong. A later bar should compare
same-frame totals **without** `FootLeft` and `FootRight`, and judge footsteps only by their offsets
per walk and per foot. That should be fixed before the recording it judges is opened. Changing
`replay-15.md`'s bar now, after its result is known, would be a fit.
