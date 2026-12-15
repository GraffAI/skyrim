// Turns a sequence of Graph.step results into trace-format JSON Lines (docs/trace-format.md),
// clean side (D289): emits only the kinds that spec names as checkable in the checker's
// default mode — run, graph, frame, dt, in.var, in.evt, out.evt, out.var — nothing this
// package cannot yet produce (state, nodes, clip, motion are not emitted by v0: this engine
// has no pose and no actor position).
//
// Every line this package writes is built in the trace format's own canonical form
// (docs/trace-format.md "Canonical form"/"Value formatting"; tools/trace/check's `--strict`
// `canonical()`), not just valid JSON: a record's keys in the spec's fixed order, a nested
// object's keys sorted, a float as `%.9g` (`t` as exactly 6 fixed decimal places), an
// integral value as a plain JSON int (never a float with a trailing `.0`). This matters for
// replay: comparing this stepper's own trace against another trace line-for-line (the whole
// point of a shared format, `docs/design/006-m78-stepper-v0.md` "How traces will check it
// later") only works when two writers of the same value produce the same bytes.

import type { Graph, OutEvent, OutVar, StepInputs, StepResult } from "./graph.ts";

/** This package's own kinds, each with its own keys in the spec's fixed order
 * (`docs/trace-format.md` "Record kinds"; `tools/trace/check`'s `KINDS`/`EXTRA`) — the common
 * keys `f t a g k` (or just `k` for `run`) come first, this kind's own keys next, in this
 * order, `evts` (not yet in the spec's own `graph` row, record 8.1) last for `graph`. */
const KIND_KEYS: Readonly<Record<string, readonly string[]>> = {
  run: ["game", "esm", "bsa", "scenario", "seed", "dt_fixed", "oracle"],
  graph: ["project", "behavior", "vars"],
  frame: ["pos", "rot", "cell"],
  dt: ["dt", "n"],
  "in.var": ["n", "v", "via"],
  "in.evt": ["s", "n", "ok"],
  "out.evt": ["s", "n", "p"],
  "out.var": ["n", "v", "prev"],
};
const EXTRA_KEYS: Readonly<Record<string, readonly string[]>> = { graph: ["evts"] };
const COMMON_KEYS = ["f", "t", "a", "g", "k"] as const;

/** The canonical key order for one record of `kind`, restricted to the keys `rec` actually
 * has (mirrors `tools/trace/check`'s `_key_order`: `run`'s own fixed order, `k` first; every
 * other kind, the common keys then this kind's own, `EXTRA_KEYS` last). */
function keyOrder(kind: string, rec: Readonly<Record<string, unknown>>): string[] {
  const order = kind === "run" ? ["k", ...(KIND_KEYS.run ?? [])] : [...COMMON_KEYS, ...(KIND_KEYS[kind] ?? []), ...(EXTRA_KEYS[kind] ?? [])];
  return order.filter((k) => k in rec);
}

/** `t`'s own canonical form (`docs/trace-format.md` "Value formatting"): exactly 6 fixed
 * decimal places, even when the value is a whole number (`t: 0` prints `"0.000000"`, never
 * `"0"`) — the one field this spec exempts from `%.9g`. */
function formatT(value: number): string {
  return value.toFixed(6);
}

/** Every other number's canonical form: `%.9g` (`docs/trace-format.md` "Value formatting"):
 * 9 significant digits, fixed notation unless the decimal exponent is under -4 or at least 9
 * (then scientific, two-digit signed exponent), trailing zeros and an unneeded decimal point
 * trimmed. An integral value's `%.9g` has no decimal point at all (`"2"`, not `"2.0"`), which
 * is exactly the canonical spelling this spec requires for a JSON int — so this one function
 * serves every numeric field, integer-typed (`f`, `s`, `dt.n`, an `int8`/`int32` variable) or
 * not, except `t` above. */
function formatG9(value: number): string {
  if (value === 0) return "0"; // covers -0 too: this spec leaves -0 open, so never emit it.
  const sign = value < 0 ? "-" : "";
  const precision = 9;
  const parts = Math.abs(value).toExponential(precision - 1).split("e");
  const mantissaStr = parts[0] ?? "0";
  const exponent = Number(parts[1] ?? "0");
  const digits = mantissaStr.replace(".", ""); // always `precision` digits, leading digit nonzero
  if (exponent < -4 || exponent >= precision) {
    const rest = digits.slice(1).replace(/0+$/, "");
    const mantissa = rest.length > 0 ? `${digits[0]}.${rest}` : digits[0];
    const expSign = exponent < 0 ? "-" : "+";
    return `${sign}${mantissa}e${expSign}${String(Math.abs(exponent)).padStart(2, "0")}`;
  }
  if (exponent >= 0) {
    const intPart = digits.slice(0, exponent + 1);
    const fracPart = digits.slice(exponent + 1).replace(/0+$/, "");
    return `${sign}${intPart}${fracPart.length > 0 ? `.${fracPart}` : ""}`;
  }
  const frac = ("0".repeat(-exponent - 1) + digits).replace(/0+$/, "");
  return `${sign}0.${frac}`;
}

/** One value's canonical JSON text (mirrors `tools/trace/check`'s own `canonical()`): a
 * number via `formatT`/`formatG9` (`key === "t"` is this spec's one exception), a string via
 * `JSON.stringify` (the same escaping rules), an array element-wise, and a nested *object*
 * (not the record itself — `vars`, `scenario`, `oracle`, an `esm`/`bsa` entry) with its own
 * keys sorted, since none of those has a key order of its own this spec states ("Canonical
 * form"). `key` is the field this value was found under, needed only to special-case `t`. */
function canonicalValue(value: unknown, key?: string): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return key === "t" ? formatT(value) : formatG9(value);
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonicalValue(v)).join(",")}]`;
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalValue(obj[k], k)}`).join(",")}}`;
  }
  throw new TypeError(`cannot serialize ${String(value)}`);
}

/** One record's canonical JSON text: its own keys in the spec's fixed order (`keyOrder`),
 * each value via `canonicalValue`. */
function canonicalRecord(rec: Readonly<Record<string, unknown>>, kind: string): string {
  const keys = keyOrder(kind, rec);
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalValue(rec[k], k)}`).join(",")}}`;
}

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
    const kind = rec.k as string;
    this.lines.push(canonicalRecord(rec, kind));
  }

  text(): string {
    return this.lines.map((l) => `${l}\n`).join("");
  }
}
