"""replay-35: instruments a scratch copy of `engine` for the counting runs.

    python3 -I tools/slice/nested-variant.py <copy> today|change

The copy's `engine/src/graph.ts` must be the committed one with GUESS 72 (`nested-run.sh`). `today`
logs what the clause would refuse and takes it all the same, so its reports must equal those of the
engine before the change. Each replay writes to $NESTED_LOG: the refused transitions and each
frame's event counts and variable matches. Names, counts and frame numbers only, never a value
(I152).
"""
import sys

copy, variant = sys.argv[1], sys.argv[2]
if variant not in ("today", "change"):
    raise SystemExit(f"unknown variant {variant}")
graph, replay = f"{copy}/engine/src/graph.ts", f"{copy}/engine/src/replay.ts"


def edit(path, old, new):
    with open(path) as f:
        s = f.read()
    if s.count(old) != 1:
        raise SystemExit(f"{path}: expected once, found {s.count(old)}: {old!r}")
    with open(path, "w") as f:
        f.write(s.replace(old, new))


edit(graph, "  private inputDt = 0;\n", """  private inputDt = 0;
  /** replay-35 count, root only: what was refused and taken in the delivery under way. */
  countFrame = -1;
  countIndex = -1;
  countRows: unknown[] = [];
  countRefused: { after: number }[] = [];
  countTook: string[] = [];
""")
edit(graph, "    for (const name of inputs.events ?? []) {\n      this.deliver(name, outEvents);\n",
     "    for (const [index, name] of (inputs.events ?? []).entries()) {\n      this.countIndex = index;\n"
     "      this.deliver(name, outEvents);\n      this.countIndex = -1;\n")
edit(graph, "    const { machines, modifiers } = this.active;\n    for (const { graph, node } of modifiers) graph.onEvent(node, name, out);\n",
     "    const { machines, modifiers } = this.active;\n    this.countRefused = [];\n    this.countTook = [];\n"
     "    for (const { graph, node } of modifiers) graph.onEvent(node, name, out);\n")
edit(graph, "      if (graph.tryTransitions(m, name, out)) this.afterTransition(out);\n    }\n",
     """      if (graph.tryTransitions(m, name, out)) this.afterTransition(out);
    }
    for (const { after, ...row } of this.countRefused) {
      this.countRows.push({ ...row, f: this.countFrame, i: this.countIndex, event: name, then: this.countTook.slice(after), any: [...this.countTook] });
    }
""")
edit(graph, "        if (nested !== undefined && nested !== t.fromNestedStateId) continue;\n", """        if (nested !== t.fromNestedStateId) {
          const closed = t.flags.includes("FLAG_USE_INITIATE_INTERVAL") && !m.open.has(intervalKey(t.initiateInterval));
          this.root.countRefused.push({
            machine: m.machine.name, state: m.currentState?.name, to: t.toStateId, wanted: t.fromNestedStateId, found: nested ?? null,
            would: !closed ? "taken" : t.flags.includes("FLAG_USE_TRIGGER_INTERVAL") ? "held" : "passed over anyway",
            after: this.root.countTook.length,
          } as { after: number });
""" + ("          if (nested !== undefined) continue;\n" if variant == "change" else "") + """        }
""")
edit(graph, "        m.held = { transition: t, openSteps: 0 }; // GUESS 62\n",
     "        this.root.countTook.push(`held ${m.machine.name}>${t.toStateId}`);\n        m.held = { transition: t, openSteps: 0 }; // GUESS 62\n")
edit(graph, "      this.fireTransition(m, t, out);\n      return true;\n",
     "      this.root.countTook.push(`taken ${m.machine.name}>${t.toStateId}`);\n      this.fireTransition(m, t, out);\n      return true;\n")

edit(replay, 'import { readFileSync, realpathSync } from "node:fs";',
     'import { createHash } from "node:crypto";\nimport { readFileSync, realpathSync, writeFileSync } from "node:fs";\n\nconst frameLog: unknown[] = [];')
edit(replay, "    const result = graph.step(frame.dt, { vars, events: frame.inEvt });",
     "    graph.countFrame = frame.f;\n    const result = graph.step(frame.dt, { vars, events: frame.inEvt });")
edit(replay, "    const expectedNames = new Set([...frame.outVar.keys(), ...engineVar.keys()]);\n",
     "    const expectedNames = new Set([...frame.outVar.keys(), ...engineVar.keys()]);\n"
     "    const row = { f: frame.f, ev: {} as Record<string, [number, number]>, vars: {} as Record<string, boolean> };\n"
     "    frameLog.push(row);\n")
edit(replay, "      if (match) {\n", "      row.vars[name] = match;\n      if (match) {\n")
edit(replay, "      stats.tracePresent += traceCount;\n",
     "      row.ev[name] = [traceCount, engineCount];\n      stats.tracePresent += traceCount;\n")
edit(replay, "  const report = replay(graph, frames);\n", '''  const report = replay(graph, frames);
  const dir = process.env["NESTED_LOG"];
  if (dir !== undefined) {
    const name = `${createHash("sha256").update(opts.traceText).digest("hex").slice(0, 8)}.${opts.animDataText === undefined ? "plain" : "full"}.jsonl`;
    const lines = (rows: unknown[]) => rows.map((r) => JSON.stringify(r) + "\\n").join("");
    writeFileSync(`${dir}/frames.${name}`, lines(frameLog));
    writeFileSync(`${dir}/refused.${name}`, lines(graph.countRows));
  }
''')
