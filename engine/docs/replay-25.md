# The twenty-fifth pass: where a direction blend puts its footsteps

006 M78. Research only: no engine code changes. All nineteen crossed traces may inform it, so
none is held out. No traced variable value is repeated (I152).

## Predictions, written before any test was run

Offsets are engine minus trace, in frames; "walk" runs from its `moveStart` to the next.

The machine was wanted for another job partway through, so no replay could be run. The tests use
a small footstep-only clock (GUESS 25, 34-36) fed with each trace's own frame times, inputs and
`SpeedSampled`, not the engine.

- **T0, the small clock.** It reproduces the published footstep counts of `replay-15.md`
  (`8b84f0f0`, mix and `wrap`, per walk medians) and `replay-13.md` (`cc37eda7`, `9dfe1c91`).
  If walk medians differ by more than 1 frame, nothing below is taken from it.
- **T1, lost matches are chance.** A step the mix has on its frame and `wrap` does not sits in a
  walk and foot where the mix's place is 1 to 3 frames later than `wrap`'s, which is the lateness.
  Refuted if lost steps sit where the two places are under 1 or over 3 frames apart. With every
  step of both rules moved 2 frames later, `wrap` has more steps on the frame than the mix on each
  of `42e6dc52`, `02b0e384`, `cc37eda7`, and on most walks where the two differ.
- **T2, the lateness.** Candidates, on walks whose places are not in question (one direction
  child): (a) playback rate: the offset grows along a walk; predicted no (under 1 frame per 10
  steps). (b) float32 sums or the trigger window's edge: under 0.2 frames. (c) the clock first
  advances on the frame after `moveStart`: removes 1 frame. (d) the blender reads the previous
  frame's `SpeedSampled`: removes under 1 frame, more where the speed rises slowly. (e) a footstep
  goes out a frame after the clock passes it. A cause is found only if one mechanism, with no
  constant taken from the traces, brings the median to 0 by walk at 60 and at 30 fps.
- **T3, one rule near forward.** No one of mix, `wrap`, the mix in clip seconds gets both the
  unarmed and the sword walks near forward within 2 frames after the lateness is taken out.
- **T4, is the direction still moving when places are taken?** (GUESS 36 takes them on the walk's
  first step.) Predicted: the direction is set by the `moveStart` frame and does not move in the
  near-forward walks, so this does not explain them.

### T5, added after T0 and the per-walk run of `wrap`, before this rule was run

Seen so far: under `wrap` nearly every walk reads -2 or -1; the sword walks near forward read 0 to
+3, where the mix reads -1. The stock data marks `FootLeft`/`FootRight` `FLAG_SYNC_POINT`. In the
sword blender the left step is at one place (0.021 to 0.022) in forward and both neighbors, and the
right differs; in the unarmed blender forward differs from its neighbors in **both** feet by about 0.15
of a cycle (not from the backward clips, which differ from it in other ways). *(Reworded
2026-12-23, after the runs; the prediction read: ~~forward differs from every other walk clip in
both feet by about 0.15 of a cycle~~.)*

- **Rule `align`.** Before two children are mixed, the second is turned round the cycle until its
  left step is on the first's; then places are mixed by share as now. "First" is the child listed
  first in the blender. Applied at the direction blend (`align-d`), and also at the speed blend
  under it (`align`).
- Predicted: (1) no walk on any trace is worse than under `wrap` in median by more than 1 frame;
  (2) the sword walks near forward read -3 to 0, like the mix; (3) the unarmed walks near forward
  read -2, like `wrap`; (4) `align` with places taken live (no GUESS 36 hold) does as well as with
  the hold on walks whose speed alone changes, and fails on the walks that turn mid-way.

### T6, added after T5, before it was run: which child gives the aligned cycle its phase

Predicted: the first listed (and equally "the child at 0 or 1, else the lower", which names the
same child in the unarmed blender) keeps every unarmed walk. "Lower on the axis" fails the walks
between forward-left and forward. "Larger share" fails some walk on which the second-listed child
has the larger share. On the sword walks the choice hardly matters (under 1 frame), because the
left steps of forward and its neighbors agree.

# Results

**Recommended rule, not adopted: `align`.** (~~Not yet run in the engine.~~ Run on 2026-12-23,
"Engine results".) At a synchronised
direction blend, turn the second-listed child's cycle until its `FootLeft` lands on the
first-listed child's, then mix the places by share as GUESS 35 does. GUESS 34 (length) and 36
(held place) stay. It was made after looking at all nineteen traces, so it is a fit until a new
recording tests it.

**The rule exactly** (added 2026-12-23 after review; it is what step 1's engine copy does, not a
change). It applies to a parametric synchronised cyclic blender (`flags` bits 1, 16 and 32) whose
blended pair is two looping children. "First" and "second" are their order in the blender's child
list. Each child's timeline is taken with its speed pair already mixed, and its "first `FootLeft`"
is the lowest place in the cycle that any `FootLeft` holds. **Every** event of the second child
turns by the difference, not only the footsteps. If either child has no `FootLeft`, the pair is
mixed as GUESS 35 mixes it. Length and shares are untouched. GUESS 36 holds the turned place.

