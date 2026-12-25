"""replay-37: edits a scratch copy of `engine` into a variant, and optionally instruments it.

    python3 -I tools/slice/repeat-variant.py <copy> today|every|notify [--count]

The copy's `engine/src/graph.ts` must be the committed one with GUESS 74 (`repeat-run.sh`). `every`
is that code; `today` reports no repeat; `notify` reports one only where it and the first of its name
both come from a state's enter or exit notifies. `--count` logs to $REPEAT_LOG every repeat of a
name in a step, and each frame's event counts and variable matches: names, sources, counts and frame
numbers only, never a payload or a value (I152).
"""
import sys

copy, variant = sys.argv[1], sys.argv[2]
count = "--count" in sys.argv[3:]
if variant not in ("today", "every", "notify"):
    raise SystemExit(f"unknown variant {variant}")
graph, replay = f"{copy}/engine/src/graph.ts", f"{copy}/engine/src/replay.ts"


def edit(path, old, new):
    with open(path) as f:
        s = f.read()
    if s.count(old) != 1:
        raise SystemExit(f"{path}: expected once, found {s.count(old)}: {old!r}")
    with open(path, "w") as f:
        f.write(s.replace(old, new))


def wrap(method, params, names, label):
    """Every event raised inside `method` is tagged with `label`."""
    head = f"  private {method}({params}): void {{\n"
    edit(graph, head, f"""  private {method}({params}): void {{
    const was = this.root.countFrom;
    this.root.countFrom = {label};
    this.{method}Counted({names});
    this.root.countFrom = was;
  }}

  private {method}Counted({params}): void {{
""")


# where each raised event comes from
edit(graph, "  private inputDt = 0;\n", """  private inputDt = 0;
  countFrom = "other";
  countFrame = -1;
  countRows: unknown[] = [];
""")
edit(graph, "    if (name !== undefined && name !== null) out.push({ name, payload });\n",
     "    if (name !== undefined && name !== null) out.push({ name, payload, from: this.root.countFrom } as OutEvent);\n")
wrap("advanceClip", "o: hkbClipGenerator, dt: number, out: OutEvent[]", "o, dt, out", '`clip ${o.name}`')
wrap("advanceBlend", "o: hkbBlenderGenerator, b: BlendState | undefined, dt: number, out: OutEvent[]", "o, b, dt, out", '`blend ${o.name}`')
wrap("stepModifier", "o: HkObject, dt: number, out: OutVar[], outEvents: OutEvent[]", "o, dt, out, outEvents",
     '`modifier ${(o as unknown as { name: string }).name}`')
wrap("emitNotify", "arr: { events: readonly EventProperty[] } | null | undefined, out: OutEvent[]", "arr, out",
     "this.countNotify(arr)")
edit(graph, "  /** An event property's event, with its payload (GUESS 43). */\n", """  /** replay-37: the state whose notify list `arr` is; the lists are read once per graph. */
  private countLists: Map<unknown, string> | undefined;

  private countNotify(arr: unknown): string {
    if (arr === null || arr === undefined) return "other";
    if (this.countLists === undefined) {
      this.countLists = new Map();
      const root = this.behavior.graph.rootGenerator;
      for (const o of root === null ? [] : reachable(root)) {
        if (!is(o, "hkbStateMachine")) continue;
        for (const s of o.states) {
          if (s.enterNotifyEvents) this.countLists.set(s.enterNotifyEvents, `notify enter ${o.name}/${s.name}`);
          if (s.exitNotifyEvents) this.countLists.set(s.exitNotifyEvents, `notify exit ${o.name}/${s.name}`);
        }
      }
    }
    return this.countLists.get(arr) ?? "other";
  }

  /** An event property's event, with its payload (GUESS 43). */
""")

# what is done with a repeat
keep = {"today": "true", "every": 'e.payload === ""',
        "notify": 'e.payload === "" || !(sources.get(key)?.startsWith("notify") === true && from.startsWith("notify"))'}[variant]
log = ("""            this.countRows.push({ f: this.countFrame, name: e.name, payload: e.payload !== "", samePayload: e.payload === payloads.get(key),
              first: sources.get(key), repeat: from, inInput: this.inputDt > 0, reported: !drop });
""" if count else "")
edit(graph, """          if (raised.has(key)) {
            if (e.payload === "") continue;
            repeats.add(e);
          }
""", f"""          const from = (e as unknown as {{ from: string }}).from;
          if (raised.has(key)) {{
            const drop = {keep};
{log}            if (drop) continue;
            repeats.add(e);
          }} else {{
            sources.set(key, from);
            payloads.set(key, e.payload);
          }}
""")
edit(graph, "    const repeats = new Set<OutEvent>();\n",
     "    const repeats = new Set<OutEvent>();\n    const sources = new Map<string, string>();\n    const payloads = new Map<string, string>();\n")
# the tag does not leave the step
edit(graph, "    return { vars: netChanges(outVars), events: outEvents };",
     "    return { vars: netChanges(outVars), events: outEvents.map(({ name, payload }) => ({ name, payload })) };")

if count:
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
  const dir = process.env["REPEAT_LOG"];
  if (dir !== undefined) {
    const name = `${createHash("sha256").update(opts.traceText).digest("hex").slice(0, 8)}.${opts.animDataText === undefined ? "plain" : "full"}.jsonl`;
    const lines = (rows: unknown[]) => rows.map((r) => JSON.stringify(r) + "\\n").join("");
    writeFileSync(`${dir}/frames.${name}`, lines(frameLog));
    writeFileSync(`${dir}/repeats.${name}`, lines(graph.countRows));
  }
''')
