# The twenty-fourth pass: the second held-out test

006 M78. A prediction test of the engine with GUESS 1-56 and 60-64, on traces recorded after the
rules and seen by none of them. `replay-21.md` is the first such test. **No engine change**,
whatever it shows. Clean side (D289): sources are the converted behavior XML, the animation and
speed data, `model/`, `engine/`, `docs/` and the crossed traces in
`~/skyrim-data-extracted/clean/`.

This page holds counts, names, frame numbers and offsets, node, state, event and variable names,
three times from the stock data (the walk timer's 0.4 s alarm, the stop blend's 0.3 s and the combo
blend's 0.15 s), the places
of the direction blends' children and the
largest difference between the two sides' `SpeedDamped` values (I152). No traced variable value is
repeated. The results add walk lengths and gaps between walks in seconds and frames (from `dt` and
input records), and the lag of a late write in frames.

## Result

Four traces, released after the measures were committed: `7313f2cc` (sword combos, with walks),
`58f6fdb4` (straight walks of many lengths), `d4028199` (left-hand and right-hand attacks) and
`42e6dc52` (diagonal walks). Their names, as the traces give them: `combat-1hm-combo-timing`,
`loco-idle-timing`, `combat-lefthand-power`, `loco-diagonal-speeds`. At most 14 of a trace's inputs
(on `42e6dc52`) are on the same frame with the same name in any one fitted trace: 3 of 92 on
`7313f2cc`, 1 of 52 on `58f6fdb4`, 2 of 24 on `d4028199`, 14 of 78 on `42e6dc52`. That measure
understates the last: with `8b84f0f0`'s inputs moved 180 frames earlier, 50 of the 78 fall within 2
frames of one with the same name (45 on the same frame). No engine change.

With both data files, 687 of 690 `out.evt` instances other than footsteps are on the trace's frame
(99.6%, fitted 97.6%). Footsteps within 4 frames are 102 of 192 (53.1%, fitted 76.4%): 70 of 74 on
the three traces without diagonals, 32 of 118 on the diagonal one. Variables are 1164 ok / 315
wrong (78.7%, fitted 91.9%); without `SpeedDamped` 676 / 48 (93.4%, fitted 99.5%).

- **The hold timing (GUESS 62-63) survives.** 12 accepted attack inputs arrived after a swing and
  before its window (fitted: 1). All 12 are reproduced, every attack event at the trace's offset,
  but only 10 of them test the release: one power attack was never held (`7313f2cc` 2280), and the
  input held before it (2265) comes out the same if it is dropped or released a step off. With the
  refused inputs fed, as the harness does, six test it on their own (`7313f2cc` 1487, 1526, 3929,
  3967; `d4028199` 964, 1007). For the other four (`7313f2cc` 887, 1164, 3068, 3474) a refused press
  takes over the hold: with it fed, leaving the accepted press out changes nothing, so they show the
  accepted press's hold only with refused inputs left out. The 10 releases come 14 to 31 frames
  after the input. On a copy, releasing a step earlier or later, or not holding, loses exactly those
  10, with refused inputs fed or left out (windows ending at the next accepted action input). Not tested: forgetting a held input when the trigger
  interval closes, or discarding it because its condition is false at release.
- **The timer (GUESS 53-56) survives stops of varied length.** 32 of 32 `IdleOffsetStop` are on the
  trace's frame, none extra. 29 of them come from the timer: with it off, three remain (`7313f2cc`
  678, `58f6fdb4` 1934, `d4028199` 258). All 44 walks pass, lasting from 0.33 s to 7 s, but 15 of
  them with no event on either side. Two have the alarm in the stop blend. Two restarted within
  0.3 s, and only the one at `58f6fdb4` 757 tests GUESS 56: restarting the timer there raises an
  event at 780 that the trace does not have. No walk stopped before the alarm could fire (under
  0.1 s), so that case is still untested.
- **Diagonal walks fail again (GUESS 35).** Walks between two direction children have 30 of 116
  steps within 4 frames (fitted 186 of 356), with medians from -9 to +20 frames. The directions are
  not new: fitted traces walk all four, so no new direction was tested. **No claim is made about new
  speeds.** A walk's speed was not a measure fixed in advance, and which walks count as new depends
  on how it is taken. On a copy, "forward wins the wrap" (`replay-15.md`) puts the medians of all 16
  diagonal walks at -2 or -1, the lateness the two straight walks already had. This trace gets no
  `WeapEquip` input and draws no weapon.
- **Combo assignments fail (GUESS 50), as in `replay-21.md`.** 0 of 16 as defined: at every combo
  the engine writes `iRegularAttack` or `bLeftHandAttack` 9 or 10 frames before the trace does.
- **Not reached:** GUESS 64; forgetting a held input when its trigger interval closes (62);
  discarding one because its condition is false at release (63; none of the 10 releases found it
  false); resuming an unraised timer count (54);
  `>` against `>=` and float32 against float64 (53); the blend's mode and the input frame's `dt`
  (55); the other timers; an input after the window closed; a walk stopped before the alarm. No
  trace blocks, bashes, sprints, sneaks or jumps. The alternatives cover GUESS 53-64 only: the
  earlier rules were not tried one by one.

**The measures and the fitted rates below were written and committed before any held-out trace was
released.** Only the fifteen older traces were opened. The measures and the fitted rates are as
committed then; what follows them, and "Result" above, was added after.

## Running it

`tools/slice/heldout.ts` computes everything here. It runs the engine of its own checkout, and
makes each rule alternative by patching a temporary copy.

```sh
node tools/slice/heldout.ts score <trace id> <dir>/<trace id>.json      # once per trace
node tools/slice/heldout.ts report fitted -- <dir>                      # the fifteen, pooled
node tools/slice/heldout.ts report all=<id>,<id> <id>=<id> ... -- <dir> # held out, pooled and alone
```

Its event and variable totals were checked against `engine/src/replay.ts`'s CLI on all fifteen
traces in all three modes (45 of 45 equal), and its walk table gives `replay-21.md`'s rows for
`91a8322e`, a fitted trace now. The harness (`replay.ts`) feeds every input, refused ones too.

The held-out run is on exactly the released traces, after checking that `engine/`, `model/` and the
script are as in the last commit before the release. A trace that fails to replay is reported as such.

## The measures

### Modes

Commands as `replay-9.md` "Commands".

| mode | data files | note |
|---|---|---|
| bare | none | what `replay-21.md` calls "plain" |
| plain | `--speed-data` | `replay-9.md`'s plain |
| full | `--speed-data`, `--anim-data` | |

**Changed from `replay-21.md`:** its "plain" passed no data file. To compare with it, use "bare".
On the fitted traces the two differ in footsteps (14 and 10 on the frame) and in variables (speed
data is what makes `SpeedSampled` right), not in other events. Only the measures 1-4 are given for
bare. The script reads one graph, the first `graph` record's actor and graph.

### 1-4. `replay-21.md`'s measures

1. **Events on the exact frame:** same-frame `out.evt` over the trace's count, in two parts:
   footsteps (`FootLeft`, `FootRight`) and all other names (`FootSprintLeft`/`Right` among them).
   Every count of three is same frame / engine / trace. (`replay-22.md` and `replay-23.md` count
   `FootSprint*` with the footsteps, so their non-footstep totals are smaller.)