**It jumps** (added 2026-12-23, from the stock places; the rule is not changed). The first-listed
child sets the phase however small its share, so as `Direction` reaches a child from the side where
that child is second, the steps are still on the other child's phase, and on the child itself they
are on its own. At a 58-frame cycle:

| | just below (frames the steps move) |
|---|---|
| unarmed | forward-right 8.5, backward-right 4, backward 25, backward-left 3, left 26; and just **above** forward-left 8.5 (forward is listed first) |
| sword | right 26, backward-right 5, backward 19, backward-left 3, left 28, forward-left 27 |

No used walk shows it: each is on a child or, by under a millionth, above backward. Nothing in the
stock data argues for it: `indexOfSyncMasterChild` is -1, which names no child, and no field
says list order leads. Nothing there argues against it either, as the data says nothing about
where a blended event sits. That a blend's events should move smoothly with its parameter, as its
length does, is an expectation and not a reading of the data.

## How this was measured

**Not by replaying the engine.** `heavy` was reserved for another job from early in the pass. A
single-process Python clock, not committed, rebuilt only the footsteps: GUESS 25 and 34-36 and 38,
the two direction blends and their speed pairs, triggers and lengths from the animation data, and
each trace's own frame times, `Direction`, `SpeedSampled`, move and weapon events. It has no
states, so no standing turns, sprint, sneak trees, swim or attacks. Steps after a `moveStop` (plus
2 frames) are left out; pairing is `replay-10.md`'s. 913 steps in 160 walks.

**T0 (is the clock good enough).** On `cc37eda7`, `9dfe1c91` and `8b84f0f0` the mix gives the
published walk medians within 1 frame. It loses 14, 9 and 1 on-frame footsteps under `wrap` on
`42e6dc52`, `02b0e384` and `cc37eda7`, the engine's figures exactly. **Failed as worded on two
walks:** `8b84f0f0` 1098 and 1988 under `wrap` differ by 2 and 4 frames in walk median, because the
published walks include 3-4 turn steps and the two feet are split, so the median jumps between
them. Per foot they are within 1 frame. I went on; every engine claim below still needs a replay.

## T1. The lost matches are consistent with chance

The support is two things. Walks on one direction child, where no rule is involved, read -2: a
right place is not on the frame. And with every step moved 2 frames later, `wrap` and `align` have
many more steps on the frame than the mix (below).

25 steps are on the frame under the mix and not under `wrap`. The mix's place is later than
`wrap`'s by 2 frames on 15, by 1 on 7 and by 3 on 2. One (`8b84f0f0` 2647, right foot) is the
other way round, the mix 1 frame earlier: **the prediction does not cover it.** (That `wrap` reads
minus the gap on each is true of any rule, for a step the mix has on the frame, and shows nothing.)
The steps are not independent: 16 of the 25 are from two walks, `02b0e384` 11095 and `42e6dc52`
7148.

| trace, walk from | lost steps | mix later than `wrap` by |
|---|---|---|
| `02b0e384` 9215 | 2 | 1 |
| `02b0e384` 11095 | 7 | 1 to 2 |
| `42e6dc52` 3357, 3588, 6917 | 5 | 1 to 2 |
| `42e6dc52` 7148 | 9 | 1 to 3 |
| `cc37eda7` 3497 | 1 | 2 |
| `8b84f0f0` 2647 | 1 | -1 |

With every step moved 2 frames later (a shift, not a mechanism), on the frame, mix / `wrap` /
`align`: `42e6dc52` 7 / 78 / 69, `02b0e384` 173 / 186 / 190, `cc37eda7` 2 / 66 / 67. Of the walks
where mix and `wrap` differ, `wrap` has more in 41, ties 9, the mix 5 (four of those are sword
walks near forward, one `02b0e384` 10705).

So the same-frame total with footsteps in it rewards a place that is wrong by the lateness.

## T2. The lateness

| candidate | predicted | result |
|---|---|---|
| a. playback rate (drift along a walk) | no | held: median slope 0.05 frames per 10 steps over 55 long walks (-0.8 to 1.9) |
| b. float32 clock | under 0.2 frames | held: no walk median moves |
| c. clock starts the frame after `moveStart` | removes 1 frame | **failed**: removes 0.3. At the first frame's speed the cycle is long |
| d. blender reads the previous frame's `SpeedSampled` | under 1 frame | **failed**: exactly 1 frame on 814 of 876 steps. Every walk starts from rest, so an old speed is a late clock |
| e. footstep goes out a frame after the clock passes it | (no prediction) | 1 frame, by construction |

No single one reaches 0. **d with e** does, and so does a speed two frames old:

| clock, places by `align` | on frame / within 1 / 2 / 4, of 913 |
|---|---|
| as now | 11 / 199 / 745 / 857 |
| d + e | 566 / 823 / 848 / 875 |
| speed two frames old | 581 / 820 / 847 / 875 |

