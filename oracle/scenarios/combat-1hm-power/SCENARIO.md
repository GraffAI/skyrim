# combat-1hm-power — block, power attacks, sprint attack, with no human (skyrim-scenarios-2)

Written to cover slice events the first crossed trace (`loco-1hm-scripted`, 006 M44 §8) never
reached: `blockStart`, the power-attack family (`attackPowerStartForward`/`Backward`/`Left`/
`Right`/`InPlace`), sprint attack (`attackStartSprint`) and left-hand attacks
(`attackStartLeftHand` and related). Run it with `devx oracle run
projects/skyrim/oracle/scenarios/combat-1hm-power --out
~/skyrim-data-extracted/traces/<date>-combat-1hm-power --timeout 10`. Start state: the operator's
`loco1hm` save (a flat empty interior, a one-handed sword equipped and sheathed; record §8), the
camera forced to third person. The room (`qasmoke`) has a pool west of the start and walls
1,100–1,200 units north and 250 east (HANDOFF.md Traps). `look_via = "mouse"` (D391): a written
heading gives no turn the graph sees. Frame 0 is 60 input polls after the load has finished; a
frame is one input poll, about 1/60 s.

## Revised after the first run (2026-12-15)

The first version walked into every power attack while holding the movement stick (half stick,
180 frames each way). The trace (`~/skyrim-data-extracted/traces/2026-12-15-combat-1hm-power`)
showed two problems:

- **The power attack itself lunges the player forward**, on top of whatever the stick was doing:
  the forward leg (script frames 600–780, stick held at half deflection the whole time) measured
  a net displacement of about **622 units**, not the drift table's planned +315 — the lunge, not
  the stick, dominates the displacement.
