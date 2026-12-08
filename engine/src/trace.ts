// Turns a sequence of Graph.step results into trace-format JSON Lines (docs/trace-format.md),
// clean side (D289): emits only the kinds that spec names as checkable in the checker's
// default mode — run, graph, frame, dt, in.var, in.evt, out.evt, out.var — nothing this
// package cannot yet produce (state, nodes, clip, motion are not emitted by v0: this engine
// has no pose and no actor position).

import type { Graph, OutEvent, OutVar, StepInputs, StepResult } from "./graph.ts";

export interface TraceOptions {
  readonly actor?: string; // 8-hex-digit upper-case form ID; default "00000000"
  readonly graphIndex?: number; // default 0
  readonly project: string;
  readonly behavior: string;
  readonly game?: string; // default "0.0.0.0"
  readonly cell?: string; // default "Engine"
}

/** One trace writer bound to one Graph: call `frame(dt, inputs)` once per step, then `lines()`
 * for the accumulated JSON Lines text. */
export class TraceWriter {
  private readonly graph: Graph;
  private readonly actor: string;
  private readonly graphIndex: number;
  private readonly cell: string;
  private readonly lines: string[] = [];
  private f = 0;
  private t = 0;

  constructor(graph: Graph, opts: TraceOptions) {
    this.graph = graph;
    this.actor = opts.actor ?? "00000000";
    this.graphIndex = opts.graphIndex ?? 0;
    this.cell = opts.cell ?? "Engine";
    this.push({ k: "run", game: opts.game ?? "0.0.0.0", esm: [], bsa: [], scenario: { name: "engine" }, seed: null, dt_fixed: null, oracle: { version: "0.0.0" } });
    const vars: Record<string, string> = {};
    for (const v of graph.declaredVariables()) vars[v.name] = v.type;
    this.push({
      f: this.f, t: this.t, a: this.actor, g: this.graphIndex, k: "graph",
      project: opts.project, behavior: opts.behavior, vars, evts: graph.declaredEvents(),
    });
  }

  /** Runs one `dt`-second step and records it: the frame marker, the dt, in.var/in.evt for
   * what was fed in, out.evt/out.var for what the graph produced. */
  step(dt: number, inputs: StepInputs = {}): StepResult {
    this.f += 1;
    this.t += dt;
    const common = { f: this.f, t: this.t, a: this.actor, g: this.graphIndex };
    this.push({ ...common, k: "frame", pos: [0, 0, 0], rot: [0, 0, 0], cell: this.cell });
    this.push({ ...common, k: "dt", dt, n: 1 });
    // 006 M78 follow-up (#682 item 1): only declared names are written as in.var/in.evt — an
    // undeclared name fed to Graph.step is dropped there too, so writing it here anyway
    // produced a trace whose in.var/in.evt named something graph.vars/evts never declares,
    // which tools/trace/check fails ("in.var/in.evt n is in the vars/evts of the most recent
    // graph record").
    const declaredVars = new Set(this.graph.declaredVariables().map((v) => v.name));
    for (const [name, value] of Object.entries(inputs.vars ?? {})) {
      if (!declaredVars.has(name)) continue;
      this.push({ ...common, k: "in.var", n: name, v: value });
    }
    const declaredEvents = new Set(this.graph.declaredEvents());
    let s = 0;
    for (const name of inputs.events ?? []) {
      if (!declaredEvents.has(name)) continue;
      this.push({ ...common, k: "in.evt", s: s++, n: name, ok: true });
    }
    const result = this.graph.step(dt, inputs);
    s = 0;
    for (const e of result.events) this.pushOutEvent(common, e, s++);
    for (const v of result.vars) this.pushOutVar(common, v);
    return result;
  }

  private pushOutEvent(common: { f: number; t: number; a: string; g: number }, e: OutEvent, s: number): void {
    this.push({ ...common, k: "out.evt", s, n: e.name, p: e.payload });
  }

  private pushOutVar(common: { f: number; t: number; a: string; g: number }, v: OutVar): void {
    this.push({ ...common, k: "out.var", n: v.name, v: v.value, prev: v.prev });
  }

  private push(rec: Record<string, unknown>): void {
    this.lines.push(JSON.stringify(rec, (_key, value) => (value === undefined ? null : value)));
  }

  text(): string {
    return this.lines.map((l) => `${l}\n`).join("");
  }
}