2. **Footsteps by offset:** `replay-10.md`'s pairing: each trace step, in frame order, takes the
   nearest engine step of the same name within 20 frames that no earlier one has taken (the
   earlier of two equally near). A walk is the trace's steps from one `moveStart` input's frame
   (refused ones included) up to the next's, and the steps before the first are one more; its offset is the median of engine frame minus trace frame over its
   paired steps (the upper middle one on an even count). Counts on the frame and within 1, 2 and 4
   are over all trace steps.
3. **Values:** `out.var` ok / wrong as the harness counts them (a frame where only one side writes,
   or the values differ, is wrong), the wrong ones by name, and the same without `SpeedDamped`.
   For `SpeedDamped`: the frames both sides write and differ, and the largest difference.
4. **Comparison:** each rate against the fitted rate, same mode.

A walk is **on** a direction child if every `Direction` in effect over its steps is within 0.004
of an eighth, else **between** two. The eighths are where the stock data puts the children of the
walk's direction blends (those a `BSCyclicBlendTransitionGenerator` drives by `Direction`, with a
period of 1): 0 to 0.875 in `MT_Direction_Blend` and `mt_behavior.xml`'s `Sneak_Direction_Blend`,
0.125 to 1 in `1hm_locomotion.xml`'s. (The swim, jump and attack blends on `Direction` have
quarters; they are not walk blends.) "In effect" is the last `in.var` at or before the walk's first
step and every one after it up to its last step. **Changes** marks a walk where one of these is more
than 0.008 from the first, around the circle. `replay-21.md`'s table had the same split without a
stated bound.

### 5. Walking and attacks apart

| part | event names | variables |
|---|---|---|
| walking | `FootLeft`, `FootRight`, `FootSprintLeft`, `FootSprintRight`, `IdleOffsetStop` | `SpeedSampled`, `SpeedDamped` |
| attack | `preHitFrame`, `weaponSwing`, `weaponLeftSwing`, `HitFrame`, `AttackWinStart`, `AttackWinStartLeft`, `AttackWinEnd`, `AttackWinEndLeft`, `attackStop`, `PowerAttack_Start_end`, `PowerAttackStop`, `blockStop`, `blockStartOut`, `bashStop`, `bashExit`, `InitiateWinBegin`, `InitiateWinEnd`, `CastOKStart`, `CastOKStop`, `InterruptCast` | `IsAttacking`, `IsAttackReady`, `iRegularAttack`, `bLeftHandAttack`, `IsBlocking`, `bAllowRotation`, `i1HMState` |
| other | every other name | every other name |

### 6. Action inputs, early ones included

An **action input** is an `in.evt` whose name starts `attackStart`, `attackPowerStart`,
`AttackStartH2H`, `bashStart`, `blockStart` or `blockStop`. Its **window** runs from its frame to
the frame before the next action input on a later frame (refused ones included), 121 frames at
most.

- An accepted one is **reproduced** if the attack events of part 5 in its window are the same, name
  and frame offset, on both sides. If neither side has any, there is **nothing to compare**.
- For an accepted attack start (nothing to compare or not), **preHit same** if the first
  `preHitFrame` from its frame to 120 frames after is at the same offset on both sides, or on
  neither.
- Its **phase** is read from the trace: the last of these `out.evt` on an earlier frame.
  `preHitFrame` or `PowerAttack_Start_end`: before swing. `weaponSwing` or `weaponLeftSwing`:
  swung, window not open. `AttackWinStart`(`Left`): window open. `AttackWinEnd`(`Left`): window
  closed. `attackStop`, `PowerAttackStop` or none: no attack.
- **The early input** is an attack start in "swung, window not open": the case GUESS 61-63 are
  about. It passes if it is reproduced and preHit is the same; with none, not exercised.
- **Combo assignments** (GUESS 50): for an accepted attack start in "window open" or "swung", pass
  if the writes of `iRegularAttack` and `bLeftHandAttack` in its window are the same (frame and
  value) on both sides. One where neither side writes either is not counted; with none counted, not
  exercised.
- An accepted action input, or a release (a name ending `Release`), is **ignored** by the engine if
  leaving it out changes nothing in the engine's output.

Without clip triggers, plain has no attack events to speak of; read this measure in full.

### 7. The walk timer (`IdleOffsetStop`, GUESS 53-56)

`IdleOffsetStop` instances are paired as footsteps are, and the offsets listed. Then, for each
**accepted** `moveStart`, up to the next accepted one, the walk **passes** if both sides raise the
event on the same frames (or neither raises it; the count of walks with the event on either side is
given too). By the time the walk lasts: the sum of `dt` over the frames from the `moveStart`'s up
to, not including, that of the first accepted `moveStop` on a later frame and before the next
accepted `moveStart`:

| class | time |
|---|---|
| alarm while walking | 0.4 s or more, or no stop |
| alarm in the stop blend | 0.1 to 0.4 s (GUESS 55) |
| stopped before the alarm | under 0.1 s: the blend ends first |
| restart (also in one of the above) | the last accepted `moveStop` at or before this frame is less than 0.3 s before it (GUESS 56) |

Against the sum's rounding the tests are: 0.3999 s or more, 0.0999 s or more, and under 0.2999 s.

A class with no walk is not exercised. The other timers (`BowRelease`, `BowReleaseFast`,
`blockStopInstant`, `GetUpStart`) are not exercised unless the trace or the engine raises one.

### 8. Refused inputs

The harness feeds `ok: false` inputs. Each is left out alone (`CyclicFreeze` and
`CyclicCrossBlend`: all of one name in a trace together) and the output compared. **Errors** are
non-footstep event instances only one side has on a frame, plus wrong variables.

| verdict | without the refused input |
|---|---|
| pass: engine unaffected | the output is identical |
| fail: the engine takes it | fewer errors |
| needed by the engine | more errors |
| no error either way | different output, as many errors |

The totals (all events, footsteps included, and variables) with every refused input of a trace left
out are given too.

### 9. Each new rule against its alternatives

For GUESS 53-56 and 61-64 the engine is run again with one rule changed. An alternative is
**exercised** on a trace if the event names or variable writes of any frame differ from the
engine's (event payloads are not compared, here or in measures 6 and 8).
**Pass:** the alternative has more errors (as in 8) on some exercised trace and fewer on none.
**Fail:** the reverse. **Mixed:** both. **Tie:** neither. A GUESS is "better than its
alternatives" if one passes and none fails or is mixed; an alternative not exercised says nothing
about it. Otherwise it is "mixed" if one is mixed and none fails, "an alternative is better" if one
fails, "tie" if the exercised ones all tie, and "not exercised". GUESS 60 is the bookkeeping the
others read and has no alternative of its own; "60-64 off" turns all five off and is reported as
its own line.

| alternative | what the engine does instead |
|---|---|
| 53 no timer | the timer raises nothing |
| 53 fires past the time | fires at `>` the alarm time, not `>=` |
| 53 float64 sum | sums the time in float64 |
| 53 activating step does not count | counts from the next step |
| 54 count and alarm kept | a stopped timer keeps count and raised alarm |
| 54 unraised count resumes | only a raised alarm starts over |
| 55 off | a timer stops with its state |
| 55 timer through any blend | runs on through a blend of any event mode |
| 55 input frame not taken off | runs on for the blend's whole duration |
| 56 reached again starts over | a timer reached again while running on restarts |
| 60-64 off (flags ignored) | interval flags are not read |
| 61 off | the trigger interval drops nothing |
| 62 dropped, not held | an input before the initiate interval is lost |
| 62 held past the trigger interval | a held input survives its trigger interval |
| 63 end of the opening step | released the step the initiate interval opens |
| 63 before the next step's inputs | released at the next step, before its inputs |
| 63 one step later | released two steps after the opening one |
| 64 flag ignored | a lone initiate flag does not gate |
| 64 held | a lone initiate flag holds the input |

