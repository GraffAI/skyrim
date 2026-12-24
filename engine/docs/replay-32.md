# Replay 32: trigger times as float32 `k / 30` (GUESS 68)

## The rule

A trigger time of `animationdatasinglefile.txt` that is the six-significant-digit print of `k / 30`,
for an integer `k`, is read as `Math.fround(k / 30)`. Any other time is read as printed
(`src/animdata.ts`). Clip lengths are not changed.

**Adopted after the run below: ends kept**, the same with one exception: a time printed as its
clip's length stays as printed.

## Evidence: arithmetic on `dt`, not a replay

For each input below that raises its event within 8 frames, the trace's `dt` are summed from the
input's frame until they pass the trigger time, and that frame is compared with the trace's. One
`SprintStart` (`f88384db` 3138) was refused; its sprint starts at 3143 on the accepted `swimStop`
and is counted from there.

| input → event | cases | today (the print) | `fround` of the print | `fround(1 / 30)` | the print + 0.00001 |
|---|---|---|---|---|---|
| `Unequip` → `BeginWeaponSheathe` | 23 | 17 | 17 | 23 | 23 |
| `SprintStart` → `FootSprintLeft` | 8 | 2 | 2 | 8 | 8 |

Every miss is one frame early. **Shown: the printed time is too early. Likely, not shown: the time
is `k / 30`.** Any position from just above 0.0333333 s to about 0.0335 s fits all 31
cases, so the print plus a small tolerance does too. Both events are at `k = 1`, printed below it,
so nothing here tests another `k` or a time printed above.

## Alternatives to score

| name | a trigger time `t` is | clip lengths |
|---|---|---|
| today | the printed number | printed |
| rule | `fround(k / 30)` where `t` prints one | printed |
| ends kept (**GUESS 68**) | the rule, except that a `t` printed equal to its clip's length stays as printed | printed |
| lengths too | the rule | read by the rule too |
| fround | `Math.fround(t)` | printed |
| every | `Math.fround(Math.round(t * 30) / 30)`, print of a `k / 30` or not | printed |
| tolerance | `t + 0.00001`, except where `t` is its clip's length | printed |

The 0.00001 of **tolerance** is an arbitrary value inside what fits. What can separate it from
`k / 30`: the 1,144 prints of `DefaultMale` that round **up**, where `k / 30` fires before the print
and the tolerance after it, if a step's summed time lands between the two; also the times that are
no print of a `k / 30`, which only the tolerance moves; it also pushes one trigger printed just
short of its clip's length past it.

**Lengths too.** Lengths are the motion data of the same file (`parseClipDurations`, joined by clip
id), passed as `animDurations` by clip generator name. They are used as a looping clip's period
(`countCrossings`), as a synchronised blend's cycle (`timeline`: `length / speed`, mixed between
children), for its start phase and every event's place `time / length`, and to place the XML's
end-of-clip triggers and match them with the list's (`otherClipsList`, `clipTriggers`,
`listedPayload`). So the variant reaches every loop and blend, but each value moves by no more than
its print's last digit, and it is the same reading of the same file: it is scored. 1,574 of
`DefaultMale`'s 1,575 motion entries print a `k / 30`. A trigger at its clip's length stays at it,
since both are read alike.

## What it moves

Counted over `DefaultMale`'s 7,383 triggers: 1,392 times go up and 1,144 down.

**A trigger printed at its clip's length** lands off it, since the length keeps its print: 345 now
fall before the length and 230 past it; 6 already past it move too, 2 up and 4 down.

- A clip on its own that plays once fires a trigger when its local time passes it, so only the
  size of the move counts.
- A **looping** clip counts `pos + n * length` for negative `n` too (`countCrossings`). A time equal
  to the length, or past it, fires on the clip's first step; a hair under it does not, and first
  fires at the end of the first loop. By clip mode, of `DefaultMale`'s moved-under triggers, 36 are
  on looping clips (24 `FootRight`, 6 `FootLeft`, 2 `blockAnticipateStop`, 4 others) and 309 on
  single-play ones.
- A **synchronised blend** places an event at `time / length`: those 345 go from 1 to a hair under
  it, so in a looping blend the event no longer fires as the blend starts, only as each cycle ends.
  Mixed with a partner also at its end, the place wraps to 0 today and can stay just under 1 under
  the rule, with the same effect.

Whether the game fires such a trigger on the first step is not known. The run below reaches it on
two frames of one trace.

## The looping clips whose end trigger moves, and the traces

