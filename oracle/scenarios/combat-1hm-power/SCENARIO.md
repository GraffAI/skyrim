# combat-1hm-power — block, power attacks, sprint attack, with no human (skyrim-scenarios-2)

Written to cover slice events the first crossed trace (`loco-1hm-scripted`, 006 M44 §8) never
reached: `blockStart`, the power-attack family (`attackPowerStartForward`/`Backward`/`Left`/
`Right`/`InPlace`), sprint attack (`attackStartSprint`) and left-hand attacks
(`attackStartLeftHand` and related). Run it with `devx oracle run
projects/skyrim/oracle/scenarios/combat-1hm-power --out
~/skyrim-data-extracted/traces/<date>-combat-1hm-power --timeout 10`. Start state: the operator's
`loco1hm` save (a flat empty interior, a one-handed sword equipped and sheathed; record §8), the
camera forced to third person. The room (`qasmoke`) has a pool west of the start and walls
1,100–1,200 units north and 250 east (HANDOFF.md Traps); every forward (north) stretch here,
including each sprint, is matched by a return south (a backward power attack, or a backpedal)
before the next action, so the player's net north drift returns to about 0 between phases and
stays under 400 units at every point in the script (see the drift table below) — well clear of
the wall. `look_via = "mouse"` (D391): a written heading gives no turn the graph sees. Frame 0 is
60 input polls after the load has finished; a frame is one input poll, about 1/60 s.

## Guesses to verify on the first run

