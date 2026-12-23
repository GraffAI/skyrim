# loco-1hm-diagonal-cadence-30fps — the 0.09 walk and a forward walk at 30 fps

The frame-capped half of `../loco-1hm-diagonal-cadence` (start state and route: there). Weapon
sheathed. The cap is the game's own vsync interval in the host's `SkyrimPrefs.ini`, set by a
`run.cmd` run before and undone by one after. No plugin changes; the ini is host state that
outlives the run, so the host stays capped until `uncap` restores it.

```sh
devx oracle run projects/skyrim/oracle/scenarios/loco-1hm-diagonal-cadence-30fps/cap --out /tmp/cap --timeout 5
devx oracle run projects/skyrim/oracle/scenarios/loco-1hm-diagonal-cadence-30fps \
  --out ~/skyrim-data-extracted/traces/<date>-loco-diagonal-cadence-30fps --timeout 10
devx oracle run projects/skyrim/oracle/scenarios/loco-1hm-diagonal-cadence-30fps/uncap --out /tmp/uncap --timeout 5
```

**Always run `uncap`, also after a failed run.** It prints `iVSyncPresentInterval=1` to
`stdout.txt`, or fails and keeps the backup. `run.ps1` refuses a plugin scenario (`done` 89) when
the interval is not the one in the scenario's `vsync-interval` file (here 2; 1 with no file). `cap` sets 2, which
on the host's 60 Hz display (59 Hz as Windows reports it) is 30 fps.

## Run, 2026-12-22 18:59 PT

`~/skyrim-data-extracted/traces/2026-12-22-loco-diagonal-cadence-30fps`: `closed
reason=script-end`, 1,920 trace frames, `dropped=0 console=1 console_failed=0`,
`tools/trace/check` → `ok`. Trace frame = script frame + 130. `uncap` ran afterwards and printed
`iVSyncPresentInterval=1`. Crossed (reviewer `skyrim (#506903)`, no flagged names):
`clean/<sha256>.jsonl` is `9dfe1c91702bbd8b80dd5e0a2671350443b90a6c7522c10c79fc34e274332cb3`; the
run directory's `oracle.jsonl` hashes to
`29fc7a41aa061a449e9b37813437bbb9427adf8dbed683824170d615c588e814`.

**Measured frame rate** (from the trace's `dt`): 30.01 fps in the first walk, 30.00 in the second
(`dt` 0.0330–0.0340). Columns as in the 60 fps scenario.

| walk | trace frames | measured fps | `Direction` | full `Speed` (frames) | L / R | step, frames | step, s | from → to |
|---|---|---|---|---|---|---|---|---|
| 0.09 | 845–1046 | 30.01 | 0.09 | 116.775 (847–1043) | 7 / 7 | 14.54 (14–15) | 0.485 | -421, 1198 → -416, 1996 |
| forward | 1515–1716 | 30.00 | 0 | 116.775 (1517–1713) | 8 / 7 | 13.71 (13–14) | 0.457 | -417, 2006 → -421, 1208 |

Both held their direction (no `TurnDelta` written), ran straight at 120.28 units/s on the floor
(z 6976) and met no water or wall. The 0.09 walk's step at 60 fps is 29.08 frames = 0.485 s, the
same time as here.