Under d + e the walk medians are 0 on 114 walks and 1 on 21, and all six walks of the 30 fps trace
read 0. **The cause is not identified.** d is a mechanism (an update that reads what a modifier
wrote last frame), with nothing in the stock data read here to fix the order. e has one support:
standing turns, which no speed drives, read -1 and not -2 (`replay-13.md` "Per walk"). That fits
d + e and counts against two frames of speed. It rests on published figures for seven steps.

**Do the lost matches come back? Yes.** On the frame under d + e, mix / `wrap` / `align`:
`02b0e384` 178 / 190 / 195 (mix now 9), `42e6dc52` 7 / 79 / 74 (14), `cc37eda7` 2 / 70 / 71 (1),
`8b84f0f0` 36 / 34 / 38 (1).

**Unrun when this was written, run since (step 3):** d would move every event timed by a speed blend's clock, not only
footsteps. `replay-13.md` found a 2-frame delay of all such events breaks attack events that are
on the frame now. Nothing about d or e is recommended until the engine shows what else moves.

## T3. Sword drawn against unarmed

Both are `flags` 49 blends with `indexOfSyncMasterChild` -1 over speed blends with `flags` 17, -1.

| | unarmed | sword |
|---|---|---|
| blender | `MT_Direction_Blend` (`mt_behavior.xml`; `shout_behavior.xml` has a near copy, without the three `Fast` children at 140) | `H2H_1HM_Direction_Blend` (`1hm_locomotion.xml`) |
| walk clips | `MT_Walk<direction>`, 1.03 to 1.13 s | `1HM_Walk<direction>`, 1.47 to 2.07 s |
| listed first / last | forward / forward-left | forward-right / forward |
| footsteps in the `.hkx` annotations | yes, equal to the animation data's | **none**; only in the XML triggers and animation data |

Place in the cycle of left / right step:

| clip | unarmed | sword |
|---|---|---|
| forward-left | 0.029 / 0.529 | 0.022 / 0.533 |
| forward | 0.176 / 0.676 | 0.021 / 0.617 |
| forward-right | 0.030 / 0.545 | 0.022 / 0.489 |

Unarmed forward is 0.15 of a cycle out of phase with its neighbors in **both** feet: the same gait
started elsewhere. A linear mix of places then puts both steps where neither clip has them in its
gait. The sword's neighbors agree on the left foot and differ on the right, so there the mix is
just the in-between gait. `align` removes the phase difference and keeps the gait mix.

Steps within 2 frames of the expected lateness, near forward (four walks each):

| | mix | mix in clip seconds | `wrap` | `align` |
|---|---|---|---|---|
| `42e6dc52` 918, 1808, 4478, 5368 | 0 / 45 | 0 / 45 | 45 / 45 | 45 / 45 |
| `8b84f0f0` 1098, 1988, 2878, 3768 | 48 / 48 | 48 / 48 | 27 / 48 | 48 / 48 |

Prediction held: none of mix, `wrap` or the mix in seconds does both. Median offset left / right,
as the clock stands:

| walk | steps | mix | `wrap` | `align` |
|---|---|---|---|---|
| `42e6dc52` 918 | 14 | -6 / -6 | -2 / -2 | -2 / -2 |
| `42e6dc52` 1808 | 15 | -6 / -6 | -2 / -2 | -2 / -2 |
| `42e6dc52` 4478 | 8 | -9 / -9 | -2 / -2 | -2 / -2 |
| `42e6dc52` 5368 | 8 | -9 / -9 | -2 / -2 | -2 / -1 |
| `cc37eda7` 2637 | 13 | -6 / -6 | -2 / -2 | -2 / -2 |
| `8b84f0f0` 1098 | 12 | -1 / -1 | -1 / +2 | -1 / -1 |
| `8b84f0f0` 1988 | 12 | -2 / -1 | -2 / +3 | -2 / -1 |
| `8b84f0f0` 2878 | 12 | -2 / -1 | -2 / +1 | -1 / -1 |
| `8b84f0f0` 3768 | 12 | -2 / -1 | -2 / +1 | -2 / -1 |

## T4. The direction is not still moving: held

On the near-forward walks `Direction` is set around `moveStart` and does not move by more than
0.001 until the stop, so GUESS 36's held place is not taken from another direction.

## T5, T6. The `align` rule

All walks, as the clock stands. "In range" is a walk median from -3 to 0.

| places | within 2 / 4, of 913 | walks in range, of 160 |
|---|---|---|
| mix (GUESS 35) | 510 / 615 | 112 |
| `wrap` | 730 / 858 | 145 |
| **`align`, first listed leads** | 745 / 857 | 149 |
| `align` at the speed pair too | 744 / 857 | 149 |
| `align`, lower on the axis leads | 703 / 814 | 143 |
| `align`, larger share leads | 608 / 722 | 130 |
| `align`, last listed leads | 530 / 578 | 97 |
| `align` on the right foot | 652 / 808 | 141 |
| `align`, places taken live | 617 / 775 | 138 |

Walk by walk under d + e, steps within 1: `align` has more than `wrap` on 8 walks, fewer on 6, the
same on 26 of those that differ; more than the mix on 42, fewer on 2, the same on 6.

