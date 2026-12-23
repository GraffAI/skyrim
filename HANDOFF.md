> DIRTY-SIDE: the state of the oracle plugin's work (006 M44), which builds on CommonLibSSE-NG, a reverse-engineered description of the game binary. Not for the clean implementation.

# Handoff — `projects/skyrim`: 006 M44 done (2026-11-01); the oracle host (006 M38, Spot); what is next

Read first: the M44 record `docs/design/006-m44-oracle-first-slice.md` (**§8 as built, §8.1 the
corrections**, §4.1 Part 1.5, then §3–§7), `ORACLE.md` (the plugin design, DIRTY-SIDE; §3 the trace
format, §5.1 the input script, §8 the rows after this slice), the M38 record
`infra/aws/docs/design/006-m38-aws-oracle-host.md` (§8, §10.1), `devx/oracle/AGENTS.md`, then
`AGENTS.md`. This file is the runbook and what is open. No tailnet address or `*.ts.net` name
belongs here (this zone is mirrored).

## What exists now (all measured 2026-11-01, M44 §8)

- **One command runs the slice with no human:** `devx oracle run
  projects/skyrim/oracle/scenarios/loco-1hm-scripted --out <dir> --timeout 10` → the host loads the
  operator's save, injects 380 scripted inputs (stick, mouse-look, buttons) at the engine's input
  poll, records every graph event in and out and every variable change by diff, quits by itself,
  `done`=0 in ~2 min; the trace passes `tools/trace/check`; two runs' attack sequences are EQUAL.
  Coverage of the slice's names: variables 17/53, events 36/88 — the rest never change or fire in
  this scenario (the dialogue, sneak, dodge, shout, left-hand and power-attack families).