## How the results will be reported

- Every held-out trace **alone and pooled**, with the fitted pool beside it, in the three modes.
- Walking and attacks apart (measure 5), with every walk and its median, every accepted action
  input that is not reproduced or has another preHit, every accepted action input or release the
  engine ignores, every such input in the phases "swung, window not open", "window open" or "window
  closed", refused ones included, and every refused input that changes the engine's output.
- Every event name that differs and every wrong variable, per trace, with its first frame.
- Every alternative of measure 9, "not exercised" ones included. Nothing is left out, and nothing
  is tuned after looking.
- For each trace, the most of its inputs that any one fitted trace has on the same frame with the
  same name: a rerun of an old script tests less than a new one.
- Failures by likely cause, each instance under the first that fits: (a) footsteps of walks between
  direction children (GUESS 35); (b) footsteps 1-2 frames early or late, any walk; (c) an attack
  input's window (GUESS 3, 60-64); (d) assignments at a combo blend (GUESS 50); (e) the walk timer
  (GUESS 53-56); (f) a refused input the engine takes; (g) `SpeedDamped`'s last bits (at most
  0.00005; the script counts the differing frames within that); (h) `replay-21.md`'s smaller ones (`blockStop` cut short, the block sound's condition,
  `BeginWeaponSheathe` early); (i) something the engine does not implement or the data cannot
  say (`engine/README.md` "Not done", `PickNewIdle`'s random start); (j) not diagnosed. A cause is
  stated as found only where a check on a copy shows it, and as likely otherwise. A rule made from
  such a look is no longer tested by that trace.

## Fitted rates

The fifteen older traces on this engine, pooled. All of them informed the rules (GUESS 53-64 were
made or chosen on them), so these are fits.

| measure | bare | plain | full |
|---|---|---|---|
| events, same frame, all | 569 / 2480 (22.9%) | 565 / 2480 (22.8%) | 1697 / 2480 (68.4%) |
| events, same frame, footsteps | 14 / 780 (1.8%) | 10 / 780 (1.3%) | 38 / 780 (4.9%) |
| events, same frame, not footsteps | 555 / 1700 (32.6%) | 555 / 1700 (32.6%) | 1659 / 1700 (97.6%) |
| events the engine raises, all / not footsteps | 726 / 575 | 729 / 575 | 2452 / 1674 |
| trace steps paired | 81 / 780 (10.4%) | 83 / 780 (10.6%) | 768 / 780 (98.5%) |
| steps on the frame | 13 (1.7%) | 9 (1.2%) | 38 (4.9%) |
| within 1 frame | 37 (4.7%) | 15 (1.9%) | 186 (23.8%) |
| within 2 frames | 38 (4.9%) | 39 (5.0%) | 496 (63.6%) |
| within 4 frames | 41 (5.3%) | 44 (5.6%) | 596 (76.4%) |
| walks with a median | 47 / 116 | 45 / 116 | 116 / 116 |
| walk medians 0 / within 1 / 2 / 4 | 5 / 21 / 22 / 24 | 3 / 6 / 22 / 26 | 8 / 24 / 89 / 93 |
| steps within 4, walks on / between | 26 of 424 / 15 of 356 | 26 of 424 / 18 of 356 | 410 of 424 / 186 of 356 |
| `out.var` ok / wrong | 1583 / 2430 (39.4% ok) | 2993 / 1017 (74.6% ok) | 3623 / 320 (91.9% ok) |
| the same without `SpeedDamped` | 1554 / 1950 (44.3%) | 2964 / 537 (84.7%) | 3418 / 16 (99.5%) |
| `SpeedDamped` differing where both write; largest | 13; 0.000015 | 13; 0.000015 | 303; 0.000031 |

| part (same / engine / trace; variables ok / wrong) | plain | full |
|---|---|---|
| walking | 93 / 237 / 884; 2790 / 480 | 139 / 882 / 884; 2966 / 304 |
| walking without `FootLeft`/`Right` | 83 / 83 / 104 | 101 / 104 / 104 |
| attack | 40 / 45 / 480; 4 / 272 | 478 / 483 / 480; 265 / 10 |
| other | 432 / 447 / 1116; 199 / 265 | 1080 / 1087 / 1116; 392 / 6 |

| measure 6 and 7 | plain | full |
|---|---|---|
| accepted action inputs reproduced | 0 / 85 | 83 / 85 (nothing to compare: 0) |
| attack starts reproduced; preHit same: no attack | 0 / 33; 0 / 33 | 32 / 33; 33 / 33 |
| the same: before swing | 0 / 23; 3 / 23 | 22 / 23; 23 / 23 |
| the same: swung, window not open (early) | 0 / 1; 0 / 1 | 1 / 1; 1 / 1 |
| the same: window open | 0 / 1; 0 / 1 | 1 / 1; 1 / 1 |
| the same: window closed | not exercised | not exercised |
| combo assignments | 0 / 2 | 0 / 2 |
| accepted action inputs the engine ignores | 81 of 85, and the 3 `bashRelease` | 0 |
| `IdleOffsetStop` paired at offset 0 / of the trace's; engine extra | 83 / 86; 0 | 86 / 86; 0 |
| walks passing: alarm while walking (with the event) | 119 / 121 (64 / 66) | 121 / 121 (66 / 66) |
| alarm in the stop blend (with the event) | 4 / 4 (4 / 4) | 4 / 4 (4 / 4) |
| stopped before the alarm | not exercised | not exercised |
| restart (with the event) | 5 / 5 (none has it) | 5 / 5 (none has it) |
| the other timers | not exercised | not exercised |

The two action inputs missed in full are `91a8322e` f5744 (the `blockStop` cut short of
`replay-21.md`) and `f88384db` f1817 (not diagnosed).

**Refused inputs** (263 in 95 groups). Plain: 77 pass, 16 fail, 2 change the output with no error
either way. Full: 92 pass, 3 fail (`JumpFallDirectional`, `f88384db` f1847-1849). With all left
out (13 traces have some), plain same-frame events go 549 to 548 and engine events 711 to 700,
variables 2957 / 914 to 2957 / 899; full, engine events 2229 to 2226, nothing else.

**Alternatives** on the fitted traces, errors with the engine > with the alternative, over the
exercised traces:

| alternative | plain | full |
|---|---|---|
| 53 no timer | pass, 8 traces, 643 > 711 | pass, 8 traces, 75 > 145 |
| 53 activating step does not count | pass, 8 traces, 643 > 773 | pass, 8 traces, 75 > 209 |
| 54 count and alarm kept | pass, 8 traces, 643 > 702 | pass, 8 traces, 75 > 135 |
| 55 off | pass, 5 traces, 537 > 543 | pass, 5 traces, 45 > 51 |
| 56 reached again starts over | pass, 1 trace, 1 > 3 | pass, 1 trace, 1 > 3 |
| 60-64 off | not exercised | pass, 1 trace, 2 > 45 |
| 61 off | not exercised | pass, 1 trace, 2 > 29 |
| 62 dropped, not held | not exercised | pass, 1 trace, 2 > 48 |
| 63 end of the opening step | not exercised | pass, 1 trace, 2 > 35 |
| 63 before the next step's inputs | not exercised | pass, 1 trace, 2 > 33 |
| 63 one step later | not exercised | pass, 1 trace, 2 > 34 |
| 53 fires past the time; 53 float64 sum; 54 unraised count resumes; 55 through any blend; 55 input frame not taken off; 62 held past the trigger interval; 64 flag ignored; 64 held | not exercised | not exercised |

Wrong `out.var` by name, full (ok / wrong): `SpeedDamped` 205 / 304, `bIdleBeforeConversation`
82 / 2, `bHeadTrackSpine` 80 / 2, `bVoiceReady` 28 / 2, `IsBlocking` 14 / 2, `iRegularAttack`
9 / 2, `IsAttacking` 31 / 2, `bAllowRotation` 24 / 2, `bLeftHandAttack` 2 / 2; every other variable
is right.

## The held-out traces

Run on the four released traces (sha256 checked), with `engine/`, `model/` and `heldout.ts` as in
c829cc56. The script's output was committed before any failure was looked into:
`replay-24-raw.txt`. It also has what is not repeated here: for bare and plain, every event name
that differs with its first frame, and for plain, every action input not reproduced. The script's totals equal `replay.ts`'s on all 12 trace and mode
pairs.

Cells are same frame / engine / trace for events and ok / wrong for variables. "Fitted" is the
fifteen older traces.

#### Bare

| measure | `7313f2cc` | `58f6fdb4` | `d4028199` | `42e6dc52` | held out | fitted |
|---|---|---|---|---|---|---|
| events, all (same / engine / trace) | 22 / 29 / 329 | 68 / 83 / 150 | 9 / 11 / 195 | 90 / 90 / 208 | 189 / 213 / 882 | 569 / 726 / 2480 |
| footsteps | 1 / 8 / 28 | 3 / 18 / 43 | 0 / 2 / 3 | 0 / 0 / 118 | 4 / 28 / 192 | 14 / 151 / 780 |
| not footsteps | 21 / 21 / 301 | 65 / 65 / 107 | 9 / 9 / 192 | 90 / 90 / 90 | 185 / 185 / 690 | 555 / 575 / 1700 |
| steps paired | 4 / 28 | 17 / 43 | 2 / 3 | 0 / 118 | 23 / 192 | 81 / 780 |
| steps on the frame | 1 | 3 | 0 | 0 | 4 | 13 |
| within 1 | 4 | 8 | 1 | 0 | 13 | 37 |
| within 2 | 4 | 8 | 1 | 0 | 13 | 38 |
| within 4 | 4 | 9 | 1 | 0 | 14 | 41 |
| walks with a median; medians 0 / 1 / 2 / 4 | 4 / 6; 1 / 4 / 4 / 4 | 9 / 19; 0 / 2 / 2 / 3 | 1 / 1; 0 / 0 / 0 / 0 | 0 / 18; 0 / 0 / 0 / 0 | 14 / 44; 1 / 6 / 6 / 7 | 47 / 116; 5 / 21 / 22 / 24 |
| within 4, walks on a child | 4 of 28 | 9 of 43 | 1 of 3 | 0 of 2 | 14 of 76 | 26 of 424 |
| within 4, walks between | 0 of 0 | 0 of 0 | 0 of 0 | 0 of 116 | 0 of 116 | 15 of 356 |
| `out.var` ok / wrong | 21 / 925 | 41 / 215 | 4 / 66 | 52 / 150 | 118 / 1356 | 1583 / 2430 |
| without `SpeedDamped` | 21 / 170 | 41 / 215 | 4 / 66 | 52 / 150 | 118 / 601 | 1554 / 1950 |
| `SpeedDamped` differing; largest | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 13; 0.000015 |

#### Plain

| measure | `7313f2cc` | `58f6fdb4` | `d4028199` | `42e6dc52` | held out | fitted |
|---|---|---|---|---|---|---|
| events, all (same / engine / trace) | 21 / 29 / 329 | 65 / 84 / 150 | 9 / 11 / 195 | 90 / 90 / 208 | 185 / 214 / 882 | 565 / 729 / 2480 |
| footsteps | 0 / 8 / 28 | 0 / 19 / 43 | 0 / 2 / 3 | 0 / 0 / 118 | 0 / 29 / 192 | 10 / 154 / 780 |
| not footsteps | 21 / 21 / 301 | 65 / 65 / 107 | 9 / 9 / 192 | 90 / 90 / 90 | 185 / 185 / 690 | 555 / 575 / 1700 |
| steps paired | 4 / 28 | 18 / 43 | 2 / 3 | 0 / 118 | 24 / 192 | 83 / 780 |
| steps on the frame | 0 | 0 | 0 | 0 | 0 | 9 |
| within 1 | 1 | 3 | 0 | 0 | 4 | 15 |
| within 2 | 4 | 8 | 1 | 0 | 13 | 39 |
| within 4 | 4 | 9 | 1 | 0 | 14 | 44 |
| walks with a median; medians 0 / 1 / 2 / 4 | 4 / 6; 0 / 1 / 4 / 4 | 9 / 19; 0 / 0 / 1 / 2 | 1 / 1; 0 / 0 / 0 / 0 | 0 / 18; 0 / 0 / 0 / 0 | 14 / 44; 0 / 1 / 5 / 6 | 45 / 116; 3 / 6 / 22 / 26 |
| within 4, walks on a child | 4 of 28 | 9 of 43 | 1 of 3 | 0 of 2 | 14 of 76 | 26 of 424 |
| within 4, walks between | 0 of 0 | 0 of 0 | 0 of 0 | 0 of 116 | 0 of 116 | 18 of 356 |
| `out.var` ok / wrong | 97 / 849 | 230 / 26 | 14 / 56 | 200 / 0 | 541 / 931 | 2993 / 1017 |
| without `SpeedDamped` | 97 / 94 | 230 / 26 | 14 / 56 | 200 / 0 | 541 / 176 | 2964 / 537 |
| `SpeedDamped` differing; largest | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 13; 0.000015 |
| walking (events; variables) | 3 / 11 / 31; 90 / 763 | 10 / 29 / 53; 208 / 0 | 1 / 3 / 4; 11 / 0 | 18 / 18 / 136; 164 / 0 | 32 / 61 / 224; 473 / 763 | 93 / 237 / 884; 2790 / 480 |
| attack | 1 / 1 / 199; 0 / 65 | 1 / 1 / 2; 0 / 1 | 1 / 1 / 122; 0 / 45 | 0 / 0 / 0; 0 / 0 | 3 / 3 / 323; 0 / 111 | 40 / 45 / 480; 4 / 272 |
| other | 17 / 17 / 99; 7 / 21 | 54 / 54 / 95; 22 / 25 | 7 / 7 / 69; 3 / 11 | 72 / 72 / 72; 36 / 0 | 150 / 150 / 335; 68 / 57 | 432 / 447 / 1116; 199 / 265 |

#### Full

| measure | `7313f2cc` | `58f6fdb4` | `d4028199` | `42e6dc52` | held out | fitted |
|---|---|---|---|---|---|---|
| events, all (same / engine / trace) | 302 / 326 / 329 | 107 / 149 / 150 | 191 / 195 / 195 | 104 / 206 / 208 | 704 / 876 / 882 | 1697 / 2452 / 2480 |
| footsteps | 3 / 27 / 28 | 0 / 42 / 43 | 0 / 3 / 3 | 14 / 116 / 118 | 17 / 188 / 192 | 38 / 778 / 780 |
| not footsteps | 299 / 299 / 301 | 107 / 107 / 107 | 191 / 192 / 192 | 90 / 90 / 90 | 687 / 688 / 690 | 1659 / 1674 / 1700 |
| steps paired | 27 / 28 | 42 / 43 | 3 / 3 | 115 / 118 | 187 / 192 | 768 / 780 |
| steps on the frame | 3 | 0 | 0 | 14 | 17 | 38 |
| within 1 | 17 | 11 | 1 | 25 | 54 | 186 |
| within 2 | 26 | 41 | 3 | 32 | 102 | 496 |
| within 4 | 26 | 41 | 3 | 32 | 102 | 596 |
| walks with a median; medians 0 / 1 / 2 / 4 | 6 / 6; 1 / 4 / 6 / 6 | 19 / 19; 0 / 7 / 19 / 19 | 1 / 1; 0 / 0 / 1 / 1 | 18 / 18; 2 / 4 / 6 / 6 | 44 / 44; 3 / 15 / 32 / 32 | 116 / 116; 8 / 24 / 89 / 93 |
| within 4, walks on a child | 26 of 28 | 41 of 43 | 3 of 3 | 2 of 2 | 72 of 76 | 410 of 424 |
| within 4, walks between | 0 of 0 | 0 of 0 | 0 of 0 | 30 of 116 | 30 of 116 | 186 of 356 |
| `out.var` ok / wrong | 652 / 305 | 248 / 0 | 64 / 10 | 200 / 0 | 1164 / 315 | 3623 / 320 |
| without `SpeedDamped` | 164 / 38 | 248 / 0 | 64 / 10 | 200 / 0 | 676 / 48 | 3418 / 16 |
| `SpeedDamped` differing; largest | 263; 0.000015 | 0; 0.000000 | 0; 0.000000 | 0; 0.000000 | 263; 0.000015 | 303; 0.000031 |
| walking (events; variables) | 6 / 30 / 31; 578 / 275 | 10 / 52 / 53; 208 / 0 | 1 / 4 / 4; 11 / 0 | 32 / 134 / 136; 164 / 0 | 49 / 220 / 224; 961 / 275 | 139 / 882 / 884; 2966 / 304 |
| attack | 199 / 199 / 199; 50 / 30 | 2 / 2 / 2; 1 / 0 | 122 / 122 / 122; 40 / 10 | 0 / 0 / 0; 0 / 0 | 323 / 323 / 323; 91 / 40 | 478 / 483 / 480; 265 / 10 |
| other | 97 / 97 / 99; 24 / 0 | 95 / 95 / 95; 39 / 0 | 68 / 69 / 69; 13 / 0 | 72 / 72 / 72; 36 / 0 | 332 / 333 / 335; 112 / 0 | 1080 / 1087 / 1116; 392 / 6 |

#### Walks

| trace, `moveStart` | direction | median bare | median plain | median full | within 4, full |
|---|---|---|---|---|---|
| `7313f2cc` 387 | on | – | – | -2 | 1 / 1 |
| `7313f2cc` 477 | on | – | – | -2 | 5 / 5 |
| `7313f2cc` 3017 | on | -1 | -2 | -1 | 5 / 6 |
| `7313f2cc` 3426 | on | -1 | -2 | -1 | 6 / 7 |
| `7313f2cc` 3865 | on | +0 | -1 | -1 | 6 / 6 |
| `7313f2cc` 4349 | on | -1 | -2 | +0 | 3 / 3 |
| `58f6fdb4` 386 | on | – | – | -2 | 1 / 1 |
| `58f6fdb4` 466 | on | – | – | -2 | 1 / 1 |
| `58f6fdb4` 685 | on | – | – | -2 | 2 / 2 |
| `58f6fdb4` 757 | on | – | – | -2 | 3 / 3 |
| `58f6fdb4` 841 | on | – | – | -2 | 2 / 2 |
| `58f6fdb4` 937 | on | – | – | -2 | 2 / 2 |
| `58f6fdb4` 1057 | on | – | – | -2 | 2 / 2 |
| `58f6fdb4` 1237 | on | – | – | -2 | 2 / 2 |
| `58f6fdb4` 1537 | on | – | – | -2 | 2 / 2 |
| `58f6fdb4` 1657 | on | – | – | -2 | 5 / 5 |
| `58f6fdb4` 2302 | on | -1 | -2 | -2 | 1 / 2 |
| `58f6fdb4` 2483 | on | +11 | +10 | -1 | 2 / 2 |
| `58f6fdb4` 2554 | on | -3 | -4 | -2 | 1 / 2 |
| `58f6fdb4` 2638 | on | +11 | +10 | -1 | 2 / 2 |
| `58f6fdb4` 2734 | on | +11 | +10 | -1 | 2 / 2 |
| `58f6fdb4` 2854 | on | +11 | +10 | -1 | 2 / 2 |
| `58f6fdb4` 3034 | on | +11 | +10 | -1 | 2 / 2 |
| `58f6fdb4` 3334 | on | +11 | +10 | -1 | 2 / 2 |
| `58f6fdb4` 3454 | on | -1 | +7 | -1 | 5 / 5 |
| `d4028199` 2243 | on | +11 | +10 | -2 | 3 / 3 |
| `42e6dc52` 388 | on | – | – | -2 | 1 / 1 |
| `42e6dc52` 468 | on | – | – | -2 | 1 / 1 |
| `42e6dc52` 687 | between, changes | – | – | -6 | 0 / 3 |
| `42e6dc52` 918 | between | – | – | -6 | 0 / 14 |
| `42e6dc52` 1577 | between, changes | – | – | -6 | 0 / 3 |
| `42e6dc52` 1808 | between | – | – | -6 | 0 / 15 |
| `42e6dc52` 2468 | between, changes | – | – | +12 | 0 / 3 |
| `42e6dc52` 2698 | between | – | – | +11 | 0 / 15 |
| `42e6dc52` 3357 | between, changes | – | – | -1 | 3 / 3 |
| `42e6dc52` 3588 | between | – | – | -1 | 15 / 15 |
| `42e6dc52` 4248 | between, changes | – | – | -9 | 0 / 2 |
| `42e6dc52` 4478 | between | – | – | -9 | 0 / 8 |
| `42e6dc52` 5137 | between, changes | – | – | -6 | 0 / 2 |
| `42e6dc52` 5368 | between | – | – | -9 | 0 / 9 |
| `42e6dc52` 6028 | between, changes | – | – | +19 | 0 / 2 |
| `42e6dc52` 6258 | between | – | – | +20 | 0 / 10 |
| `42e6dc52` 6917 | between, changes | – | – | +0 | 2 / 2 |
| `42e6dc52` 7148 | between | – | – | +0 | 10 / 10 |

#### Action inputs and timer, plain

| measure | `7313f2cc` | `58f6fdb4` | `d4028199` | `42e6dc52` | held out | fitted |
|---|---|---|---|---|---|---|
| accepted action inputs reproduced | 0 / 28 | not exercised | 0 / 14 | not exercised | 0 / 42 | 0 / 85 |
| attack start, no attack: reproduced; preHit same | 0 / 10; 0 / 10 | not exercised | 0 / 8; 0 / 8 | not exercised | 0 / 18; 0 / 18 | 0 / 33; 0 / 33 |
| attack start, before swing: reproduced; preHit same | 0 / 1; 0 / 1 | not exercised | 0 / 1; 0 / 1 | not exercised | 0 / 2; 0 / 2 | 0 / 23; 3 / 23 |
| attack start, swung, window not open: reproduced; preHit same | 0 / 10; 0 / 10 | not exercised | 0 / 2; 0 / 2 | not exercised | 0 / 12; 0 / 12 | 0 / 1; 0 / 1 |
| attack start, window open: reproduced; preHit same | 0 / 7; 0 / 7 | not exercised | 0 / 3; 0 / 3 | not exercised | 0 / 10; 0 / 10 | 0 / 1; 0 / 1 |
| attack start, window closed: reproduced; preHit same | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| combo assignments | 0 / 9 | not exercised | 0 / 5 | not exercised | 0 / 14 | 0 / 2 |
| accepted inputs and releases the engine ignores | 28 | 0 | 14 | 0 | 42 | 84 |
| `IdleOffsetStop` at offset 0 / paired / of trace; extra | 3 / 3 / 3; 0 | 10 / 10 / 10; 0 | 1 / 1 / 1; 0 | 18 / 18 / 18; 0 | 32 / 32 / 32; 0 | 83 / 83 / 86; 0 |
| walks passing: alarm while walking (with the event) | 6 / 6 (2 / 2) | 18 / 18 (8 / 8) | 1 / 1 (0 / 0) | 17 / 17 (17 / 17) | 42 / 42 (27 / 27) | 119 / 121 (64 / 66) |
| walks passing: alarm in the stop blend (with the event) | not exercised | 1 / 1 (1 / 1) | not exercised | 1 / 1 (1 / 1) | 2 / 2 (2 / 2) | 4 / 4 (4 / 4) |
| walks passing: stopped before the alarm (with the event) | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| walks passing: restart (with the event) | not exercised | 2 / 2 (0 / 0) | not exercised | not exercised | 2 / 2 (0 / 0) | 5 / 5 (0 / 0) |
| refused inputs | 44 in 42 groups: 42 pass | 6 in 2 groups: 2 pass | 6 in 6 groups: 6 pass | 26 in 2 groups: 2 pass | 82 in 52 groups: 52 pass | 263 in 95 groups: 77 pass, 16 fail, 2 no error |
| all refused left out | unchanged | unchanged | unchanged | unchanged | unchanged | 549 / 711 / 2255, 2957 / 914 to 548 / 700 / 2255, 2957 / 899 |
| other timers (`BowRelease`, `BowReleaseFast`, `blockStopInstant`, `GetUpStart`) | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |

#### Action inputs and timer, full

| measure | `7313f2cc` | `58f6fdb4` | `d4028199` | `42e6dc52` | held out | fitted |
|---|---|---|---|---|---|---|
| accepted action inputs reproduced | 28 / 28 | not exercised | 14 / 14 | not exercised | 42 / 42 | 83 / 85 |
| attack start, no attack: reproduced; preHit same | 10 / 10; 10 / 10 | not exercised | 8 / 8; 8 / 8 | not exercised | 18 / 18; 18 / 18 | 32 / 33; 33 / 33 |
| attack start, before swing: reproduced; preHit same | 1 / 1; 1 / 1 | not exercised | 1 / 1; 1 / 1 | not exercised | 2 / 2; 2 / 2 | 22 / 23; 23 / 23 |
| attack start, swung, window not open: reproduced; preHit same | 10 / 10; 10 / 10 | not exercised | 2 / 2; 2 / 2 | not exercised | 12 / 12; 12 / 12 | 1 / 1; 1 / 1 |
| attack start, window open: reproduced; preHit same | 7 / 7; 7 / 7 | not exercised | 3 / 3; 3 / 3 | not exercised | 10 / 10; 10 / 10 | 1 / 1; 1 / 1 |
| attack start, window closed: reproduced; preHit same | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| combo assignments | 0 / 11 | not exercised | 0 / 5 | not exercised | 0 / 16 | 0 / 2 |
| accepted inputs and releases the engine ignores | 5 | 0 | 0 | 0 | 5 | 0 |
| `IdleOffsetStop` at offset 0 / paired / of trace; extra | 3 / 3 / 3; 0 | 10 / 10 / 10; 0 | 1 / 1 / 1; 0 | 18 / 18 / 18; 0 | 32 / 32 / 32; 0 | 86 / 86 / 86; 0 |
| walks passing: alarm while walking (with the event) | 6 / 6 (2 / 2) | 18 / 18 (8 / 8) | 1 / 1 (0 / 0) | 17 / 17 (17 / 17) | 42 / 42 (27 / 27) | 121 / 121 (66 / 66) |
| walks passing: alarm in the stop blend (with the event) | not exercised | 1 / 1 (1 / 1) | not exercised | 1 / 1 (1 / 1) | 2 / 2 (2 / 2) | 4 / 4 (4 / 4) |
| walks passing: stopped before the alarm (with the event) | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| walks passing: restart (with the event) | not exercised | 2 / 2 (0 / 0) | not exercised | not exercised | 2 / 2 (0 / 0) | 5 / 5 (0 / 0) |
| refused inputs | 44 in 42 groups: 42 pass | 6 in 2 groups: 2 pass | 6 in 6 groups: 6 pass | 26 in 2 groups: 2 pass | 82 in 52 groups: 52 pass | 263 in 95 groups: 92 pass, 3 fail |
| all refused left out | unchanged | unchanged | unchanged | unchanged | unchanged | 1477 / 2229 / 2255, 3485 / 320 to 1477 / 2226 / 2255, 3485 / 320 |
| other timers (`BowRelease`, `BowReleaseFast`, `blockStopInstant`, `GetUpStart`) | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |

#### Alternatives, plain (verdict, traces exercised: errors with the engine > with the alternative)

| alternative | `7313f2cc` | `58f6fdb4` | `d4028199` | `42e6dc52` | held out | fitted |
|---|---|---|---|---|---|---|
| 53 no timer | pass 1: 1129 > 1131 | pass 1: 68 > 77 | not exercised | pass 1: 0 > 18 | pass 3: 1197 > 1226 | pass 8: 643 > 711 |
| 53 fires past the time | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 53 float64 sum | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 53 activating step does not count | pass 1: 1129 > 1133 | pass 1: 68 > 86 | not exercised | pass 1: 0 > 36 | pass 3: 1197 > 1255 | pass 8: 643 > 773 |
| 54 count and alarm kept | pass 1: 1129 > 1130 | pass 1: 68 > 76 | not exercised | pass 1: 0 > 17 | pass 3: 1197 > 1223 | pass 8: 643 > 702 |
| 54 unraised count resumes | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 55 off | not exercised | pass 1: 68 > 70 | not exercised | pass 1: 0 > 1 | pass 2: 68 > 71 | pass 5: 537 > 543 |
| 55 timer through any blend | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 55 input frame not taken off | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 56 reached again starts over | not exercised | pass 1: 68 > 69 | not exercised | not exercised | pass 1: 68 > 69 | pass 1: 1 > 3 |
| 60-64 off (flags ignored) | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 61 off | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 62 dropped, not held | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 62 held past the trigger interval | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 63 end of the opening step | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 63 before the next step's inputs | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 63 one step later | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 64 flag ignored | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 64 held | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |

#### Alternatives, full (verdict, traces exercised: errors with the engine > with the alternative)

| alternative | `7313f2cc` | `58f6fdb4` | `d4028199` | `42e6dc52` | held out | fitted |
|---|---|---|---|---|---|---|
| 53 no timer | pass 1: 307 > 309 | pass 1: 0 > 9 | not exercised | pass 1: 0 > 18 | pass 3: 307 > 336 | pass 8: 75 > 145 |
| 53 fires past the time | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 53 float64 sum | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 53 activating step does not count | pass 1: 307 > 311 | pass 1: 0 > 18 | not exercised | pass 1: 0 > 36 | pass 3: 307 > 365 | pass 8: 75 > 209 |
| 54 count and alarm kept | pass 1: 307 > 308 | pass 1: 0 > 8 | not exercised | pass 1: 0 > 17 | pass 3: 307 > 333 | pass 8: 75 > 135 |
| 54 unraised count resumes | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 55 off | not exercised | pass 1: 0 > 2 | not exercised | pass 1: 0 > 1 | pass 2: 0 > 3 | pass 5: 45 > 51 |
| 55 timer through any blend | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 55 input frame not taken off | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 56 reached again starts over | not exercised | pass 1: 0 > 1 | not exercised | not exercised | pass 1: 0 > 1 | pass 1: 1 > 3 |
| 60-64 off (flags ignored) | pass 1: 307 > 607 | not exercised | pass 1: 12 > 66 | not exercised | pass 2: 319 > 673 | pass 1: 2 > 45 |
| 61 off | pass 1: 307 > 513 | not exercised | pass 1: 12 > 39 | not exercised | pass 2: 319 > 552 | pass 1: 2 > 29 |
| 62 dropped, not held | pass 1: 307 > 583 | not exercised | pass 1: 12 > 76 | not exercised | pass 2: 319 > 659 | pass 1: 2 > 48 |
| 62 held past the trigger interval | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 63 end of the opening step | pass 1: 307 > 522 | not exercised | pass 1: 12 > 61 | not exercised | pass 2: 319 > 583 | pass 1: 2 > 35 |
| 63 before the next step's inputs | pass 1: 307 > 508 | not exercised | pass 1: 12 > 59 | not exercised | pass 2: 319 > 567 | pass 1: 2 > 33 |
| 63 one step later | pass 1: 307 > 509 | not exercised | pass 1: 12 > 60 | not exercised | pass 2: 319 > 569 | pass 1: 2 > 34 |
| 64 flag ignored | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |
| 64 held | not exercised | not exercised | not exercised | not exercised | not exercised | not exercised |

#### Names that differ, full

| trace | name: trace / engine / same, first frame |
|---|---|
| `7313f2cc` | `FootLeft` 16 / 16 / 0 @390, `PickNewIdle` 2 / 0 / 0 @400, `FootRight` 12 / 11 / 3 @515 |
| `58f6fdb4` | `FootLeft` 23 / 23 / 0 @389, `FootRight` 20 / 19 / 0 @723 |
| `d4028199` | `FootScuffRight` 2 / 2 / 1 @281, `FootLeft` 2 / 2 / 0 @2245, `FootRight` 1 / 1 / 0 @2291 |
| `42e6dc52` | `FootLeft` 62 / 62 / 6 @391, `FootRight` 56 / 54 / 8 @724 |

#### Wrong variables, bare (ok / wrong, first wrong frame)

| trace | variables |
|---|---|
| `7313f2cc` | `SpeedSampled` 14 / 84 @387, `bVoiceReady` 1 / 1 @4791, `bAttached` 0 / 4 @712, `IsEquipping` 0 / 1 @775, `i1HMState` 0 / 20 @862, `iRegularAttack` 0 / 22 @862, `IsAttackReady` 0 / 11 @865, `IsAttacking` 0 / 10 @1004, `bAllowRotation` 0 / 2 @2354, `SpeedDamped` 0 / 755 @3042, `bInMoveState` 0 / 12 @3045, `IsUnequipping` 0 / 1 @4912, `PitchManualOverride` 0 / 1 @4912, `bEquipUnequip` 0 / 1 @4912 |
| `58f6fdb4` | `SpeedSampled` 19 / 189 @386, `bVoiceReady` 1 / 1 @4072, `bAttached` 0 / 4 @1968, `IsEquipping` 0 / 1 @2031, `bInMoveState` 0 / 16 @2351, `IsAttackReady` 0 / 1 @4072, `IsUnequipping` 0 / 1 @4192, `PitchManualOverride` 0 / 1 @4192, `bEquipUnequip` 0 / 1 @4192 |
| `d4028199` | `bVoiceReady` 1 / 1 @2546, `bAttached` 0 / 4 @292, `IsEquipping` 0 / 1 @355, `bLeftHandAttack` 0 / 10 @501, `i1HMState` 0 / 16 @501, `IsAttackReady` 0 / 9 @503, `IsAttacking` 0 / 8 @588, `bAllowRotation` 0 / 1 @710, `iRegularAttack` 0 / 1 @981, `SpeedSampled` 1 / 10 @2243, `bInMoveState` 0 / 2 @2368, `IsUnequipping` 0 / 1 @2667, `PitchManualOverride` 0 / 1 @2667, `bEquipUnequip` 0 / 1 @2667 |
| `42e6dc52` | `SpeedSampled` 16 / 150 @388 |

#### Wrong variables, plain (ok / wrong, first wrong frame)

| trace | variables |
|---|---|
| `7313f2cc` | `SpeedSampled` 90 / 8 @3094, `bVoiceReady` 1 / 1 @4791, `bAttached` 0 / 4 @712, `IsEquipping` 0 / 1 @775, `i1HMState` 0 / 20 @862, `iRegularAttack` 0 / 22 @862, `IsAttackReady` 0 / 11 @865, `IsAttacking` 0 / 10 @1004, `bAllowRotation` 0 / 2 @2354, `SpeedDamped` 0 / 755 @3042, `bInMoveState` 0 / 12 @3045, `IsUnequipping` 0 / 1 @4912, `PitchManualOverride` 0 / 1 @4912, `bEquipUnequip` 0 / 1 @4912 |
| `58f6fdb4` | `bVoiceReady` 1 / 1 @4072, `bAttached` 0 / 4 @1968, `IsEquipping` 0 / 1 @2031, `bInMoveState` 0 / 16 @2351, `IsAttackReady` 0 / 1 @4072, `IsUnequipping` 0 / 1 @4192, `PitchManualOverride` 0 / 1 @4192, `bEquipUnequip` 0 / 1 @4192 |
| `d4028199` | `bVoiceReady` 1 / 1 @2546, `bAttached` 0 / 4 @292, `IsEquipping` 0 / 1 @355, `bLeftHandAttack` 0 / 10 @501, `i1HMState` 0 / 16 @501, `IsAttackReady` 0 / 9 @503, `IsAttacking` 0 / 8 @588, `bAllowRotation` 0 / 1 @710, `iRegularAttack` 0 / 1 @981, `bInMoveState` 0 / 2 @2368, `IsUnequipping` 0 / 1 @2667, `PitchManualOverride` 0 / 1 @2667, `bEquipUnequip` 0 / 1 @2667 |
| `42e6dc52` | none |

#### Wrong variables, full (ok / wrong, first wrong frame)

| trace | variables |
|---|---|
| `7313f2cc` | `SpeedSampled` 90 / 8 @3094, `iRegularAttack` 7 / 30 @915, `SpeedDamped` 488 / 267 @3046 |
| `58f6fdb4` | none |
| `d4028199` | `bLeftHandAttack` 5 / 10 @981 |
| `42e6dc52` | none |

### Every GUESS against its alternatives

Full: 53, 54, 55, 56, 61, 62, 63 and "60-64 off" are better than their alternatives; 64 is not
exercised. Plain: 53-56 are better; 60-64 are not exercised (no animation data, so no window
opens). Bare has no alternatives.

### Action inputs near a window, full

Phases "swung, window not open" and "window open"; none came after a window closed. Every accepted
input listed is reproduced with the same `preHitFrame` offset.

| trace | phase: accepted input frames | refused, same phases |
|---|---|---|
| `7313f2cc` | swung, window not open: 887, 1164, 1487, 1526, 2265, 2280, 3068, 3474, 3929, 3967 | 890 release, 900 start, 903 release, 1166 release, 1186 start, 1189 release, 1490 release, 1528 release, 3071 release, 3081 start, 3084 release, 3477 release, 3497 start, 3500 release, 3931 release, 3969 release |
| `7313f2cc` | window open: 1866, 1930, 1992, 2620, 4437, 4501, 4564 | 1564 start, 1869 release, 1932 release, 1995 release, 4005 start, 4440 release, 4503 release, 4566 release |
| `d4028199` | swung, window not open: 964, 1007 | 967 release |
| `d4028199` | window open: 1354, 1416, 1479 | 1356 release, 1482 release |

In full every accepted action input of the four traces is reproduced, so none is listed as failed.
The engine "ignores" five accepted `attackStart` (leaving one out changes nothing): `7313f2cc`
887, 1164, 2265, 3068, 3474. No refused input changes the engine's output, in plain or full. In
plain no accepted action input is reproduced, as on the fitted traces: without clip triggers there
are no attack events.

### Two measures that fell short (decided after seeing the data)

Both come from refused presses, which the new scripts put shortly after accepted ones. The numbers
above are as defined; these stand beside them. The committed script is unchanged: these were made
with a scratch copy and scratch runs.

| measure | as defined | corrected | what was wrong |
|---|---|---|---|
| combo assignments, held out, full (plain) | 0 / 16 (0 / 14) | 0 / 20 (0 / 20) | a window ends at the next action input, refused ones included, so a refused press cuts it before the late write and both sides show none. Corrected: it ends at the next accepted one. Attacks reproduced (42 / 42) and the fitted numbers do not change |
| accepted inputs the engine ignores, held out, full | 5 | 1 | leaving out an accepted press changes nothing when a refused one after it is held in its place. Corrected: with all refused inputs out in both runs, only `7313f2cc` 2265 is ignored (a power attack replaces it) |

Leaving every refused input out changes no output, so no result above rests on a refused press.

### Failures by cause (full)

Each instance under the first cause that fits. "Shown" means a check on a copy or a frame-by-frame
comparison shows it.

| cause | footsteps not on the frame (of 192; engine extra) | other events missed; engine only | variables wrong (of 315) | how sure |
|---|---|---|---|---|
| (a) walks between direction children, GUESS 35, more than 2 frames off or unpaired | 86; 1 extra | – | – | shown for 85: on a copy under "wrap" they are within 4 frames, and the extra step goes. One (the last of `42e6dc52` 5368) is unpaired under both |
| (a) the same walks, 1-2 frames off | 16 | – | – | under the first cause that fits; not told apart from (b) |
| (b) 1-2 frames early or late | 69 | – | – | by definition |
| (c) an attack input's window | – | – | 8 `SpeedSampled` | likely: all four pairs of frames are the four releases of a held attack during a walk; the trace samples a speed on that frame and the next, the engine does not. Why is not diagnosed |
| (d) assignments at a combo blend, GUESS 50 | – | – | 30 `iRegularAttack`, 10 `bLeftHandAttack` | shown: all 20 trace-only writes have the engine writing the same value 9 (13) or 10 (7) frames earlier, and no other wrong write of these two |
| (e) the walk timer | none | none | none | |
| (f) a refused input the engine takes | none | none | none | |
| (g) `SpeedDamped`'s last bits | – | – | 263 | shown: each at most about 0.000015 apart |
| (h) `replay-21.md`'s smaller ones | none | none | none | |
| (i) not implemented or not in the data | – | 2 `PickNewIdle`; 0 | – | likely: the random start state (`replay-14.md`) |
| (j) no cause shown | 4: `58f6fdb4` 2337 at -5; `7313f2cc` 3785 at -8, after a turn; and two unpaired, `7313f2cc` 3219 and `58f6fdb4` 2617, likely (b)'s lateness, each 1 frame before `moveStop` | 1 `FootScuffRight`; 1 (`d4028199`, engine one frame late at 282) | 4 `SpeedDamped` | the four are frames where the engine writes none: `7313f2cc` 3184, 3594, 4088, 4652, each an `attackStop` during a walk |

Footsteps: 17 on the frame, 102 + 69 + 4 = 175 not. Bare and plain miss footsteps and attack
events because no clip triggers are loaded; bare's `SpeedSampled` is wrong for want of speed data.
Those are not broken down further.

### Checks on a copy: the diagonal walks

The engine was copied outside the repository and changed only in where a synchronised direction
blend puts an event (`replay-15.md`'s candidates; "wrap" is "forward wins the wrap"). Full mode,
footsteps within 0 / 1 / 2 / 4 frames.

| places | held out (192) | `42e6dc52` (118) | fitted (780) |
|---|---|---|---|
| mix by shares (now) | 17 / 54 / 102 / 102 | 14 / 25 / 32 / 32 | 38 / 186 / 496 / 596 |
| lower child | 3 / 42 / 140 / 160 | 0 / 13 / 70 / 90 | 36 / 198 / 622 / 726 |
| upper child | 17 / 56 / 127 / 129 | 14 / 27 / 57 / 59 | 100 / 237 / 526 / 564 |
| larger share | 3 / 41 / 143 / 157 | 0 / 12 / 73 / 87 | 43 / 181 / 549 / 648 |
| forward wins the wrap | 3 / 47 / 166 / 187 | 0 / 18 / 96 / 117 | 39 / 208 / 652 / 754 |

No variant changes a non-footstep same-frame total on the held-out traces.

**Walks near straight forward.** `42e6dc52` has four: 918, 1808, 4478 and 5368, whose `Direction`
matches that of `8b84f0f0`'s walks at 1098 (918, 4478) or 1988 (1808, 5368) to within 0.001. There
the mix's medians are -6, -6, -9 and -9 with 0 of 46 steps within 4 frames; "wrap" gives -2 on all
four and 45 of 46 within 4. `replay-15.md` found the mix closer on `8b84f0f0`'s two walks, which are
walked with the sword drawn; `42e6dc52` never draws one. So such walks without a weapon favour the
wrap, and sword-drawn ones remain untested by this data.

**Against "wrap": same-frame totals, footsteps included.** It falls on three traces: `42e6dc52` 104
to 90 (all 14 footsteps that were on their frame are lost), `cc37eda7` 97 to 96 and `02b0e384` 172
to 163. `replay-15.md`'s bar allowed only `02b0e384`'s fall, so it fails that bar on the other two.
Held-out data was used for this, so a rule made from it is no longer tested by these four.

### Candidate fixes for later (none adopted)

1. **Direction blend places: "forward wins the wrap" (GUESS 35).** For: the table above, the four
   walks near forward without a weapon, and `replay-21.md`'s diagonals. Against: same-frame totals
   fall on `42e6dc52` (104 to 90), `cc37eda7` (97 to 96) and `02b0e384` (172 to 163);
   `replay-15.md`'s sword-drawn walks near forward were closer to the mix; and nothing in the stock
   data states it.
2. **An entered state's assignment waits for the blend (GUESS 50).** For: 20 of 20 here and both of
   `replay-21.md`'s, 9 or 10 frames, the length of `blendAttackCombo`'s 0.15 s. Not tried on a
   copy: what writes the value when the blend ends is not settled, and reversing GUESS 50's order
   alone would not do it.
3. **Speed at a held attack's release and at `attackStop` in a walk** (8 `SpeedSampled`, 4
   `SpeedDamped`). Four and four instances on one trace; a cause has to be found first.
4. **The walks' lateness of 1-2 frames** (69 of 192 steps). Unexplained since `replay-13.md`.
