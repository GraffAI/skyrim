# loco-1hm-diagonal-cadence — long walks at Directions between the ones already traced

A held-out test of a footstep-cadence rule written before this trace existed. Run it with `devx
oracle run projects/skyrim/oracle/scenarios/loco-1hm-diagonal-cadence --out
~/skyrim-data-extracted/traces/<date>-loco-diagonal-cadence --timeout 10`. Start state: the
`loco1hm` save, `player.setav stamina 1000` at f 0, third person (`oracle.toml`), `look_via =
"mouse"`, half stick. The 30 fps half is `../loco-1hm-diagonal-cadence-30fps`.

**The character is male:** the trace's `graph` record and `oracle.log` name the player's graph
project `DefaultMale`.

**Stick to `Direction`:** `Direction` = stick angle clockwise from forward / 360, as
`loco-1hm-cycle-phase`'s walk 5 showed. So the stick is at 32.4°, 10.8°, 338.4°, 122.4°, 57.6° and
75.6°. Before each walk the camera turns so that the walk runs north or south along the dry strip
(x ≈ -450 to -415, y ≈ 1140–1930), then a short step there and back takes the heading up.

## Run, 2026-12-22 18:56 PT

`~/skyrim-data-extracted/traces/2026-12-22-loco-diagonal-cadence`: `closed reason=script-end`,
6,138 trace frames, `dropped=0 console=1 console_failed=0`, `tools/trace/check` → `ok`. Trace
frame = script frame + 198. About 60 fps. Crossed (reviewer `skyrim (#506903)`, no flagged
names): `clean/<sha256>.jsonl` is
`cc37eda7fa36bad4281b3529d6c327becf008fd25b9a5fb76b3fda5093da0147`; the run directory's
`oracle.jsonl` hashes to `143922de110bd8a3165f45d86988e8500974959a569837f31e755d0bc1cfde35`.

Frames run from `moveStart` to `moveStop`. L/R are `FootLeft`/`FootRight` over those frames. Step
is the mean number of frames between successive footsteps, with its range. `Speed` is the full
value: it ramps up over the first 5 frames and down over the 5 after the stick's release.

| walk | weapon | trace frames | `Direction` | full `Speed` (frames) | L / R | step | from → to |
|---|---|---|---|---|---|---|---|
| 0.09 | sheathed | 917–1310 | 0.09 | 116.775 (922–1305) | 7 / 7 | 29.08 (28–30) | -453, 1139 → -449, 1920 |
| 0.03 | sheathed | 1777–2170 | 0.03 | 116.775 (1782–2165) | 7 / 7 | 27.54 (27–28) | -449, 1929 → -454, 1147 |
| 0.94 | sheathed | 2637–3030 | 0.94 | 116.775 (2642–3025) | 7 / 6 | 29.83 (29–30) | -454, 1139 → -449, 1919 |
| 0.34 | sheathed | 3497–3890 | 0.34 | 116.775 (3502–3885) | 7 / 7 | 28.77 (27–30) | -450, 1929 → -429, 1150 |
| 0.16 | drawn | 4537–4930 | 0.16 | 107.750 (4542–4925) | 6 / 6 | 34.00 (32–37) | -429, 1141 → -430, 1859 |
| 0.21 | drawn | 5397–5790 | 0.21 | 107.751 (5402–5785) | 7 / 6 | 32.17 (30–34) | -431, 1867 → -416, 1148 |

- **Every walk held its direction:** `Direction` stayed within 0.0000003 of the value shown (the
  writes inside a walk differ only there), and no `TurnDelta` was written during any walk.
- **No obstacle and no water:** ground speed (from positions, 6-frame windows) and bearing were
  constant through each walk's full-speed stretch (120.28 units/s sheathed, 110.98 drawn; within
  1.6° of north or south), height stayed 6976, `bInSwimState` stayed false and no swim event fired.
- **Weapon:** drawn (`weaponDraw` at 4031, `WeapEquip_Out` at 4084) for the last two walks only,
  sheathed again after them (`weaponSheathe` 5957, `Unequip_Out` 6017).