The traces record no clips, so this reads their direction, sneaking, speed and equipment against
the blends that hold the 36 triggers. It says which traces **may** play one, not that they do.

| clips | in the traces |
|---|---|
| `1HM_WalkBackwardLeft`, `…Slow` (`FootLeft`) | may play: weapon drawn, moving back-left below the run child's speed, on `07910b98`, `44ae2707`, `4df1f645`, `62086fda`, `82423f40`, `8b84f0f0`, `c314eabc`, `cc37eda7`, `d5a5cf50`, `f88384db` |
| `SneakWalk_Backward*` (`FootRight`) | may play: `bac6f175`, sneaking backward with no weapon drawn |
| `Sneak_WalkBackward*` (weapon drawn) | none: no trace sneaks backward with a weapon drawn |
| `2HM_`, `Bow_`, `CrossBow_WalkBackward*`, `SneakWalk_*00` | none: by the traces' equipment variables, no two-handed weapon, bow or crossbow |
| magic, block-anticipate and `TG06` clips | none of their events (`MLh_WinEnd`, `MLh_PreWardLoopOut`, `blockAnticipateStop`, `CountDownTick`) is in a trace |
| `IdleTauntB` (`IdleStop`) | cannot be told: the name is common |

In a walk-run blend the walk's place is mixed with the run's, so a clip that is in the blend does
not by itself make the difference visible.

## How the choice is made (written before any run)

All 25 traces, full mode. **All 25 are used traces, so nothing here is held out.** For every event
name but `FootLeft` and `FootRight`, pooled: its errors (instances missing plus extra) and its
instances on the trace's frame. For every variable: its mismatches and matches. A is **worse** than
B on a name or variable where A has more errors **or** fewer on the right frame. **A beats B** if A
is worse on none and B is worse on at least one. Worse on none either way is a tie, on some each way
is mixed.

No choice is made unless all seven variants have all 25 traces in both modes, every report ends
with its summary, and plain, which reads no trigger times, is identical in all seven.

1. Unless **ends kept beats today**, nothing is adopted. Names on which it is worse go to whoever
   briefed this.
2. Else, if exactly one variant that beats ends kept is beaten by no other such variant, it is
   adopted. If several remain, the traces don't decide between them: ends kept, and they are listed.
3. Else **ends kept**. The traces decide for it only over the variants it beats; against those it
   ties or is mixed with, they don't decide.

**The two feet** neither veto nor win: the engine's footsteps are mostly 1-2 frames off for another
cause (`replay-27.md`). They are printed for every variant. If either has more errors under the
chosen variant than today, the frames are listed and whoever briefed this decides before it is
adopted. The cost: the clip-end triggers the traces are most likely to reach are footsteps, so the
traces may well not separate ends kept from the rule.

Ends kept on a tie because it moves only what the evidence is about: a trigger inside a clip. Its
weakness: if a length is `fround(k / 30)` in the game, ends kept reads two prints of one number two
ways, and **lengths too** is the consistent reading. A tie cannot tell them apart.

The verdicts are also printed without `BeginWeaponSheathe` and `FootSprintLeft`, the two names the
rule was made from. That does not change the choice.

**If ends kept is adopted**, `animdata.ts`, GUESS 68's entry and the tests change to match, with a
test for a trigger printed at its clip's length.

The scripts, outside the repository, fixed before any run (SHA-256):

| script | SHA-256 |
|---|---|
| `compare.py` | `95bf1444f98f3f50bbcf394c119b490621c0f6d54c833ac2353fee0d66395ec9` |
| `patch.py` | `8e72362698a1743c20035ef881d271078c2d07ea38485bac0081558ed98d0717` |
| `job.sh` | `a414af19c7d1eb00e8338b62dbc122cba00e7b9dc11beab3e10cebfc0e44d723` |

## Before and after

Run on 2026-12-24 from the export's `cdbda67`, whose engine measured has the `engine/src`,
`engine/test` and `model/` of `7e21bfdd` before each variant's change, the scripts' hashes matching
the table above, all seven variants on all 25 traces, plain and full; every replay exited 0 and
plain is identical in all seven. `compare.py`'s whole output is `replay-32-raw.txt`, committed (the
export's `be422c7`) before the comparison itself was looked into. The reports for today and the rule
existed from 07:32 PT, over an hour before that commit, and the end of the rule's replay summary
(its per-trace and total counts) was shown to whoever ran it when the first turn ended. The choice
rule and the scripts were fixed by hash before the first run. **All 25 traces are used ones.**

### The choice, by the committed rule

