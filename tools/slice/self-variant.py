"""replay-34: edits a scratch copy of `engine` into a variant, and optionally instruments it.

    python3 -I tools/slice/self-variant.py <copy> today|all|inputs [--count]

The copy's `engine/src/graph.ts` must already be the committed one the variant starts from
(`self-run.sh`). `--count` logs, to $SELF_LOG, every unflagged wildcard into the current state the
engine takes or passes over, and each frame's event counts and variable matches: names, counts,
frame numbers and stock blend durations only, never a variable's value (I152).
"""
import sys

copy, variant = sys.argv[1], sys.argv[2]
count = "--count" in sys.argv[3:]
ALLOW = "FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE"


def edit(path, old, new):
    with open(path) as f:
        s = f.read()
    if s.count(old) != 1:
        raise SystemExit(f"{path}: expected once, found {s.count(old)}: {old!r}")
    with open(path, "w") as f:
        f.write(s.replace(old, new))


graph, replay = f"{copy}/engine/src/graph.ts", f"{copy}/engine/src/replay.ts"

if variant == "inputs":
    edit(graph, "  private inputDt = 0;\n",
         "  private inputDt = 0;\n  /** Root only: a recorded input itself is being delivered (replay-34). */\n"
         "  private atInput = false;\n")
    edit(graph, "      this.deliver(name, outEvents);\n      feedBack();\n",
         "      this.atInput = true;\n      this.deliver(name, outEvents);\n      this.atInput = false;\n      feedBack();\n")
    edit(graph, "      if (\n        t.toStateId === m.currentStateId &&",
         "      if (\n        this.root.atInput && t.toStateId === m.currentStateId &&")
    # raised events still take these, so GUESS 66's own flag test is not redundant here
    edit(graph, '(mode === "SELF_TRANSITION_MODE_BLEND" || mode === "SELF_TRANSITION_MODE_RESET")\n',
         '(mode === "SELF_TRANSITION_MODE_BLEND" || mode === "SELF_TRANSITION_MODE_RESET") &&\n'
         f'      (from.transitions?.transitions.includes(t) || t.flags.includes("{ALLOW}"))\n')
elif variant not in ("today", "all"):
    raise SystemExit(f"unknown variant {variant}")

if count:
    edit(graph, 'import { is, ', 'import { appendFileSync } from "node:fs";\nimport { is, ')
    edit(graph, "  private inputDt = 0;\n", "  private inputDt = 0;\n  countInput = false;\n")
    edit(graph, "      this.deliver(name, outEvents);\n",
         "      this.countInput = true;\n      this.deliver(name, outEvents);\n      this.countInput = false;\n")
    edit(graph, "  /** Evaluates a transition's `condition`", '''  /** replay-34 count: one line per unflagged wildcard into the current state. */
  private countSelf(m: MachineState, t: Transition, name: string, what: string): void {
    const dir = process.env["SELF_LOG"];
    if (dir === undefined || t.toStateId !== m.currentStateId) return;
    if (m.currentState?.transitions?.transitions.includes(t) || t.flags.includes("''' + ALLOW + '''")) return;
    if (!(m.machine.wildcardTransitions?.transitions ?? []).includes(t)) return;
    const names = (a: { events: readonly EventProperty[] } | null | undefined) => (a?.events ?? []).map((e) => this.eventNames[e.id]);
    const change = m.machine.eventToSendWhenStateOrTransitionChanges;
    const effect = t.transition !== null && is(t.transition, "hkbBlendingTransitionEffect") ? t.transition : undefined;
    // a bound duration is the variable's live value, which may be traced: its name is logged instead
    const bound = effect?.variableBindingSet?.bindings.find((b) => b.memberPath === "duration" && b.bindingType === "BINDING_TYPE_VARIABLE");
    appendFileSync(`${dir}/self.${process.pid}.jsonl`, JSON.stringify({
      mode: this.graphOptions.animTriggers === undefined ? "plain" : "full",
      what, event: name, source: this.root.countInput ? "input" : "raised", machine: m.machine.name, state: m.currentState?.name,
      exit: names(m.currentState?.exitNotifyEvents), enter: names(m.currentState?.enterNotifyEvents),
      change: change !== undefined && change.id >= 0 ? this.eventNames[change.id] : null,
      open: m.open.size, held: m.held !== undefined,
      blend: bound !== undefined ? this.varNameByIndex(bound.variableIndex) : effect?.duration ?? 0,
      selfMode: effect?.selfTransitionMode ?? null,
    }) + "\\n");
  }

  /** Evaluates a transition's `condition`''')
    # a later transition of the same machine that takes an event passed over
    edit(graph, "    for (const t of this.transitionsOf(m)) {\n      if (!this.hears(t.eventId, name)) continue;\n",
         "    let passed = false;\n    for (const t of this.transitionsOf(m)) {\n      if (!this.hears(t.eventId, name)) continue;\n")
    edit(graph, "      this.fireTransition(m, t, out);\n      return true;\n",
         '      this.countSelf(m, t, name, "taken");\n'
         '      if (passed) appendFileSync(`${process.env["SELF_LOG"]}/self.${process.pid}.jsonl`, JSON.stringify({ mode: this.graphOptions.animTriggers === undefined ? "plain" : "full", what: "later", event: name, machine: m.machine.name }) + "\\n");\n'
         "      this.fireTransition(m, t, out);\n      return true;\n")
    if variant != "today":
        edit(graph, f'        !t.flags.includes("{ALLOW}")\n      ) continue;\n',
             f'        !t.flags.includes("{ALLOW}")\n      ) {{\n        passed = true;\n        this.countSelf(m, t, name, "skipped");\n        continue;\n      }}\n')
    edit(replay, 'import { readFileSync, realpathSync } from "node:fs";',
         'import { createHash } from "node:crypto";\nimport { readFileSync, realpathSync, writeFileSync } from "node:fs";\n\nconst frameLog: unknown[] = [];')
    edit(replay, "    const expectedNames = new Set([...frame.outVar.keys(), ...engineVar.keys()]);\n",
         "    const expectedNames = new Set([...frame.outVar.keys(), ...engineVar.keys()]);\n"
         "    const row = { f: frame.f, ev: {} as Record<string, [number, number]>, vars: {} as Record<string, boolean> };\n"
         "    frameLog.push(row);\n")
    edit(replay, "      if (match) {\n", "      row.vars[name] = match;\n      if (match) {\n")
    edit(replay, "      stats.tracePresent += traceCount;\n",
         "      row.ev[name] = [traceCount, engineCount];\n      stats.tracePresent += traceCount;\n")
    edit(replay, "  const report = replay(graph, frames);\n", '''  const report = replay(graph, frames);
  const dir = process.env["SELF_LOG"];
  if (dir !== undefined) {
    const sha = createHash("sha256").update(opts.traceText).digest("hex").slice(0, 8);
    writeFileSync(`${dir}/frames.${sha}.${opts.animDataText === undefined ? "plain" : "full"}.jsonl`, frameLog.map((r) => JSON.stringify(r)).join("\\n") + "\\n");
  }
''')
