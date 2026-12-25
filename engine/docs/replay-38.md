# Replay 38: the fourth held-out test (measures written before any recording)

**Short answer** (details in "The held-out run"): on four unseen recordings, full mode, **748 of 948**
non-footstep events are on the frame and **619 of 674** footsteps within 4. A new failure: an attack
started just after another has ended loses its hit. **GUESS 67 stands, limited.** At drawn 1-2, 4-5 and 6-7, 0 of 7 walks pass.

006 M78. A prediction test of the engine with GUESS 1-72 and 74, aimed at what no unseen recording
has tested. **The measures, the scripts and the expectations below were written and committed before
any held-out recording was released.** The engine is not changed by this test, whatever it shows. When the measures were committed (`0212689` of the export), no replay of a trace had been run for this page.

## Running it

From `projects/skyrim`, each as a `heavy --light` job, `<dir>` a new or empty absolute folder outside
the repository:

```sh
sh tools/slice/heldout4-run.sh <dir> fitted          # the 25 used traces
sh tools/slice/heldout4-run.sh <dir2> <id>,<id>,...  # the released recordings, pooled and alone
```

- It checks that `engine/`, `model/` and `tools/` are as committed, checks the ids, prints each file's
  full name before any is opened, scores the traces (3 at a time, one having peaked at 3.6 GB in a
  review, under `replay-all.ts`'s lock) and writes `<dir>/report.txt`, whole or not at all, only once
  every trace is scored or has failed. A folder belongs to one commit, list and trace folder.
- **A turn the lane cuts off is run again with the same command**, at the same commit: scored traces
  are kept, and a half-scored one goes on from its cached replays. So commit nothing between turns. A
  trace that runs out of memory (exit 134) is not marked failed; the script says so. One that runs out
  twice is marked failed by hand (`: > <dir>/json/<id>.failed`), and this page says so when it
  happens.
- Expected to need one turn, two at most (a review's estimate: 5 minutes at 4 processes). A cut turn
  leaves a `heldout-*` folder in the temporary directory.
- **Committed raw before being read:** `report.txt` with `names.txt` above it, as
  `replay-38-fitted.txt` and `replay-38-raw.txt`. First scan it: the script prints the number of
  lines holding a decimal outside the `SpeedDamped` lines, which must be 0. The per-trace JSON, caches
  and logs stay outside the repository (a failure's message can quote a traced value).
- **No traced value in the output (I152):** a test plants a decimal, an integer and a boolean in a
  made-up trace's `out.var` and `SpeedDamped`, and requires the report not to depend on them.
  `SpeedDamped`'s largest difference prints as "over 0.0001" above that size; a one-child walk is "on a
  child", its number being the traced `Direction`.

## Changes from `replay-27.md`

Modes, measures 1-8 and 10-13 and their verdicts are `replay-27.md`'s, unchanged but for:

| change | reason |
|---|---|
| "fitted" is the 25 used traces | the six of `replay-27.md` have informed GUESS 66-74 |
| `bar.ts` is not run; measure 14 takes its place for walks | `align` is in the engine (GUESS 67), so `align.patch` and `wrap.patch` **no longer apply**; its alternatives are built the other way round |
| measure 9 gains the alternatives of GUESS 66-72 and 74 | they are new |
| in measure 9, for GUESS 67's two alternatives only, a trace is better or worse by errors **or** by trace footsteps with an engine step within 4 (printed for every alternative) | errors leave footsteps out, so GUESS 67 could not be judged |
| "63 before the next step's inputs" is patched at another line | its old anchor matches twice since GUESS 70 |
| hold kind "power attack inside" | the case `replay-27.md` found the engine wrong on (1 of 3) |
| the engine's meetings of each newer rule's case are counted, and an alternative that changes no output then reads "met, not shown (n)"; 67 and 68 have no count | a rule can act with no output to show it |
| under each alternative, the names whose errors changed are printed per trace, with the first frame their outputs differ; a walk failed by unpaired or extra steps says how many on each foot | a pass that comes from something unrelated shows |
| a headline line: non-footstep events on the frame; trace footsteps within 4 | fixed here, as before |
| a trace with no output is named and the report marked INCOMPLETE | a failed replay must not drop out silently |
| replays with inputs left out are cached | so that a run survives the lane's 10 minutes |

### The headline

Per trace and pooled, in bare, plain and full: **non-footstep `out.evt` on the trace's frame**, and
**trace footsteps with an engine step within 4 frames**. Full mode is the one quoted. "Non-footstep" leaves out `FootLeft` and `FootRight` only, as
`replay-27.md`'s; `replay-all.ts` leaves out every `Foot*` name, so its totals are smaller.

## 9. The rules against their alternatives

Each alternative is a text patch of a temporary copy (`heldout.ts`, `VARIANTS`); a test checks that
every patch still matches once, and on the engine's hand-made tests each patch of GUESS 66-74 fails
the tests of its own rule. GUESS 53-64 keep `replay-27.md`'s, and 65 its five.

| rule | the case that tests it | alternative(s) | counted |
|---|---|---|---|
| 66: a state entering itself restarts | a state's own or flagged transition into itself with a `BLEND` or `RESET` effect (a left-hand combo held into itself) | off | restarts |
| 67: `align` | a walk between two direction children | off (GUESS 35's mix); `wrap` | measure 14 |
| 68: trigger times as `k / 30` | a trigger at 1/30 s or another printed `k / 30` (weapon sheathe, sprint start) | the printed time | outputs only |
| 69: `BSModifyOnceModifier` | the standing jump's landing (`SetBlendJump_Standing`); furniture (`SetSneakFalse`) | does nothing | first steps |
| 70: what a raised event enters counts from the next step | an input whose notifies fire a further transition (a landing) | counts at once | late entries |
| 71: no unflagged wildcard into its own state | a jump, fall or swim input repeated in that state; a raised `IdleStop` | off (with GUESS 66's flag test back); recorded inputs only | transitions passed over |
| 72: from a nested state only | a `blockStart` in an attack; a bow or crossbow release; getting up from bleeding out | off | transitions refused |
| 74: a payload repeat between state notifies | two states raising one payload event (a sprint start while walking; anim objects) | no repeat; every payload repeat | repeats |

**Verdicts, per alternative**, over the traces whose output it changes: **pass** it is worse on some
and better on none; **fail** the reverse; **mixed** both; **tie** neither; **not exercised** no
output changes. A rule with two alternatives is "better than its alternatives" if one passes and none
fails or is mixed. A case the engine met with no output change is reported as **met, not shown**.
`wrap` moves single-play blends such as attacks too, so its verdict here is not only about walks.

## 10 and 11. GUESS 65 and 62-64

As `replay-27.md`. Not reached there, and watched for: a second combo inside a blend, a blend cut
short, a weapon/magic switch, a held input forgotten or discarded, a lone initiate flag. "Power attack inside" was right in 1 case of 3 there, which reads "mixed".

## 14. Walks by cell (GUESS 67)

Full mode. A walk, its pairing, medians and passing are `replay-25.md`'s bar, clauses 1-6 and 7(a),
with these differences:

- **Cell** = stance (walk, sneak, swim) × weapon (drawn, not drawn, unknown where the trace has no
  equip input) × direction × 30 or 60 fps. Direction is each pair of neighbouring children apart
  ("between 0-1", ... "between 7-0"), or "on a child". Sneaking and swimming are part of the cell, not
  reasons to leave a walk out, since no unseen recording has shown them; the state is read from
  accepted `Sneak*`/`Swim*` inputs, and a recording whose first one is a stop began in that state.
  **Swimming cannot test GUESS 67:** no clip in `SwimDirectionalBlend` has a `FootLeft`.
- **Baseline** per trace, stance and rate, from the engine's own one-child walks (8 steps or more).
- **Left out** as clause 3, refused `block` and `sprint` starts included, and listed with the reason.
  A walk between children with no baseline or under 8 steps reads "NOT SCORED", not "FAIL".
- **Three engines:** as it is; without GUESS 67; with `wrap` in its place. Two engines time a walk
  differently if a step's offset, or the frames of engine steps no trace step took, differ. A walk is
  **decided** between two engines if one passes it and the other does not: **won** by the engine,
  **lost** to the alternative. Per cell: pass (won, none lost), fail (lost, none won), mixed, tie, not
  exercised. Every cell is printed with its walks, each lost walk on a `LOST:` line.
- One-child walks: GUESS 67 should change none; any it changes is named.

### When GUESS 67 is limited or withdrawn

On the pooled held-out recordings only, against the engine without it, over decided walks. Each step
works on what the one before left:

1. **Exclude** each cell with 2 or more walks lost and more lost than won.
2. Then each direction alone, by the same test.
3. Then all directions not beside forward taken together, by the same test.
4. On what is left: **withdraw** if something was excluded and no won walk is left, or if 2 or more are
   lost and more lost than won; else **not decided** with under 4 decided walks, or no more won than
   lost; else it **stands**.

Any of the three verdicts names what was excluded beside it ("limited"). So few walks can withdraw
it: 2 lost in one cell, with nothing else decided, do. Stance, weapon and rate are
reported, and never limit. Printed too: the cells where the engine passes under half of the walks it
times differently (**not confirmed there**), and **`wrap` does better** if 4 or more walks are decided
between it and the engine and `wrap` wins more of them, in which case `align` should give way to it.
Carrying out a limit or withdrawal is a later change.

### Clause 7's open reading

"One the unchanged engine fails" means **fails 7(a)'s test** (clause 4, or a median more than 1 from
the baseline), the reading `replay-27.md`'s script took: `align` is about where steps fall, which the
medians measure and clause 4 (unpaired steps) does not. It is settled after that outcome was known,
so it adds nothing to the case for GUESS 67. **Read the other way, clause 7 was not decided and
`align` would not have been adopted.** Measure 14 does not depend on it.

## Choices fixed now

- **Unusable walks:** left out or unscored as above, each listed. **Episodes:** as measure 12; one with
  no stop input runs to the end.
- **A trace that fails to replay** is not retried or repaired: it is named, every figure says it is
  over the others, an adverse verdict stands and a favourable one is provisional.
- **Small counts:** every verdict is printed with its count. A pass on one trace or walk confirms only
  that case. A fail or mixed on any count is reported to @skyrim.
- **Nothing is tuned after looking.** Failures are sorted by `replay-27.md`'s causes, after the raw
  output is committed.
- **Bad input ids** (spaced, repeated, a used trace) are refused.

## What is expected

On the 25 used traces, from their adoption runs (not re-measured together by these scripts):

| measure | expected, full mode |
|---|---|
| non-footstep events on the frame | 4101 of 4153 (engine 4113); plain 1069 of 4153 (engine 1134) (`replay-37.md`'s final reports, counted as here) |
| variables ok / wrong | 8210 / 1016, mostly `SpeedDamped`'s last bits |
| footsteps within 4 | about 1610 of 1670 (`replay-29.md`, before GUESS 68-74) |
| 66 off | pass, 1 trace (`c235c28d`) |
| 67 off; `wrap` | pass on footsteps, several traces; `wrap` pass or mixed |
| 68 off | pass: `BeginWeaponSheathe`, `FootSprintLeft` |
| 69 off; 70 off | pass, 1 trace each (`87c29735`) |
| 71 off | pass, 2 traces, 6 `InterruptCast`; recorded inputs only: met, not shown (it counts the raised events passed over; `replay-34.md` had 205 raised `IdleStop` in full mode) |
| 72 off | pass, 1 trace (`9c127790`), the input it was fitted to |
| 74 off; every repeat | pass, 2 traces; not exercised |
| GUESS 53-65 | as `replay-27.md`'s fitted table for its 19, and with the other six: 53 and 55 do worse than an alternative on a few events; "54 unraised count resumes" is exercised, the rule better; "left by another blend" is mixed |
| measure 14 | walks beside forward won, none lost; other cells: not known |

On the released recordings (guesses, from how the last test fell: 96.9% of non-footstep events on the
frame against 98.2% fitted, and 95 of 99 action inputs):

| measure | expected |
|---|---|
| non-footstep events on the frame | 95% or more |
| footsteps within 4 | 85% or more for walks forward and beside it, standing; lower or unknown for other directions, sneaking, swimming and 30 fps |
| accepted action inputs reproduced | 95% or more |
| `IdleOffsetStop`, walk timers | nearly all pass; 53 or 55 may again lose to an alternative on a few events |
| GUESS 65 | single holds pass; power attack inside mixed, as before (1 of 3 right) |
| 66, 72, 74 | not exercised unless a recording holds their case |
| 68 | pass wherever a weapon is sheathed or a sprint starts |
| 69, 70 | the least sure: one landing made them |
| 71 | pass where a jump or swim input repeats; nothing shows for raised `IdleStop` |
| 67 | stands beside forward; no expectation elsewhere |

## Not measured

- GUESS 67's jump in phase when a restarted state takes new places: it would show only as a failed
  walk.
- Whether the game treats raised events as inputs under GUESS 71, where no output differs.
- Referenced behaviors under GUESS 72, and repeats from clips (merged; nothing records them).

## Tests and hashes

`node --test tools/slice/heldout.test.ts` (11 tests, made-up input): bad ids, episodes, the probe,
every patch matching once, walks' cells, the baseline and pass test with extra steps, cell verdicts,
the GUESS 67 decision on the review's cases, `wrap`, a missing trace, and no traced value in the
output. Before the review's changes `heldout.ts` was run end to end on a made-up trace on the real
graph, and a killed scoring run resumed to an identical result.

SHA-256, in `tools/slice/`:

```
02649258a31b63d71b8d5a5d12c84b4692b680ac44a8e75403580754fe002f71  heldout.ts
43e212e08f09cfc47ec7bb7ba5d7bb72914f24781ab38f5c41b98f7f1ac729c9  heldout4-run.sh
cb72a340135d7d41ad3f9aa356291771e3aab3ce8b38ec31732460e71173df08  heldout.test.ts
```

## The fitted run

`heldout4-run.sh <dir> fitted` at `a4f2579`, 2026-12-24, one `heavy --light` turn: scoring and report
451 s, 1211 s with the wait. 25 of 25 traces, none failed. `replay-38-fitted.txt` is `names.txt` and
`report.txt`, committed before it was read. The script's decimal count is 0; a further scan found no
variable followed by a bare integer, and its five hits are `SpeedDamped`'s largest difference lines
and the words "condition false". **All 25 are used traces: these are fitted figures, not a test.**

### Headline

| mode | non-footstep events on the frame (engine) | footsteps within 4 |
|---|---|---|
| bare | 1069 of 4153 (1134) | 139 of 1670 |
| plain | 1069 of 4153 (1134) | 151 of 1670 |
| full | 4101 of 4153 (4113) | 1610 of 1670 |

Full: variables 8210 / 1016 ok / wrong (6652 / 48 without `SpeedDamped`); accepted action inputs
reproduced 222 of 226; `IdleOffsetStop` on the frame 194 of 197; 235 groups of refused inputs, the
engine unaffected by every one.

### The rules, full mode

| rule | alternative: verdict (traces; what changes) |
|---|---|
| 53 | no timer, activating step does not count: pass (16). **Fires past the time, float64 sum: fail** (2; `IdleOffsetStop` at `44ae2707` 16492, `62086fda` 8788) |
| 54 | pass (16; 1) |
| 55 | off: pass (11). **Input frame not taken off: fail** (1; `62086fda` 1442). Through any blend: not exercised |
| 56 | pass (3) |
| 60-63 | pass (5 each, errors 709 to 1175-2038). Held past the trigger interval, condition not read again: not exercised |
| 64 | not exercised |
| 65 | old order, ends a step earlier: pass (6); assigned again: pass (1); every assignment waits: pass (12); a cut ends the hold: not exercised |
| 66 | pass (1: `c235c28d`, 0 errors to 47); the engine met the case once |
| 67 | off: pass (9 traces; footsteps within 4 on them 1235 to 840; errors unchanged). `wrap`: **mixed** (2 better, 1 worse; 1235 to 1222) |
| 68 | pass (10; `BeginWeaponSheathe`, `FootSprintLeft` only) |
| 69 | pass (1: `87c29735`, `BlendJump` and two jump flags); met once |
| 70 | pass (1: `87c29735`, `IdleOffsetStop` and the landing flags); met 17 times |
| 71 | off: pass (2; 6 `InterruptCast`); met 212 times. Recorded inputs only: met, not shown (205) |
| 72 | pass (1: `9c127790` 9412, the fitted input); met once |
| 74 | off: pass (2; `StartAnimatedCameraDelta`); met 3 times. Every payload repeat: not exercised |

| hold, path or episode | result |
|---|---|
| GUESS 65, single holds | pass, 57 / 57 |
| GUESS 65, left by another blend; power attack inside | mixed, 1 / 3 (the same three holds; `9c127790` 6698, 8646 wrong) |
| GUESS 65, `bAttached` elsewhere | pass, 47 / 47 |
| input held (62) | mixed, 45 / 48 (`9c127790` 6691, 8636, 9011) |
| held input lost as its state is left | pass, 2 / 2 |
| other paths of measure 11 | not exercised |
| block; bash; sprint; sneak; jump episodes | 15 / 24; 0 / 7; 8 / 8; 2 / 3; 2 / 3 |

The 7 bash episodes and most wrong block ones are one `SoundPlay.NPCHumanCombatShieldBlock` each, as
`replay-27.md` found.

### Walks by cell (GUESS 67)

337 walks: 114 left out (turns 64, an input in the window 42, too soon after one 10, starting in a
block 1; a walk can have two reasons), 37 between children or one-child without a baseline (21 of the
listed ones between children), 33 scored. GUESS 67 changes none of the 169 one-child walks.

| cell | walks | passing engine / without / `wrap` | footsteps within 4 |
|---|---|---|---|
| walk, drawn, 0-1 | 6 | 6 / 6 / 0 | 69 / 69 / 59 of 69 |
| walk, drawn, 7-0 | 6 | 6 / 6 / 0 | 69 / 69 / 68 of 69 |
| walk, not drawn, 0-1 | 6 | 6 / 0 / 6 | 81 / 15 / 81 of 81 |
| walk, not drawn, 7-0 | 6 | 6 / 0 / 6 | 77 / 15 / 77 of 77 |
| walk, not drawn, 1-2; 5-6 | 1; 1 | 1 / 1 / 1; 1 / 0 / 1 | |
| walk, drawn, 2-3; 6-7 | 1; 1 | 1 / 0 / 1; **0 / 0 / 0** | |
| walk, unknown weapon, 0-1 (30 and 60 fps), 2-3 | 1; 1; 1 | 1 / 0 / 1 each | |
| walk, unknown weapon, 4-5; 6-7 | 1; 1 | 1 / 1 / 1 each | |

All at 60 fps unless said. No walk is lost to either alternative (no `LOST:` line). Without GUESS 67,
17 walks are won (14 beside forward, 3 elsewhere); against `wrap`, 12, all beside forward with the
weapon drawn. The one walk the engine fails that is scored, `91a8322e` 6308 (6-7, drawn), is the one
`replay-25.md` found: medians -5 and -3 against a baseline of -2, and it fails under both others too.
No GUESS 67 decision is printed, as fixed: it is for the held-out recordings only.

### Against what was expected

The expectations above are left as written.

| expected | got |
|---|---|
| non-footstep 4101 / 4153 (engine 4113), plain 1069 / 4153 (1134); variables 8210 / 1016 | the same |
| footsteps within 4 about 1610 of 1670 | 1610 |
| 66, 68, 69, 70, 71, 72, 74 and their alternatives | as written |
| 67 off and `wrap`: pass on several traces; `wrap` pass or mixed | off pass on 9; `wrap` mixed |
| GUESS 53-65 as `replay-27.md`, plus the six newer traces' differences | 53 and 55 lose to an alternative and "unraised count resumes" is better, as said; "left by another blend" mixed, as said |
| measure 14: walks beside forward won, none lost; other cells not known | 26 scored beside forward, 14 won, 0 lost. **But the 12 drawn ones tie with the engine without GUESS 67:** it passes them too |
| `IdleOffsetStop`, timers (no fitted figure written) | 194 of 197 on the frame |

One difference from reading the table above against the expectation: GUESS 67's gain beside forward
is with the weapon not drawn (12 walks) or unknown (2); drawn, its gain on these traces is over `wrap` only. Likely cause,
by reading, not checked: `replay-27.md` found the unchanged engine of its day passing the drawn walks
and failing the undrawn ones, so the drawn blend's two children already agree on their `FootLeft`
places. Also: **swimming** shows in the episodes (`bac6f175` 2299, `SoundPlay.FSTSwimSwim` 11 events)
but in no scored walk, as expected. No fault in a script was seen.

## The held-out run

The measures and the fitted run were pushed at 19:19:21 PT on 2026-12-24 (commit `0de278fe` of the
real tree) and the four recordings released at 19:19:29 PT (both times as @skyrim reported; that
commit is not in this export). `heldout4-run.sh` ran at `91bf949` with the hashes above, one
`heavy --light` turn (68 s of scoring and report, 926 s with the wait), 4 of 4 traces, none failed.
`replay-38-raw.txt` is `names.txt` and `report.txt`, committed (`65eaf1c` of the export) before
anything in it or in the recordings was read. The script's decimal count is 0; the further scan's hits
are `SpeedDamped`'s difference lines and the words "condition false".

| trace | scenario | frames | inputs |
|---|---|---|---|
| `7b037aef` | `loco-1hm-back-left` | 16398 | 194 |
| `13a267cc` | `loco-below-child` | 12556 | 126 |
| `796fef31` | `combat-1hm-combo-overlap` | 8386 | 103 |
| `5441c0d4` | `loco-1hm-sides-30fps` | 3609 | 50 |

### Headline

Non-footstep events on the frame (engine's count); footsteps within 4 frames.

| trace | bare | plain | full |
|---|---|---|---|
| `7b037aef` | 49 of 156 (49); 24 of 333 | 49 of 156 (49); 22 of 333 | **156 of 156 (156); 283 of 333** |
| `13a267cc` | 89 of 138 (89); 6 of 240 | 89 of 138 (89); 6 of 240 | **132 of 138 (138); 237 of 240** |
| `796fef31` | 17 of 586 (17); 0 of 6 | 17 of 586 (17); 0 of 6 | **394 of 586 (536); 6 of 6** |
| `5441c0d4` | 25 of 68 (25); 17 of 95 | 25 of 68 (25); 17 of 95 | **66 of 68 (67); 93 of 95** |
| pooled | 180 of 948 (180); 47 of 674 | 180 of 948 (180); 45 of 674 | **748 of 948 (897); 619 of 674** |
| fitted (25 used) | 1069 of 4153; 139 of 1670 | 1069 of 4153; 151 of 1670 | 4101 of 4153 (4113); 1610 of 1670 |

Full, pooled: 78.9% of non-footstep events on the frame (fitted 98.7%) and 91.8% of footsteps within 4
(fitted 96.4%). Variables 1023 / 116 ok / wrong (fitted 8210 / 1016). Accepted action inputs
reproduced 31 of 48 (fitted 222 of 226). `IdleOffsetStop` 24 of 24 on the frame. 145 refused inputs in
53 groups: the engine is unaffected by every one.

### The rules, full mode

**Passes** (on traces exercised):

| rule | alternative (traces) |
|---|---|
| 53 | no timer (4), activating step does not count (4) |
| 54 | count and alarm kept (4) |
| 55 | off (2) |
| 60-61 | flags ignored (1), 61 off (1) |
| 65 | old order (1), ends a step earlier (1), every assignment waits (1) |
| 67 | off (2: footsteps within 4 on them 520 to 367) |
| 68 | off (2: `BeginWeaponSheathe` at `7b037aef` 16159, `13a267cc` 12317) |
| 72 | off (1: `796fef31` 7908, a refused `blockStart`; 17 names worse without the rule). **Not the input it was fitted to** |

**Tie:** 67 against `wrap` (3 traces, errors and footsteps within 4 equal in total).

**Met, not shown** (the engine met the case, no output changed): 71 off (24), recorded inputs only (24).

**Not exercised:** 56; 62, 63 (every alternative); 64; 66; 69; 70; 74; and of the others
"fires past the time", "float64 sum", "unraised count resumes", "through any blend", "input frame not
taken off", "assigned again after the blend", "a cut ends the hold". The case counts were 0 for 66,
69, 70 and 74, and 1 for 72.

No alternative fails or is mixed against its rule in measure 9.

### GUESS 67

As the script prints it:

```
GUESS 67: stands, limited: without cell [walk, drawn, between 4-5, 60 fps] (0 won, 2 lost); on what is left 5 walks won, 0 lost
GUESS 67 in walk: 5 won, 2 lost (reported only)
GUESS 67 in drawn: 3 won, 2 lost (reported only)
GUESS 67 in 60 fps: 5 won, 2 lost (reported only)
GUESS 67 in not drawn: 2 won, 0 lost (reported only)
GUESS 67 in 30 fps: 0 won, 0 lost (reported only)
GUESS 67: not confirmed where the engine passes under half of the walks it times differently: walk, drawn, between 4-5, 60 fps; walk, drawn, between 6-7, 60 fps; walk, drawn, between 1-2, 60 fps
```

72 walks: 32 left out, 14 scored, 26 on a child (2 of them without a baseline; GUESS 67 changes none).
**At drawn 1-2, 4-5 and 6-7 the engine passes 0 of 7. Of the 5 walks won, 4 are at 3-4 and 1 is beside
forward.**

| cell (walk) | walks | passing engine / without / `wrap` | footsteps within 4 |
|---|---|---|---|
| drawn, 0-1, 30 fps | 1 | 1 / 1 / 0 | 14 / 14 / 14 of 14 |
| drawn, 7-0, 30 fps | 1 | 1 / 1 / 0 | 14 / 14 / 14 of 14 |
| drawn, 1-2 | 1 | 0 / 0 / 1 | 17 / 0 / 17 of 17 |
| drawn, 3-4 | 3 | 3 / 0 / 3 | 39 / 0 / 39 of 39 |
| drawn, 4-5 | 2 | **0 / 2 / 1** | 28 / 28 / 28 of 28 |
| drawn, 6-7 | 4 | **0 / 0 / 0** | 42 / 0 / 42 of 66 |
| not drawn, 0-1 | 1 | 1 / 0 / 1 | 16 / 0 / 16 of 16 |
| not drawn, 3-4 | 1 | 1 / 0 / 1 | 17 / 0 / 17 of 17 |

Lost walks: `7b037aef` 4037 and 10757 (drawn, 4-5) to the engine without GUESS 67: the engine's
medians are -2 / 0 against a baseline of -2, the right foot 2 frames off; without it -3 / -1.
`7b037aef` 10757 and `13a267cc` 7875 (drawn, 1-2) to `wrap`. **`wrap`:** of the walks decided between
the two, the engine wins 2 (both 30 fps, drawn) and loses 2; it does not do better by the fixed test.
The drawn 6-7 walks fail under all three (engine medians -5 / -2 and -4 or -5 / -3). Likely not the mix:
two one-child walks on one of that pair's children have the left foot at -6 and -5 under all three
engines, against a baseline of -2.

### GUESS 65, holds and episodes

| kind | result |
|---|---|
| single | pass, 6 / 6 (21 more with nothing to compare) |
| `bAttached`, elsewhere | **mixed, 7 / 8** (`13a267cc` 6401, `Weap_Equip_State` to `Weap_Readied_State`, 2 wrong writes) |
| left by another blend | not exercised (28 holds with nothing to compare) |
| second combo inside; power attack inside; cut short; weapon/magic switch | not exercised |
| the five paths of measure 11 (held inputs, lone initiate flag) | not exercised |
| block episodes | **mixed, 1 / 2** (both starts refused: `796fef31` 7574 has 20 event and 7 variable errors, 7908 none) |
| bash; sprint; sneak; jump | not exercised |

31 of 48 counts `796fef31` 7567 as reproduced though its hit is missing, because the refused
`blockStart` at 7574 cuts its window short; **18 starts have a wrong or missing `preHitFrame`**.
Attack starts by phase, reproduced: no attack 23 of 36, swung with the window not open **0 of 4**,
window open 3 of 3, window closed 3 of 3. Combo assignments 3 of 7. `iRegularAttack` writes, trace /
engine / same: 14 / 6 / 6.

### Against what was expected

| expected | got | |
|---|---|---|
| non-footstep events 95% or more | 78.9% pooled (100%, 95.7%, **67%**, 97%) | **wrong**, on `796fef31` |
| footsteps within 4: 85% or more forward and beside it, standing | 62 of 62 on walks beside forward | right |
| lower or unknown for other directions, 30 fps | 204 of 233 between other pairs, 353 of 379 on a child, 93 of 95 at 30 fps | as said |
| lower or unknown for sneaking, swimming | no such walk | not tested |
| accepted action inputs 95% or more | 31 of 48 (65%) | **wrong** |
| `IdleOffsetStop` and walk timers nearly all pass | 24 of 24; 72 of 72 walks | right |
| 53 or 55 may again lose to an alternative | neither does | **wrong** |
| GUESS 65 single holds pass | 6 of 6 | right |
| power attack inside mixed | not exercised | not tested |
| 66, 72, 74 not exercised unless a recording holds the case | 72's case is there and passes; 66, 74 not | as said |
| 68 passes wherever a weapon is sheathed or a sprint starts | all four sheathe, the engine on the frame in each; the printed time differs on two, both passes; the other two don't tell them apart | right |
| 69, 70 the least sure | not exercised | not tested |
| 71 passes where a jump or swim input repeats; nothing for raised `IdleStop` | met 24 times, nothing shows | as said for raised events; no jump or swim |
| 67 stands beside forward; no expectation elsewhere | stands, limited without drawn 4-5; no walk beside forward is lost | as said, on one decided walk beside forward |

### Failures

By `replay-27.md`'s causes, the new one first. **Causes here are found by reading unless said.**

**New: an attack started between the old one's two `attackStop`s loses its hit.** In the recordings an
attack that runs out normally ends with two: one as `AttackState` is left (with `HeadTrackingOn`) and a
second, alone, **12 or 13 frames later** (92 such ends over the 29 recordings). In the other 14, all in
`796fef31`, a new `attackStart` comes 1 to 10 frames after the first, and **the trace never raises the
second**. These 14 do not get the trace's `preHitFrame` on time (at 5557, 5978, 6401, 6822 the engine's
next one is 47-49 frames on; at the others there is none): 2257, 2588, 2919, 3250, 3581, 3913, 4244,
4574, 4907, 5557, 5978, 6401, 6822, 7567. The four starts 36 frames or more after the first stop that
follow one of these (5592, 6013, 6435, 6857) have `preHitFrame` at the wrong offset.

Other starts near a stop are right, and are not this case: `796fef31` 5238 (1 frame after the second
stop), `d4028199` 1812, 1905, 1998 (after the second stop) and `91a8322e` 5744 (after a stop that ended
no attack, out of a block); 5759 there is a power attack 15 frames into 5744's. `796fef31`'s starts 97
and 152 or more frames after a stop are right too.

**The cause, found since.** By reading, the engine raises the second stop anyway (GUESS 28: what the
left state held is deactivated when its blend ends), which ends the new attack; removing that late stop
alone does not bring the hit back (`replay-39.md`, which finds the second half of the cause). In all 14
the trace's `preHitFrame` comes **14 or 15 frames after the first stop**, whatever the input's frame:
the new swing runs on the old one's clock. That the clock wraps is the weaker step (`replay-39.md`).
With both halves built, `796fef31` goes from 192 missed, 142 extra and 104 wrong to 31, 31 and 10
(`replay-40.md`), a fit on this recording; this page's 748 of 948 stands.

| cause | what | how sure |
|---|---|---|
| (a), (b) footsteps | 38 of 674 on the frame, 252 within 1, 546 within 2, 619 within 4; 128 more than 2 off or unpaired | by definition; not split by walk kind |
| (c) attack input windows | part of the new cause above | |
| (d) assignments at a blend | `bAttached` at `13a267cc` 6401-6413 | the hold; see the next row |
| (b) other events a frame early | `13a267cc` 6401: `WeapEquip_Out`, `WeapEquip_OutMoving`, `EnableBumper`, `tailCombatState`, `attackStop`, `tailCombatIdle`, the trace's at 6402; with it `bVoiceReady`, `IsAttackReady`, `IsEquipping` | likely one event a frame early |
| (e) walk timer | none | |
| (f) a refused input the engine takes | none of 145 | by measure 8 |
| (g) `SpeedDamped` | neither side writes it in these four | not tested |
| (i) `PickNewIdle` | `5441c0d4`, 1 of 2 | likely the random start (`replay-14.md`) |
| (j) not diagnosed | `13a267cc` 12447: `IsUnequipping`, `PitchManualOverride`, `bEquipUnequip`, 2 each; the drawn 6-7 walks' left foot 2-3 frames off | |

