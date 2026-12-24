# Replay 33: the jump fixes (GUESS 69 and 70)

006 M78. `replay-31.md` section 2, built and replayed: **GUESS 69 and GUESS 70 are both adopted**
(`69-70`, the code as committed). The variants, the choice rule and the scripts were fixed before
any run. All 25 crossed traces are used, so nothing here is a held-out result.

## What was built

**GUESS 69, `BSModifyOnceModifier`.** Its activate assignments are made on its first step. Its
deactivate assignments are made once it is dropped, at the end of the blend that drops it, where
the bound flags of a dropped node are written (GUESS 48). Reached again before that, it was never
dropped. The cause (the modifier was a no-op) is shown; the timing is what `replay-31.md` infers.

**GUESS 70, built as a candidate.** What an event the graph raises enters while an input is handled counts
from the next step: a blend it starts keeps that frame's `dt`, a timer it activates does not count
the step, and the bound variables of what it enters are written the step after. An input's own
transition counts its frame as before (GUESS 41). One landing supports it: the blend's end, the
walk timer and three flags. It is its own commit, so it can be left out without touching GUESS 69.

## Variants

All on all 25 traces, plain and full.

| name | what it is |
|---|---|
| `today` | neither |
| `69` | GUESS 69 alone |
| `69-narrow` | 69, and a raised event's blend no longer counts the input's frame |
| `69-narrow-flags` | that, and what a raised event enters writes its bound variables a step later |
| `69-70` | 69 and GUESS 70 (by reading: `69-narrow-flags` and the timer) |

The two narrow ones are GUESS 70's commit with parts cut out by script.

## How one is chosen

**Full mode decides.** Plain replays have no clip lengths, so `MT_JumpLand`'s end-of-clip trigger
`JumpLandEnd` never fires there: the standing landing is left only by the next jump, `69` then
writes the default late, and it would count as worse for a reason that is not its own. Plain is
printed. A name worse in plain does not veto, but is explained by frame before adoption; if it
can't be, whoever briefed this work decides.

This was changed before any run, on a prediction from stepping the stock graph with made-up inputs.

Counts are summed over the 25 traces, for every event name and every variable. An event's matches
are those on the trace's frame, its errors the missing plus the extra; a variable's are the report's
matches and mismatches.

- A is **worse** than B on a name if it has more errors or fewer matches in full mode.
- A **beats** B if it is worse on none and better on at least one, in full mode.
- GUESS 69 is adopted only if `69` beats `today`. Without it nothing else is.
- `69-70` or `69-narrow-flags` is added only if it beats `69`. If both do, the one that beats the
  other is added; if neither beats the other, the traces do not decide and neither is added.
- One exception: if both beat `69` with identical full counts on every name and variable,
  `69-narrow-flags`, the smaller one, is added. The traces don't tell the two apart.
- If both additions beat 69 and differ only in `FootLeft` or `FootRight`, whoever briefed this work
  decides.
- `69-narrow` only shows which part does what; it is not adopted by these rules.
- `FootLeft` and `FootRight` are printed and on their own neither veto nor win. If either gets
  worse, whoever briefed this work decides.
- Each pair's losses are also printed trace by trace, so that a gain in one trace cannot hide a
  loss in another. They are not a veto by themselves.
- A failed replay means no choice until it is fixed.

## The scripts