- (1) no walk worse than `wrap` by more than 1 frame in median: **held**.
- (2), (3) sword near forward like the mix, unarmed like `wrap`: **held**.
- (4) live places do as well where only speed changes: **failed**, 24 steady walks differ. The held
  place is still needed, so the speed pair is not explained by aligning.
- T6: lower-on-the-axis fails six walks between forward-left and forward, larger share fails ten:
  **held**. "The choice hardly matters on sword walks": held for lower and larger, **failed** for
  last listed, which is 4 to 6 frames worse on six sword walks away from forward.
- The left foot, not the right, was chosen after seeing the sword's left places agree.

Walks every rule gets wrong (median outside -3 to 0): `4df1f645` 977, `7313f2cc` 3017 and 3426,
`82423f40` 2707, `91a8322e` 5628, `bac6f175` 627, 928, 2548 and 2848 (sneaking), `c9b20381` 1705,
`f88384db` 3107. The clock has no sprint, swim or sneak states; which of these the engine also
gets wrong was not checked.

## What the stock data says, and what only the traces do

The data says:

- `FootLeft`, `FootRight` and `syncPoint` carry `FLAG_SYNC_POINT`; the direction and speed blends
  are synchronised and name no master child (the three jump direction
  blends name child 0, `replay-12.md`).
- The walk clips loop from `startTime` 0 with no crop; their lengths and step places are as above.
- It has no field for a start phase of a child.

That sync points are aligned is what the flag's name suggests. **Only the traces say:** that the
first-listed child leads (equal here to "forward where it is one of the two, else the lower": the
sword's forward, listed last, shares its left place with both neighbors, so no walk separates
them), that the left step is the point aligned, that places then mix linearly, that the place is
held, and both frames of lateness.

## The bar for the next recording

**Made exact on 2026-12-23, after review and before any new trace was released.** The choices are
from the used traces and the stock data only. The first wording, struck:

~~Fixed now, before it exists:~~
1. ~~A walk's **baseline** is the median offset of the same recording's walks on one direction child.~~
2. ~~`align` passes if **every** walk between two children with 8 or more steps has **each foot's** median within 1 frame of the baseline. It beats `wrap` if, on the walks where their places are 4 or more frames apart, `wrap` fails that and `align` passes.~~
3. ~~Same-frame `out.evt` totals are compared **without** `FootLeft` and `FootRight` and must not fall.~~
~~Why: a footstep on the frame can be two errors cancelling (T1); a walk median hides one foot (T0); steps of a walk are not independent; and a baseline from the same recording does not depend on the lateness being fixed.~~

**The second wording (2026-12-23), struck the same day**, before any new trace was released: it
let a rule that shifts every step pass, never scored a one-child walk, and could adopt on one walk.