- **The plugin:** `GraffAI/skyrim-oracle` (private, GPL-3.0, DIRTY-SIDE; `dev cd skyrim-oracle`),
  `main` = `ef7acf9`: `src/main.cpp` (I186), `src/oracle.cpp` (six hooks, all vtable-slot writes
  plus one prologue-checked context hook at `PollInputDevices`; the writer; the injector; the
  snapshots), `src/skse.h` (include order), `build.ps1` (`-Install`, `-PinnedRuntime`),
  `tools/{trace-stats,trace-coverage,input-stats,addrlib-check}.py`, `NOTES.md` §1–26 (every
  verified fact, URL and layout), `README.md` (the `oracle.toml` keys, the outputs). NG pinned at
  `adebc31d` (v15.4.0). The host has no GitHub credential: changes reach it as a `git bundle` or
  tarball over scp to `C:\oracle\in\` (NOTES §13/§18); never `git pull` there.
- **The host** (`oracle-host`, g6.xlarge Spot, us-west-2c): Windows Server 2022, Steam logged in
  (token to May 2027), `SkyrimSE.exe` 1.7.104.0, VS 2026 Build Tools 18.11.0 (`cl` 19.51), MinGit,
  vcpkg, SKSE 2.3.1 from source, the Address Library 1.7.104 `.bin`, `oracle.dll` installed, the
  source at `C:\oracle\src\skyrim-oracle` with a warm build dir (plugin rebuild ~20 s, CommonLib
  ~12 min), the save `Saves\loco1hm.ess` (sha256 `6426ca27…4445`, first person, a room with a pool
  and walls), `Skyrim.ini` `bAlwaysActive=1` (backup in `C:\oracle\in\ini-backup\`).
  `SkyrimPrefs.ini` `iVSyncPresentInterval=1` (60 fps) except during a capped run: **a leftover
  `C:\oracle\in\ini-backup\SkyrimPrefs.ini` means the host may still be capped** (runbook). **State at
  handoff: `stopped`.** Three sessions for M44: ≈ 60 + 13 + 125 min ≈ $0.95. The image
  `ami-0d9ad24c824907565` (≈ $2.59/month) is still kept.
- **The tool:** `devx oracle up|down|status|ssh|setup|run|check`. `setup`'s steps incl. `toolchain`
  and `skse` are idempotent by marker. `run <dir>` takes a `run.cmd` scenario, or (no `run.cmd`) the
  SKSE path: I186's version refusal before launch, the Steam wait, the launch, `oracle.status`
  `closed`, the exit; `done` codes in `run.ps1`'s header (0, 1, 2, 3, 5, 7, 86, 87, 88, 124, 127).
  Scenarios: `projects/skyrim/oracle/scenarios/{input-probe,loco-1hm-scripted}` (`oracle.toml`,
  `input.jsonl`, `SCENARIO.md`; `make-input.py` writes a script), `devx/oracle/scenarios/
  {game-launch,skse-load,game-hold}` (`run.cmd` ones; `game-hold` for a human session).
- **Clean-side tools:** `tools/wall/check` (I188, a gate), `tools/trace/check` (I187, a gate on
  fixtures), `tools/slice/names.json` (53 + 88), `tools/trace/coverage` (§7 step 5; added
  2026-12-07, gated by `tools/trace/coverage-test`).
- **Traces** (D358, never in git): `~/skyrim-data-extracted/traces/2026-11-01-m44-{part2,part15,
  part3,part4,exit}/` on `aubron-roam`. The operator has not answered ORACLE.md Q1 (is a trace
  clean?): nothing has crossed to the clean side.
- **Secrets** (fleet): `aws-oracle-key-id`/`-secret-key`, `tailscale-oracle-authkey`,
  `tailscale-policy-oauth-id`/`-secret`, `nexus-api-key` (the operator's Nexus Premium key).

## The runbook

```sh
devx oracle status                       # state, uptime, tailnet, hold or idle stop, this boot's cost
devx oracle up                           # Spot: capacity can refuse (exit 3) — try again later
devx oracle setup                        # every step idempotent; prints already done: <step>
devx oracle ssh -- 'powershell -NoProfile -ExecutionPolicy Bypass -File C:\oracle\src\skyrim-oracle\build.ps1 -Install'
devx oracle run projects/skyrim/oracle/scenarios/loco-1hm-scripted --out ~/skyrim-data-extracted/traces/<date>-loco --timeout 10
python3 -I tools/trace/check ~/skyrim-data-extracted/traces/<date>-loco/oracle.jsonl
python3 -I tools/trace/cross ~/skyrim-data-extracted/traces/<date>-loco/oracle.jsonl --reviewer <who>   # dry run first; add --confirm to cross the wall
devx oracle down                         # always, when a session ends (I165); a Spot stop takes ~7 min
```
**Frame cap (30 fps).** The cap is `iVSyncPresentInterval=2` in the host's `SkyrimPrefs.ini` (half
the 60 Hz refresh), host state that survives a stop. Run
`oracle/scenarios/loco-1hm-diagonal-cadence-30fps/cap`, then the capped scenario (it holds a
`vsync-interval` file saying 2), then **always** `.../uncap`, also after a failed run or a Spot
reclaim. `uncap` deletes the backup only once the ini reads 1 again. A leftover
`C:\oracle\in\ini-backup\SkyrimPrefs.ini` means the host may still be capped: run `uncap`. `run.ps1`
logs the interval on every run and refuses a wrong one (`done` 89).

Human look: Moonlight (in `/Applications/Nix Apps`) → `oracle-host`; `devx oracle run
devx/oracle/scenarios/game-hold --out /tmp/gh --timeout 65` keeps the game up for you. Never RDP.

## Open, in order

1. **The operator's decisions.** (a) **ORACLE.md Q1 — answered** (2026-12-07, card 136): "yes,
   with the 7 conditions" (D653, refines D358). **All seven of D653's conditions are now
   built** (#667, #671, #673, #675, #677): condition 1's `graph` records are cut down by
   `tools/trace/cross` to only the names the trace itself uses, not today's whole
   301-variable/1,217-event dictionary (iv, below); condition 2's `snap`/`PlayerControlsData`
   fields never cross, mechanically, since `--strict` rejects any kind not in
   `docs/trace-format.md`'s own table (v, below). **No trace has crossed yet**: building the
   gate is not the same as a trace passing through it. The first real trace's own `cross`
   review — a reviewer reading its (now-trimmed) name list by eye before `--confirm` — still
   has to happen; nothing below removes that step.
   (i) **The clean trace-format spec — done.** `docs/trace-format.md` rewrites ORACLE.md §3
       with no engine-structure reference — §3.1's `BSAnimationGraphManager::graphs`/
       `subManagers` is gone. **The clean-side reader's check passed 2026-12-07, #667, #671**
       (D653 condition 4).
   (ii) **`tools/trace/check` becomes a strict allowlist** of keys and values — **done with
       #673: key, value and name allowlist under --strict** (D653 condition 1, 5). `--strict`
       fails closed at every depth — every number everywhere capped and finite (1e9 for a
       float, 1e7 for `t`, 2**31 for an int, 2**40 for `bytes`), every string everywhere
       matching exactly one pattern (`a`/`idle`'s own form-ID shape, `run.game`'s version
       shape, an esm/bsa hash's own hex shape, or the one name pattern otherwise), a wrong
       type or nested shape (fixed-length vectors, a variable's own declared scalar type,
       closed key/value sets with their nested keys sorted when canonicalised), a
       non-canonical line (whitespace, exponent notation, an overlong literal, a duplicate
       key, a record's or nested object's keys out of order), a `\r`, NaN/Infinity, a
       broader address guard, an undeclared or missing key, a `k` outside the spec's kinds, a
       `nodes` record carrying `ids`, a `vars`/`evts` name differing from another only in
       case, a second `run` record or a trace with nothing past `run` — for everything this
       spec gives a shape, pattern or range for; a value the spec's own "Open questions"
       leaves open is not checked beyond its base-mode type, which is precisely why a real
       trace's `int`-typed variable fails `--strict` today: `graph.vars`' closed type set is
       `real`/`bool` only (the fixtures' own two), and widening it to include `int` needs its
       own evidence (OQ5) before `--strict` can accept one — a known, intentional limit of
       this allowlist, not a bug, until that widening lands. The default mode is kept exactly
       as it always was, for today's fixtures and `coverage` (diffed against it, fixture by
       fixture, before each round landed). A name that fits the pattern but is still
       engine-shaped (a plausible-looking but not-actually-declared class or function name,
       for instance) is not this allowlist's job to catch: that is for the crossing log's own
       review (iii) to judge by eye, and for a check against the user's own stock data to
       settle mechanically, which comes later with (iv)'s narrowing. Nothing here, or
       anywhere in the clean spec, lists an engine-side name or prefix to deny — writing one
       down on this side of the wall would itself be the leak (iii) exists to prevent; that
       list, if any, belongs on the dirty side.
   (iii) **The crossing log — done with #675, revised after #675's ship-review hold
       (#134788)**: `tools/trace/cross <trace> --reviewer <who> [--confirm]
       [--accept-flagged]` (DIRTY-SIDE), the dirty-side tool that hands a trace over. It reads
       the trace's bytes exactly once, into memory, and never reopens the source path; runs
       `tools/trace/check --strict` on a private copy of those exact bytes and refuses on any
       failure; walks every string value in the parsed trace at every depth (`run` included —
       `scenario.name`/`oracle.version` are caught, not only top-level and `.var`/`.evt`
       fields) and prints the distinct names grouped by field path, for the reviewer to read;
       flags names that look like engine internals against a small denylist kept only in this
       file (never a clean one) and requires `--accept-flagged` to proceed past a flag;
       without `--confirm` it is a dry run (prints the review, copies nothing); with
       `--confirm` it writes those same read bytes to the clean inbox
       `~/skyrim-data-extracted/clean/<sha256>.jsonl` (named in `docs/trace-format.md` as
       where clean-side traces are found) atomically — a private `O_CREAT|O_EXCL` temp file in
       `clean/`, fsynced, then `os.replace`d into place, refusing if the destination already
       exists — and appends one entry — `utc`, `trace_sha256`, `source_path`, `bytes`,
       `checker_commit`, `checker_blob` (the git blob hash of `tools/trace/check` as it ran;
       refuses if that file has uncommitted changes or there is no commit), `strict: "pass"`,
       `names_count`, `flagged`, `reviewer`, `dest` — to the crossing log,
       `~/skyrim-data-extracted/crossings.jsonl` (append-only, off git, D358, kept on the
       machine holding the traces), with one `os.write` on an `O_APPEND` descriptor, fsynced,
       under an `fcntl.flock` held across the duplicate check and the append together; refuses
       a trace whose sha256 is already in the log, or whose `--reviewer` is empty, over 64
       characters or holds a control character, or if the log itself has a line that fails to
       parse (a tool fault, never silently read as "nothing crossed"). Tested over synthetic
       fixtures in a temp `SKYRIM_DATA`, including a mid-run source swap proving the bytes
       that cross are exactly the bytes read at the start (`tools/trace/cross-test`, a gate).
   (iv) **`graph` records limited to the names a test needs — done with #677.** Before
       `--strict` runs, `tools/trace/cross` rewrites each `graph` record's `vars`/`evts` down
       to only the names an `in.var`/`out.var`/`in.evt`/`out.evt` record for that record's
       `a`/`g` actually uses anywhere in the trace, matching the way `tools/trace/check`
       matches a name (case-folded, keeping the dictionary's own spelling) — not the whole
       301-variable/1,217-event dictionary the slice captures today (D653 condition 1; the
       research note's risk 5). The trimmed bytes, re-serialised canonically, are what get
       strict-checked, hashed, reviewed and written to `clean/`; there is no `--no-trim` and
       no way to skip it. The crossing log's entry gets `vars_total`/`vars_kept` and
       `evts_total`/`evts_kept` per graph (integer counts only, never the dropped names).
       Tested on a synthetic large-dictionary trace (`tools/trace/cross-test`, a gate).
   (v) **`snap` and D392's `PlayerControlsData` fields never cross** — keep them in `oracle.log`
       or a side file only, as D392 already says (D653 condition 2).
   (b) **The
   public mirror** carries DIRTY-SIDE files (the M44 record and evidence, this file,
   `ORACLE-HOST.md`, `tools/wall/check`, `tools/census/render_index.py`); the exclude list holds
   `ORACLE.md`, `semantics`, `tools/contract`. The lean (2026-10-31): both sides stay here, reading
   disallowed by convention. (c) **Re-image the Spot host** now that the toolchain is on its disk,
   then drop `ami-0d9ad24c824907565` (M38 §10.1; needs the admin key or the console).
2. **The next slice** (ORACLE.md §8 rows 4+ and §4.4): attribution (`via: api|chan` — who wrote an
   `in.var`: the engine or the graph inside notify; M44 §8.1), `state`/`nodes`/`clip`/`motion`/
   `snap`, the first-person graph, NPCs, jump, `action` records (the actor-mediator path needs an
   offset hunt), `UpdateAnimationGraphManager` (non-virtual). A record before code (`dev record
   claim`); the M44 record's §8.1 is its reading list.
3. **Small clean work**: ~~`tools/trace/coverage` in world~~ — partly done (2026-12-07,
   fixed per post-merge review the same day): a clean `tools/trace/coverage` reads one or more
   traces plus `tools/slice/names.json` (either order) and reports, per kind, exact-name
   coverage of the slice's variables and events (8.1: a case-only match is listed, not
   counted), gated by `tools/trace/coverage-test` on synthetic fixtures. §8's gap is not fully
   closed: the plugin repo's `trace-stats.py --plateaus` (the `Speed` plateau report) has no
   clean-side port yet. Left besides that: the clean trace-format spec lifted from ORACLE.md §3
   (D355) with `graph.evts`, `run`'s keys, `via: init|diff`, and the `sm`/`node` dictionary
   question; a third-person save (the scenario forces the camera today).
4. **`home-executor`** (D316) and the **policy follow-ups** (M39 §9): not started.

## Traps (each measured; the records have the details)

- **Hooks**: NG's headers rely on its precompiled header — include `SKSE/SKSE.h` first; the input
  context hook needs `SKSE_SUPPORT_XBYAK` (a CommonLib rebuild) and `windows.h`'s macros then break
  NG's headers (`src/skse.h`); `SKSE_SUPPORT_PATCH_SAFETY=OFF` breaks NG under `/W4 /WX`.
- **Input**: gamepad thumbstick events are used with **no pad connected**; a written heading
  turns the player with no `TurnDelta` and no turn events — use mouse-move input sized from the
  **camera** yaw (`look_via = "mouse"`); the right stick turns 2.7°/s with no pad. There is no
  `Sheathe` user event: `Ready Weapon` toggles. Frames are input polls; frame 0 is ~144 polls after
  `kPostLoadGame` plus 60 settle polls.
- **Variables**: `IsSprinting`/`IsAttacking` turn on inside `NotifyAnimationGraph` (an `in.var`),
  off inside the update (an `out.var`); `Speed` is a step with a ~5-frame ramp, not a per-frame
  stream; `TimeDelta` changes every frame. The dictionary spells `turnRight`, the engine sends
  `TurnRight`.
- **SKSE 2.3.1 ignores `compatibleVersions`** once the Address Library flag is set; I186 is the
  check in `Load`. **The DLL's hash changes per build** (timestamps). **`cmake --build` returns
  -1** on failure: batch `if errorlevel 1` misses it; use `if %errorlevel% neq 0`.
- **The host**: `C:\oracle\next` always exists (busy = a `SkyrimSE` process or `OracleRun`
  `Running`); the game launched within ~3 min of boot races Steam's logon (the run path waits);
  a plain `scp` needs the tool's options (`UserKnownHostsFile`, `HostKeyAlias=oracle-host`,
  `IdentitiesOnly=no`, the unattended key); the save loads in **first person**; the room is not
  empty (pool west, walls east and north). After `down`, the Spot request reads `marked-for-stop`
  ~25 s. Spot capacity comes and goes by zone.
- **Costs**: Build Tools 2 min 41 s, SKSE 40 s, CommonLib 750 s, a plugin rebuild 19 s, a scripted
  run 2 min; a session of edit-build-run is ~10 min of host time (≈ $0.05).
