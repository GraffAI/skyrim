# The twenty-seventh pass: the third held-out test

006 M78. A prediction test of the engine with GUESS 1-56 and 60-65, mainly GUESS 65
(`replay-26.md`) and what `replay-24.md` lists as not reached, and of the candidate `align` for
diagonal footsteps by the locked bar of `replay-25.md`. **No change to `engine/src` or `model/`**,
whatever it shows. `align` and `wrap` exist only as patches applied to a temporary copy. Clean side
(D289): sources are the converted behavior XML, the animation and speed data, `model/`, `engine/`,
`docs/` and the crossed traces in `~/skyrim-data-extracted/clean/`.

This page and `replay-27-raw.txt` hold counts, names (scenario names among them, which
`docs/trace-format.md` allows in a crossed trace), frame numbers and offsets, node, state, event and
variable names, times from the stock data, and largest differences of `SpeedDamped` (I152). No
traced variable value is repeated.

**The measures and the fitted rates below were written and committed before any held-out trace was
released.** Only the nineteen used traces were opened: the fifteen of `replay-22.md` and
`7313f2cc`, `58f6fdb4`, `d4028199`, `42e6dc52`.

## Answers, after the release

- **GUESS 65 held on the case it was made for, and not wholly beyond it.** At 34 sword combos on two
  unseen recordings every write is on the game's frame; without the rule 68 writes are wrong. Where a
  power attack cut into the combo's blend, the engine was right in 1 case of 3: in the other two the
  game still wrote the value and the engine does not. A second combo inside a blend, a blend cut
  short and a weapon/magic switch were not reached.
- **Reached for the first time:** walks stopped before the timer's alarm (16 of 16 right: neither
  side raises it), and four alternatives of the walk timer that no recording had told apart. Two
  timer choices (GUESS 53 and 55) did worse than an alternative, by 4 and 1 errors.
- **Reached for the first time in a held-out test** (the used traces hold some of each): sneaking
  (1 of 1 episodes right) and jumps (0 of 2).
- **Held out before, scored by episode for the first time** (`replay-9.md`'s `d5a5cf50` had a
  sprint; `replay-21.md`'s `91a8322e` had blocking and a bash): sprints (0 of 4: a sprint step a
  frame early or a camera event), blocks (6 of 12) and bashes (0 of 4). The wrong bash episodes, and
  four of the block ones, are one missing sound each.
- **`align`: the locked bar says adopt.** 7 passes (24 of 24 walks between two directions; the
  engine as it is passes 12, `wrap` 12), 8 holds, and it beats `wrap`. Two limits: every scored walk
  is between forward and one of its two neighbours; and one reading of clause 7 would give "not
  decided" instead (below). The engine does not have `align`: this pass changes no engine code.

## Running it

From `projects/skyrim`. Both scripts run the engine of their own checkout and patch temporary
copies. Replays run under the lock `replay-all.ts` takes, at most 4 at a time.

```sh
printf '%s\n' <ids> | lockf -k ~/.skyrim-replay.lock nice -n 10 \
  xargs -P 4 -I{} node tools/slice/heldout.ts score {} <dir>/{}.json
node tools/slice/heldout.ts report fitted -- <dir>                       # the nineteen, pooled
node tools/slice/heldout.ts report held=<id>,<id>,... <id>=<id> ... -- <dir> # held out, pooled and alone
lockf -k ~/.skyrim-replay.lock nice -n 10 node tools/slice/bar.ts <id>,<id>,... [--drawn <id>,...]
```

`heldout.ts` computes measures 1-13. `bar.ts` computes the locked bar, with `align.patch` and
`wrap.patch` beside it, and prints each released file's full name before opening any.
`node --test tools/slice/heldout.test.ts` checks the refusal of bad ids, the episodes and the probe
for a lost held input. The harness (`replay.ts`) feeds every input, refused ones too. Before the
held-out run, `engine/`, `model/` and `tools/slice/` are checked to be as in the last commit before
the release. A trace that fails to replay is reported as such.

## The measures

### 1-8. `replay-24.md`'s, with these changes

Modes (bare, plain, full) and measures 1-8 are `replay-24.md` "The measures", unchanged but for:

| change | reason |
|---|---|
| "fitted" is the nineteen used traces | the four of `replay-24.md` have informed GUESS 65 and `align` |
| combo assignments: the window of the writes ends at the next **accepted** action input (121 frames at most); the reaction's window is as before | `replay-24.md` "Two measures that fell short": a refused press cut the window before the late write |
| an accepted action input or release is **ignored** if, with every refused input left out of both runs, leaving it out changes nothing; a refused one as before | the same section: a refused press took over an accepted one's hold |

Measure 7's class "stopped before the alarm" (under 0.1 s) is the test of walks stopped before the
timer's alarm, for any walk the traces hold.

### 9. Each rule against its alternatives

As `replay-24.md`'s measure 9, with these added:

| alternative | what the engine does instead |
|---|---|
| 63 condition not read again | a held input is taken without reading its condition again |
| 65 old GUESS 50 order | nothing is held: the entered state's value is written on entry and stands (the engine before GUESS 65) |
| 65 assigned again after the blend | `replay-26.md`'s rule B: the entry counts as made, and on the step after the blend ends what is on makes the dropped modifier's assignments again |
| 65 on the step the blend ends | the hold ends a step earlier |
| 65 every assignment waits | any dropped modifier's blend holds every `<variable> = <number>` entry |
| 65 a cut of no length ends the hold | a later transition of zero length in the same machine ends the holds its blends made |

### 10. GUESS 65, hold by hold

A **hold** is a blend-dropped modifier that had made assignments: from the step it is dropped to
two steps past its blend's end (the write is made on the first of them), or, where another hold
starts inside it, two steps past that one's end. Holds are found by a logging patch whose output is checked to be the engine's. A hold's
**writes** are the trace's `out.var` of its variables on those frames. A write is right if the other
side has the same frame, variable and value (float32); **wrong writes** are those only one side
has. A hold where neither the trace, the engine nor any alternative writes has **nothing to
compare**.

| kind | the hold |
|---|---|
| single (the combo writes on the frame) | the dropping machine makes no other transition during it, and `bAttached` is not held |
| second combo inside | the machine makes a blending transition into an attack state during it |
| left by another blend | the same, into any other state |
| cut short | the machine makes a transition of zero length during it |
| `bAttached`, weapon/magic switch | holds `bAttached`, to or from `Magic_Equip_State` or `Magic_Unequip_State` |
| `bAttached`, elsewhere | holds `bAttached` otherwise (equip, unequip, swim, jump: the entered state does not assign it) |

A hold can be of several kinds. For each kind:

| verdict | the rule itself | against one alternative (holds where the alternative writes differently) |
|---|---|---|
| pass | every hold with something to compare has no wrong write | the alternative has more wrong writes on some hold, fewer on none |
| fail | every such hold has a wrong write | fewer on some, more on none |
| mixed | some do and some do not | both |
| tie | (no such case) | as many on every hold |
| not exercised | no hold of the kind with something to compare | no hold it writes differently |

The writes of `iRegularAttack`, `bLeftHandAttack` and `bAttached` over whole traces
(trace / engine / same) are given too, hold or not. Each hold is listed with its states.

### 11. GUESS 62-64's paths

