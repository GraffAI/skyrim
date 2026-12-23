# combat-1hm-block — sword blocks, a block while walking, and two bashes

A held-out trace. Run it with `devx oracle run projects/skyrim/oracle/scenarios/combat-1hm-block
--out ~/skyrim-data-extracted/traces/<date>-combat-block --timeout 10`. Start state: the `loco1hm`
save in `QASmoke`, `player.setav stamina 1000` at f 0, third person, `look_via = "mouse"`, as in
`../combat-1hm-directional`. The player stays in the dry strip north of the spawn.

## Script (`make-input.py`'s `combat_1hm_block`)

With a one-handed sword and an empty left hand, `Left Attack/Block` is block.

| script frames | what the player does |
|---|---|
| 60 | draws the sword |
| 240, 480, 720 | blocks 2 s standing (held 120) |
| 960–1140, 990 | walks forward at half stick; blocks 2 s while walking |
| 1320, 1380 | blocks (held 150); `Right Attack/Block` held 30, a power-attack press |
| 1620, 1680 | blocks (held 150); `Right Attack/Block` tapped (held 6) |
| 1920, 2160 | sheathes; `end` |

## Run, 2026-12-22 22:57 PT

`~/skyrim-data-extracted/traces/2026-12-23-combat-block`: `closed reason=script-end`, 2,359 trace
frames, `dropped=0 console=1 console_failed=0`, `tools/trace/check` → `ok`. Trace frame = script
frame + 199. Crossed (reviewer `skyrim (#513684)`, no flagged names): `clean/<sha256>.jsonl` is
`9fd281bb812f9f41c9ebc08ca35b41900220a679ae125c64033ac67eb2f476a5`; the run directory's
`oracle.jsonl` hashes to `afe573de6e79d2656f0630979a6fe57602ef40c162e64ef56fc785771f193236`.

`blockStart` and `blockStop` are accepted input events; the output `blockStartOut` comes on
`blockStart`'s frame, the output `blockStop` (with `IsBlocking` off) 11–12 frames after the input.

| block | input `blockStart` | input `blockStop` | output `blockStop` |
|---|---|---|---|
| standing 1 | 442 | 559 | 570 |
| standing 2 | 682 | 799 | 811 |
| standing 3 | 922 | 1039 | 1051 |
| walking | 1192 | 1309 | 1320 |
| before bash 1 | 1523 | 1669 | 1681 |
| before bash 2 | 1822 | 1969 | 1980 |

| bash | `bashStart` | `blockStop` | `bashRelease` | `preHitFrame` | `HitFrame` | `bashExit`, `bashStop` | back to block |
|---|---|---|---|---|---|---|---|
| held 30 | 1582 | 1585 | 1609 | 1609 | 1615 | 1623 | 1624 |
| tapped | 1883 | 1886 | 1885 | 1885 | 1890 | 1900 | 1901 |

- **Holding the attack made no different bash:** the same events, with `bashRelease` waiting for
  the button's release. No separate power-bash event appeared.
- **Blocking slows the walk:** `Speed` fell from 107.8 to 27.5 over frames 1200–1214 and rose
  again from 1317. `iState` is 4 while blocking.
- No swim event; the walk ran from y 1088 to 1268 at x ≈ −485.

An earlier run of the same input under this scenario's first name
(`…/2026-12-23-combat-block-lefthand`, 22:55 PT, not crossed) has the same events, frames within
one or two.