**Ends kept.** It beats today: worse on no event name or variable, better on two. The traces decide
for it over today, fround and tolerance, and **do not decide against** the rule, lengths too or
every.

### Every name that differs (full, pooled; on the trace's frame / errors)

A dash is "as today". `FootLeft` and `FootRight` are in the next table.

| name | today | rule, ends kept, lengths too | fround | every | tolerance |
|---|---|---|---|---|---|
| `BeginWeaponSheathe` | 17/12 | **23/0** | – | **23/0** | **23/0** |
| `FootSprintLeft` | 11/12 | **17/0** | – | **17/0** | **17/0** |
| `preHitFrame` | 170/3 | – | – | 164/15 | 168/7 |
| `weaponLeftSwing` | 17/1 | – | – | – | 16/3 |
| `CastOKStart` | 107/3 | – | 105/7 | 100/17 | – |
| `CastOKStop` | 135/7 | – | – | 107/63 | – |
| `attackStop` | 200/11 | – | – | 145/121 | – |
| `HeadTrackingOn` | 286/7 | – | – | 258/63 | – |
| `HitFrame` | 143/3 | – | – | 135/19 | – |
| `AttackWinStart` | 113/2 | – | – | 103/13 | – |
| `AttackWinStartLeft` | 45/2 | – | – | 44/4 | – |
| `InterruptCast` | 95/8 | – | – | 94/10 | – |
| `JumpFallDirectional` | 1/0 | – | – | 0/2 | – |
| `PitchOverrideEnd` | 47/0 | – | – | 43/8 | – |
| `SoundPlay.NPCHumanCombatShieldBash` | 5/0 | – | – | 4/2 | – |
| `SoundPlay.NPCHumanCombatShieldBashPower` | 2/0 | – | – | 0/2 | – |
| `Unequip_OutMoving` | 23/0 | – | – | 22/2 | – |
| `slowdownStart` | 21/0 | – | – | 12/18 | – |
| `tailCombatIdle` | 394/5 | – | – | 375/43 | – |
| `tailCombatLocomotion` | 176/0 | – | – | 167/18 | – |
| `tailCombatState` | 121/3 | – | – | 93/59 | – |
| `weaponSwing` | 118/4 | – | – | 115/10 | – |
| `SoundPlay.FSTSwimSwim` | 2/12 | – | – | 3/10 | – |

Variables that differ (matches / mismatches): `IsAttacking` 72/8 to 45/62 and `i1HMState` 209/6 to
181/62 under every only; `SpeedDamped` 1558/968 to 1565/961 under every only.

### The two feet (on the trace's frame / errors); they choose nothing

| name | today | rule | ends kept | lengths too | fround | every | tolerance |
|---|---|---|---|---|---|---|---|
| `FootLeft` | 36/1729 | 36/1729 | 36/1729 | 36/1729 | 36/1729 | 30/1741 | 36/1729 |
| `FootRight` | 48/1427 | 48/**1425** | 48/1427 | 48/1427 | 48/**1425** | 42/1437 | 48/1427 |

Neither has more errors under ends kept than today. One footstep moves without changing a count: on
`44ae2707` the engine's `FootRight` at 4323 goes to 4324 (the trace has 4325), still an error, under
all six variants; `every` moves others too.

Later, on an engine with GUESS 66 and 67 as well, GUESS 68 changes the same two names by the same
counts and nothing else (`replay-33.md`, "Combined").

### What this shows and does not

- **Only the two names the rule was made from improve.** Without them ends kept ties today, so the
  run adds no independent evidence for `k / 30`. It shows that reading so moves nothing else wrong.
- **The clip end is reached, and points against firing it on the first step, which the rule avoids
  and ends kept does not.** On `bac6f175` 928 and 2848,
  the starts of two walks sneaking backward, today's engine raises a `FootRight` the trace lacks.
  The rule, fround and every do not; ends kept and lengths too still do. That fits a
  `SneakWalk_Backward*` clip whose end trigger the rule moves under its length; traces record no
  clips, so which clip is not shown. It is two footsteps in one trace, and the committed rule
  gives the feet no say. No other difference between the rule and ends kept shows.
- **`k / 30` against a tolerance:** 0.00001 s loses on `preHitFrame` and `weaponLeftSwing`, so that
  tolerance is not as good. Smaller ones were not tried.
- **Every** breaks many names: times that are no print of a `k / 30` must stay as printed.
- **`fround` of the print** fixes nothing and loses `CastOKStart`.

Time of the runs: 14 to 20 s per variant for its 50 replays; 31 s for the first turn (today and the
rule) and 92 s for the second (the other five).
