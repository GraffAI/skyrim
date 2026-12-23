# loco-1hm-cycle-phase — walks for where footsteps fall, with no human

A held-out test: the clean engine is not fitted to this trace. Run it with `devx oracle run
projects/skyrim/oracle/scenarios/loco-1hm-cycle-phase --out
~/skyrim-data-extracted/traces/<date>-loco-cycle-phase --timeout 10`. Start state: the `loco1hm`
save, weapon sheathed throughout, `player.setav stamina 1000` at f 0, third person
(`oracle.toml`), `look_via = "mouse"`. Half stick walks, full stick runs.

**Route.** It stays in `QASmoke` (no `coc`): the walks fit when each is a separate leg on the dry
floor the earlier traces measured. The pool is west of the spawn (-484, 1088), so the first move is
a step east to x ≈ -430; the legs then run along y 1090–2260, and the leftward and diagonal legs
spread west north of the pool (y ≥ 1700). Stretches not listed below only move the player.

## Run, 2026-12-22 14:35 PT

`~/skyrim-data-extracted/traces/2026-12-22-loco-cycle-phase`: `closed reason=script-end`, 11,626
trace frames, `dropped=0 console=1 console_failed=0`, `tools/trace/check` → `ok`. Trace frame =
script frame + 199. No swim events. The oracle log shows `ForceThirdPerson`. Crossed (reviewer
`skyrim (#500393)`): `clean/<sha256>.jsonl` is
`02b0e384363d7b26b323de31a69214abbf090a826b1da87c4cee2f769847a9a6`; the run directory's
`oracle.jsonl` hashes to `09356d73…`.

L/R are `FootLeft`/`FootRight` out of the graph from the leg's start through the 5th frame after
its stick release, inclusive. Positions are x, y. In walks 1–3, "from → to" ends at the stick
release; in walks 4 and 5 it ends where the player comes to rest.

| walk | trace frames | `Direction` | `Speed` | L / R | from → to |
|---|---|---|---|---|---|
| 1: back, forward, left, no stop | 1218–1578 (changes at 1346, 1466) | 0.5, 0, 0.75 | 116.8 | 6 / 7 | -389, 2092 → -622, 2099 |
| 2: forward, back, no stop | 2043–2343 (change at 2201) | 0, 0.5 | 116.8 | 5 / 5 | -460, 1892 → -460, 1899 (turns at y 2186.3, frame 2200) |
| 3: walk, run, walk | 466–862 (run 618–726) | 0 | 116.8 → 343.5 → 116.8 | 8 / 8 | -432, 1089 → -446, 2262 |
| 4: pause 0.1 s (stick 6 frames, graph 2) | 2988–3228, 3234–3474 | 0 | 116.8 | 5 / 4, 4 / 4 | y 1129 → 2091 |
| 4: pause 0.2 s (stick 12 frames, graph 8) | 4224–4464, 4476–4716 | 0 | 116.8 | 5 / 4, 4 / 4 | y 1132 → 2092 |
| 4: pause 0.5 s (stick 30 frames, graph 26) | 5466–5706, 5736–5976 | 0 | 116.8 | 5 / 4, 5 / 4 | y 1132 → 2092 |
| 4: pause 1.0 s (stick 60 frames, graph 56) | 6726–6966, 7026–7266 | 0 | 116.8 | 5 / 4, 5 / 4 | y 1132 → 2094 |

Walk 5: each starts from 150 frames at rest; heading 315° for the first four, 45° for the rest;
stick angles are clockwise from forward.

| stick | trace frames | `Direction` | L / R | from → to |
|---|---|---|---|---|
| 45° | 8036–8276 | 0.125 | 4 / 4 | -458, 1736 → -455, 2215 |
| 225° | 8426–8666 | 0.625 | 4 / 5 | -455, 2215 → -458, 1736 |
| 22.5° | 8816–9056 | 0.063 | 4 / 4 | -458, 1736 → -638, 2162 |
| 202.5° | 9206–9446 | 0.563 | 4 / 5 | -638, 2162 → -457, 1717 |
| 315° | 9916–10156 | 0.875 | 4 / 4 | -457, 1717 → -469, 2193 |
| 135° | 10306–10546 | 0.375 | 5 / 4 | -469, 2193 → -457, 1711 |
| 292.5° | 10696–10936 | 0.813 | 4 / 4 | -457, 1711 → -651, 2150 |
| 112.5° | 11086–11326 | 0.313 | 4 / 4 | -651, 2150 → -457, 1710 |

`Speed` is 116.8 in all of walk 5.

The pause in walk 4's graph is counted from `moveStop` to `moveStart` (frames 3240→3242,
4476→4484, 5718→5744, 6978→7034).

**One obstacle contact:** from frame 852 walk 3's last stretch (still walking, `Speed` 116.8)
slid at 0.12 of its walking pace at y ≈ 2262, on past the release at 862 until the stop at about
874. Judge walk 3 up to 851. A rerun
with a shorter walk 3 died at launch (exit code 53, no `oracle.status`); the script is the one
this trace ran.