The logging patch marks each time an input is held (62), a held input is forgotten as its trigger
interval closes (62) or lost as its state is left, a held one is discarded because its condition is
false (63), and a lone initiate flag passes a transition over (64). "Lost as its state is left" is
seen only where the machine itself makes the transition: a nested machine dropped because its
parent changed state is missed. Each occurrence is **right** if
the frames from it to 60 later have no error: non-footstep event instances only one side has, plus
wrong variables. Here errors leave out walking's names (measure 5) and count `SpeedDamped` within
0.00005 as right, so a walk's lateness and last bits do not decide an attack path. Per path: **pass**
all right, **fail** none, **mixed** some, **not exercised** none occurs. No tie: the comparisons with
alternatives are measure 9's (64 flag ignored, 64 held, 62 held past the trigger interval, 63
condition not read again).

### 12. Blocks, bashes, sprinting, sneaking, jumps

**Episodes** from the input names, refused ones included, with no knowledge of the trace:

| family | starts at | ends |
|---|---|---|
| block | `blockStart*` | 120 frames after the next `blockStop*`; a start inside an episode extends it to 120 frames after its own stop |
| bash | a name containing `bash` | 120 frames after the last such input within 120 of the one before |
| sprint | `SprintStart` | the same, with `SprintStop` |
| sneak | `SneakStart` | the same, with `SneakStop` |
| jump | a name containing `jump`, `fall` or `land` | as bash |

