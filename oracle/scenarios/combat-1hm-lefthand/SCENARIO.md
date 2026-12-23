# combat-1hm-lefthand — left-hand light attacks and a left-hand power attack

A held-out trace. Run it with `devx oracle run
projects/skyrim/oracle/scenarios/combat-1hm-lefthand --out
~/skyrim-data-extracted/traces/<date>-combat-lefthand --timeout 10`. Start state: as in
`../combat-1hm-block`, plus two setup lines at f 0 (ORACLE.md §5.1):
`player.additem 00012eb7 1` and `player.equipitem 00012eb7 1 left` (an Iron Sword). Whether the
save already holds a spare sword, so that `additem` could be dropped, was not tested.

The left hand is equipped at setup because the plugin refuses a `console` line at any frame but
0 (D394). A sword in the left hand takes the block button, so blocking is in `combat-1hm-block`.

## Script (`make-input.py`'s `combat_1hm_lefthand`)

| script frames | what the player does |
|---|---|
| 60 | draws both swords |
| 300, 540, 780 | `Left Attack/Block` tapped (held 6): a left light attack |
| 1020 | `Left Attack/Block` held 30: a left power attack |
| 1320, 1560 | sheathes; `end` |

## Run, 2026-12-22 22:58 PT

`~/skyrim-data-extracted/traces/2026-12-23-combat-lefthand`: `closed reason=script-end`, 1,758
trace frames, `dropped=0 console=3 console_failed=0`, `tools/trace/check` → `ok`. Trace frame =
script frame + 198. Crossed (reviewer `skyrim (#513684)`, no flagged names): `clean/<sha256>.jsonl`
is `fa30b3ff226ede90e7ba2bee4fe6407201331a333401a3ea408ff35836c92f26`; the run directory's
`oracle.jsonl` hashes to `e3496ebb435ed837567155b753a57fc3e472ca6fec53e3c125c788e674f98709`.

**The equip worked:** `iLeftHandType` became 1 at trace frame 142, before script frame 0;
`SoundPlay.WPNLeftHandDraw` 258, `weaponDraw` 292, `iLeftHandEquipped` 1 at 293,
`SoundPlay.WPNLeftHandSheathe` 1518, `weaponSheathe` 1577.

| attack | `attackStartLeftHand` | `preHitFrame` | `weaponLeftSwing` | `HitFrame` | `attackStop` |
|---|---|---|---|---|---|
| light 1 | 501 | 512 | 518 | 520 | 575, 588 |
| light 2 | 741 | 754 | 760 | 762 | 816, 828 |
| light 3 | 981 | 994 | 1000 | 1002 | 1056, 1068 |
| power | 1222 | 1235, 1237 | 1247 | 1251 (payload `Left`) | 1293, 1305 |

- Each light attack also has `AttackWinStart` and `AttackWinStartLeft`, then `AttackWinEnd` and
  `AttackWinEndLeft` on the first `attackStop`'s frame. The power attack has none.
- The power attack begins as a light one: `attackStartLeftHand` at 1222, then the accepted input
  `attackPowerStartInPlaceLeftHand` at 1236.
- `iState` is 12 during each attack; `bLeftHandAttack` turns on at 501 and no later change is
  recorded. The player did not move.
