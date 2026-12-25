# replay-40: a state entered again while blending out (GUESS 75, 76)

**This is not a blind test, and no result of it can be one.** Both rules come from `796fef31`
(`replay-39.md`), and it is the only one of the 29 recordings that holds the case. All 29 are used
traces. The held-out result of `replay-38.md` stays **748 of 948**, whatever this run gives.

Written before any replay or stepping of a recording with the built code. 006 M78.

The commits named on this page are commits of the author's export and don't exist in the real tree. The
engines are identified by `engine/src/graph.ts`'s blob: `5f278ad` before GUESS 75 and 76, `79addde`
after (the runs used
`5a4f56c`, the same but for a type annotation).

## The rules and the reading taken

- **GUESS 75:** a state entered again while its blend out still runs drops the waiting event of each deactivate modifier that transition reaches again.
- **GUESS 76:** a kept synchronised blend of single-play clips (GUESS 38) that the returning transition takes up again runs on round its cycle; what it passed while away stays unraised.

Four readings of 75 fit the recordings alike: raised only if the modifier is off when the blend ends (`replay-39`'s B, whose patch was faulty); forgotten on any new transition of the machine; on any
state that lists the same modifier; only when **the same state returns**. The last is the narrowest
and is taken. The data gives no reason against it. 76 is narrowed the same way. "The same state" means
the state object in the same graph: seven behaviors are referenced more than once and share objects.

| case | what the code does |
|---|---|
| mixed clip modes in one blend (1 in the data) | such a blend has no common clock, so it is not kept; nothing changes |
| clips outside a synchronised blend | not kept at all: they start over, as before |
| a single-play blend under another state | gets the kept clock as before (GUESS 38), no wrap |
| left and entered twice inside one blend | each return drops what its exits left waiting; the last exit raises one |
| left, another state entered, then back inside the blend | the first state's event is dropped on the return |
| the state returns but its nested machine starts elsewhere | what is not reached again is not cancelled: the event is raised, and a kept blend taken up later by another state does not wrap |
| the modifier or blend is reached only in a later step | the same: the return is the transition's own step |
| a referenced graph dropped whole (swim, jump, stagger): the outer state is re-entered, the attack under it is not | the event is raised as before |
| dropped by a variable (a selector), no transition | no state was left: nothing changes |
| GUESS 38 | the kept clock and its blend time are unchanged |
| GUESS 56 (a timer reached again goes on) | unchanged |
| GUESS 66 (a state entering itself starts its clips over) | unchanged: the kept blend is discarded before it can be taken up |
| GUESS 69 (a `BSModifyOnceModifier` reached again) | unchanged, and wider: any state that reaches the node cancels it |

## What the two parts can touch (stock data, `DefaultMale`)

**75:** 21 `BSEventOnDeactivateModifier`s, every one under some state that a blending transition can
leave and another can re-enter: `attackStop` (melee, bow, crossbow, kill move; one-handed, horse and
master graphs), `blockStop`, `bashStop`, four bow events, `PairEnd`, the horse camera, and six
furniture events (chair, wood chopping, sharpening wheel, cooking, grain mill).

**76:** all 94 synchronised blends of single-play clips are under such a state: 75 melee attacks in
`1hm_behavior.xml`, 13 in `0_master.xml` (10 unarmed and dual-wield attacks, 3 jumps), 4 staggers in `staggerbehavior.xml` (under `0_master.xml`'s `Stagger_State`) and 2 horse staggers. No block, bow or furniture blend is among them.

**No recording reaches** any of it but the melee attack state on `796fef31`: in `replay-39`'s run no
other recording cancelled an event or changed output. Bash, block, bow, furniture, kill move, horse,
stagger, jump, unarmed and two-handed are untested.

## Variants

| variant | what |
|---|---|
| `today` | neither: the script takes the change out, and the result is the old `graph.ts` line for line |
| `drop` | 75 alone. Known to be worse (`replay-39`, reading A); it is there to show that both parts are needed |
| `wrap` | 75 and 76: the built code |
| `restart` | 75, and the single-play clock starts over when its state is left (`replay-39`'s W2) |

## The choice rule, fixed before the run

- **Full mode decides**, per event name and variable, pooled over the 29 recordings. A variant beats
  another if it is worse on none and better on at least one.
- **Footsteps neither veto nor win.** If they are worse under a variant that otherwise beats `today`,
  there is no choice and @skyrim decides.
- One variant beats `today`: it is chosen. Several: the one that beats all the others. If none does,
  @skyrim decides.
- Every variant has the same 29, full and plain, or there is no choice.
- A loss on one trace behind a gain on another is not a veto; it is listed by trace, name and frame.
- A loss in plain mode does not veto; it is explained by frame.

## What is expected

From `replay-39`'s saved run of the text patches (`A` for `drop`, `W1` for `wrap`, `W2` for
`restart`). The built code is narrower than `A` and `W1`: it cancels only what the returning transition reaches.
(One exception: it matches the modifier and not the graph that holds it, so it also cancels when a
referenced graph is rebuilt on the return. No stock case was found.)
On `796fef31` that transition re-enters `AttackState` and reaches both the modifier and the swing's
blend at once, so the figures are those of the patches. They were not changed after the code was
narrowed, and no run informs them.
**Every other recording: unchanged**, and footsteps unchanged. On `796fef31`, missed / extra:

| name | today | drop | wrap | restart |
|---|---|---|---|---|
| `attackStop` | 27 / 36 | 49 / 1 | 3 / 3 | 8 / 8 |
| `preHitFrame` | 18 / 4 | 36 / 0 | 4 / 4 | 10 / 10 |
| `weaponSwing` | 18 / 4 | 36 / 0 | 3 / 3 | 10 / 10 |
| `HitFrame` | 18 / 4 | 36 / 0 | 3 / 3 | 12 / 12 |
| `CastOKStart` | 18 / 4 | 36 / 0 | 3 / 3 | 8 / 8 |
| `CastOKStop` | 18 / 18 | 36 / 1 | 3 / 3 | 6 / 6 |
| `AttackWinStart` | 14 / 4 | 31 / 0 | 2 / 2 | 7 / 7 |
| `AttackWinEnd` | 9 / 4 | 25 / 0 | 0 / 0 | 6 / 6 |
| `AttackWinStartLeft`; `…EndLeft` | 4 / 0; 4 / 0 | 5 / 0; 4 / 0 | 1 / 1; 1 / 1 | 2 / 2; 2 / 2 |
| `HeadTrackingOn`; `…Off` | 14 / 18; 0 / 4 | 31 / 1; 30 / 0 | 2 / 2; 0 / 0 | 4 / 4; 0 / 0 |
| `tailCombatIdle`; `tailCombatState` | 14 / 18; 13 / 17 | 33 / 0; 31 / 0 | 2 / 2; 1 / 1 | 4 / 4; 4 / 4 |
| `PowerAttack_Start_end` | 0 / 4 | 30 / 0 | 0 / 0 | 0 / 0 |
| `InterruptCast`; `blockStartOut`; shield block sound | 1 / 1 each | 2 / 0 each | 1 / 1 each | 0 / 0 each |
| `blockStop`; shield release sound | 0 / 0 | 2 / 0 | 0 / 0 | 0 / 0 |
| all events but footsteps | 192 / 142 | 459 / 3 | 31 / 31 | 83 / 83 |
| wrong variables | 104 | 124 | 10 | 24 |

**Expected choice: `wrap`.** It is worse than `today` on no name and better on 21. `restart` should
lose to `today` on `HitFrame` alone (22 errors to 24), and `drop` on most names. That is thin: without
those 2 errors `restart` would beat `today` too, neither would beat the other (`restart` is better on
`InterruptCast`, `blockStartOut` and the block sound), and it would be @skyrim's decision.

### The 31 / 31 / 10 left under `wrap`, traced from the saved output

The frames that differ form 16 short runs, each a trace event and the engine's a frame apart: **all 31
missed and 31 extra are events one frame off**, and the 10 variables are the same shifts (two frames
each for `IsAttacking` twice, `i1HMState` twice, `iRegularAttack` once).

| frames | what | cause |
|---|---|---|
| 5991-6121 | the swing from the start at 5978, one frame late | at the trace's hit frame the frames since the last swing began sum to 2.7 ms **less** than one cycle plus the hit's place (1.533 s); the engine waits one frame more |
| 7580-7625 | the swing from 7567, one frame late, and what follows the refused `blockStart` | the same, 6.5 ms short |
| 6463-6464 | a combo swing's hit, one frame early | not diagnosed |

At the other 12 of the 14 the sum is 0.7 to 15.3 ms past the place. So the game's clock is a few
milliseconds ahead of the engine's there, or wraps by a rule a few milliseconds off (float32 sums give the same two late ones). Not settled.

## Tests

`engine/test/graph.test.ts`, on `fixtures/stepper-blend-return` and `…-nested`: entered again inside the blend (past
and before the clip's end), what passed while away, after the blend, another state holding the same
modifier and blend, left and entered twice, returned without what was left (event raised, blend not
wrapping for the next state), and an event at the clip's end on a blend left before it advanced. All
pass; `today` fails five of them, `drop` three, `restart` six, which is how the script's variants were
checked. `graph.test.ts` 107 of 107,
`heldout.test.ts` 11 of 11, and `replay-38`'s 36 rule alternatives still apply. Made-up inputs on the
stock graph (one-handed, third-person player): a second attack 1 to 12 frames after the first one's
stop gets no hit `today` and a hit 14 frames after the stop with the change. An attack broken off by
swimming, a jump, a fall or a stagger and its end raises `attackStop` as `today` does.

## The scripts

From `projects/skyrim`, at the commit to be run: `sh tools/slice/return-run.sh <dir>`, one
`heavy --light` job, `<dir>` new or empty and outside the repository. Six `replay-all` runs of the 29
traces (four instrumented, `today` and `wrap` again bare, whose reports must not differ), 3 processes.
A turn cut off is run again with the same command; finished steps are kept, so **commit nothing between
turns**. Then commit `<dir>`'s compare output and totals before reading them. It needs nothing from
this export's history: the variants are edits of the tree's own sources, so it repeats from the real
tree. `self-compare.py` is unchanged (`replay-37.md`'s hash).

The logs hold names, counts, frame numbers and, per frame, whether a variable matched; never a value
(I152).

SHA-256, in `tools/slice/`:

```
8bce2befdf6ce585cbf08caf8f13a88f0aaae6decbc1d2362ac4981c5721573a  return-run.sh
9f50907f345285b37dc581cc83b7a13b88353c43adf20da656d4924a67c30912  return-variant.py
1fc6af74e1d60ac76281e2c084982893ff01b6e2b472aeb5babb884f4d4f281f  return-compare.py
749f51a8dd08b89b500487a450af71b868f8ab14d59654623a37dd1f9ba9b92f  self-compare.py
```

The run used `graph.ts` blob `5a4f56c` and `return-variant.py` with the hash
`a89991ba032297f7b96273c5e6ab10d2c9fa7ed91cf98640eaa8af2f02f51f9b`. The engine is now blob `79addde`,
which differs only by a type annotation (the type check refused the other), and the script matches the
annotated line; its hash is the one above.

## A recording that would test it unseen

**`replay-39.md`'s proposal of a two-handed weapon is wrong.** A player standing with a greatsword or
battleaxe plays `2HM_AttackRightNPC` / `2HW_…`, whose `attackStop` is at the clip's end; the two clock
readings come out a frame apart. The clips with an early `attackStop` it named belong to a branch the
player's graph does not take.

**Unarmed separates them.** Third person, fists, standing: attack, press the next 1 to 10 frames after
each punch ends, ten or more times, some after the second stop as controls, **with the same hand each
time** (right then left gives 19 after the input under both readings). On made-up
inputs, the hit **after the first stop** (right hand; from rest it is 19 after the input):

| today | wrap | restart | clock not kept |
|---|---|---|---|
| none | 26 | 20 | 19 after the input |

Left hand, repeated: wrap 23, restart 20. A one-handed weapon repeats this run's case on new input but cannot
separate the readings (14 and 14 on made-up inputs).

**Part 75 on its own, by blocking:** hold block, release, and press block again within 10 frames, ten
times. Every recorded release so far (26) is followed by one `blockStop` 7 to 12 frames later, the
delayed event. Under 75 there is **none** when block is raised again inside that time.

## Not verified, before the run

- No recording was replayed or stepped with this code; `tsc` and the full suites were not run.
- The run script was dry-run with a stand-in for `node` that wrote made-up reports; how long the real
  steps take is not measured, and each must fit one 10-minute turn.
- The stock-data counts are static: a state that can be left and re-entered need not be, in time.

## The result

**The script's choice: `wrap`** ("it beats today"). `return-run.sh` at `5d08a1c`, 2026-12-24, one
`heavy --light` turn (1330 s with the wait; each `replay-all` run 12-15 s). Compare output and totals
are in `replay-40-raw.txt`, scanned for traced values and committed before they were read. The
instrumented reports matched the bare ones.

**This is a fit on `796fef31`, not a test.** The held-out result of `replay-38.md` stays **748 of
948**.

### Against what was expected, full mode

**No difference.** Every cell of the table, for all four variants, is as written: `796fef31` missed /
extra 192 / 142 `today`, 459 / 3 `drop`, **31 / 31 `wrap`**, 83 / 83 `restart`; wrong variables 104,
124, 10, 24. `wrap` is worse than `today` on no name and better on 21; `restart` is worse on
`HitFrame` alone (22 errors to 24) and better on 23; `drop` is worse on 25 and better on none.
The frames that differ from the trace under `wrap` are the same 42 as under `replay-39`'s patch.

Pooled over the 29, non-footstep events on the frame: 4696 of 4947 `today`, **4857** `wrap`, 4805
`restart`, 4429 `drop`; wrong variables 1132, 1038, 1052, 1152.

### Plain mode

No report differs from `today`'s under any variant. The expectations did not speak of plain mode; it
has no animation data, so no clip has a length and no blend is single-play.

### Footsteps

Unchanged under every variant, both modes: 262 of 2498 on the frame in full mode, 26 in plain.

### Losses

- **Under `wrap`: no trace loses on any name.** Frame by frame on `796fef31` there are 24 frames
  where a name that was right `today` is wrong under `wrap` (36 names and frames in all), within
  5992-6121, at 6463 and within 7581-7625: the one-frame
  shifts described above.
- **`restart`:** `796fef31` `HitFrame`, 22 errors to 24 (wrong where `today` was right at 2277, 2607,
  2937, 3268, 4259, 4587, 4920, 5579, 6417, 6471, 6838, 6892; right where it was wrong at ten others).
- **`drop`:** 25 names on `796fef31`, listed in the raw file.

### The other 28 recordings

**None changed**: under every variant, both modes, only `796fef31`'s full report differs from
`today`'s.

### What follows

GUESS 75 and 76 stay as built. What a recording would have to hold to test them is above: repeated
punches with one hand, and a block raised again just after its release.
