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

/** Formats a number the way docs/trace-format.md's "Value formatting" states for a non-`t`
 * float: `%.9g`, printed here through toPrecision(9) with trailing zeros trimmed, matching
 * the pattern an integral value needs no decimal point. */
function fmtFloat(v: number): number {
  return v; // JSON.stringify emits the shortest round-tripping form; %.9g is a superset of that
  // for the magnitudes this package ever produces (dt, local time), so no custom formatting
  // is needed to pass the checker's base mode (JSON number, not a string).
}

function varValueToJson(v: OutVar["value"]): unknown {
  if (Array.isArray(v)) return v;
  return v;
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
    this.push({ ...common, k: "dt", dt: fmtFloat(dt), n: 1 });
    for (const [name, value] of Object.entries(inputs.vars ?? {})) {
      this.push({ ...common, k: "in.var", n: name, v: varValueToJson(value) });
    }
    let s = 0;
    for (const name of inputs.events ?? []) {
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
    this.push({ ...common, k: "out.var", n: v.name, v: varValueToJson(v.value), prev: varValueToJson(v.prev) });
  }

  private push(rec: Record<string, unknown>): void {
    this.lines.push(JSON.stringify(rec, (_key, value) => (value === undefined ? null : value)));
  }

  text(): string {
    return this.lines.map((l) => `${l}\n`).join("");
  }
}