An episode with no stop input runs to the end of the trace; one inside another of its family is
part of it. An episode is **right** if it has no error (as measure 11, but walking's names count;
only `FootLeft`/`FootRight` are apart). Its footsteps are counted on the frame, within 2 and
within 4 (measure 2's pairing). Per family: **pass** all right, **fail** none, **mixed** some,
**not exercised** no episode. No tie. Every episode is listed with the names that differ, its
starting input marked accepted or refused, and each family's count of accepted starts stands beside
the total. A family's
failure says the engine is wrong somewhere in the episode, not that the behaviour is the cause; an
attack inside a block counts against block.

### 13. The other timers

`BowRelease`, `BowReleaseFast`, `blockStopInstant`, `GetUpStart`, paired as `IdleOffsetStop` is
(measure 7). Per name: **pass** every trace instance paired at offset 0 and the engine has no other;
**fail** none is; **mixed** some; **not exercised** neither side raises it. No tie.

### The locked bar

`replay-25.md` "The bar", the third wording, unchanged, with the `align` rule of its "The rule
exactly". `bar.ts` follows its clauses 1-11 and its Scope: 7 and 11 on the released recordings
alone, scored together; 8 on those and the nineteen. Where its wording left a choice, the script
takes this one:

| clause | choice |
|---|---|
| 6 | "at least 8 steps" counts paired steps |
| 2, 3 | a walk with no trace step has `Direction` read at its `moveStart` |
| 3 | "2 s or less" and "2.5 s or less" allow 0.0001 s for the rounding of the sum of `dt` |
| 3 | that sum is of `dt` from the earlier input's frame up to, not including, the `moveStart`'s |
| 7, 11 | scored in full mode only |
| 3 | with no `moveStop`, a turn is looked for to the window's end |
| 7 | "one the unchanged engine fails" means fails 7(a)'s test (clause 4 or a median). The count by clause 4 alone is printed beside it |
| 7, the report of a child's walk | "off" is more than 1 frame from that walk's baseline (the failing walk's where it has none); walks of the same weapon state, left-out ones included |

## The used traces

### The locked bar, as an illustration

`bar.ts` with no released recording reproduces `replay-25.md` "The exact bar on the used traces":
the same seven baselines (and their step counts), the same 9 walks under 7(a), 3 / 8 / 8 passing
(unchanged / `align` / `wrap`), the same failing walks, 64 one-child walks in 7 recordings with
`align` differing on none, `align` failing only `91a8322e` 6308 (left foot -5), the same three
child walks off (-7, -5, -5), beats `wrap` not decided, 6 slow frames on `91a8322e` 3358, 32 walks
without a baseline of which 20 have 8 or more steps between two children. 8 holds. What the page
left as "needs a run": no walk scored under 7(a) fails clause 4 under any engine, and no walk is 3 frames apart
between `align` and `wrap` under 11. The counts under 8 differ from that page's because GUESS 65 is
now in the engine and scuffs and sprint steps are counted; footsteps did not move.

### Fitted rates

The nineteen, pooled.

| measure | bare | plain | full |
|---|---|---|---|
| events, same / engine / trace, all | 758 / 939 / 3362 | 750 / 943 / 3362 | 2401 / 3328 / 3362 |
| footsteps | 18 / 179 / 972 | 10 / 183 / 972 | 55 / 966 / 972 |
| not footsteps | 740 / 760 / 2390 | 740 / 760 / 2390 | 2346 / 2362 / 2390 |
| trace steps paired (of 972) | 104 | 107 | 955 |
| steps on the frame | 17 | 9 | 55 |
| within 1 / 2 / 4 | 50 / 51 / 55 | 19 / 52 / 58 | 240 / 598 / 698 |
| walks with a median (of 160) | 61 | 59 | 160 |
| walk medians 0 / within 1 / 2 / 4 | 6 / 27 / 28 / 31 | 3 / 7 / 27 / 32 | 11 / 39 / 121 / 125 |
| steps within 4, walks on (500) / between (472) | 40 / 15 | 40 / 18 | 482 / 216 |
| `out.var` ok / wrong | 1701 / 3786 | 3534 / 1948 | 4809 / 591 |
| the same without `SpeedDamped` | 1672 / 2551 | 3505 / 713 | 4116 / 20 |
| `SpeedDamped` differing where both write; largest | 13; 0.000015 | 13; 0.000015 | 566; 0.000031 |

| part (same / engine / trace; variables ok / wrong) | plain | full |
|---|---|---|
| walking | 125 / 298 / 1108; 3263 / 1243 | 188 / 1102 / 1108; 3927 / 579 |
| walking without `FootLeft`/`Right` | 115 / 115 / 136 | 133 / 136 / 136 |
| attack | 43 / 48 / 803; 4 / 383 | 801 / 806 / 803; 378 / 6 |
| other | 582 / 597 / 1451; 267 / 322 | 1412 / 1420 / 1451; 504 / 6 |

| measures 6 and 7 | plain | full |
|---|---|---|
| accepted action inputs reproduced | 0 / 127 | 125 / 127 |
| attack starts reproduced; preHit same: no attack | 0 / 51; 0 / 51 | 50 / 51; 51 / 51 |
| before swing | 0 / 25; 3 / 25 | 24 / 25; 25 / 25 |
| swung, window not open (early) | 0 / 13; 0 / 13 | 13 / 13; 13 / 13 |
| window open | 0 / 11; 0 / 11 | 11 / 11; 11 / 11 |
| window closed | not exercised | not exercised |
| combo assignments (corrected window) | 0 / 22 | 22 / 22 |
| accepted inputs and releases the engine ignores | 126 | 1 |
| `IdleOffsetStop` at offset 0 / of the trace's; engine extra | 115 / 118; 0 | 118 / 118; 0 |
| walks passing: alarm while walking (with the event) | 161 / 163 (91 / 93) | 163 / 163 (93 / 93) |
| alarm in the stop blend (with the event) | 6 / 6 (6 / 6) | 6 / 6 (6 / 6) |
| stopped before the alarm | not exercised | not exercised |
| restart (with the event) | 7 / 7 (none has it) | 7 / 7 (none has it) |

The two inputs missed in full are `91a8322e` 5744 and `f88384db` 1817, as in `replay-24.md`.

**Refused inputs** (345 in 147 groups). Plain: 129 pass, 16 fail, 2 change the output with no
error either way. Full: 144 pass, 3 fail (`JumpFallDirectional`, `f88384db` 1847-1849). With all
left out (17 traces have some): plain events 734 / 925 / 3137 to 733 / 914 / 3137, variables
3498 / 1845 to 3498 / 1830; full events 2181 / 3105 / 3137 to 2181 / 3102 / 3137.

**Alternatives**: verdict, traces exercised, errors with the engine > with the alternative.

| alternative | plain | full |
|---|---|---|
| 53 no timer | pass, 11, 1840 > 1937 | pass, 11, 348 > 447 |
| 53 activating step does not count | pass, 11, 1840 > 2028 | pass, 11, 348 > 540 |
| 54 count and alarm kept | pass, 11, 1840 > 1925 | pass, 11, 348 > 434 |
| 55 off | pass, 7, 605 > 614 | pass, 7, 41 > 50 |
| 56 reached again starts over | pass, 2, 69 > 72 | pass, 2, 1 > 4 |
| 60-64 off | not exercised | pass, 3, 279 > 699 |
| 61 off | not exercised | pass, 3, 279 > 539 |
| 62 dropped, not held | not exercised | pass, 3, 279 > 687 |
| 63 end of the opening step | not exercised | pass, 3, 279 > 596 |
| 63 before the next step's inputs | not exercised | pass, 3, 279 > 578 |
| 63 one step later | not exercised | pass, 3, 279 > 583 |
| 65 old GUESS 50 order | not exercised | pass, 4, 317 > 361 |
| 65 on the step the blend ends | not exercised | pass, 4, 317 > 361 |
| 65 every assignment waits | not exercised | pass, 10, 598 > 638 |
| 53 fires past the time; 53 float64 sum; 54 unraised count resumes; 55 through any blend; 55 input frame not taken off; 62 held past the trigger interval; 63 condition not read again; 64 flag ignored; 64 held; 65 assigned again after the blend; 65 a cut ends the hold | not exercised | not exercised |

Wrong `out.var` by name, full (ok / wrong): `SpeedDamped` 693 / 571, `SpeedSampled` 3234 / 8,
`bIdleBeforeConversation` 115 / 2, `bHeadTrackSpine` 109 / 2, `bVoiceReady` 34 / 2, `IsBlocking`
14 / 2, `IsAttacking` 49 / 2, `bAllowRotation` 27 / 2; every other variable is right.

### The new measures

| measure | plain | full |
|---|---|---|
| writes of `iRegularAttack`, trace / engine / same | 33 / 2 / 0 | 33 / 33 / 33 |
| writes of `bLeftHandAttack` | 13 / 0 / 0 | 13 / 13 / 13 |
| writes of `bAttached` | 62 / 0 / 0 | 62 / 62 / 62 |
| GUESS 65, single | not exercised | pass, 22 / 22 (95 more with nothing to compare) |
| against old GUESS 50 order; on the step the blend ends | not exercised | pass each, wrong writes 0 > 44 over 22 holds |
| against the other three | not exercised | not exercised |
| second combo inside; left by another blend; cut short | not exercised | not exercised |
| `bAttached`, weapon/magic switch | not exercised | not exercised |
| `bAttached`, elsewhere | not exercised | pass, 31 / 31; no alternative writes differently |
| input held (62) | not exercised | pass, 16 / 16 |
| held input lost as its state is left | not exercised | pass, 1 / 1 |
| the other three paths of measure 11 | not exercised | not exercised |
| block (accepted starts in brackets) | fail, 0 / 12 (0 / 12) | mixed, 7 / 12 (7 / 12); steps 5: 2 on the frame, 5 within 2 and 4 |
| bash | fail, 0 / 3 (0 / 3) | fail, 0 / 3 (0 / 3) |
| sprint | fail, 0 / 4 (0 / 3) | mixed, 1 / 4 (1 / 3); steps 20: 19, 19, 19 |
| sneak | mixed, 1 / 2 (1 / 2) | mixed, 1 / 2 (1 / 2); steps 10: 3, 8, 10 |
| jump | fail, 0 / 1 (0 / 1) | fail, 0 / 1 (0 / 1) |
| the other timers | not exercised | not exercised |

So on the used traces GUESS 65 has been compared only on the single combo holds and the weapon
equip and unequip holds of `bAttached`, where its alternatives write the same.

## How the results will be reported

- Every held-out trace **alone and pooled**, with the fitted pool beside it, in the three modes.
- Walking and attacks apart (measure 5), with every walk and its median, every accepted action
  input that is not reproduced or has another preHit, every accepted action input or release the
  engine ignores, every such input in the phases "swung, window not open", "window open" or "window
  closed", refused ones included, and every refused input that changes the engine's output.
- Every hold, path occurrence and episode, and every alternative, "not exercised" ones included.
- Every event name that differs and every wrong variable, per trace, with its first frame.
- For each trace, the most of its inputs that any one used trace has on the same frame with the
  same name.
- The bar's outcome in its own words: `align` fails, is not decided, or passes 7; 8 holds or does
  not; adopt or not (10); beats `wrap` or not decided (11). With the list of released hashes, made
  before any is opened, and every walk left out, unscored, scored and failed.
- The script's output is committed as `replay-27-raw.txt` before any failure is looked into.
- Failures by likely cause, each instance under the first that fits, in this order: (a) footsteps
  of walks between direction children (GUESS 35); (b) footsteps 1-2 frames early or late, any
  walk; (c) an attack input's window (GUESS 3, 60-64); (d) assignments at a blend (GUESS 65, which
  replaced 50; `bAttached` included); (e) the walk timer (GUESS 53-56); (f) a refused input the
  engine takes; (g) `SpeedDamped`'s last bits (at most 0.00005); (h) `replay-21.md`'s smaller ones
  (`blockStop` cut short, the block sound's condition, `BeginWeaponSheathe` early); (i) something
  the engine does not implement or the data cannot say; (j) not diagnosed. A cause is stated as
  found only where a check on a copy shows it, and as likely otherwise. A rule made from such a
  look is no longer tested by that trace.
- Nothing is left out, and nothing is tuned after looking.

## The held-out traces

Six traces, released together at 20:43:36 PT on 2026-12-23, after the measures commit
(`956482d4`, pushed 20:43:14 PT), as @skyrim reported. **The Scope's list**, written and committed
before any was opened; none began with the weapon drawn, so `bar.ts` gets no `--drawn`:

- `44ae270729795641533d8ad63f4d269ed092b735c9831f59efb09c47848e20e8`
- `9c1277909054492ddcb93405f6518c4e44428eaac950d4871517977c462b88ab`
- `62086fda9644f94db039db0cdba0028ed4911acaf0940fe4f93dfc7982ca239c`
- `c235c28d0a3c7499304b6599be0d02d0d7230bb03a8e65327b8a0df34a68a61c`
- `87c297353b539c2ba97ee07993fb8e4e01a51deb9a474edcf921dc2250c34ffa`
- `c314eabc95ddc2c16b95f5e863c69d3cc2fa768a761a5318f8bd20e0baf25a8e`

The most of each trace's inputs that one used trace has on the same frame with the same name:
`44ae2707` 1 of 170 (`loco-1hm-near-forward`), `9c127790` 12 of 175 (`combat-1hm-combo-blends`),
`62086fda` 10 of 198 (`loco-short-stops`), `c235c28d` 1 of 20 (`…-combo-blends-lefthand`),
`87c29735` 8 of 81 (`mixed-block-bash-sprint`), `c314eabc` 9 of 136 (`loco-1hm-forward-sides`).

The run: `heldout.ts` (score, report) and `bar.ts` on the six, with the scripts, patches,
`engine/src`, `engine/test` and `model/` unchanged since `7ff7e49b`. None crashed.
`replay-27-raw.txt` has the whole output, committed (`cbd88517`) before any failure was looked into:
every walk and median, action input, hold, path, episode, alternative, differing name and wrong
variable. The `fitted` columns below are the nineteen, rescored for these tables.

*Added after the run; no result is changed.* `7ff7e49b`, `956482d4` and `cbd88517` here, and
`fa39123` in the raw file, are commits of the author's export and are not in this repository. The
same scripts and engine are at `7e21bfdd`. `956482d4`, the measures commit, was pushed to this
repository as `965a72bd` before the release. The raw output and the results reached this repository
together, in `d2e1266c`, so its history alone does not show that the raw output came first.

## The locked bar on the six

| clause | outcome |
|---|---|
| 1-3, walks | 162 walks; 47 left out, each listed with its reason in the raw file |
| 4-5, pairing and medians | as written; no walk scored under 7(a) fails clause 4 under any engine |
| 6, baselines | -2 for `44ae2707` (28 steps), `62086fda` (77), `c314eabc` (47); none for `9c127790`, `87c29735`; 4 walks unscored for want of one, none between two with 8 steps |
| 7(a) | 24 walks: unchanged 12, **`align` 24**, `wrap` 12 |
| 7(b) | 87 one-child walks; `align` differs from the unchanged engine on none. 22 of the 87 have no steps, so they compare nothing |
| **7** | **PASS**: no walk fails (a) or (b); the walks under (a) include drawn, not drawn and 12 the unchanged engine fails |
| 8 | **HOLDS**: on all 50 trace and mode pairs `align`'s counts equal the unchanged engine's |
| 9, slow frames | none on a scored walk |
| **10** | **ADOPT `align`** |
| 11 | 11 walks with the engines 3 or more frames apart; `wrap` fails and `align` passes on every one: **`align` beats `wrap`** |

The 24 walks, all of which `align` passes:

| trace | weapon | forward to forward-right | forward-left to forward |
|---|---|---|---|
| `44ae2707` | drawn | 4 | 4 |
| `44ae2707` | not drawn | 4 | 4 |
| `c314eabc` | drawn | 2 | 2 |
| `c314eabc` | not drawn | 2 | 2 |

The unchanged engine fails the 12 not drawn; `wrap` fails the 12 drawn (right foot). On the 24
walks' 296 steps, within 2 frames: unchanged 136, `align` 296 (`wrap` 251); these three counts are
from the review of this page, not from the raw file. On all 48 walks `heldout.ts` calls between (401
steps, turning ones included): unchanged 201 and `align` 386, with 1 and 2 on the exact frame, the
walks' lateness being untouched (a throwaway script, not kept; the raw file gives these walks only
within 4).

**One listed reading decides the outcome.** Clause 7 asks for "one the unchanged engine fails". The
script reads "fails" as 7(a)'s test (12 walks). Read as clause 4's "a walk fails" alone, no walk
qualifies: 7 would be **not decided** and `align` not adopted; 11 would stand. The other choices do
not change the outcome: the baselines are far from 8 steps either way, the recordings without one
have too few steps under either count, and no walk failed (a). 7 and 11 in plain mode were not
computed (plain pairs 161 of 698 steps for the unchanged engine).

**Not shown by these recordings:** any frame rate but 60 fps (every scored walk is at it); `align`
anywhere but the two pairs beside forward, and the jump in phase that `replay-25.md` "It jumps"
describes (row 7 of its recording plan).

## GUESS 65 and the other rules

- **GUESS 65, combos:** 34 of 34 holds right. The old GUESS 50 order and a hold ending a step
  earlier each make 68 wrong writes. "Assigned again after the blend" writes the same as the rule on
  these.
- **A power attack inside a combo's blend** (1 of 3 right). At `9c127790` 6698 and 8646 a combo
  starts, a power attack leaves the new state 8 and 5 frames later, and the game writes that state's
  `iRegularAttack` at 6708 and 8656 all the same. The engine writes nothing: GUESS 65 writes only
  while the entry's modifier is active. At 7527, left 3 frames after entry, the game writes nothing
  either. No alternative tried gets the two. The measure's "left by another blend" reads 2 of 4
  because it has a fourth hold, `c235c28d` 577: an engine-only one made by the self-transition fault
  below, where neither side writes (it is compared because an alternative does). It is no power
  attack and says nothing about the rule.
- **`bAttached`:** 16 of 16 holds right; no alternative writes differently, so this does not test the
  rule. **Not exercised:** a second combo inside a blend, a blend cut short, a weapon/magic switch.
- **GUESS 60-63** are each better than those of their alternatives that were exercised (60-64 off:
  507 > 1247 errors; 62 held past the trigger interval and 63 condition not read again were not).
  **64** was not exercised, nor was forgetting or discarding a held input. A held input lost as its
  state is left: 1 of 1.
- **Walk timer, against its alternatives (full):** 54 and 56 better; "unraised count resumes",
  exercised for the first time, is worse (8 > 14). **53: an alternative is better**: firing at `>`
  the alarm time, or summing in float64, removes two of the three events raised a frame early (12 >
  8 errors, two traces). **55: an alternative is better**: not taking the input's frame off raises
  the one missed event (8 > 7, one trace). "Through any blend" was not exercised.

## Three measures the tables leave out (full mode, the six pooled, from the raw file)

- **Attack starts by phase**, reproduced: before swing 1 / 1; swung, window not open 29 / 32 (early
  input passes 27 / 32; `preHitFrame` the same on 29 / 33); window open 14 / 14; no attack 25 / 26.
  Window closed: not exercised.
- **Writes over whole traces**, trace / engine / same: `iRegularAttack` 47 / 45 / 43,
  `bLeftHandAttack` 8 / 8 / 7, `bAttached` 32 / 32 / 32.
- **Every refused input left out:** events 1737 / 2433 / 2461 → 1749 / 2435 / 2461, variables
  3392 / 453 → 3394 / 446.

## Failures by cause, full mode

Each instance under the first cause that fits. "Shown": a frame-by-frame comparison or a check on a
copy shows it. These looks used the six traces, so they are used traces from here on.

**Footsteps** (698 in the traces; 29 on the frame; the engine raises 6 that pair with none):

| cause | steps | how sure |
|---|---|---|
| (a) walks between direction children, more than 2 frames off or unpaired | 200 | shown: under `align` 15 of the 401 are over 2 off or unpaired |
| (a) the same walks, 1-2 frames off | 200 | by the first cause that fits |
| (b) 1-2 frames early or late | 234 | by definition |
| (j) 3 frames: `62086fda` 5 and `c314eabc` 6 at -3, `87c29735` 2 at +3 | 13 | likely (b)'s lateness |
| (j) unpaired, 1 to 16 frames after `moveStop` (`62086fda` 12, `44ae2707`, `9c127790`, `87c29735` 1 each) | 15 | not diagnosed |
| (j) -8 or -9, 126 frames or more after a stop | 6 | not diagnosed |
| (j) `87c29735` 4255, unpaired while walking | 1 | not diagnosed |

**Other events** (55 of the trace's missed, 37 only the engine's):

| cause | missed; engine only | what | how sure |
|---|---|---|---|
| (b) | 3; 3 | `FootSprintLeft` a frame early (`87c29735` 2336, 6426, 6856) | by definition |
| (e) | 4; 3 | `IdleOffsetStop`: a frame early at `44ae2707` 16493, `62086fda` 8789, `87c29735` 1236; none at `62086fda` 1442 | shown for the first two (`>`) and the last (input frame not taken off); likely for 1236 |
| (f) | 12; 10 | the refused `blockStart` at `9c127790` 9412 (19), and `InterruptCast` for the refused `JumpFall` 730, 731 and `JumpFallDirectional` 1211 (3) | shown: without each input they go |
| (h) | 8; 4 | `BeginWeaponSheathe` a frame early (4 and 4); the block sound at each of 4 bashes | likely |
| (i) a state's transition to itself | 19; 15 | `c235c28d` 574-708: a held `attackStartLeftHand` takes the left-hand attack back into itself at 560; the game's attack starts over, the engine's clips and blend run on and end it at 577 | shown: on a copy that restarts them, the trace goes from 36 unmatched events and 13 wrong variables to 2 and 0 |
| (i) | 4; 0 | `PickNewIdle` (`62086fda` 3, `87c29735` 1) | likely: the random start (`replay-14.md`) |
| (j) | 5; 2 | `attackStop` (`9c127790` 5671) and `weaponSwing` (8559) a frame late; a second `CastOKStop` (9033); a second `StartAnimatedCameraDelta` in a step (`87c29735` 2334, 2764) | not diagnosed; the last two may be GUESS 27 |

**Variables** (453 wrong):

| cause | wrong | what | how sure |
|---|---|---|---|
| (c) | 22 | `SpeedSampled` on the two frames of 11 releases of a held attack (`9c127790`) | likely, as `replay-24.md` |
| (d) | 4 | `iRegularAttack`: 6708 and 8656 above, and 7021 and 8976, where the two sides then differ in the value already there | shown |
| (f) | 7 | the refused `blockStart` at 9412 | shown |
| (g) | 392 | `SpeedDamped`, at most 0.000015 apart | shown |
| (i) | 13 | the self-transition at `c235c28d` 560 | shown |
| (j) | 5 | `SpeedDamped` the trace writes on an `attackStop` frame and the engine does not (`9c127790`) | not diagnosed |
| (j) | 2 | `IsAttacking`, with the late `attackStop` | not diagnosed |
| (j) | 8 | jumps (`87c29735`): `bInJumpState` and `bHumanoidFootIKDisable` 11 frames late (1248), `BlendJump` (783), `bHeadTrackSpine`, `bIsInMT`, `bVoiceReady` (1212) | not diagnosed; GUESS 65 is not it: the old order gives the same |

**Action inputs:** 95 of 99 accepted ones reproduced. Not: `9c127790` 5559 and 8540 (the late
`attackStop` and `weaponSwing` in their windows), `c235c28d` 558 and 586 (the self-transition).
`preHitFrame` differs at `c235c28d` 531, 558, 586 (the same) and `9c127790` 9385 (the refused
`blockStart`). The engine ignores three: `9c127790` 6316 and 9011 and `c235c28d` 531, each held and
then replaced or lost.

## Ideas for fixes (none made, none tested beyond what is said)

1. Put `align` in the engine, if the reading of clause 7 stands.
2. A transition of a state to itself restarts its clips and blends where its effect's
   `selfTransitionMode` says so (`moveStart`'s effect uses a "continue if cyclic" mode,
   `replay-10.md`). Tried only crudely, restarting every one, on `c235c28d`.
3. GUESS 65: write a held value even where its state has been left, unless left very early.
4. The walk timer: `>` or float64, and whether the input's frame counts, on more recordings.
5. To look into: the block sound at a bash, `BeginWeaponSheathe` and the sprint step a frame early,
   the jump variables, footsteps just after a stop.

## Tables

#### Full

| measure | `44ae2707` | `9c127790` | `62086fda` | `c235c28d` | `87c29735` | `c314eabc` | held out | fitted |
|---|---|---|---|---|---|---|---|---|
| events, all | 185 / 463 / 461 | 616 / 672 / 679 | 294 / 372 / 388 | 105 / 121 / 125 | 326 / 367 / 371 | 211 / 438 / 437 | 1737 / 2433 / 2461 | 2401 / 3328 / 3362 |
| footsteps | 1 / 277 / 275 | 3 / 49 / 50 | 1 / 77 / 89 | 0 / 0 / 0 | 23 / 57 / 57 | 1 / 228 / 227 | 29 / 688 / 698 | 55 / 966 / 972 |
| not footsteps | 184 / 186 / 186 | 613 / 623 / 629 | 293 / 295 / 299 | 105 / 121 / 125 | 303 / 310 / 314 | 210 / 210 / 210 | 1708 / 1745 / 1763 | 2346 / 2362 / 2390 |
| steps paired | 274 / 275 | 49 / 50 | 77 / 89 | 0 / 0 | 55 / 57 | 227 / 227 | 682 / 698 | 955 / 972 |
| steps on frame / within 1 / 2 / 4 | 1 / 75 / 157 / 195 | 3 / 30 / 46 / 46 | 1 / 13 / 72 / 77 | 0 / 0 / 0 / 0 | 23 / 38 / 51 / 53 | 1 / 51 / 137 / 146 | 29 / 207 / 463 / 517 | 55 / 240 / 598 / 698 |
| walks with a median | 38 / 38 | 12 / 12 | 54 / 66 | 0 / 0 | 10 / 10 | 24 / 24 | 138 / 150 | 160 / 160 |
| medians 0 / within 1 / 2 / 4 | 1 / 12 / 22 / 26 | 0 / 8 / 12 / 12 | 1 / 13 / 54 / 54 | 0 / 0 / 0 / 0 | 3 / 6 / 9 / 10 | 0 / 3 / 16 / 16 | 5 / 42 / 113 / 118 | 11 / 39 / 121 / 125 |
| steps within 4, walks on | 37 / 38 | 46 / 50 | 77 / 89 | 0 / 0 | 53 / 57 | 62 / 63 | 275 / 297 | 482 / 500 |
| steps within 4, walks between | 158 / 237 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 84 / 164 | 242 / 401 | 216 / 472 |
| `out.var` ok / wrong | 425 / 0 | 1360 / 432 | 807 / 0 | 30 / 13 | 420 / 8 | 350 / 0 | 3392 / 453 | 4809 / 591 |
| without `SpeedDamped` | 425 / 0 | 495 / 35 | 807 / 0 | 30 / 13 | 420 / 8 | 350 / 0 | 2527 / 56 | 4116 / 20 |
| `SpeedDamped` differing; largest | 0; 0.000000 | 392; 0.000015 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 392; 0.000015 | 566; 0.000031 |
| walking (events; variables) | 21 / 298 / 296; 354 / 0 | 6 / 52 / 53; 1179 / 419 | 26 / 103 / 116; 705 / 0 | 1 / 1 / 1; 0 / 0 | 47 / 85 / 85; 267 / 0 | 16 / 243 / 242; 275 / 0 | 117 / 782 / 793; 2780 / 419 | 188 / 1102 / 1108; 3927 / 579 |
| attack (events; variables) | 2 / 2 / 2; 1 / 0 | 433 / 439 / 445; 147 / 12 | 2 / 2 / 2; 1 / 0 | 63 / 71 / 79; 18 / 13 | 86 / 89 / 86; 91 / 0 | 6 / 6 / 6; 3 / 0 | 592 / 609 / 620; 261 / 25 | 801 / 806 / 803; 378 / 6 |
| other (events; variables) | 162 / 163 / 163; 70 / 0 | 177 / 181 / 181; 34 / 1 | 266 / 267 / 270; 101 / 0 | 41 / 49 / 45; 12 / 0 | 193 / 193 / 200; 62 / 8 | 189 / 189 / 189; 72 / 0 | 1028 / 1042 / 1048; 351 / 9 | 1412 / 1420 / 1451; 504 / 6 |
| accepted action inputs reproduced | – | 62 / 64 | – | 9 / 11 | 24 / 24 | – | 95 / 99 | 125 / 127 |
| combo assignments | – | 29 / 31 | – | 5 / 6 | – | – | 34 / 37 | 22 / 22 |
| inputs and releases ignored | 0 | 2 | 0 | 1 | 0 | 0 | 3 | 1 |
| `IdleOffsetStop` at offset 0 / of trace; extra | 20 / 21; 0 | 3 / 3; 0 | 25 / 27; 0 | 1 / 1; 0 | 11 / 12; 0 | 15 / 15; 0 | 75 / 79; 0 | 118 / 118; 0 |
| walks passing: alarm while walking | 36 / 37 (18 / 19) | 10 / 10 (2 / 2) | 36 / 37 (12 / 13) | – | 8 / 9 (4 / 5) | 23 / 23 (11 / 11) | 113 / 116 (47 / 50) | 163 / 163 (93 / 93) |
| walks passing: alarm in the stop blend | 1 / 1 (1 / 1) | 2 / 2 (0 / 0) | 24 / 25 (12 / 13) | – | 1 / 1 (1 / 1) | 1 / 1 (1 / 1) | 29 / 30 (15 / 16) | 6 / 6 (6 / 6) |
| walks passing: stopped before the alarm | – | – | 16 / 16 (0 / 0) | – | – | – | 16 / 16 (0 / 0) | – |
| walks passing: restart | – | 2 / 2 (0 / 0) | 12 / 12 (0 / 0) | – | – | – | 14 / 14 (0 / 0) | 7 / 7 (0 / 0) |
| refused inputs (groups by verdict) | 40: 2 pass, 0 fail, 0 no error | 70: 67 pass, 1 fail, 0 no error | 40: 2 pass, 0 fail, 0 no error | 7: 7 pass, 0 fail, 0 no error | 9: 4 pass, 3 fail, 0 no error | 38: 2 pass, 0 fail, 0 no error | 204: 84 pass, 4 fail, 0 no error | 345: 144 pass, 3 fail, 0 no error |

#### Plain

| measure | `44ae2707` | `9c127790` | `62086fda` | `c235c28d` | `87c29735` | `c314eabc` | held out | fitted |
|---|---|---|---|---|---|---|---|---|
| events, all | 35 / 128 / 461 | 28 / 49 / 679 | 148 / 215 / 388 | 8 / 8 / 125 | 90 / 106 / 371 | 30 / 82 / 437 | 339 / 588 / 2461 | 750 / 943 / 3362 |
| footsteps | 0 / 75 / 275 | 1 / 22 / 50 | 2 / 51 / 89 | 0 / 0 / 0 | 10 / 22 / 57 | 1 / 43 / 227 | 14 / 213 / 698 | 10 / 183 / 972 |
| not footsteps | 35 / 53 / 186 | 27 / 27 / 629 | 146 / 164 / 299 | 8 / 8 / 125 | 80 / 84 / 314 | 29 / 39 / 210 | 325 / 375 / 1763 | 740 / 760 / 2390 |
| steps paired | 60 / 275 | 10 / 50 | 34 / 89 | 0 / 0 | 16 / 57 | 41 / 227 | 161 / 698 | 107 / 972 |
| steps on frame / within 1 / 2 / 4 | 0 / 7 / 20 / 24 | 1 / 4 / 10 / 10 | 2 / 11 / 23 / 23 | 0 / 0 / 0 / 0 | 8 / 10 / 13 / 14 | 1 / 5 / 18 / 22 | 12 / 37 / 84 / 93 | 9 / 19 / 52 / 58 |
| walks with a median | 36 / 38 | 10 / 12 | 34 / 66 | 0 / 0 | 6 / 10 | 22 / 24 | 108 / 150 | 59 / 160 |
| medians 0 / within 1 / 2 / 4 | 0 / 3 / 11 / 13 | 1 / 4 / 10 / 10 | 2 / 11 / 23 / 23 | 0 / 0 / 0 / 0 | 2 / 2 / 3 / 4 | 0 / 2 / 8 / 12 | 5 / 22 / 55 / 62 | 3 / 7 / 27 / 32 |
| steps within 4, walks on | 2 / 38 | 10 / 50 | 23 / 89 | 0 / 0 | 14 / 57 | 4 / 63 | 53 / 297 | 40 / 500 |
| steps within 4, walks between | 22 / 237 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 18 / 164 | 40 / 401 | 18 / 472 |
| `out.var` ok / wrong | 361 / 118 | 321 / 1476 | 736 / 138 | 3 / 31 | 292 / 138 | 282 / 100 | 1995 / 2001 | 3534 / 1948 |
| without `SpeedDamped` | 361 / 118 | 321 / 214 | 736 / 138 | 3 / 31 | 292 / 138 | 282 / 100 | 1995 / 739 | 3505 / 713 |
| `SpeedDamped` differing; largest | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 13; 0.000015 |
| walking (events; variables) | 3 / 78 / 296; 354 / 0 | 4 / 25 / 53; 314 / 1284 | 16 / 65 / 116; 705 / 0 | 1 / 1 / 1; 0 / 0 | 19 / 32 / 85; 267 / 0 | 4 / 46 / 242; 275 / 0 | 47 / 247 / 793; 1915 / 1284 | 125 / 298 / 1108; 3263 / 1243 |
| attack (events; variables) | 1 / 1 / 2; 0 / 1 | 1 / 1 / 445; 0 / 153 | 1 / 1 / 2; 0 / 1 | 1 / 1 / 79; 0 / 22 | 7 / 10 / 86; 0 / 91 | 1 / 1 / 6; 0 / 3 | 12 / 15 / 620; 0 / 271 | 43 / 48 / 803; 4 / 383 |
| other (events; variables) | 31 / 49 / 163; 7 / 117 | 23 / 23 / 181; 7 / 39 | 131 / 149 / 270; 31 / 137 | 6 / 6 / 45; 3 / 9 | 64 / 64 / 200; 25 / 47 | 25 / 35 / 189; 7 / 97 | 280 / 326 / 1048; 80 / 446 | 582 / 597 / 1451; 267 / 322 |
| accepted action inputs reproduced | – | 0 / 64 | – | 0 / 11 | 0 / 24 | – | 0 / 99 | 0 / 127 |
| combo assignments | – | 0 / 31 | – | 0 / 6 | – | – | 0 / 37 | 0 / 22 |
| inputs and releases ignored | 0 | 65 | 0 | 11 | 26 | 0 | 102 | 126 |
| `IdleOffsetStop` at offset 0 / of trace; extra | 3 / 21; 0 | 3 / 3; 0 | 14 / 27; 0 | 1 / 1; 0 | 9 / 12; 0 | 3 / 15; 0 | 33 / 79; 0 | 115 / 118; 0 |
| walks passing: alarm while walking | 19 / 37 (1 / 19) | 10 / 10 (2 / 2) | 25 / 37 (1 / 13) | – | 8 / 9 (4 / 5) | 13 / 23 (1 / 11) | 75 / 116 (9 / 50) | 161 / 163 (91 / 93) |
| walks passing: alarm in the stop blend | 1 / 1 (1 / 1) | 2 / 2 (0 / 0) | 24 / 25 (12 / 13) | – | 1 / 1 (1 / 1) | 1 / 1 (1 / 1) | 29 / 30 (15 / 16) | 6 / 6 (6 / 6) |
| walks passing: stopped before the alarm | – | – | 16 / 16 (0 / 0) | – | – | – | 16 / 16 (0 / 0) | – |
| walks passing: restart | – | 2 / 2 (0 / 0) | 12 / 12 (0 / 0) | – | – | – | 14 / 14 (0 / 0) | 7 / 7 (0 / 0) |
| refused inputs (groups by verdict) | 40: 2 pass, 0 fail, 0 no error | 70: 68 pass, 0 fail, 0 no error | 40: 2 pass, 0 fail, 0 no error | 7: 7 pass, 0 fail, 0 no error | 9: 4 pass, 3 fail, 0 no error | 38: 2 pass, 0 fail, 0 no error | 204: 85 pass, 3 fail, 0 no error | 345: 129 pass, 16 fail, 2 no error |

#### Bare

| measure | `44ae2707` | `9c127790` | `62086fda` | `c235c28d` | `87c29735` | `c314eabc` | held out | fitted |
|---|---|---|---|---|---|---|---|---|
| events, all | 40 / 125 / 461 | 29 / 49 / 679 | 155 / 212 / 388 | 8 / 8 / 125 | 90 / 107 / 371 | 29 / 74 / 437 | 351 / 575 / 2461 | 758 / 939 / 3362 |
| footsteps | 5 / 72 / 275 | 2 / 22 / 50 | 9 / 48 / 89 | 0 / 0 / 0 | 10 / 23 / 57 | 0 / 35 / 227 | 26 / 200 / 698 | 18 / 179 / 972 |
| not footsteps | 35 / 53 / 186 | 27 / 27 / 629 | 146 / 164 / 299 | 8 / 8 / 125 | 80 / 84 / 314 | 29 / 39 / 210 | 325 / 375 / 1763 | 740 / 760 / 2390 |
| steps paired | 54 / 275 | 10 / 50 | 31 / 89 | 0 / 0 | 18 / 57 | 33 / 227 | 146 / 698 | 104 / 972 |
| steps on frame / within 1 / 2 / 4 | 5 / 19 / 20 / 21 | 2 / 9 / 10 / 10 | 9 / 23 / 23 / 23 | 0 / 0 / 0 / 0 | 8 / 13 / 13 / 13 | 0 / 12 / 14 / 17 | 24 / 76 / 80 / 84 | 17 / 50 / 51 / 55 |
| walks with a median | 36 / 38 | 10 / 12 | 31 / 66 | 0 / 0 | 6 / 10 | 22 / 24 | 105 / 150 | 61 / 160 |
| medians 0 / within 1 / 2 / 4 | 3 / 13 / 13 / 13 | 2 / 9 / 10 / 10 | 9 / 23 / 23 / 23 | 0 / 0 / 0 / 0 | 2 / 2 / 2 / 2 | 0 / 6 / 8 / 11 | 16 / 53 / 56 / 59 | 6 / 27 / 28 / 31 |
| steps within 4, walks on | 2 / 38 | 10 / 50 | 23 / 89 | 0 / 0 | 13 / 57 | 4 / 63 | 52 / 297 | 40 / 500 |
| steps within 4, walks between | 19 / 237 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 13 / 164 | 32 / 401 | 15 / 472 |
| `out.var` ok / wrong | 43 / 438 | 184 / 1613 | 109 / 765 | 3 / 31 | 98 / 335 | 31 / 351 | 468 / 3533 | 1701 / 3786 |
| without `SpeedDamped` | 43 / 438 | 184 / 351 | 109 / 765 | 3 / 31 | 98 / 335 | 31 / 351 | 468 / 2271 | 1672 / 2551 |
| `SpeedDamped` differing; largest | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 13; 0.000015 |

#### The new measures, full

A dash is "not exercised". Verdict, then right / with something to compare.

| measure | `44ae2707` | `9c127790` | `62086fda` | `c235c28d` | `87c29735` | `c314eabc` | held out | fitted |
|---|---|---|---|---|---|---|---|---|
| GUESS 65, single | – | pass 29/29 | – | pass 5/5 | – | – | pass 34/34 | pass 22/22 |
| GUESS 65, second combo inside | – | – | – | – | – | – | – | – |
| GUESS 65, left by another blend | – | mixed 1/3 | – | pass 1/1 | – | – | mixed 2/4 | – |
| GUESS 65, cut short | – | – | – | – | – | – | – | – |
| GUESS 65, bAttached, weapon/magic switch | – | – | – | – | – | – | – | – |
| GUESS 65, bAttached, elsewhere | pass 2/2 | pass 2/2 | pass 2/2 | pass 2/2 | pass 2/2 | pass 6/6 | pass 16/16 | pass 31/31 |
| input held (62) | – | mixed 23/27 | – | mixed 2/4 | – | – | mixed 25/31 | pass 16/16 |
| held input forgotten as its interval closes (62) | – | – | – | – | – | – | – | – |
| held input lost as its state is left | – | pass 1/1 | – | – | – | – | pass 1/1 | pass 1/1 |
| held input discarded, condition false (63) | – | – | – | – | – | – | – | – |
| lone initiate flag passed over (64) | – | – | – | – | – | – | – | – |
| block episodes (accepted starts) | – | fail 0/2 (0/0) | – | – | mixed 6/10 (6/10) | – | mixed 6/12 (6/10) | mixed 7/12 (7/12) |
| bash episodes (accepted starts) | – | – | – | – | fail 0/4 (0/4) | – | fail 0/4 (0/4) | fail 0/3 (0/3) |
| sprint episodes (accepted starts) | – | – | – | – | fail 0/4 (0/4) | – | fail 0/4 (0/4) | mixed 1/4 (1/3) |
| sneak episodes (accepted starts) | – | – | – | – | pass 1/1 (1/1) | – | pass 1/1 (1/1) | mixed 1/2 (1/2) |
| jump episodes (accepted starts) | – | – | – | – | fail 0/2 (0/2) | – | fail 0/2 (0/2) | fail 0/1 (0/1) |
| the other four timers | – | – | – | – | – | – | – | – |

#### The new measures, plain

| measure | `44ae2707` | `9c127790` | `62086fda` | `c235c28d` | `87c29735` | `c314eabc` | held out | fitted |
|---|---|---|---|---|---|---|---|---|
| GUESS 65, single | – | – | – | – | – | – | – | – |
| GUESS 65, second combo inside | – | – | – | – | – | – | – | – |
| GUESS 65, left by another blend | – | – | – | – | – | – | – | – |
| GUESS 65, cut short | – | – | – | – | – | – | – | – |
| GUESS 65, bAttached, weapon/magic switch | – | – | – | – | – | – | – | – |
| GUESS 65, bAttached, elsewhere | – | – | – | – | – | – | – | – |
| input held (62) | – | – | – | – | – | – | – | – |
| held input forgotten as its interval closes (62) | – | – | – | – | – | – | – | – |
| held input lost as its state is left | – | – | – | – | – | – | – | – |
| held input discarded, condition false (63) | – | – | – | – | – | – | – | – |
| lone initiate flag passed over (64) | – | – | – | – | – | – | – | – |
| block episodes (accepted starts) | – | fail 0/2 (0/0) | – | – | fail 0/10 (0/10) | – | fail 0/12 (0/10) | fail 0/12 (0/12) |
| bash episodes (accepted starts) | – | – | – | – | fail 0/4 (0/4) | – | fail 0/4 (0/4) | fail 0/3 (0/3) |
| sprint episodes (accepted starts) | – | – | – | – | fail 0/4 (0/4) | – | fail 0/4 (0/4) | fail 0/4 (0/3) |
| sneak episodes (accepted starts) | – | – | – | – | pass 1/1 (1/1) | – | pass 1/1 (1/1) | mixed 1/2 (1/2) |
| jump episodes (accepted starts) | – | – | – | – | fail 0/2 (0/2) | – | fail 0/2 (0/2) | fail 0/1 (0/1) |
| the other four timers | – | – | – | – | – | – | – | – |

#### Alternatives, full (verdict, errors with the engine > with the alternative)

| alternative | `44ae2707` | `9c127790` | `62086fda` | `c235c28d` | `87c29735` | `c314eabc` | held out | fitted |
|---|---|---|---|---|---|---|---|---|
| 53 no timer | pass 4 > 22 | pass 458 > 460 | pass 8 > 31 | – | pass 26 > 31 | pass 0 > 12 | pass 496 > 556 | pass 348 > 447 |
| 53 fires past the time | fail 4 > 2 | – | fail 8 > 6 | – | – | – | fail 12 > 8 | – |
| 53 float64 sum | fail 4 > 2 | – | fail 8 > 6 | – | – | – | fail 12 > 8 | – |
| 53 activating step does not count | pass 4 > 40 | pass 458 > 462 | pass 8 > 51 | – | pass 26 > 36 | pass 0 > 24 | pass 496 > 613 | pass 348 > 540 |
| 54 count and alarm kept | pass 4 > 20 | pass 458 > 459 | pass 8 > 29 | – | pass 26 > 30 | pass 0 > 10 | pass 496 > 548 | pass 348 > 434 |
| 54 unraised count resumes | – | – | pass 8 > 14 | – | – | – | pass 8 > 14 | – |
| 55 off | pass 4 > 5 | – | pass 8 > 26 | – | pass 26 > 27 | pass 0 > 1 | pass 38 > 59 | pass 41 > 50 |
| 55 input frame not taken off | – | – | fail 8 > 7 | – | – | – | fail 8 > 7 | – |
| 56 reached again starts over | – | – | pass 8 > 14 | – | – | – | pass 8 > 14 | pass 1 > 4 |
| 60-64 off (flags ignored) | – | pass 458 > 1134 | – | pass 49 > 113 | – | – | pass 507 > 1247 | pass 279 > 699 |
| 61 off | – | pass 458 > 610 | – | pass 49 > 77 | – | – | pass 507 > 687 | pass 279 > 539 |
| 62 dropped, not held | – | pass 458 > 1250 | – | pass 49 > 118 | – | – | pass 507 > 1368 | pass 279 > 687 |
| 63 end of the opening step | – | pass 458 > 954 | – | pass 49 > 100 | – | – | pass 507 > 1054 | pass 279 > 596 |
| 63 before the next step's inputs | – | pass 458 > 920 | – | pass 49 > 96 | – | – | pass 507 > 1016 | pass 279 > 578 |
| 63 one step later | – | pass 458 > 928 | – | pass 49 > 99 | – | – | pass 507 > 1027 | pass 279 > 583 |
| 65 old GUESS 50 order | – | pass 458 > 518 | – | pass 49 > 59 | – | – | pass 507 > 577 | pass 317 > 361 |
| 65 assigned again after the blend | – | pass 458 > 460 | – | tie 49 > 49 | – | – | pass 507 > 509 | – |
| 65 on the step the blend ends | – | pass 458 > 516 | – | pass 49 > 59 | – | – | pass 507 > 575 | pass 317 > 361 |
| 65 every assignment waits | – | pass 458 > 474 | – | pass 49 > 53 | – | – | pass 507 > 527 | pass 598 > 638 |

Not exercised on any of the twenty-five: 55 timer through any blend; 62 held past the trigger interval; 64 flag ignored; 64 held; 63 condition not read again; 65 a cut of no length ends the hold.

#### Alternatives, plain (verdict, errors with the engine > with the alternative)

| alternative | `44ae2707` | `9c127790` | `62086fda` | `c235c28d` | `87c29735` | `c314eabc` | held out | fitted |
|---|---|---|---|---|---|---|---|---|
| 53 no timer | pass 287 > 289 | pass 2078 > 2080 | pass 309 > 322 | – | pass 376 > 380 | pass 291 > 293 | pass 3341 > 3364 | pass 1840 > 1937 |
| 53 activating step does not count | pass 287 > 291 | pass 2078 > 2082 | pass 309 > 332 | – | pass 376 > 384 | pass 291 > 295 | pass 3341 > 3384 | pass 1840 > 2028 |
| 54 count and alarm kept | pass 287 > 288 | pass 2078 > 2079 | pass 309 > 321 | – | pass 376 > 380 | pass 291 > 292 | pass 3341 > 3360 | pass 1840 > 1925 |
| 54 unraised count resumes | – | – | pass 309 > 315 | – | – | – | pass 309 > 315 | – |
| 55 off | pass 287 > 288 | – | pass 309 > 321 | – | pass 376 > 377 | pass 291 > 292 | pass 1263 > 1278 | pass 605 > 614 |
| 55 input frame not taken off | – | – | fail 309 > 308 | – | – | – | fail 309 > 308 | – |
| 56 reached again starts over | – | – | – | – | – | – | – | pass 69 > 72 |

Not exercised on any of the twenty-five: 53 fires past the time; 53 float64 sum; 55 timer through any blend; 60-64 off (flags ignored); 61 off; 62 dropped, not held; 62 held past the trigger interval; 63 end of the opening step; 63 before the next step's inputs; 63 one step later; 64 flag ignored; 64 held; 63 condition not read again; 65 old GUESS 50 order; 65 assigned again after the blend; 65 on the step the blend ends; 65 every assignment waits; 65 a cut of no length ends the hold.
