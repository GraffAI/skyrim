# Replay 37: a payload event raised twice (GUESS 74)

006 M78. `replay-31.md`'s proposal for the second `StartAnimatedCameraDelta`, built: **an event with a
payload that is raised again in the same step is reported again where it and the first of its name
both come from a state's enter or exit notifies, and only the first is fed back.**
**Adopted as `notify`** (the script's choice: see "The result"). The variants, the choice rule and the
scripts were fixed before the runs. (GUESS 73 is `replay-36.md`'s proposal, not built.)

**Not blind.** The rule comes from `87c29735` 2334 and 2764. Only three frames of the 25 traces, all
used, hold any name twice: those two and `c9b20381` 1727, each `StartAnimatedCameraDelta` with one
payload. A gain there is a fit, not a test.

## What counts as a repeat

- **The name**, in any letter case, already raised in this step (GUESS 27's set). The payloads need
  not be the same.
- It is reported only if **the repeat itself carries a payload** and **both it and the first of its
  name come from a state's enter or exit notifies** (two states, or one state's own list). Without a
  payload it is merged, as before; a repeat from a clip, a blend or a modifier, or of a name first
  raised by one, is merged too. The runs compared this (`notify`) with reporting every repeat with a
  payload (`every`, the code at `1101f32`).
- Only the first of a name is fed back, so no transition, modifier or count hears a repeat, and
  GUESS 70 is not touched.
- A reported repeat uses up one of the step's 200 feedback slots.

## The comparison can see a repeat

`replay.ts` counts each name per frame as a multiset: a frame's matches are the smaller of the two
counts, and the rest are errors. `self-compare.py` reads those counts. So one against two is one
match and one error.

## The data

Every event in `DefaultMale`'s graphs that carries a string payload, with the places that raise it
**with a payload**. No modifier raises one, and no machine's change event has one. The same names are
also raised without one, which the table does not count: 175 `HitFrame` and 140 `NPCKillMoveStart`
clip triggers and 6 `EndAnimatedCamera` exits. 2 of the 146 traced `HitFrame` carry a payload.

| event | payloads | state enter | state exit | clip triggers | in the traces |
|---|---|---|---|---|---|
| `AnimObjLoad` | 67 | 127 | | | none |
| `AnimObjDraw` | 66 | 107 | | 28 | none |
| `HitFrame` | 1 | | | 29 | 146 |
| `StartAnimatedCamera` | 1 | 22 | | | none |
| `EndAnimatedCamera` | 3 | | 9 | | 3 |
| `StartAnimatedCameraDelta` | 2 | 5 | | | 11 |
| `AnimObjectEquip` | 1 | 4 | | | none |
| `NPCKillMoveStart`, `NPCAnimObjDraw` | 1 each | | | 1 each | none |

- **Sounds are not expected to repeat.** `replay-31.md` named sounds and anim objects as the risk. In
  the graph data a sound is named in the event (`SoundPlay.…`) and carries no payload, so it is
  merged as before. That holds for the graph data only: 34 traced `SoundPlay` have a payload, and
  none repeats in a frame.
- **Anim objects can, and no trace can check them.** One state's notify list names `AnimObjLoad`
  twice or more in 26 cases and `AnimObjDraw` in 18, and 3 clips have `AnimObjDraw` twice at one
  time. The traces
  have none of the four `AnimObj` names that carry a payload (`AnimObjectUnequip`, which has none,
  does occur); an engine repeat of one would count as an extra. In full mode, `every` gives the 3
  clips with a doubled trigger the first payload twice (`listedPayload` takes the first match).

## Variants

All on all 25 traces, plain and full.

| name | what it is |
|---|---|
| `today` | no repeat is reported |
| `every` | every repeat with a payload: the code at `1101f32` |
| `notify` | a repeat with a payload only where it and the first of its name both come from a state's enter or exit notifies |

`notify` is a real reading: all the evidence is two states' enter notifies, and nothing shows a clip
repeating. `replay-31.md`'s narrower "notifies from different behavior files" is not built: the traces
cannot tell it from `notify`.

## How one is chosen

**Full mode decides.** Counts are summed over the 25 traces, per event name and variable, as in
`replay-35.md`.

- A is **worse** than B on a name with more errors or fewer matches, and **beats** B if it is worse on
  none and better on at least one. Nothing is adopted unless it beats `today`.
- If both beat `today`, the one that beats the other. **On a tie, `notify`**: it is the narrower of the two, and nothing supports the clip repeats it leaves
  merged. It is still wider than the evidence: it also reports repeats within one state's own list, 44
  cases in the data, all with differing payloads and none in a trace. A tie needs equal
  counts in every trace's full report; if only the sums are equal, or each is better somewhere,
  @skyrim decides. If `notify` is taken, the engine is narrowed to it.
- `FootLeft` and `FootRight` neither veto nor win. If either is worse than `today`, or both variants
  beat `today` and differ in them, @skyrim decides.
- No choice is made unless each variant has a finished full and plain report of the same 25 traces.
- A loss in one trace behind a gain in another is not a veto; it is listed by trace and frame.
- A loss in plain mode does not veto; it is explained by frame.

**What follows each outcome.**

- `notify`: the engine is narrowed by hand, then the final `graph.ts` is replayed on all 25 traces,
  plain and full, and `diff -r` against the run's `out-notify` must be empty. Reports hold no
  payloads and no event order, so the step output on the fixtures is compared too.
- `today`: the change is reverted.

**The comparison ignores payloads:** a repeat with the wrong payload scores as a full match. A review
checked in the stock data that both sprint states carry the trace's payload.

## What is expected

`every` and `notify` alike, against `today`, both modes: `StartAnimatedCameraDelta` three more on the
trace's frame and three fewer errors (8 and 3 become 11 and 0), at `87c29735` 2334 and 2764 and
`c9b20381` 1727. **Every other name and every variable unchanged**, footsteps included. So the expected
choice is `notify`, on a tie. The figures for `today` are from `replay-35.md`'s run of the same engine.

**Evidence against** would be a frame where the engine now reports a payload event twice and the
trace has it once or not at all. The compare script lists every one.

## The scripts

From `projects/skyrim`: `sh tools/slice/repeat-run.sh <dir>`, one `heavy --light` job (six
`replay-all` runs). It replays `today` (the export's `b67bc71`), `every` (`1101f32`) and `notify`
(`1101f32` edited by script), each plain and then instrumented, and stops if a report differs. The
instrumented `today` is the change's source with repeats merged. `self-compare.py` is unchanged.

**Logged, for every repeat of a name in a step:** the name, whether it has a payload and the same one,
the first source and the repeat's (state notify list, clip, blend, modifier), whether an input was
being handled, and whether it was reported. The compare script adds how often the trace has the name
on that frame. Names, sources, counts and frame numbers only: never a payload or a value (I152).

SHA-256, in `tools/slice/`:

```
7b0cb8d943f9b67883a495a57050645aaf680ad222cff5ec6214b628ba4de195  repeat-run.sh
d5a49171546d2f8291f09599d09390274709a0e115208818d4383a819db1e01c  repeat-variant.py
19fa65dec12528456be86a8c563a03644da8a2ffb902c6d5b2d48eac4ffb9b82  repeat-compare.py
749f51a8dd08b89b500487a450af71b868f8ab14d59654623a37dd1f9ba9b92f  self-compare.py
```

**Repeating the run later.** `b67bc71` and `1101f32` exist only in the export, and a merge holds the
engine narrowed to `notify` (`engine/src/graph.ts` blob `5f278ad`), not the code the runs used. In a
scratch checkout of the merge, from `projects/skyrim`, run
`patch -R -p1 < tools/slice/repeat-notify.patch`; `engine/src/graph.ts` must then be blob `8e0a0f7`.
Commit that and set `CHANGE` to the commit, and `TODAY` to the commit before the merge (blob
`9887c14`); the script's hash then differs.

## Tests

`test/graph.test.ts`, "(GUESS 74)", on the hand-made `stepper-repeat`: two states raising one payload
event (reported twice, fed back once, the event without a payload merged), one list with two
payloads, and two clips. Both fail without the change.

## The result

`repeat-run.sh` at `aed7f36` with the hashes above, on 2026-12-24 through `heavy --light`, exit 0. No
instrumented run changed a report, and each variant has all 50 repeat logs. `replay-37-raw.txt` is the
whole output, scanned for traced values (none) and committed before it was read.

**The choice, as the script gives it:** `notify` (both beat today with the same counts: the traces do
not tell them apart). The full reports of `every` and `notify` have the same counts trace by trace.

**Against what was expected:** every difference is one that was expected, and every expected one is
there. In both modes and both variants, `StartAnimatedCameraDelta` goes from 8 on the trace's frame
and 3 errors to 11 and 0, at `87c29735` 2334 and 2764 and `c9b20381` 1727. No other name and no
variable differs on any frame, and no trace loses anywhere. This is the gain on the frames the rule
came from (and one like them), so it is a fit, not a test.

**Footsteps:** unchanged under both. `FootLeft` 25 / 1749 and `FootRight` 46 / 1434 on the frame / errors in
full, 14 / 1127 and 10 / 891 in plain.

**Reported repeats the trace doesn't have:** none, under either variant, in either mode.

**What the runs did not exercise.** The only repeat with a payload that the engine raised on these
traces is that one, from `Sprint_State`'s and `SprintState`'s enter notifies (3 times in full mode, 3
in plain), with one payload. So no clip repeat, no repeat within one list and no repeat with differing
payloads occurred, and the `AnimObj` cases are untested. Repeats without a payload are frequent
(`IdleStop` 199, `attackStop` 57, `HeadTrackingOn` 24 and the footsteps in full mode) and stay merged.


**The narrowed engine** (commit `bb60881`, blob `5f278ad`) was then replayed on all 25 traces, plain and full: 50
reports, and `diff -r` against the run's `out-notify` is empty. Its step output on every hand-made
fixture, payloads, order and variables included, is identical to that of the script's `notify`.