- **The player's behaviour-graph updates stopped** partway through that same leg: `tools/trace`
  reports `closed reason=script-end` at **trace-frame 1117** of a scripted-input run of 4,051
  frames (`oracle.log`'s `trace: closed …` line), and `oracle.input.jsonl`'s `ctl` records show
  the player's position frozen from script frame 920 onward while the script kept injecting
  input through frame 4049. The attacks scheduled after that point (`attackPowerStartLeft`,
  `Right`, `InPlace`, `attackStartSprint`, `attackStartLeftHand`) never reached a live graph.

This version removes the stick hold during an attack (only a one-frame tap sets direction, for
the attacks that need one, released before the attack's hold begins — see the script below) and
moves every attack earlier, so each one's own target event lands **before script frame 900**
(≈15 s): well inside the window the first run's graph was still live (it froze at trace-frame
1117, real time ≈18.8 s). The lunge itself is budgeted at the **measured ~620 units**: forward
pairs with backward, and left with right, run right after each other so the net position returns
to about 0 between each pair. Only the sprint attack still needs real stick movement (run, then
sprint); it is scheduled last among the deadline-bound actions, and its own backpedal (to clear
the player from the wall before the sheathe) runs after the 900-frame deadline, since nothing
measured depends on it.

## v2 run, 2026-12-15 20:36 PT

Ran on the host (`~/skyrim-data-extracted/traces/2026-12-15-combat-1hm-power-v2`): `done=0`,
`tools/trace/check` → `ok`.

- **Fired:** `blockStart`, `attackPowerStartInPlace` ×2.
- **Missed:** the forward, backward, left and right power attacks, the sprint attack, and the
  left-hand attack.
- **Disproved** (the v2 revision's own theories, each now known wrong):
  - (a) **the one-frame stick tap set no direction.** Both attempts that tapped a direction
    (forward then backward) came out `attackPowerStartInPlace`, not `Forward`/`Backward` — a
    one-frame tap is too short for the handler to read it as a direction, contrary to this
    version's guess.
  - (b) **there was no lunge.** `oracle.input.jsonl`'s `ctl` records show the player's position
    holding still through both attempted attacks (no displacement at all, not even the ~620-unit
    lunge v1 measured) — the drift table below, built on that lunge, **does not describe v2** and
    is kept only as historical working for v1.
  - (c) **the "live before frame 900" theory.** The trace closed at **trace-frame 636**, about
    script frame 437 — before either power attack could even reach frame 900, so scheduling
    earlier did not avoid the freeze; the freeze itself happens earlier in trace-frame terms than
    v1's did (v1: trace-frame 1117; v2: 636).

### Open question for the next run (reviewer hold #356170, recounting #355673)

The `CyclicFreeze`/`CyclicCrossBlend` pair is **not** the common factor: in v1 it falls *before*
the second power attack, in the walk leading up to it; in v2 it falls *inside* the second power
attack. What both runs actually share is the second power attack's own `HitFrame`:

| run | Cyclic pair (trace-frame) | 2nd power attack (trace-frame) | 2nd `HitFrame` (trace-frame) | trace closed (trace-frame) |
|---|---|---|---|---|
| v1 | 984/985, before the 2nd attack, in the walk from trace-frame 977 | `attackStart` 1041, `Backward` 1055 | 1114 | 1117 |
| v2 | 606/608, inside the 2nd attack | `attackStart` 603, `InPlace` 618 | 633 | 636 |

In both runs the graph stops updating **3 trace frames after the second power attack's
`HitFrame`** (1114 → 1117; 633 → 636). That is the open question for the next run: not the
Cyclic pair, and not a fixed gap in trace frames (133 vs. 30, which differ), but a fixed 3-frame
offset from the second power attack's `HitFrame`.

## Guesses carried over, still unverified

- **Block is `"Left Attack/Block"` held.** D390 and the evidence file name `Right Attack/Block`
  for the right hand's attack-or-block button (`docs/design/evidence/006-m44-input-control.md`
  §2.3); `UserEvents.h`'s `leftAttack` member comments `"Left Attack/Block"`
  (`ng.commonlib.dev/UserEvents_8h_source.html`), so block (with no weapon swung, since the left
  hand is empty on this save) is expected from the same button held rather than tapped. The hold
  length (60 frames, 1 s) is a guess: long enough to clearly separate from a light tap, not
  measured against `blockStart`'s actual trigger latency.
- **The power-attack hold is 30 frames (0.5 s).** `fInitialPowerAttackDelay` is commonly cited at
  0.3 s; 30 frames is chosen only to be safely past that. The first run's `attackPowerStartForward`
  and `attackPowerStartBackward` both fired at this hold length, so it is kept.
- **Direction is read from the movement stick's one-frame tap at the moment the attack button is
  pressed.** The first run's forward and backward power attacks both took their direction this
  way (the stick had already returned to 0.5/−0.5 well before the hold ended); this version
  shortens that to one frame, released before the hold, on the same theory, not yet confirmed at
  one frame.
- **The left-hand attack button is also `"Left Attack/Block"`**, tapped rather than held, since
  this save's left hand is empty (bare-handed); whether a bare off-hand actually raises
  `attackStartLeftHand` with nothing equipped there is still unverified (the first run never
  reached this line, scheduled after the freeze).

## Drift table (reviewer hold #259810's P2; revised with the measured lunge)

Measured plateaus: half stick ≈ 1.75, a run (full stick) ≈ 4.4, a sprint ≈ 8.3 units/frame
(`loco-1hm-scripted`'s cross-check); a power attack's own lunge ≈ **620 units**, measured on this
scenario's first run (frames 600–780, net displacement 622 units on a script that held the
stick at half deflection throughout — the lunge, not the stick's ~315-unit contribution, is what
moved the player). Net north/east position (0 at the start, the room's walls at 1,100–1,200
units north, 250 units east) through each leg:

| through frame | leg | movement | Δ (units) | running net |
|---|---|---|---|---|
| 270 | power attack forward (one-frame stick tap) | lunge ≈ +620 north | +620 | 620 (peak) |
| 400 | power attack backward, right after | lunge ≈ −620 north | −620 | ≈0 |
| 530 | power attack left (one-frame stick tap) | lunge ≈ −620 east (i.e. west) | −620 | 620 west (peak) |
| 660 | power attack right, right after | lunge ≈ +620 east | +620 | ≈0 |
| 790 | power attack in place (no stick at all) | none | 0 | ≈0 |
| 850 | left-hand attack (standing) | none | 0 | ≈0 |
| 860–904 | sprint attack: run 20f, then sprint 24f | 20f @ 4.4 + 24f @ 8.3 | +88 + 199.2 | 287.2 (peak) |
| 904–1068 | backpedal (half stick) after the sprint attack, after the 900-frame deadline | 164f @ 1.75 | −287.0 | ≈0 |

The highest point reached at any single frame is about 620 units (the power-attack lunges). That
is over the 400-unit budget reviewer hold #259810's P2 asked for — the budget's intent is not met
by the lunge itself, because it is an engine-driven dash, not something the script's stick
controls — but it stays far short of the wall at 1,100–1,200 units north / 250 units east, and
each lunge is cancelled by its paired opposite before the next action, so the running net stays
near 0 between phases, matching the spirit of P2 as closely as an unavoidable lunge allows.

**This table describes v1 only.** The v2 run below found no lunge at all (the player's position
held still through both attempted power attacks before the graph froze), so this table is kept
as historical working, not as a description of the current script's actual behaviour.

## Cause and fix (2026-12-21)

The "freeze" was a menu. The second power attack ran the player's stamina out, and the game opened
its first-time "Stamina Low" help box ("Tab Exit", with a mouse cursor). The box pauses gameplay, so
the player's graph stops updating while input polls, the game loop and the scripted `qqq` carry on.
Seen on a screenshot of the frozen run
(`~/skyrim-data-extracted/traces/2026-12-21-combat-pose-v3/shots/frozen-pose-firstperson.png`, off
git). This supersedes the leads below: the `CyclicFreeze` pair, the fixed offset from `HitFrame`, and
the gap between attacks (the 400-frame gaps alone were not enough; the diagnostic, with wider ones,
presumably let stamina recover, which is an inference: no trace records stamina).

**Fix:** one setup console line, `player.setav stamina 1000`, at f 0 (ORACLE.md §5.1; record 006
M44 D394). It adds no input event to the judged window.

**Verified** by one run (`~/skyrim-data-extracted/traces/2026-12-21-combat-stamina-fix`):
`closed reason=script-end`, 3,398 trace frames (script `end` at 3,200), `console=1
console_failed=0`, `tools/trace/check` → `ok`. The five scripted power attacks all fired, each with
its `attackStop` (trace frames):

| power attack | `attackStart` | `attackPowerStartInPlace` | `HitFrame` | first `attackStop` |
|---|---|---|---|---|
| 1 | 501 | 517 | 533 | 579 |
| 2 | 901 | 916 | 932 | 977 |
| 3 | 1301 | 1316 | 1331 | 1377 |
| 4 | 1701 | 1716 | 1731 | 1777 |
| 5 | 2102 | 2116 | 2132 | 2179 |

The second attack carried the `CyclicFreeze`/`CyclicCrossBlend` pair (905, 907), as in the frozen
runs, and ran on. The sheathe completed (`weaponSheathe` 3158).

**Still not as scripted**, unchanged by this fix:

- All five power attacks came out `attackPowerStartInPlace`: the one-frame stick tap sets no
  direction, so `Forward`, `Backward`, `Left` and `Right` are still not covered.
- No sprint attack: `IsSprinting` never turned on, and the attack at 2728 was a plain `attackStart`
  with `attackRelease` 2730 (`HitFrame` 2749, `attackStop` 2805).
- The left-hand tap raised `blockStart`/`blockStop` (2501, 2504), not `attackStartLeftHand`.

## The cause is not settled (reviewer hold #411408 on PR #854, 2026-12-17/18) — superseded, see above

Both v1 and v2 froze the player's behaviour-graph **3 trace frames after the SECOND power
attack's own `HitFrame`** (v1: 1114 → 1117; v2: 633 → 636). Checked and ruled out from the
existing evidence (`oracle.log`, `oracle.input.jsonl`'s `ctl` rows, the trace records around the
stop, both runs): no death, no ragdoll or stagger event, no `EndAnimatedCamera`/animated-camera
event, no stamina-related failure (stamina is not in the slice's 53 tracked variables;
`tools/slice/names.json`), no error or warning in `oracle.log`, no `console`/`console_failed`
increment, no crash in `skse64.log`/`skse64_loader.log`, `game-exit.txt` or `done` (both runs:
`done=0`, exited cleanly by `qqq`, `oracle.status`=`closed reason=script-end`). The player's
position in `ctl` rows is frozen at the last live trace frame while the script keeps injecting
input through its own `end` — the plugin's own capture/graph-watching stopped advancing, not the
game.

A diagnostic scenario (`diag-power-freeze`, written and run, then deleted per this task's rules
— not kept in the tree) fired two standing power attacks and ran the **full script length**
(1,399 trace frames against a 1,200-frame `end`, no freeze at all, `tools/trace/check` → `ok`) —
disproving that a power attack's `HitFrame`, by itself, stops the graph. But an earlier revision
of this section read too much into that result: it claimed the first attack's own `attackStop`
came *after* the second attack's button in v1/v2, when the traces show the opposite. In trace
frames (trace frame = script frame + 199 for v2 and the diagnostic, + 197 for v1 —
`oracle.input.jsonl`'s `clock` record gives each run's own offset):

| run | 1st button | 1st `attackStop` | 2nd button | gap (button to button) | result |
|---|---|---|---|---|---|
| v1 | 857 | 964 / 976 | 1037 | +61 past `attackStop` | `HitFrame` 1114, frozen at 1117 |
| v2 | 469 | 548 / 560 | 599 | +39 past `attackStop` | `HitFrame` 633, frozen at 636 |
| diag | 349 | 430 / 442 | 899 | +457 past `attackStop` | ran to 1399, no freeze |

The first attack's `attackStop` had already fired before the second attack's button in *every*
run, including the two that froze — **"the second attack started before the first resolved" is
disproved**, not the cause. The diagnostic differs from v1 and v2 in more than the gap's width,
and not in the same way for each: v1 held the movement stick at y = −0.5 straight through its
second attack's button (walking backward through it, SCENARIO.md's own "Revised after the first
run" section); v2 tapped the stick for one frame and stood still for both attacks, the same as
the diagnostic. Neither run has the diagnostic's between-attack idle taps, and neither has its
missing `blockStart`/`blockStop`. Changing several things at once (the gap, v1's walking, both
runs' block) means the diagnostic's result is a lead, not a proven cause.

One difference is notable and unexplained: an `in.evt CyclicFreeze` (followed by
`CyclicCrossBlend`) appears near the second attack in both runs that froze, and never in the
diagnostic — but not at the same point relative to the button in each: in v1 it falls *before*
the second attack's button, in the walk leading up to it (trace-frame 984/985, 52/53 frames
before the button at 1037); in v2 it falls *inside* the second attack, after the button and
`attackStart` but before `attackPowerStartInPlace` (trace-frame 606/608, against the button at
599 and `attackPowerStartInPlace` at 618). This is a candidate lead, not a demonstrated cause:
nothing here shows *why* `CyclicFreeze` would stop the graph, it doesn't fall at a fixed offset
from the button in the two runs that have it, and it ties to the freeze only by being absent
from the one run that didn't freeze.

Given that, the fix below is **a bet, not a verified repair**: the diagnostic's much wider gap
(+457 trace frames past the first attack's `attackStop`, against v1/v2's +39/+61) did avoid a
freeze, so this version widens every power attack's own gap in `combat-1hm-power` to about 400
script frames — comfortably past the button-to-`attackStop` time any of the three runs measured
(107 trace frames for v1, 79 for v2, 81 for the diagnostic) — and moves every later action out
to match; `duration_s` and the script's own `end` grew accordingly (`oracle.toml` 90 s, script
`end` at frame 3,200). **Not yet re-run on `combat-1hm-power` itself** — this task's
two-host-session budget was spent on the diagnostic; the next run must say whether the wider gap
actually avoids the freeze on the real scenario (with its block and stick taps still present),
and if it doesn't, `CyclicFreeze` is the next lead to chase.

