# Replay 34: a wildcard into the current state (GUESS 71)

006 M78. `replay-30.md` run 2, built: **a wildcard transition into the state the machine is in is not
taken without `FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE`.** **Adopted** (the script's choice is `all`: see "The result"). The variants, the choice rule and the
scripts below were fixed before the runs. All 25 crossed traces are used, so nothing here is a
held-out result.

## What was built

In `tryTransitions`, a transition that would otherwise be taken or held is passed over when its
target is the current state, it is not one of that state's own transitions, and it lacks the flag.
**The event is still heard**: the loop goes on to the machine's next transition, and `deliver` offers
the event to every other active machine whatever this one did. It applies to recorded inputs and to
events the graph raises.

GUESS 66 had its own test of the flag, for the restart. No unflagged wildcard into the current state
reaches it now, so it is gone. The data holds 785 enabled wildcard transitions, 740 without the flag.

## What stops with a skipped transition

From reading `fireTransition`, `tryTransitions` and `deliver`. A skipped transition does none of:

- the state's exit and enter notify events, and the machine's change event;
- clearing the machine's open intervals and its held input (GUESS 60, 62);
- the transition effect's blend, and what hangs on it: deactivate events and bound flags that wait
  (GUESS 28, 48), modifiers and blends that run on (GUESS 38, 40, 55);
- re-deriving what is active (`sync`), and naming a nested start state (GUESS 23).

Most of these cannot show in a report: an event already raised in the step is dropped (GUESS 27),
and the state does not change. The run counts them instead (below).

**Limit.** 194 of the 740 unflagged wildcards name a nested state, and the rule refuses them also
when another nested state is active. The engine does not enter the nested state on a
self-transition today either.

## Variants

All on all 25 traces, plain and full.

| name | what it is |
|---|---|
| `today` | the engine before this change (GUESS 66 to 70) |
| `all` | the change, for every transition: the code as committed |
| `inputs` | the same, only while a recorded input itself is delivered; raised events as today |

## How one is chosen

**Full mode decides.** Counts are summed over the 25 traces, for every event name and variable. An
event's matches are those on the trace's frame, its errors the missing plus the extra; a variable's
are the report's matches and mismatches.

- A is **worse** than B on a name with more errors or fewer matches.
- A **beats** B if it is worse on no name and better on at least one.
- Nothing is adopted unless it beats `today`.
- If both beat `today`: the one that beats the other. If their counts are the same on every name in
  every trace's full report, `all`, because the flag belongs to the transition and not to the event's
  source; the traces then don't tell the two apart. If only the sums over the traces are the same, or
  each is better somewhere, @skyrim decides.
- A loss in one trace behind a gain in another is not a veto; the frame list shows it.
- `FootLeft` and `FootRight` neither veto nor win. If either is worse in a variant than in `today`,
  or if both variants beat `today` and their footstep counts differ, @skyrim decides.
- A loss in plain mode does not veto; it is explained by frame.
- No choice is made unless each variant has a finished full and plain report of the same 25 traces.

## Not blind: what is expected

Both variants have been run on these 25 traces, on an engine without GUESS 66 to 70 (`replay-30.md`
section 8): 6 fewer extra `InterruptCast` in full mode, nothing lost, the two variants' reports
identical. Expected now, per name, counts against `today`, for `all` and `inputs` alike:

| name | full | plain |
|---|---|---|
| `InterruptCast` | 6 fewer errors (3 at `87c29735`, 3 at `f88384db`), matches unchanged | 4 fewer errors (1 and 3), matches unchanged |
| every other event name, `FootLeft` and `FootRight` included | unchanged | unchanged |
| every variable | unchanged | unchanged |

So the expected choice is `all`, on a tie. GUESS 66 to 70 could change this: the skipped transitions
carried blends, and GUESS 70 times what raised events enter. No such effect is predicted by name.

## The scripts

From `projects/skyrim`: `sh tools/slice/self-run.sh <dir>`, one `heavy --light` job (six
`replay-all` runs). It builds each variant in a scratch copy (`today` from the export's `8670e9b`,
the others from `3ed1ed1`, `inputs` edited by script), replays it, then replays it again
instrumented and stops if any report differs, and compares. It stops if `engine/src` or `model` differs from `3ed1ed1` or holds untracked files.

**Repeating the run later.** `8670e9b` and `3ed1ed1` exist only in the export the work was done in.
In the real tree, set `TODAY` to the commit before the merge and `CHANGE` to the merge (the script's
hash then differs); `engine/src/graph.ts` must be blob `ae9b846` for `today` and `c82b0aa` for the
change.

The instrumentation logs every unflagged wildcard into the current state that is taken or passed
over, by event, source (input or raised), machine and state, with its notify events, how many intervals were open, whether an input was held, the blend's stored
duration (the bound variable's name where one is bound: its value may be traced) and
`selfTransitionMode`; and
whether a later transition of the same machine took a passed-over event. `self-compare.py` prints the
pooled differences, every frame and name that differs from `today`, those counts and the choice. It
prints names, counts, frame numbers and stock blend durations only: a report's first-difference notes
are never echoed.

**Skipped and taken need not be equal in number.** The 4 unflagged wildcards with only the initiate
flag, all in `1HM_AttackBehavior`, are logged as skipped outside their interval, where `today` passes
them over too (GUESS 64); and two matching wildcards can log two skips where `today` takes one. A
transition held and taken later would be missed by the count, but no unflagged wildcard in the data
has both interval flags.

SHA-256, in `tools/slice/`:

```
df93008124074d55ad6d26de7a8550294a8d08536f6bab67e954522ed8bae61b  self-run.sh
5af0e6ad464ee34c8e3d1cebab107b180b3dbc6ad3ee4b64cf7c76ad6c4d4511  self-variant.py
749f51a8dd08b89b500487a450af71b868f8ab14d59654623a37dd1f9ba9b92f  self-compare.py
```

## Tests

`test/graph.test.ts`, "(GUESS 71)", on the hand-made `stepper-self-wildcard`: an unflagged wildcard
into the current state is not taken, a flagged one and the state's own transition are, an unflagged
one into another state is, and the next transition still hears an event passed over. Three of the
four fail on the engine without the change. The unflagged case left GUESS 66's tests.

## The result

`self-run.sh` at `2aaebb4` with the hashes above, on 2026-12-24 through `heavy --light`, exit 0. No
instrumented run changed a report. `replay-34-raw.txt` is the whole output, scanned for traced values
(none) and committed before it was read.

**The choice, as the script gives it:** `all` (both beat today with the same counts: the traces do
not tell them apart). All 25 full reports of `all` and `inputs` have the same counts trace by trace,
and so do the plain ones.

### Against what was expected

Every difference is one that was expected, and every expected one is there. `all` and `inputs` alike,
against `today`; matches on the trace's frame / errors, summed over the 25 traces:

| name | mode | `today` | `all` and `inputs` | where |
|---|---|---|---|---|
| `InterruptCast` | full | 95 / 8 | 95 / 2 | `87c29735` 730, 731, 1211; `f88384db` 1847, 1848, 1849 |
| `InterruptCast` | plain | 30 / 72 | 30 / 68 | `87c29735` 731; `f88384db` 1847, 1848, 1849 |
| `FootLeft` | full | 25 / 1749 | 25 / 1749 | unchanged |
| `FootRight` | full | 46 / 1434 | 46 / 1434 | unchanged |
| `FootLeft` | plain | 14 / 1127 | 14 / 1127 | unchanged |
| `FootRight` | plain | 10 / 891 | 10 / 891 | unchanged |

No other event name and no variable differs on any frame. **No trace loses anywhere**, in either
mode, for either variant.

Totals (footsteps apart), events on the frame / engine / trace and variables matched / not: full
3949 / 3973 / 4015 → 3949 / 3967 / 4015 and 8208 / 1023 unchanged; plain 1066 / 1135 / 4015 →
1066 / 1131 / 4015 and 5531 / 3946 unchanged.

### The self-wildcards skipped, and what stops with them

Unflagged wildcards into the current state, as counted in the engine. `today` takes each of these;
`all` skips each; `inputs` skips the three recorded inputs and takes the raised `IdleStop` ones. The
numbers skipped and taken are equal here, and no passed-over event was taken by a later transition
of the same machine.

| event | source | state | full | plain | its enter notify | blend |
|---|---|---|---|---|---|---|
| `IdleStop` | raised | `InitialIdleState` | 203 | 131 | `HeadTrackingOn` | 0.5 s |
| `IdleStop` | raised | `TurnRight_Default` | 2 | 2 | none | 0.2 s |
| `JumpFall` | input | `JumpFallState` | 2 | 1 | `InterruptCast` | 0.5 s |
| `JumpFallDirectional` | input | `JumpFallDirectionalBlend` | 4 | 3 | `InterruptCast` | 0.5 s |
| `SwimStart` | input | `Swim_State` | 1 | 1 | `InterruptCast` | `blendDefault` |
| all | | | 212 | 138 | | |

None of them had an exit notify or a change event to send, an open interval or a held input to
clear. So what stops is the enter notify, the transition's blend and the re-deriving of what is
active. By `selfTransitionMode`, `TurnRight_Default` and `Swim_State` are `BLEND`, the rest
`CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC`.

**Most of this no report can show.** Of the 212 skipped in full mode, 6 change a frame (the
`InterruptCast` above) and **206 change nothing a report shows**: all 205 `IdleStop` and the
`SwimStart`. In plain mode 4 of 138 show and 134 do not. So the runs say that skipping the 205
raised ones does no visible harm on these traces, not that the game skips them: `all` is taken for
them by the rule fixed above (the flag belongs to the transition), not on evidence.

### Unverified

- Whether the game refuses an unflagged wildcard for events the graph raises.
- The evidence for the rule is 7 refused inputs, on traces that are all used; no recording has
  tested it.
- Nested states (above), and any blend the skipped transition would have started that only a pose
  would show.

