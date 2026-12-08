# First crossed trace: observations

Measured only from the clean inbox trace `~/skyrim-data-extracted/clean/`
`c9b20381e7d2f87e1fb0f736052886714e99cceb28372313465c56b15c2bc872.jsonl` (crossed
2026-12-07; 7,787 lines, one actor `00000014`, one graph `g=0`, 2,597 `frame` records,
`f` 0..2596), with no reference to the game's XML (not present on this anchor) or to any
dirty-side source. Each observation is an aggregate count, with no raw trace line and no name
list beyond what is quoted inline. Commands: `python3 -I <script>` reading the trace file only,
run from `~/skyrim-data-extracted/clean/`.

## Observations

1. **`dt.n` is always 1.** All 2,597 `dt` records have `n: 1`; no frame in this trace ever
   took more than one update step. **No evidence either way on whether `dt.n` can differ from
   1** — this trace simply never shows it.

2. **`dt.dt` distribution.** min `0.0161666665`, median `0.0166666657` (one 60 Hz frame),
   max `0.0362777784` (about 2.2 of those) — a scattering of longer frames (frame drops during
   capture), the rest clustered at ~1/60 s.

3. **`in.var` with `via: "init"` appears only on frame 0.** Of the 2,204 `in.var` records,
   301 carry `via: "init"` and 1,903 carry `via: "diff"` (0 carry neither). Every `via:
   "init"` record has `f == 0`; no later frame carries one. (Frame 0 itself has 304 records
   total — `graph`, `frame`, `dt`, and these 301 `in.var` — which is where an earlier draft of
   this document mistakenly took its `in.var` count from.)

4. **No variable ever gets more than one `in.var` per frame.** Grouping by `(f, n)`, every
   group has exactly one record (checked over all 2,204 `in.var` records).

5. **No variable ever gets more than one `out.var` per frame**, by the same grouping (180
   `out.var` records, no `(f, n)` pair repeated).

6. **No variable carries both an `in.var` and an `out.var` in the same frame.** The set of
   `(f, n)` pairs with an `in.var` and the set with an `out.var` do not intersect at all (both
   sets non-empty: 2,204 and 180 pairs respectively).

7. **`in.evt` and `out.evt` count separately, each starting at 0 per frame.** 38 `in.evt`
   records and 169 `out.evt` records; the 38 `in.evt` fall on 38 distinct frames (one each),
   and the 169 `out.evt` records fall on 106 distinct frames (so some frames carry more than
   one `out.evt`); 23 frames carry both an `in.evt` and an `out.evt`. In every one of those 23,
   `in.evt`'s own `s` sequence starts at 0 independently of `out.evt`'s (for example, a frame
   with one `in.evt` and three `out.evt` shows `in.evt.s = [0]` and `out.evt.s = [0, 1, 2]`,
   not `[1, 2, 3]`): the two kinds are two separate `s` sequences, not one shared across kinds.
   Of the 38 `in.evt` records, 15 carry `ok: false`; this harness feeds every `in.evt` name to
   the engine the same way regardless of its own `ok` value (see `replay.ts`'s header comment
   and "Not done" below) — `ok` records what the real engine decided, not an instruction for
   what the harness should do with it.

8. **Per-frame kind order matches the spec's stated order exactly**, with no counter-example:
   compressing each frame's own record kinds (excluding `run`/`graph`, which are not part of
   the per-frame order) to their first-seen order and comparing against `frame < dt < in.var <
   in.evt < action < out.evt < out.var` (the subsequence actually present, since not every
   frame carries every kind), every one of the **12** distinct patterns seen across all 2,597
   frames is consistent with that order (`frame`, `dt`, then any subset of
   `in.var`/`in.evt`/`out.evt`/`out.var` in that relative order). Counting frame 0's own
   `graph` record as part of its pattern (it is not part of the per-frame kind order the spec
   states, but frame 0 is the only frame that carries one) gives **13** distinct patterns
   instead; 12 is the right count for the per-frame order this observation is about. No
   `action` record appears in this trace at all, so `action`'s place in the order is not
   exercised.

9. **`t` is the cumulative sum of every earlier frame's own `dt.dt`, not that frame's own
   `dt.dt`.** `t[f] == sum(dt.dt[0..f-1])` for every frame from 1 to 2,596 (checked within
   1e-3s, well under one frame's own jitter); frame 0's `t` is `0`.

10. **No `state`, `nodes`, `clip`, `motion` or `action` record appears anywhere in this
    trace.** All 7,787 lines are `run`, `graph`, `frame`, `dt`, `in.var`, `in.evt`, `out.evt`,
    `out.var` only (counts: `frame` 2597, `dt` 2597, `in.var` 2204, `out.var` 180, `out.evt`
    169, `in.evt` 38, `run` 1, `graph` 1).

11. **Six `out.evt` names are absent from the `graph` record's own `evts` list** (the trace
    checker's own documented behaviour for this case, per `docs/trace-format.md` "Naming":
    listed, not rejected). Six such names were found; none of them is quoted here beyond this
    count, per this document's no-name-list rule.