Kept outside the repository. `run.sh` builds `today` from the export's first commit (the export's
`fae21db`: the `engine/src`, `engine/test` and `model/` of `2e65e688`), `69` from GUESS 69's (the
export's `2085c91`) and the other three from GUESS 70's (the export's `7cf0515`). SHA-256:

| script | what it does | SHA-256 |
|---|---|---|
| `run.sh` | builds one variant and replays all traces with `replay-all.ts` | `cb5a3d72b15de9127cd521ba0c69e69b48e2aa384bc8e67f5648a4c759fedfa9` |
| `variant.mjs` | cuts GUESS 70 down to the narrow variants | `c2df19cc92901a2f237e32138b8aebaf9fdc94ea5f83da555842a27c3ee12a73` |
| `compare.mjs` | applies the rules above to every ordered pair | `9292ac7cdd705eff8e94abf4b449fb929358591c20deff69b11baf464f5cd38b` |

## What reading says could break

**GUESS 69.**
- A later blend bound to `BlendJump` gets the shorter default, which is the point.
- By `replay-31.md`'s sums, `69` alone ends the directional landing's blend a frame early, so the
  two jump flags stay wrong there until 69 is joined by a narrow variant or GUESS 70.
- A node entered and left in one step never steps, so it assigns nothing. Whether the game makes
  either assignment there is unknown.
- `mt_behavior`'s `SetSneakFalse` (furniture and chairs) now writes too.

**GUESS 70.**
- GUESS 41's evidence (11 `blockStop`, one `attackStop`): where the blend there is started by a
  raised event and not by the input itself, it now ends a step later.
- Every input whose notifies fire a further transition (`IdleStop`, `IdleOffsetStop`,
  `attackStop` chains): the blend, the timers and the bound writes of that transition move a step.
- A flag passed from a node that stops without a blend to one entered this way is off for one
  step: two wrong writes where there were none.
- A machine whose state a raised event changes writes its `currentStateId` a step later.

## Tests

`test/graph.test.ts` on two hand-made fixtures (`stepper-modify-once`, `stepper-raised`): the
tests of each rule fail without it, and an input's own transition still counts the input's frame.

## The result

### Which engine

`run.sh`, at the export's `b38f880`, with the three hashes above; it differs from the export's
`7cf0515` only in this page and `README.md`. The engine measured is that of `2e65e688` plus GUESS 69
and 70. This engine **has neither GUESS 67 nor GUESS 68**, nor what pages 29, 30 and 32 describe: it
was cut before them, so these counts are not the counts of an engine that has them. All five
variants gave all 50 reports. `replay-33-compare.txt` is `compare.mjs`'s whole output, committed
before anything was looked into. `variant.mjs`'s first comment names GUESS 70's commit by an earlier
id; it is left so that the hash stays that of the script that ran.

### Totals, full mode, footsteps apart

| variant | event matches | event errors | variable matches | variable errors |
|---|---|---|---|---|
| `today` | 4073 | 118 | 8205 | 1031 |
| `69` | 4073 | 118 | 8206 | 1030 |
| `69-narrow` | 4073 | 118 | 8208 | 1026 |
| `69-narrow-flags` | 4073 | 118 | 8208 | 1023 |
| `69-70` | 4074 | 116 | 8208 | 1023 |

### Everything that differs from `today`

All of it is on `87c29735`; on the other 24 traces no frame's event counts, variable names or
match status differ between any of the five.

| name | frame | `today` | `69` | `69-narrow` | `69-narrow-flags` | `69-70` |
|---|---|---|---|---|---|---|
| `BlendJump`, full | 783 | missing | right | right | right | right |
| `bInJumpState`, `bHumanoidFootIKDisable`, both modes | 1247 | none | extra | none | none | none |
| the same | 1248 | missing | missing | right | right | right |
| the same | 1259 | extra | none | none | none | none |
| `bHeadTrackSpine`, `bIsInMT`, `bVoiceReady`, full | 1212 | extra | extra | extra | none | none |
| `IdleOffsetStop`, both modes | 1235 | extra | extra | extra | extra | none |
| the same | 1236 | missing | missing | missing | missing | right |
| `BlendJump`, plain | 1170 | none | extra | extra | extra | extra |

No event name or variable other than these eight differs.

### The choice

- `69` beats `today` (one name better, none worse in full mode): GUESS 69 is adopted.
- `69-narrow-flags` and `69-70` both beat `69`, and `69-70` beats `69-narrow-flags`
  (`IdleOffsetStop`): `69-70` is added. There is no tie, and no difference in footsteps.
- `69-narrow` shows the parts: the narrowing gives 1248, the later flag write 1212, and only the
  timer rule gives 1236.

`replay-31.md`'s three frames on `87c29735`, under `69-70`:

- **1213**: the three flags are no longer written at 1212. At 1213 the trace supplies their values
  as inputs, so the replay shows no write there either way: what is confirmed is that the early
  write is gone.
- **1236**: `IdleOffsetStop` is raised on the trace's frame.
- **1248**: `bInJumpState` and `bHumanoidFootIKDisable` are written on the trace's frame.

### Plain mode

Against `today`, the chosen variant is worse on one name: `BlendJump`, 1 error to 2, both on
`87c29735`. Plain has no clip lengths, so at the standing landing `JumpLandEnd` is not raised at
735 (`today` lacks it too) and the landing state is still on at 783: the default is not written
there (missing, as in `today`). It is written at 1170, after the directional jump at 1159 leaves
that state (extra). This is the case predicted above, so it does not block adoption. Against `69`,
no name is worse in plain.

### Feet

`FootLeft` and `FootRight` are the same under all five variants, in counts and on every frame.

### What could break, and did not show

No used trace shows a change from GUESS 70 outside this one landing: not GUESS 41's `blockStop` and
`attackStop` cases, and no chain behind another input. Nor does `SetSneakFalse` show. So the traces
neither support nor contradict GUESS 70 anywhere else; exit notifies remain untested. The one
landing that shows GUESS 70 (`87c29735` 1212) is the one the rule was made from, so this result is a
fit, not a test. A new recording is needed to test it.

The per-frame reading used a throwaway script, not kept: it stepped each variant's engine over the
25 traces and listed each frame's event counts and whether each variable matched.

## Combined with GUESS 66, 67 and 68

The results above were measured on an engine with GUESS 66 but not 67, `replay-32.md`'s on one with
neither, and neither had the other's rules. This section scores them together on three engines, all 25 traces, plain and
full: **base** (main with GUESS 66 and 67), **+68**, and **+68+69+70**. All traces are used ones.

### Expected, written before the run

From `replay-32.md`, `replay-33.md` and `replay-30.md` (no engine change, so nothing from it).
Counts are pooled: instances on the trace's frame and errors (missing plus extra) for an event
name, matches and mismatches for a variable. Only differences are expected, not totals.

| step | mode | name | expected change |
|---|---|---|---|
| base to +68 | full | `BeginWeaponSheathe` | 6 more on the frame, 12 fewer errors |
| base to +68 | full | `FootSprintLeft` | 6 more on the frame, 12 fewer errors |
| base to +68 | plain | every name and variable | none |
| +68 to +69+70 | both | `IdleOffsetStop` | 1 more on the frame, 2 fewer errors |
| +68 to +69+70 | both | `bInJumpState`, `bHumanoidFootIKDisable`, each | 1 more match, 2 fewer mismatches |
| +68 to +69+70 | full | `BlendJump` | 1 more match, 1 fewer mismatch |
| +68 to +69+70 | full | `bHeadTrackSpine`, `bIsInMT`, `bVoiceReady`, each | 1 fewer mismatch |
| +68 to +69+70 | plain | `BlendJump` | 1 more mismatch |

Nothing else should differ. `FootLeft` and `FootRight`: no counts change at either step. On
`44ae2707` GUESS 68 moved one `FootRight` a frame without changing a count; under GUESS 67 that step
may sit elsewhere.

### Result

Run on 2026-12-24, all 150 replays exiting 0. `replay-33-combined.txt` is the whole output
(traced values cut from the first-difference notes, of which none differ), committed before
anything in it was looked into. `compare.py` was written after the reports existed, at 11:34 PT,
and run at once; its cut of traced values changed nothing in the output. **base** is `20afce0`, **+68** `1da9b94`, **+68+69+70** `ff6e742`,
all commits of the export; their engines are main's with GUESS 66 and 67 plus those rules.

**Every difference is one that was expected, and every expected one is there.** On the trace's
frame / errors for events, matches / mismatches for variables, pooled; no other name or variable
differs on any of the 25 traces.

| name | mode | base | +68 | +68+69+70 |
|---|---|---|---|---|
| `BeginWeaponSheathe` | full | 17/12 | 23/0 | 23/0 |
| `FootSprintLeft` | full | 11/12 | 17/0 | 17/0 |
| `IdleOffsetStop` | full | 193/7 | 193/7 | 194/5 |
| `IdleOffsetStop` | plain | 148/50 | 148/50 | 149/48 |
| `BlendJump` | full | 0/1 | 0/1 | 1/0 |
| `BlendJump` | plain | 0/1 | 0/1 | 0/2 |
| `bInJumpState` | full | 2/2 | 2/2 | 3/0 |
| `bInJumpState` | plain | 1/3 | 1/3 | 2/1 |
| `bHumanoidFootIKDisable` | full | 6/2 | 6/2 | 7/0 |
| `bHumanoidFootIKDisable` | plain | 5/3 | 5/3 | 6/1 |
| `bHeadTrackSpine` | full | 199/4 | 199/4 | 199/3 |
| `bIsInMT` | full | 28/1 | 28/1 | 28/0 |
| `bVoiceReady` | full | 52/3 | 52/3 | 52/2 |
| `FootLeft` | full | 25/1749 | 25/1749 | 25/1749 |
| `FootRight` | full | 46/1434 | 46/1434 | 46/1434 |
| `FootLeft` | plain | 14/1127 | 14/1127 | 14/1127 |
| `FootRight` | plain | 10/891 | 10/891 | 10/891 |

The reports count errors and frame matches, not where a wrong event fell, so a wrong footstep that
moved, as one did in `replay-32.md`, would not show here.

Both suites pass on **+68+69+70** (engine 116, model 10) and `generate.ts --check` with them.
