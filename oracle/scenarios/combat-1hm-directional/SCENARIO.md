# combat-1hm-directional — directional and sprint power attacks, light attacks, with no human

Written to fill combat-1hm-power's gaps, as a held-out test: the clean engine is not fitted to this
trace. Run it with `devx oracle run projects/skyrim/oracle/scenarios/combat-1hm-directional --out
~/skyrim-data-extracted/traces/<date>-combat-directional --timeout 10`. Start state, camera,
`look_via` and frames: as in `combat-1hm-power` (the `loco1hm` save, `player.setav stamina 1000` at
f 0, 400 script frames between power attacks).

## Script (`make-input.py`'s `combat_1hm_directional`)

| script frames | what the player does |
|---|---|
| 60 | draws the sword |
| 300, 700 | power attack right, then left: stick at half deflection from press−12 to press+30, attack held 30 |
| 1000–1453 | walks east into the wall (300f), then west 133f |
| 1600, 2000 | power attack forward, then back |
| 2300, 2500, 2700 | three standing light attacks (held 6) |
| 2900–3000 | runs north, `Sprint` from 2940, attack held 30 from 2970 |
| 3300, 3600 | sheathes; `end` |

No left-hand attack. The save's left hand is empty, and with a one-handed sword drawn
`Left Attack/Block` is block (`combat-1hm-power`: `blockStart`). No input raises
`attackStartLeftHand` in that loadout; equipping the left hand with a setup console line might,
and was not tried.

## Run, 2026-12-21 16:01 PT

`~/skyrim-data-extracted/traces/2026-12-21-combat-directional`: `closed reason=script-end`, 3,798
trace frames, `dropped=0 console=1 console_failed=0`, `tools/trace/check` → `ok`. Trace frame =
script frame + 198. Crossed to the clean inbox, sha256
`f88384db81b8912776837f3221e63d53225e7b9a2801111f87d0f1263853ab17` (reviewer `skyrim (#485623)`).

| attack | `attackStart` | power-attack event | `HitFrame` | `attackStop` |
|---|---|---|---|---|
| right | 502 | `attackPowerStartRight` 517 | 555 | 586, 598 |
| left | 901 | `attackPowerStartLeft` 916 | 953 | 995, 1007 |
| forward (cut off by the pool) | 1802 | `attackPowerStartForward` 1817 | none | 1861 (`SwimStart` 1850) |
| back (swimming) | none | `attackPowerStartBackward` 2216 | none | none |
| light ×3 (swimming; buttons at 2498, 2698, 2898) | none | none | none | none |
| sprint | 3171 | `attackPowerStartForward` 3186 | 3229 | 3275 (`PowerAttackStop`), 3287 |

- **Holding the stick through the press sets the direction** (the one-frame tap did not).
- **`IsSprinting` turned on** at 3143 (`SprintStart` 3138) and off at 3173; `SprintStop` 3198. The
  sprint power attack raised `attackPowerStartForward`, not `attackStartSprint`.
- **Not covered:** standing light attacks, and a complete forward or back power attack. The
  walk back from the east wall was too long: the wall is about 120 units east of the start, not
  250, so 133 frames west left the player at the pool's edge (x ≈ −592, start −484), and the
  forward lunge went in. About 70 frames would return to the start (not run).

## First run, 2026-12-21 15:59 PT (superseded script; trace not crossed)

The order was forward, back, left, right at 300/700/1100/1500, light at 1900/2100/2300, sprint at
2500; no walk. `~/skyrim-data-extracted/traces/2026-12-21-combat-directional-run1`, script-end,
3,398 frames. Forward (`attackStart` 501, `attackPowerStartForward` 516, `HitFrame` 559) and back
(902, `attackPowerStartBackward` 917, `HitFrame` 977, `attackStop` 1016) were complete. The left
lunge (1301, 1316) went west into the pool (`SwimStart` 1342), so right (1716, no `attackStart`)
and the light attacks did not fire. The sprint power attack fired (2771, 2786, `HitFrame` 2829).
