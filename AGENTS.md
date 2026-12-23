# AGENTS.md — `projects/skyrim`

A clean-room engine that runs Skyrim Special Edition's stock data (ESM/BSA). The record is
[docs/design/006-m35-skyrim-recon.md](docs/design/006-m35-skyrim-recon.md).

## Rules

- **No Bethesda data in git (I152).** Game install: `~/skyrim-se`. Extracted data and conversions:
  `~/skyrim-data-extracted`. The zone holds code, aggregate statistics and notes in our own words.
- **Clean vs dirty (D289).** Anything informed by reverse-engineered sources (the community's headers for the
  game binary, Nemesis/Pandora internals) says `DIRTY-SIDE` in its header. Clean code is written from specs.
- **Clean-side agents work in an export, never in this tree.** `tools/clean/clean` makes an author or a
  reviewer a repository of only the files they may read, and brings the author's commits back
  ([tools/clean/README.md](tools/clean/README.md)). If you were briefed as clean-side and are reading this, stop and say so.
- **Tools build in `nix shell`**, natively on Apple Silicon; no Wine, no global installs (D290).
- **The model's tests and `generate.ts --check` are `nocache`** (006 M40 D325): both read
  `~/skyrim-data-extracted`.
- **Steam credentials are the operator's.** An agent never asks for or types them; the operator runs
  `steamcmd +login <user> +quit` once, and agents reuse the cached session.

## Layout

| path | what |
|---|---|
| `tools/bsa` | BSA (v105) extractor |
| `tools/hkx` | HKX → XML conversion recipe and wrappers |
| `tools/census` | the census scripts |
| `tools/slice` | the first slice's variable and event names, measured (006 M44) |
| `tools/clean` | the clean side's export: `new`, `review`, `bring`, and `check`, a gate |
| `tools/wall` | the wall gate (006 M44 I188): no unmarked file names the plugin or its sources |
| `tools/trace` | `check`, the trace checker (006 M44 I187: ORACLE.md §3.2's kinds and keys, names in the trace's own `graph`, no address-like string; `--strict` is D653 condition 5's crossing allowlist); `test` runs it over the synthetic `fixtures/`; run it on every trace before it is kept; `coverage` (§7 step 5), given one or more traces and `tools/slice/names.json` (either order), reports which of the slice's variables and events the trace(s) cover, by kind, EXACT-name match only (8.1: a case-only match is listed, not counted); `coverage-test` runs it over synthetic fixtures; `cross <trace> --reviewer <who> [--confirm] [--accept-flagged] [--hold]` (DIRTY-SIDE, D653 condition 5's crossing tool), the only way a trace crosses the wall: `--strict`-checks it, prints its names grouped by field for review, flags engine-looking names (a denylist kept only in this file), and with `--confirm` copies it to the clean inbox `~/skyrim-data-extracted/clean/<sha256>.jsonl` and appends one entry to the crossing log `~/skyrim-data-extracted/crossings.jsonl` (both off git, D358); refuses a sha already crossed; `--hold` runs the same checks but writes to `~/skyrim-data-extracted/held/`, which no clean-side reader may read, for a trace recorded ahead of its test; `cross release <sha256> [--reviewer <who>]` moves it into `clean/` and logs that; `cross held` lists the held ones; `cross-test` runs it over synthetic fixtures in a temp `SKYRIM_DATA` |
| `census/` | aggregate class/variable/event statistics |
| `semantics/` | per-class notes (DIRTY-SIDE) |
| `NOTES.md`, `TOOLCHAIN.md`, `SCOPE.md`, `ORACLE.md`, `REPORT.md` | the M35 records |
| `docs/design/006-m44-oracle-first-slice.md` | the plugin's first slice (DIRTY-SIDE): locomotion + one melee attack, host-built MSVC, D353–D358, I186–I188 |
| `ORACLE-HOST.md` | where the oracle runs: host cost and viability (2026-10-16); the host built is `infra/aws/docs/design/006-m38-aws-oracle-host.md` (M38) |
| `docs/trace-format.md` | clean spec of the trace format (D653 condition 4): a rewrite of `ORACLE.md` §3 with no engine-structure reference, written for a clean-side reader; awaiting that reader's check |
