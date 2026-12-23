# loco-1hm-sword-forward-diagonals — drawn-sword walks either side of forward and of backward

A held-out trace. Run it with `devx oracle run
projects/skyrim/oracle/scenarios/loco-1hm-sword-forward-diagonals --out
~/skyrim-data-extracted/traces/<date>-loco-sword-diagonals --timeout 10`. Start state, route-fitting
in `QASmoke`, weapon-draw input and stick-to-`Direction` rule: `../loco-1hm-diagonal-cadence`
(stamina 1000 at f 0, third person, `look_via = "mouse"`, half stick; `Direction` = stick angle
clockwise from forward / 360). The stick is at 338.4°, 21.6°, 349.2°, 10.8°, 158.4° and 201.6°.
The sword is drawn before the first walk and sheathed after the last, so all six walks are drawn.
Each walk's stick is held 420 frames (7 s at 60 polls a second). Walks alternate north and south
along the dry strip. 60 fps: no frame cap (`iVSyncPresentInterval=1`, logged in `run.log`).

**The character is male:** the trace's `graph` record names the graph project `DefaultMale`.

## Run, 2026-12-22 22:23 PT

`~/skyrim-data-extracted/traces/2026-12-23-loco-sword-diagonals`: `closed reason=script-end`, 6,319
trace frames, `dropped=0 console=1 console_failed=0`, `tools/trace/check` → `ok`. Trace frame = script
frame + 208. Crossed (reviewer `skyrim (#511050)`, no flagged names): `clean/<sha256>.jsonl` is
`8b84f0f0476fc2665a94116a54e7e46d1695fbeef3c1a23f48f8de73af56e1bb`; the run directory's `oracle.jsonl` hashes to
`d186df59f04b475b6da9c1beb759562cf301a2832c960380984ed52048716e91`.

Frames run from `moveStart` to `moveStop`. L/R are `FootLeft`/`FootRight` over those frames; they
alternate in every walk. Step is the mean number of frames between successive footsteps, with its
range. `Speed` is the full value: it ramps up over the first 5 frames and down after the stick's
release.

| walk | trace frames | measured fps | `Direction` | full `Speed` (frames) | L / R | step | from → to |
|---|---|---|---|---|---|---|---|
| 0.94 | 1098–1521 | 60.00 | 0.94 | 107.750 (1103–1516) | 6 / 6 | 37.36 (33–42) | -453, 1139 → -468, 1914 |
| 0.06 | 1988–2411 | 59.86 | 0.06 | 107.750 (1993–2406) | 6 / 6 | 36.55 (34–39) | -468, 1921 → -453, 1144 |
| 0.97 | 2878–3301 | 59.95 | 0.97 | 107.751 (2883–3296) | 6 / 6 | 37.82 (32–43) | -453, 1137 → -453, 1912 |
| 0.03 | 3768–4191 | 59.88 | 0.03 | 107.751 (3773–4186) | 6 / 6 | 36.73 (32–41) | -453, 1919 → -437, 1143 |
| 0.44 | 4658–5081 | 59.96 | 0.44 | 107.750 (4663–5076) | 6 / 5 | 36.40 (33–40) | -437, 1134 → -451, 1909 |
| 0.56 | 5548–5971 | 59.87 | 0.56 | 107.750 (5553–5966) | 6 / 6 | 35.73 (33–39) | -451, 1917 → -436, 1141 |

- **Every walk held its direction and speed:** `Direction` stayed within 0.0000001 of the value
  shown, `Speed` did not change between the two ramps, and no nonzero `TurnDelta` was written
  inside a walk.
- **On route:** each walk ran straight (one bearing, within 1.2° of north or south) from end to
  end of the strip, with no water (`bInSwimState` false, no swim event) and no stall. Ground speed
  over 6-frame windows was 110.6–111.2 units/s, except four windows of walk 0.94 (frames 1324–1384)
  at 108.0–114.2. Height stayed 6976, except frames 2235–2308 of walk 0.06, down to 6974.1.
- **Weapon drawn for all six:** `BeginWeaponDraw` 559, `weaponDraw` 592, `WeapEquip_Out` 644;
  `iRightHandType` 1; no sheathe event until `Unequip` at 6079 (`Unequip_Out` 6198).