## Script (frames at ~60/s; `make-input.py`'s `combat_1hm_power`, current version)

| frames | seconds | what the player does | input |
|---|---|---|---|
| 0 | 0 | setup, before frame 0 | console `player.setav stamina 1000` |
| 0–59 | 0–1 | stands; draws the sword at 60 | `Ready Weapon`, pressed 6 frames |
| 150–209 | 2.5–3.5 | blocks: holds `Left Attack/Block` 1 s (releases itself), standing | `Left Attack/Block` held 60 frames |
| 300 | 5 | power attack forward, standing (one-frame tap sets direction) | stick tapped forward 1 frame, `Right Attack/Block` held 30 frames |
| 700 | 11.7 | power attack backward, standing, ~400 frames after the forward one's own button | stick tapped back 1 frame, `Right Attack/Block` held 30 frames |
| 1100 | 18.3 | power attack left (strafe), standing | stick tapped left 1 frame, `Right Attack/Block` held 30 frames |
| 1500 | 25 | power attack right, standing | stick tapped right 1 frame, `Right Attack/Block` held 30 frames |
| 1900 | 31.7 | power attack in place, standing still, no stick at all | `Right Attack/Block` held 30 frames |
| 2300 | 38.3 | a left-hand attack, standing | `Left Attack/Block`, pressed 6 frames |
| 2500–2708 | 41.7–45.1 | runs north, sprints (held 24 frames), sprint attack (light press) near the end of the sprint, backpedals south to return, stops | stick forward then run full, `Sprint` held, `Right Attack/Block` tapped, stick back |
| 2900 | 48.3 | sheathes | `Ready Weapon` again (it toggles) |
| 3200 | 53.3 | the trace closes and the game quits (standing 300 frames, 5 s, beforehand) | `end` |

## What to check on the next run

- `oracle.status` shows `closed reason=script-end` at about 3,400 trace frames, with `console=1
  console_failed=0`.
- A directional power attack, the sprint attack and the left-hand attack: still missing (above).
  Changing the script for them is new work; `tools/trace/coverage` then says what the trace adds.
- `done` is 0, no input line dropped, and the player's position never approaches the wall.