1. ~~**Walk.** From a `moveStart` to the next `moveStop` plus 2 frames (to the next `moveStart` where there is none). Its steps are the trace's `FootLeft` and `FootRight` in that window; "8 or more steps" counts those. Offsets are engine minus trace, in recorded frame numbers.~~
2. ~~**Children.** From `Direction` on the frame of the walk's first step. A walk is *between two children* when both shares are at least 0.01; otherwise it is a *one-child* walk.~~
3. ~~**Left out, from the baseline and the test alike,** and listed from the inputs before any scoring: a walk with an input event naming an attack, bash, block, sprint, sneak or swim inside it, or a weapon drawn or sheathed inside it; one that starts while blocking, swimming or sneaking, or within 2 s after an attack or bash input; and one that turns: `Direction` more than 0.01 round the axis from its value at the first step, before the `moveStop` frame.~~
4. ~~**Pairing**, as `replay-10.md`: each trace step, in frame order, takes the nearest engine step of the same name within 20 frames that none has taken (the earlier of two equally near). A walk **fails** if either foot has more than one trace step left unpaired, or more than one engine step in the window that no trace step took.~~
5. ~~**Median:** the middle value, the upper of the two on an even count (`replay-10.md`).~~
6. ~~**Baseline:** one per recording and frame rate: the median over all paired steps, both feet, of the one-child walks that are not left out, pooled, at least 8 steps. Without it, that recording's walks at that rate are not scored. Each engine has its own.~~
7. ~~**Pass:** every scored walk between two children with 8 or more steps has each foot's median within 1 frame of the baseline. No such walk: not decided.~~
8. ~~**Events and variables:** on every trace replayed, plain and full, `align` against the unchanged engine: the same-frame `out.evt` total without the names `FootLeft` and `FootRight` (scuffs and sprint steps count) must not fall, and nor must the count of variables that match.~~
9. ~~**Slow frames** (`dt` over 1.5 times the walk's median): the walk is kept, and their number is reported.~~
10. ~~**Adopt `align`** only if 7 passes and 8 holds.~~
11. ~~**Beats `wrap`**, reported beside that: take the scored walks where, on either foot, the median distance between the `align` engine's step and the `wrap` engine's for the same trace step is 3 frames or more. `align` beats `wrap` if on every one of them `wrap` fails 7's test and `align` passes it. With no such walk: not decided.~~
~~For the recording below, this means a straight walk of at least 8 steps at the 30 fps cap too, beside row 5's.~~

**The bar** (third wording, 2026-12-23; the scope, rejected inputs and "weapon drawn" were settled in
a last review the same day, still before any release).

**Scope.** 7 and 11 are judged only on the recordings released for this test after this wording was
fixed. All of them are listed by hash before any is opened, and they are scored together, none left
out. 8 is judged on those and on the nineteen used traces. The used traces are scored under 7 only as
an illustration. If the result is "not decided", later recordings are added to the same set under the
same bar; a failure stands.

1. **Walk.** From a `moveStart` to the earliest of: 2 frames after the next `moveStop`, the frame
   before the next `moveStart`, the end of the trace. Its steps are the trace's `FootLeft` and
   `FootRight` in that window; "8 or more steps" counts those, paired or not. Offsets are engine
   minus trace, in recorded frame numbers. Inputs count whether or not the graph accepted them
   (`ok`), here and in 3 and 7.
2. **Children.** From `Direction` on the frame of the walk's first step. *Between two children*:
   both shares at least 0.01. Otherwise *one-child*.
3. **Left out** of everything but 8, and listed before any scoring. Names are matched as parts of
   input event names, ignoring case; times are sums of `dt`. A walk is left out if:
   - an input naming attack, bash, block, sprint, sneak, swim, jump, fall, land or stagger, or a
     `WeapEquip` or `Unequip`, is in its window;
   - it starts while blocking, sprinting, sneaking or swimming (the last such start input has no
     stop input after it);
   - it starts 2 s or less after any attack or bash input, releases included, or 2.5 s or less
     after a `WeapEquip` or `Unequip`;
   - on any frame from its `moveStart` up to, not including, its `moveStop`, `Direction` is more
     than 0.01 round the axis from its value at the first step.
4. **Pairing** is over the whole trace, as `replay-10.md`: each trace step, in frame order, takes
   the nearest engine step of the same name within 20 frames that none has taken (the earlier of
   two equally near). A walk **fails** if, for either foot taken alone, more than one of its trace
   steps is unpaired, or more than one engine step in its window was taken by no trace step of the
   whole trace.
5. **Median:** the middle value, the upper of the two on an even count. A foot with no paired step
   has none: under 7(a) it fails; under 7(b) it fails if the unchanged engine has one, and is
   otherwise not compared.
6. **Baseline:** one per recording and frame rate, from the unchanged engine, and used for every
   engine: the median over all paired steps, both feet, of the one-child walks not left out,
   pooled, at least 8 steps. A walk's rate is 30 or 60 fps, whichever is nearer its median `dt`.
   Without a baseline, that recording's walks at that rate are not scored, and are listed.
7. **Pass.** Both must hold:
   - (a) every scored walk between two children with 8 or more steps does not fail 4, and has each
     foot's median within 1 frame of the baseline;
   - (b) on every one-child walk not left out, in a recording and rate with a baseline, each foot's
     median is at most 1 frame farther from the baseline than the unchanged engine's, and the walk
     does not fail 4 unless the unchanged engine's does.

   If (a) or (b) fails on any walk, `align` fails. Otherwise it is **not decided** unless the walks
   scored under (a) include one with a weapon drawn, one without, and one the unchanged engine
   fails. Where a walk fails (a) and a one-child walk on either of its children is off on the same
   foot in the unchanged engine, that is reported; the failure stands. *Weapon drawn*: the last
   input before the walk's `moveStart` whose whole name is `WeapEquip` or `Unequip`, ignoring case, is
   a `WeapEquip`. Where there is none before it, the weapon is drawn only if the recording's first such
   input is an `Unequip`, or if the list made under Scope says the recording began with it drawn.
8. **Events and variables:** on each trace and in each mode, plain and full, `align` against the
   unchanged engine, leaving out only the names `FootLeft` and `FootRight`: same-frame `out.evt`
   must not fall, engine events with no same-frame match must not rise, matching variables must not
   fall, and wrong ones must not rise.
9. **Slow frames** (`dt` over 1.5 times the walk's median): the walk is kept, and their number is
   reported.
10. **Adopt `align`** only if 7 passes and 8 holds.
11. **Beats `wrap`**, reported beside that: take the walks scored under 7(a) where, on either foot,
    the median of the absolute distance between the `align` and `wrap` engines' steps, over trace
    steps paired in both, is 3 frames or more. `align` beats `wrap` if on every one of them `wrap`
    fails 7(a) and `align` passes it. With no such walk: not decided.

For the recording below, this means a straight walk of at least 8 steps at the 30 fps cap too,
beside row 5's.

### The exact bar on the used traces

An illustration only: `align` was made from these. Read from step 1's medians and the traces'
inputs; no new run. (~~The illustration under the second wording~~ gave the same nine walks and
counts.)

- **Baselines** (unchanged engine, pooled over steps by the reviewer), -2: `02b0e384` (212 steps),
  `58f6fdb4` (36), `91a8322e` (9), `9dfe1c91` (19, 30 fps), `c9b20381` (42), `d5a5cf50` (12); -3:
  `f88384db` (15), which has no scored two-child walk. None:
  `42e6dc52`, `8b84f0f0`, `cc37eda7`, `7313f2cc`, `9e334864`, `d4028199` (under 8 steps), and the
  recordings with no one-child walk left in.
- **7(a), 9 walks:** `02b0e384` 8825, 9215, 10705, 11095; `91a8322e` 918, 2168, 3358, 6308;
  `9dfe1c91` 845. The other 20 two-child walks with 8 or more steps are in recordings without a
  baseline.

| 7(a) | passing | failing |
|---|---|---|
| mix | 3 | `02b0e384` 8825, 11095; `91a8322e` 2168, 3358, 6308; `9dfe1c91` 845 |
| `wrap` | 8 | `91a8322e` 6308 |
| `align` | 8 | `91a8322e` 6308 |

- **7(b), 64 one-child walks** in the seven recordings with a baseline: no walk's `align` median
  differs from the unchanged engine's on either foot.
- **`align` fails**, on 6308 (left foot -5). Reported under 7: its left child's own walks are off
  on the same foot in the unchanged engine (below).
- **Beats `wrap`: not decided.** No scored walk has the two engines' medians 3 or more apart.
- 8: nothing falls or rises in the names and variables compared. `91a8322e` 3358 has 6 slow frames.

**`91a8322e` 6308 may be its left child's doing, not the rule's.** The left child is listed first,
so under `align` 6308's left steps sit at that child's own left place. Walks on that child alone
read -5 (5447, engine median of its two left steps; the small clock's range on that walk reaches
-6), -7 (4423, same recording) and -5 (`58f6fdb4` 2302), under every engine. So the left child's
left step, or whatever differs about these walks, is 3 to 5 frames off with no rule involved.
Two other sword walks on that child, `d5a5cf50` 1527 and `f88384db` 1527, read -3; they started 17
frames after a stop, the three above from rest.
6308's right foot reads -3, within 1. This rests on a handful of steps and is a possibility, not a
finding.

**Needs a run** (the step dumps were deleted): 4's test for unpaired and extra steps, in 7(a) and 7(b); 11's distance between the
two engines' steps; 8 for the four `FootScuff` and `FootSprint` names.

## The recording

Male, third person, flat open ground, each walk 8 s or more, straight from rest, direction held.

| # | walk | what it decides |
|---|---|---|
| 1 | sword drawn, directions about 0.09 and 0.91 | `align` from `wrap`: the right foot, about 7 frames apart at 0.09 and 4 at 0.91 |
| 2 | sword drawn, about 0.03 and 0.97 | that the right foot moves with the share (about 2 frames), not one child's |
| 3 | sword drawn, straight forward and straight forward-right | the baseline |
| 4 | unarmed, about 0.09 and 0.91 | `align` again on the phase-shifted pair |
| 5 | walk 1 at a 30 fps cap | that both frames of lateness stay frames |
| 6 | three standing turns each way, and weapon drawn and sheathed while standing | whether clip events that no speed drives are 1 frame late (d + e against two frames of speed) |
| 7 | unarmed, a little below a child: about 0.12 (below forward-right) and 0.49 (below backward); sword, about 0.24 (below right) and 0.49 (below backward); with a walk on that child beside each | the jump: whether the steps stay on the first-listed child's phase with its share small. A hand may not hold these |

## Not run

*As of the first part of this page, before the engine runs of 2026-12-23:* No engine replay. Nothing here says what `align`, d or e do to any event but footsteps, to
variables, or on the walks the small clock does not model.

# Engine results

~~The bar and the `align` rule above are unchanged.~~ (2026-12-23: the bar has been made exact
twice since, above; the `align` rule is unchanged.) Everything from here on is the engine itself, on
copies of it (`engine/src` in the repository is not changed), all nineteen traces, plain and full.

## Predictions, written before the runs

- **E1.** Under `wrap` and under `align`, no trace's non-footstep `out.evt` same-frame count or
  variable count differs from the unchanged engine's, plain or full. Plain runs do not differ at all.
- **E2.** Under `align` the engine's footsteps are the small clock's: per walk and foot the median
  offsets differ by at most 1 frame, except in walks the clock has no states for.
- **E3.** The walks every rule gets wrong on the clock are partly right on the engine where they
  are at a sprint or a sneak; the others stay wrong.

## Step 1. `align` in the engine

Unchanged, `wrap` and `align` copies of the engine, through `replay-all.ts`, the nineteen traces
named by prefix. `align` is the rule as written: at a `flags` bit 32 blend of two looping children,
the second-listed one is turned until its first `FootLeft` lands on the first-listed one's. The
only type errors on the copies (and on the d/e copy) are in the dump hook added to `replay.ts`;
`graph.ts` had none.

**Events and variables: no fall.** The counts (trace, engine, same frame) of every event whose name
does not begin `Foot`
and every variable's are the unchanged engine's, on each of the 19 traces, plain and full, under
both rules. Full totals: events same 2266 of 2306 (engine 2278), variables 4787 ok / 635 wrong.
Plain runs do not differ at all.

**Footsteps**, offsets paired to the small clock's walks (913 steps, 160 walks):

| engine | on frame / within 1 / 2 / 4 | walks with median -3 to 0 | same-frame, all 1056 `Foot*` events (steps, scuffs, sprint steps) |
|---|---|---|---|
| unchanged (mix) | 52 / 196 / 548 / 648 | 118 | 135 |
| `wrap` | 39 / 211 / 768 / 891 | 151 | 122 |
| `align` | 38 / 238 / 783 / 890 | 155 | 121 |

Walks between two direction children with 8 or more steps, median left / right foot:

| walk from | steps | mix | `wrap` | `align` |
|---|---|---|---|---|
| `02b0e384` 8825 | 9 | -6 / -6 | -2 / -2 | -2 / -2 |
| `02b0e384` 9215 | 9 | -1 / -1 | -3 / -2 | -3 / -2 |
| `02b0e384` 10705 | 9 | -2 / -2 | -2 / -1 | -2 / -2 |
| `02b0e384` 11095 | 9 | 0 / 0 | -2 / -1 | -2 / -1 |
| `42e6dc52` 918 | 14 | -6 / -6 | -2 / -2 | -2 / -2 |
| `42e6dc52` 1808 | 15 | -6 / -6 | -2 / -2 | -2 / -2 |
| `42e6dc52` 2698 | 15 | +11 / +12 | -2 / -2 | -2 / -1 |
| `42e6dc52` 3588 | 15 | -2 / -1 | -3 / -2 | -3 / -2 |
| `42e6dc52` 4478 | 8 | -9 / -9 | -2 / -2 | -2 / -2 |
| `42e6dc52` 5368 | 8 | -9 / -9 | -2 / -2 | -2 / -1 |
| `42e6dc52` 6258 | 10 | +19 / +20 | -2 / -3 | -2 / -1 |
| `42e6dc52` 7148 | 10 | 0 / 0 | -2 / -2 | -2 / -2 |
| `8b84f0f0` 1098 sword | 12 | -1 / -1 | -1 / +2 | -1 / -1 |
| `8b84f0f0` 1988 sword | 12 | -2 / -1 | -2 / +3 | -2 / -1 |
| `8b84f0f0` 2878 sword | 12 | -2 / -1 | -2 / +1 | -1 / -1 |
| `8b84f0f0` 3768 sword | 12 | -2 / -1 | -2 / +1 | -2 / -1 |
| `8b84f0f0` 4658 sword | 11 | -14 / -13 | -2 / -1 | -2 / 0 |
| `8b84f0f0` 5548 sword | 12 | -3 / -1 | -1 / 0 | -1 / +1 |
| `91a8322e` 918 | 13 | -2 / -2 | -2 / -2 | -2 / -2 |
| `91a8322e` 2168 sword | 12 | -6 / -4 | -3 / -1 | -3 / -2 |
| `91a8322e` 3358 | 14 | +12 / +12 | -2 / -2 | -2 / -2 |
| `91a8322e` 4618 sword | 14 | +13 / +13 | -2 / -2 | -2 / -1 |
| `91a8322e` 6308 sword | 14 | -18 / -16 | -5 / -2 | -5 / -3 |
| `9dfe1c91` 845 | 14 | -5 / -5 | -2 / -2 | -2 / -2 |
| `cc37eda7` 917 | 14 | -8 / -8 | -2 / -2 | -2 / -2 |
| `cc37eda7` 1777 | 14 | -3 / -4 | -2 / -2 | -2 / -2 |
| `cc37eda7` 2637 | 13 | -6 / -6 | -2 / -2 | -2 / -2 |
| `cc37eda7` 3497 | 14 | +1 / +1 | -2 / -1 | -2 / -1 |
| `cc37eda7` 4537 sword | 12 | +7 / +7 | -2 / -3 | -2 / -2 |
| `cc37eda7` 5397 sword | 13 | +18 / +19 | -2 / -2 | -2 / -1 |

**The bar in its first wording (struck above), applied to the used traces** (an illustration: it is fixed for the next recording, and
`align` was made from these). Baseline -2 in every recording. Walks between two children with 8 or
more steps that have both feet within 1 of it: mix 14 of 35, `wrap` 29, `align` 32. `align` misses
on `8b84f0f0` 4658 (-2 / 0) and 5548 (-1 / +1), sword walks around backward, and `91a8322e` 6308
(-5 / -3); `wrap` also misses the last two. **So `align` as it stands does not pass its own bar on
every walk seen.** *Corrected 2026-12-23:* ~~the two near-forward sword walks with places 7 frames apart~~. From the
stock places, the `align` and `wrap` places are about 3 frames apart on `8b84f0f0` 1098, 4.5 on
1988, 1.5 on 2878 and 2 on 3768 (7 frames was the figure for a walk at about 0.09, which none is).
1098 and 1988 are the walks the "beats `wrap`" clause covers; on both `align` reads within 1 of -2
and `wrap` does not.

## Step 2. The engine against the small clock

Per walk and foot the engine and the clock agree within 1 frame on 144 of 160 walks, under each of
the three rules. The other 16 are the same walks each time, all with states the clock lacks. A copy
that tags footsteps raised by a single clip's own triggers shows the source:

| walk | what happens in it | engine, frames off |
|---|---|---|
| `c9b20381` 1705, `82423f40` 2707, `d5a5cf50` 3107, `f88384db` 3107 | sprint | sprint steps 0, all 18 from the clip's own clock |
| `7313f2cc` 3017, 3426, 3865, 4349 | attacks while walking | -2 before, 0 to +1 after |
| `91a8322e` 5628, `9fd281bb` 1167 | block while walking | -2 before, 0 to +1 after |
| `bac6f175` 627, 928, 2548, 2848 | sneaking (2548 after a swim) | -2 to 0, and +3 on the right foot of 627 |
| `4df1f645` 977 | power attack mid-walk | -1, then +6 |
| `07910b98` 2707 | power attack mid-walk | -2, then -11 on two steps, one unpaired |

Of the walks every rule got wrong on the clock, the engine is far off only on `07910b98` 2707 and
`4df1f645` 977 (and 3 frames on one foot of `bac6f175` 627). The rest were the clock's limits.

**New, on the lateness:** the sprint's footsteps, raised from a clip's own clock, are on the frame.
Footsteps from the blend's clock read about -2, except the ones after an attack or a block in the
same walk, which read 0 to +1. So the 2 frames are not a property of every footstep, and what sets
them is still open.

- E1 (no fall in events or variables): **held**.
- E2 (engine matches clock where the clock has states): **held**.
- E3 (sprint and sneak partly right, the others stay wrong): **failed**, most of the others are
  right too.

## Step 3. d and e in the engine (findings only)

On the `align` copy. **d**: a blender bound to `SpeedSampled` takes the value the step started with.
**e**: everything the clip and blend clocks raise goes out, and is fed back, on the next step.
**e (blend only)**: the same for what the synchronised blends raise, leaving single clips alone.

| clock | footsteps on frame / within 1 / 2 / 4, of 913 | non-footstep events same frame, full (2306) | variables ok / wrong, full | plain events same |
|---|---|---|---|---|
| `align` | 38 / 238 / 783 / 890 | 2266 | 4787 / 635 | 740 |
| + d | 168 / 759 / 875 / 897 | 2267 | 4787 / 635 | 740 |
| + e | 186 / 766 / 873 / 898 | 1137 | 4533 / 1145 | 687 |
| + d + e | 569 / 847 / 875 / 898 | 1136 | 4533 / 1145 | 687 |
| + e (blend only) | 205 / 766 / 873 / 898 | 1798 | 4739 / 743 | 740 |
| + d + e (blend only) | 587 / 848 / 875 / 898 | 1797 | 4739 / 743 | 740 |

**What d moves besides footsteps:** one instance, `SoundPlay.FSTSwimSwim` (full), which gains a
same-frame match. No variable and no other event.

**What e moves** (full; instances moved, then same-frame before → after):

- With clip clocks included: nearly every timed event. `attackStop` 112 (130 → 18), `preHitFrame`
  101 (101 → 0), `HitFrame` 75 (75 → 0), `HeadTrackingOn` 66, `tailCombatState` 64,
  `weaponSwing` 59 (59 → 0), and some forty more names, down to `PickNewIdle`. Variables lose 254.
- Blend only: `preHitFrame` 73 (101 → 28), `attackStop` 50 (130 → 80), `CastOKStart` 48 (50 → 2),
  `HitFrame` 48 (75 → 27), `weaponSwing` 37 (59 → 22), `CastOKStop` 36 (73 → 37),
  `AttackWinStart` 36 (64 → 28), `HeadTrackingOn` 25, `tailCombatState` 25, `AttackWinStartLeft`
  22 (22 → 0), `tailCombatIdle` 20, `AttackWinEnd` 18, `AttackWinEndLeft` 14, `weaponLeftSwing`
  11, `SoundPlay.FSTSwimSwim` 6, `tailCombatLocomotion` 5. Variables lose 48.

**Findings.** e is refuted for all clocks, and for all synchronised blends: events that share
those clocks are on the frame now and would leave it. A delay on **looping** synchronised blends
only was not tried, so it is untested. A delay for footsteps alone would be a rule picked by name.
d moves footsteps from mostly -2 to mostly -1, and one other instance in the traces separates it:
`SoundPlay.FSTSwimSwim` gains a same-frame match. Nothing in the stock data read here says a
blender reads the previous step's speed, and one instance is little to go on. The other frame stays
unexplained. Neither is recommended for the engine.

## Is `align` ready for the engine?

**Not yet.** (The count of misses below is under the first wording of the bar; under the exact one,
only 6308 is a scored miss.) Against it: it was made from these traces, and on three used walks it misses the bar it
set itself (step 1). For it: no non-footstep event or variable changes, 155 of 160 walks read -3 to 0
against the unchanged engine's 118, and it does what `wrap` does without `wrap`'s failure on sword
walks near forward. Same-frame footsteps fall from 135 to 121, the lost chance matches of T1. The
recording above decides it; its sword walks should include directions around backward and between
left and forward-left, where the three misses are.
