"""replay-40: edits a scratch copy of `engine` into a variant, and optionally instruments it.

    python3 -I tools/slice/return-variant.py <copy> today|drop|wrap|restart [--count]

The copy's sources are the change's (GUESS 75 and 76 built). `wrap` is the change itself; `drop` has
GUESS 75 alone; `restart` has GUESS 75 and, for GUESS 76, a single-play clock that starts over when
its state is left; `today` has neither. `--count` logs each frame's event counts and variable matches
to $SELF_LOG: names, counts and frame numbers only, never a variable's value (I152).
"""
import sys

copy, variant = sys.argv[1], sys.argv[2]
count = "--count" in sys.argv[3:]


def edit(path, old, new):
    with open(path) as f:
        s = f.read()
    if s.count(old) != 1:
        raise SystemExit(f"{path}: expected once, found {s.count(old)}: {old!r}")
    with open(path, "w") as f:
        f.write(s.replace(old, new))


graph, replay = f"{copy}/engine/src/graph.ts", f"{copy}/engine/src/replay.ts"
RETURN = "          if (kept !== undefined && state === kept.state && this.root.comesBack(kept.from)) state.returned = true;\n"
KEEP = "    this.root.kept.set(node, { graph: this, state, from: this.root.exited, left });\n"

if variant == "drop":
    edit(graph, RETURN, "")
    edit(graph, "!(away || b.returned)", "!b.returned")
elif variant == "restart":
    edit(graph, RETURN, "")
    edit(graph, "!(away || b.returned)", "!b.returned")
    edit(graph, KEEP,
         "    const single = this.timeline(node, state.parameter?.())?.looping === false;\n"
         "    this.root.kept.set(node, { graph: this, state: single ? { ...state, phase: 0, marks: new Map() } : state, from: this.root.exited, left });\n")
elif variant == "today":
    # back to the file before the change, line for line
    edit(graph, "  /** GUESS 76: the state that left this blend has taken it up again. */\n  returned?: boolean;\n", "")
    edit(graph, """  /** Root only: the states the transition now being applied leaves and enters, each with the graph
   * whose machine it is (GUESS 75): a behavior referenced twice has one state object and two
   * graphs. */
  private exited: { readonly graph: Graph; readonly state: hkbStateMachineStateInfo } | undefined;
  private entering: Graph["exited"];
""", "")
    edit(graph, 'readonly node: HkObject; readonly event: EventProperty; readonly from: Graph["exited"]; left: number', "readonly event: EventProperty; left: number")
    edit(graph, 'readonly state: BlendState; readonly from: Graph["exited"]; left: number', "readonly state: BlendState; left: number")
    edit(graph, """          // GUESS 75: reached again by the state that left it, its waiting event is dropped.
          this.root.pending = this.root.pending.filter((d) => d.node !== node || !this.root.comesBack(d.from));
""", "")
    edit(graph, """          const kept = this.root.kept.get(o);
          const state: BlendState = this.blends.get(o) ?? kept?.state ??""", "          const state = this.blends.get(o) ?? this.root.kept.get(o)?.state ??")
    edit(graph, "          // GUESS 76: taken up again by the state that left it.\n" + RETURN, "")
    edit(graph, "out: OutEvent[], away = false): void {", "out: OutEvent[]): void {")
    edit(graph, """      // GUESS 76: a single-play blend comes round once its state is back; what it passes while away
      // is counted the same way, so that none of it is raised on return.
      const once = e.once && (t.looping || !(away || b.returned));
""", "")
    edit(graph, "const passed = once ? Math.min", "const passed = e.once ? Math.min")
    edit(graph, """  /** Whether the transition now being applied enters the state that `left` names (root only). */
  private comesBack(left: Graph["exited"]): boolean {
    return left !== undefined && left.graph === this.entering?.graph && left.state === this.entering.state;
  }

""", "")
    edit(graph, "    if (left <= 0) return;\n    state.returned = false;\n" + KEEP, "    if (left > 0) this.root.kept.set(node, { graph: this, state, left });\n")
    edit(graph, "node, event: node.event, from: this.root.exited, left: this.root.delay", "event: node.event, left: this.root.delay")
    edit(graph, """    this.root.entering = to === undefined ? undefined : { graph: this, state: to };
    this.root.exited = from === undefined ? undefined : { graph: this, state: from };
""", "")
    edit(graph, "    this.exited = undefined;\n    this.entering = undefined;\n", "")
    edit(graph, "k.state, dt, [], true); // silent", "k.state, dt, []); // silent")
elif variant != "wrap":
    raise SystemExit(f"unknown variant {variant}")

if count:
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