- **Block is `"Left Attack/Block"` held.** D390 and the evidence file name `Right Attack/Block`
  for the right hand's attack-or-block button (`docs/design/evidence/006-m44-input-control.md`
  §2.3); `UserEvents.h`'s `leftAttack` member comments `"Left Attack/Block"`
  (`ng.commonlib.dev/UserEvents_8h_source.html`), so block (with no weapon swung, since the left
  hand is empty on this save) is expected from the same button held rather than tapped. The hold
  length (60 frames, 1 s) is a guess: long enough to clearly separate from a light tap, not
  measured against `blockStart`'s actual trigger latency. `hold=60` releases the button itself 60
  frames after the down (`make-input.py`'s docstring); no separate release line is needed.
- **The power-attack hold is 30 frames (0.5 s).** `fInitialPowerAttackDelay` is commonly cited at
  0.3 s (an Oblivion-era `fPowerAttackDelay` default, echoed in Step Modifications' Skyrim INI
  guide; not found in any file of this project, and not confirmed read by `AttackBlockHandler` at
  runtime rather than hardcoded — web sources disagree, see the mod `HoldPowerAttackNG`'s existence
  as evidence that some of this is patched rather than INI-driven). 30 frames is chosen only to be
  safely past 0.3 s (18 frames); if `attackPowerStart*` does not fire, lengthen the hold on the
  next pass.
- **Direction is read from the movement stick while the attack button is held**, matching how
  `PlayerControls` gates power attacks on `moveInputVec` (not found as a direct citation for this
  project; a reasonable reading of D389/§2.3's handler model). `InPlace` is attempted by holding
  the attack button with the stick at rest.
- **The left-hand attack button is also `"Left Attack/Block"`**, tapped rather than held, since
  this save's left hand is empty (bare-handed) and `leftAttack` is the only candidate user event
  found (above); whether a bare off-hand actually raises `attackStartLeftHand` with nothing
  equipped there is unverified — if it does not, the scenario will need the left hand equipped (a
  second weapon or a shield) on a future save.

## Drift table (reviewer hold #259810's P2)

Measured plateaus (`loco-1hm-scripted`'s cross-check and the ship-review comment): half stick
≈ 1.75, a run (full stick) ≈ 4.4, a sprint ≈ 8.3 units/frame. Net north position (0 at the start,
the room's walls at 1,100–1,200 units north) through each leg:

| through frame | leg | movement | Δ north (units) | running net north |
|---|---|---|---|---|
| 780 | power attack forward (half stick) | 180f @ 1.75 | +315 | 315 (peak) |
| 960 | power attack backward (half stick; the backward leg is itself the return south) | 180f @ 1.75 | −315 | 0 |
| 1260–1380 | power attack left (strafe; east–west only) | 180f @ 1.75 west | 0 north | 0 |
| 1680–1800 | power attack right (strafe) | 180f @ 1.75 east | 0 north | 0 |
| 2040 | power attack in place | standing | 0 | 0 |
| 2280 | left-hand attack | standing | 0 | 0 |
| 2540–2564 | sprint attack: run 20f, then sprint 24f | 20f @ 4.4 + 24f @ 8.3 | +88 + 199.2 | 287.2 (peak) |
| 2564–2729 | backpedal (half stick) after the sprint attack | 165f @ 1.75 | −288.75 | ≈0 |
| 2960 | the repeated forward power attack | 180f @ 1.75 (started from ≈0) | +315 | 315 (peak) |
| 3080–3260 | backpedal after the repeat | 180f @ 1.75 | −315 | ≈0 |
| 3420–3444 | the repeated sprint attack: run 24f, sprint 24f | 24f @ 4.4 + 24f @ 8.3 | +105.6 + 199.2 | 304.8 (peak) |
| 3444–3609 | backpedal after the repeat | 165f @ 1.75 | −288.75 | ≈0 |

The highest point reached at any single frame is about 315 units north (the forward power
attacks) — well under the 400-unit budget and far short of the wall at 1,100–1,200. Every phase
returns to about 0 before the next begins, so no attack (including the "confidence" repeats)
starts or ends against the wall.

## Script (frames at ~60/s; `make-input.py`'s `combat_1hm_power`)

| frames | seconds | what the player does | input |
|---|---|---|---|
| 0–179 | 0–3 | stands; draws the sword at 180 | `Ready Weapon`, pressed 6 frames |
| 300–599 | 5 | blocks: holds `Left Attack/Block` 1 s (releases itself), stands | `Left Attack/Block` held 60 frames (guess, above) |
| 600–959 | 6 | walks forward, power attack forward at 660; walks back from 780 (the return south), power attack backward at 840, stops at 960 | stick forward then back, `Right Attack/Block` held each way |
| 1200–1379 | 3 | strafes left, power attack left at 1260, stops | stick left, `Right Attack/Block` held |
| 1620–1799 | 3 | strafes right, power attack right at 1680, stops | stick right, `Right Attack/Block` held |
| 2040 | | power attack in place, standing still | `Right Attack/Block` held 30 frames |
| 2280 | | a left-hand attack, standing | `Left Attack/Block`, pressed 6 frames |
| 2520–2729 | 3.5 | runs north, sprints (held 24 frames), sprint attack (light press) near the end of the sprint, backpedals south to return, stops | stick forward then run full, `Sprint` held, `Right Attack/Block` tapped, stick back |
| 2900–3609 | 11.8 | the forward power attack and the sprint attack each repeat once, with the same return south, to build confidence | as above |
| 3750 | | sheathes | `Ready Weapon` again (it toggles) |
| 4050 | | the trace closes and the game quits (standing 300 frames, 5 s, beforehand) | `end` |

## What to check once a trace exists

- `blockStart` appears once while `Left Attack/Block` is held with no weapon swing following it.
- `attackPowerStartForward`, `attackPowerStartBackward`, `attackPowerStartLeft`,
  `attackPowerStartRight` and `attackPowerStartInPlace` each appear once per matching attempt (two
  for `Forward`, built in as the repeat), distinct from `attackStart` (the light-attack event the
  first trace already covers).
- `attackStartSprint` appears during (or right after) the two sprint-held attacks, and
  `attackStartLeftHand` (or a close sibling, if the left hand being empty changes the name) appears
  after the standing left-hand tap.
- `tools/trace/coverage` against `tools/slice/names.json`, combined with the other traces, raises
  the slice's event coverage past 36/88 by the names this scenario targets, within what the guesses
  above actually trigger.
- `done` is 0 (or 124, said so, per HANDOFF.md's `run.ps1` codes); no input line dropped (the side
  file); the player's recorded position never approaches the wall.