12. **A single `graph` record for the whole trace.** Only one `graph` record (frame 0); no
    later replacement, so this trace gives no evidence on `g` staying the same across a
    replacement (no replacement occurs) or on where a later `graph` record would fall in the
    per-frame order (none occurs).

## Mapped to the stepper's GUESS list (`engine/README.md`) and the spec's Open questions

| # | Claim | Guess/OQ | Verdict |
|---|---|---|---|
| 1 | `dt.n` always 1 in this trace | — (not a stated guess or OQ) | no evidence either way on whether `dt.n` can exceed 1 |
| 2 | `dt.dt` min/median/max | OQ15 (relation of `t`, `dt.dt`, `run.dt_fixed`) | no evidence on `run.dt_fixed` (this trace's is `null`); see row 9 below for `t` |
| 3 | `in.var via:"init"` only on frame 0 | — (not a stated GUESS; relevant to OQ17, "init"/"diff" in the same frame) | **confirmed** for this trace: every `init` is on `f=0`; OQ17 (`init` and `diff` in one frame) stays open — no frame-0 variable also gets a `diff` later in frame 0, but nothing here rules that out structurally |
| 4 | no variable gets >1 `in.var` per frame | spec "Variable writes" / OQ16 (more than one `in.var` or `out.var` per variable per frame) | **confirmed** for `in.var` in this trace |
| 5 | no variable gets >1 `out.var` per frame | OQ16 | **confirmed** for `out.var` in this trace |
| 6 | `in.var` and `out.var` for one variable never share a frame | OQ16 ("whether a variable can carry both an `in.var` and an `out.var` in the same frame") | **confirmed... for this trace**: never co-occurs here. Not strong enough to close OQ16 outright (one trace, one scenario), but it is now evidence, not silence |
| 7 | `in.evt`/`out.evt` count separately | spec OQ6 ("whether `in.evt`, `action` and `out.evt` share one per-frame sequence or each kind counts its own") | **confirmed, for `in.evt`/`out.evt`** (this trace has no `action` record, so `action`'s place in that sequence question stays open) |
| 8 | per-frame kind order matches the stated order | spec "Order within a frame" (the stated `frame < dt < in.var < in.evt < action < out.evt < out.var` order) | **confirmed**, no counter-example, `action` not exercised |
| 9 | `t[f] == sum(dt.dt[0..f-1])` | OQ15 | **confirmed, for this trace's relation between `t` and `dt.dt`** (the `run.dt_fixed` part of OQ15 stays open: it is `null` here) |
| 10 | only 8 of the spec's 14 kinds appear | GUESS: engine/README.md "How this will be checked later" already says this package emits only `run, graph, frame, dt, in.var, in.evt, out.evt, out.var` — **this matches**, i.e. a real captured trace of ordinary locomotion carries the same 8 kinds this stepper already emits, no more | refutes nothing; corroborates the stepper's own scope choice for what it emits, though it says nothing about whether the *engine* ever produces `state`/`nodes`/`clip`/`motion`/`action` under other scenarios |
| 11 | 6 `out.evt` names absent from `evts` | spec "Naming" ("An `out.evt` name may be absent from `evts`... listed, not rejected") | **confirmed**: the real trace actually exercises this allowance |
| 12 | one `graph` record, no replacement | OQ9 (`g` across a `graph` replacement), OQ10 (`graph`'s place in frame order) | no evidence either way — this trace never replaces its `graph` record |

None of the stepper's GUESS 1–10 (engine/README.md) is refuted or confirmed by this trace:
every one of them concerns the *engine's own run-time behavior* (transition order, binding
application, behavior-reference propagation, and so on), which this measurement pass does not
touch — it reads the trace's own shape only, with no graph loaded (the game's XML is not on
this anchor; see `engine/README.md`'s own note on why). Comparing the stepper's actual
transition/binding/propagation behavior against this trace's `in.*`/`out.*` values is exactly
what `engine/src/replay.ts` does once the real behavior graph can be loaded; it cannot run
against the real graph on this anchor today.

No `docs/trace-format.md` edit follows from this pass: every observation above is recorded as
"confirmed/no evidence" against an *already-open* question in that spec, rather than settling
one outright (a single trace, one scenario, is weak evidence for a question the spec poses in
general terms — "whether a variable can carry both...", not "whether it did in one trace").
The widened `graph.vars` type vocabulary and `run.scenario`/`run.oracle` key widening this
trace's own evidence already produced are already in `docs/trace-format.md`, cited to
"first crossed trace, 2026-12-07" there; this document adds no further ones.
