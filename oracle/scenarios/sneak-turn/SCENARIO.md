# sneak-turn — sneak and turn, with no human (skyrim-scenarios-2)

Written to cover slice events the first crossed trace (`loco-1hm-scripted`, 006 M44 §8) never
reached: sneak (`SneakStart`/`SneakStop`, `tailSneakIdle`/`tailSneakLocomotion`) and the fast and
slow left turns (`turnLeftFast`/`turnLeftSlow`). Run it with `devx oracle run
projects/skyrim/oracle/scenarios/sneak-turn --out
~/skyrim-data-extracted/traces/<date>-sneak-turn --timeout 10`. Start state: the operator's
`loco1hm` save (a flat empty interior, a one-handed sword equipped and sheathed; record §8), the
camera forced to third person. The room (`qasmoke`) has a pool west of the start and walls
1,100–1,200 units north and 250 east (HANDOFF.md Traps); every forward (north) stretch here is
matched by an equal backpedal (south) before the next action, so the player's net north drift
returns to about 0 between phases and stays under 400 units at every point in the script (see the
drift table below) — well clear of the wall. `look` targets are camera yaws relative to frame 0,
reached by mouse-move input sized from the remaining angle (`look_via = "mouse"`), as D391 and
`loco-1hm-scripted` established: a written heading gives no turn the behaviour graph sees. Frame
0 is 60 input polls after the load has finished; a frame is one input poll, about 1/60 s.
`Ready Weapon` is left untouched (the sword stays sheathed): sneak and turning do not need a drawn
weapon, and this keeps the run's state close to `loco-1hm-scripted`'s for comparison.

## Guesses to verify on the first run

- **The Sneak button's user-event id is `"Sneak"`.** `UserEvents.h`'s member is `sneak`
  (`ng.commonlib.dev/UserEvents_8h_source.html`), the same naming pattern as `Sprint` and
  `Ready Weapon` for their own members (`sprint`, `readyWeapon`); not cross-checked against this
  project's own evidence files (which cover the handlers used in `loco-1hm-scripted` only).
- **It toggles, like `Ready Weapon`.** No `D390`-style evidence note for `Sneak` specifically was
  found; this scenario copies `Ready Weapon`'s pattern (`hold=6`, one press) and expects
  `SneakStart` once and no `SneakStop` until the next press, as a toggle would give. If `Sneak` is
  instead a press-and-hold (down for the whole sneaking stretch, up to stand), the first run's
  side file (the injected-vs-engine cross-check, D392) will show it and the script needs a second
  button line per sneak/stand transition instead of one toggle each.
- **The fast/slow turn rates (300°/s, 15°/s) are guesses**, chosen only to be clearly different
  speeds; `turnLeftFast`/`turnLeftSlow` are raised by the graph's own
  `hkbEventsFromRangeModifier` reading `TurnDelta` (`docs/design/evidence/006-m44-slice-names.md`
  §2), so the actual threshold between "fast" and "slow" is unmeasured. If neither turn speed
  raises the expected event, widen the gap between the two rates on the next pass.

## Drift table (reviewer hold #259810's P2)

Measured plateaus for half-stick movement (`loco-1hm-scripted`'s cross-check and the ship-review
comment): half stick ≈ 1.75 units/frame. The script never runs or sprints, so that is the only
rate used here. Net north position (0 at the start, the room's walls at 1,100–1,200 units north)
after each leg:

| through frame | leg | frames at half stick | Δ north (units) | running net north |
|---|---|---|---|---|
| 599 | walk forward sneaking | 180 | +315 | 315 |
| 899 | walk back sneaking | 180 | −315 | 0 |
| 1235 | fast-turn-while-walking leg (18f out, 18f back; peak mid-leg, bounded above by 18 × 1.75) | 18 + 18 | +31.5 − 31.5 | ≤32 (peak mid-leg) |
| 1799 | slow-turn-while-walking leg (120f out, 120f back) | 120 + 120 | +210 − 210 | ≤210 (peak mid-leg) |
| 2519–3179 | the repeat of the sneak walk (offset +1920) | 180 + 180 | +315 − 315 | 0 |
| 3155–3719 | the repeat of the turn legs (offset +1920) | (18+18)+(120+120) | as above | ≤210 (peak mid-leg) |

The highest point reached at any single frame is the slow turn's outbound leg, about 210 units
north — well under the 400-unit budget and far short of the wall at 1,100–1,200. Every phase ends
back at net 0 before the next begins.

## Script (frames at ~60/s; `make-input.py`'s `sneak_turn`)

| frames | seconds | what the player does | input |
|---|---|---|---|
| 0–179 | 0–3 | stands; the heading is set to 0 at frame 0 | `look` yaw 0 |
| 180 | | toggles Sneak on | `Sneak`, pressed 6 frames (guess, above) |
| 420–899 | 8 | walks forward sneaking 3 s, sneak idle 2 s, walks back sneaking 3 s (returns to start), sneak idle | left stick at half deflection, forward then back |
| 1020 | | toggles Sneak off | `Sneak` again (guess: it toggles) |
| 1200–1236 | 0.6 | walks forward; turns left fast (90° in 18 frames, 300°/s guess) while still walking forward, then backpedals while turning back to 0, stops | `look` turn out, stick flips to back, `look` turn back |
| 1560–1800 | 4 | stands, walks forward; turns left slow (30° in 120 frames, 15°/s guess) while still walking forward, then backpedals while turning back to 0, stops | `look` turn out, stick flips to back, `look` turn back |
| 2100–3719 | | the whole sequence (sneak toggle, walk out-and-back, both turns out-and-back) repeats once, offset by 1920 frames | as above |
| 4020 | | the trace closes and the game quits (standing for 300 frames, 5 s, beforehand) | `end` |

## What to check once a trace exists

- The trace's `in.evt`/`out.evt` show `SneakStart` once per toggle-on and `SneakStop` once per
  toggle-off (two of each across the two repeats), and `tailSneakIdle`/`tailSneakLocomotion`
  appear while sneaking stands or moves.
- `turnLeftFast` appears during the 300°/s turns and `turnLeftSlow` during the 15°/s turns (not
  the other way round, and not both from the same turn).
- `tools/trace/coverage` against `tools/slice/names.json`, combined with `loco-1hm-scripted`'s
  trace, raises the slice's event coverage above 36/88 by at least the four names this scenario
  targets.
- `done` is 0 (or 124, said so, per HANDOFF.md's `run.ps1` codes); no input line dropped (the side
  file); the player's recorded position never approaches the wall.
