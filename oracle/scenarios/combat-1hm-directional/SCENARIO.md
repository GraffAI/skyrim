# combat-1hm-directional — directional and sprint power attacks, light attacks, with no human

Written to fill combat-1hm-power's gaps, as a held-out test: the clean engine is not fitted to this
trace. Run it with `devx oracle run projects/skyrim/oracle/scenarios/combat-1hm-directional --out
~/skyrim-data-extracted/traces/<date>-combat-directional-v2 --timeout 10`. Start state, camera,
`look_via` and frames: as in `combat-1hm-power` (the `loco1hm` save, `player.setav stamina 1000` at
f 0, 400 script frames between power attacks).

## Script (`make-input.py`'s `combat_1hm_directional`)

| script frames | what the player does |
|---|---|
| 60 | draws the sword |
| 300, 700 | power attack right, then left: stick at half deflection from press−12 to press+30, attack held 30 |
| 1000–1385 | walks east into the wall (300f), then west 65f |
| 1600, 2000 | power attack forward, then back |
| 2140–2270 | walks backward 130f, to leave the sprint room |
| 2300, 2500, 2700 | three standing light attacks (held 6) |
| 2900–3000 | runs north, `Sprint` from 2940, attack held 30 from 2970 |
| 3300, 3600 | sheathes; `end` |

No left-hand attack. The save's left hand is empty, and with a one-handed sword drawn
`Left Attack/Block` is block (`combat-1hm-power`: `blockStart`). No input raises
`attackStartLeftHand` in that loadout; equipping the left hand with a setup console line might,
and was not tried.

## Run, 2026-12-22 13:13 PT (this script)

`~/skyrim-data-extracted/traces/2026-12-22-combat-directional-v2`: `closed reason=script-end`,
3,798 trace frames, `dropped=0 console=1 console_failed=0`, `tools/trace/check` → `ok`. Trace
frame = script frame + 198. Crossed (reviewer `skyrim (#498302)`): the projected clean copy,
`clean/<sha256>.jsonl`, is
`d5a5cf5060d572e567e196001d1e6e09bbce51fece80a22e325a8e1ca22ab84c`; the run directory's
`oracle.jsonl` hashes to `69400407…`.

| attack | `attackStart` | power-attack event | `HitFrame` | `attackStop` |
|---|---|---|---|---|
| right | 502 | `attackPowerStartRight` 516 | 554 | 585 (`PowerAttackStop`), 597 |
| left | 901 | `attackPowerStartLeft` 916 | 953 | 995 (`PowerAttackStop`), 1007 |
| forward | 1801 | `attackPowerStartForward` 1816 | 1859 | 1905 (`PowerAttackStop`), 1917 |
| back | 2201 | `attackPowerStartBackward` 2216 | 2275 | 2315 (`PowerAttackStop`), 2327 |
| light 1 | 2501 | none | 2522 | 2577, 2589 |
| light 2 | 2702 | none | 2723 | 2778, 2790 |
| light 3 | 2901 | none | 2923 | 2978, 2990 |
| sprint | 3171 | `attackPowerStartForward` 3186 | 3229 | 3276 (`PowerAttackStop`), 3289 |

- Every power-attack event above was accepted (`"ok":true`). Each attack's `attackRelease` and the
  `SprintStop` at 3198 were refused (`"ok":false`). `attackStop` also appears alone at 343 and
  3138, outside any attack.
- **`IsSprinting` turned on** at 3138 (`SprintStart`, accepted) and off at 3173.
- **No swimming:** no swim event, `bInSwimState` stayed false.
- **Positions:** the walk back ended at x ≈ −478 (start −484); the forward and back attacks ran
  from y 1165 to 1696 and back to 1547; the backward walk ended at y 1307; the sprint attack
  stopped at y 2305, short of the north wall (about 2376, `loco-1hm-scripted`'s run).

## Earlier runs, 2026-12-21 (superseded scripts)

**16:01 PT**, `~/skyrim-data-extracted/traces/2026-12-21-combat-directional`: script-end, 3,798
frames. Crossed; `f88384db81b8912776837f3221e63d53225e7b9a2801111f87d0f1263853ab17` is the hash of
the projected clean copy, not of that directory's `oracle.jsonl` (`bccfdeba…`). It walked back
133 frames, which left the player at the pool's edge (x ≈ −592).

| attack | `attackStart` | power-attack event | `HitFrame` | `attackStop` |
|---|---|---|---|---|
| right | 502 | `attackPowerStartRight` 517 | 555 | 586, 598 |
| left | 901 | `attackPowerStartLeft` 916 | 953 | 995, 1007 |
| forward (cut off by the pool) | 1802 | `attackPowerStartForward` 1817 | none | 1861 (`SwimStart` 1850) |
| back (swimming) | none | `attackPowerStartBackward` 2216, refused | none | none |
| light ×3 (swimming; buttons at 2498, 2698, 2898) | none | none | none | none |
| sprint | 3171 | `attackPowerStartForward` 3186 | 3229 | 3275 (`PowerAttackStop`), 3287 |

The sprint part started in the water: `SprintStart` 3138 was refused (`"ok":false`) while the
player was swimming, and the sprint began at `swimStop` 3143, on leaving the pool. `IsSprinting`
was off again at 3173.

**15:59 PT**, `…/2026-12-21-combat-directional-run1`: script-end, 3,398 frames. The order was
forward, back, left, right at 300/700/1100/1500, light at 1900/2100/2300, sprint at 2500; no
walk. Forward (`attackStart` 501, `attackPowerStartForward` 516, `HitFrame` 559) and back (902,
`attackPowerStartBackward` 917, `HitFrame` 977, `attackStop` 1016) were complete. The left lunge
(1301, 1316) went west into the pool (`SwimStart` 1342), so right (1716, no `attackStart`) and the
light attacks did not fire. The sprint power attack fired (2771, 2786, `HitFrame` 2829). Crossed
later; its clean copy hashes to
`82423f4035c04897b5cd48098278ac7f2bc62c269b00149215e33adf8169e365`.

**Holding the stick through the press sets the direction** (a one-frame tap does not,
`combat-1hm-power`). The sprint power attack raises `attackPowerStartForward`, not
`attackStartSprint`.
