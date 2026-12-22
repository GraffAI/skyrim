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

import { foldCase, type Graph, type OutEvent, type OutVar, type StepInputs, type StepResult } from "./graph.ts";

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

/** `value`'s exact decimal expansion (it is a float64, so this is always finite and exact —
 * no float64 value needs infinitely many decimal digits): the significant digits with no
 * leading or trailing zeros (`"0"` itself for an exact zero), and `exp10` such that the
 * value equals `0.<digits> * 10**exp10`. Used so rounding to 9 (for `%.9g`) or 6-after-point
 * (for `t`) significant/decimal digits can round the *true* value half-to-even, the way C's
 * and Python's `%.9g`/`"%.6f"` do, rather than the half-up bias `toExponential`/`toFixed`
 * give a value whose own rounding digit is exactly 5 (the double already stores the IEEE
 * round-to-nearest-even result of the original float32 value as text, so this file's own
 * input is itself exact at this bit width; it is the text *re*-rounding to 9 or 6 digits that
 * was rounding ties up instead of to even). */
function exactDigits(value: number): { digits: string; exp10: number } {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, Math.abs(value));
  const bits = view.getBigUint64(0);
  const expBits = Number((bits >> 52n) & 0x7ffn);
  const fracBits = bits & 0xfffffffffffffn;
  const mantissa = expBits === 0 ? fracBits : fracBits | (1n << 52n);
  const e2 = expBits === 0 ? -1074 : expBits - 1075; // value = mantissa * 2**e2
  let intPart: string;
  let fracPart: string;
  if (e2 >= 0) {
    intPart = (mantissa << BigInt(e2)).toString();
    fracPart = "";
  } else {
    const k = -e2;
    const numerator = mantissa * 5n ** BigInt(k); // mantissa * 2**e2 = mantissa * 5**k / 10**k
    fracPart = numerator.toString().padStart(k + 1, "0");
    intPart = fracPart.slice(0, fracPart.length - k) || "0";
    fracPart = fracPart.slice(fracPart.length - k);
  }
  const combined = intPart + fracPart;
  const pointPos = intPart.length; // combined's digits, with the decimal point after pointPos of them
  let firstNonZero = 0;
  while (firstNonZero < combined.length - 1 && combined[firstNonZero] === "0") firstNonZero++;
  const exp10 = pointPos - firstNonZero;
  const digits = combined.slice(firstNonZero).replace(/0+$/, "") || "0";
  return { digits, exp10 };
}

/** Rounds `digits` (a value's exact significant digits, most significant first, as
 * `exactDigits` returns them) to `keep` digits, ties to even (the rounding rule `%.9g` and
 * `"%.6f"` use in C and Python, `printf`'s own `FE_TONEAREST`). Returns the `keep`-digit
 * result and whether rounding carried out one more digit (`"999"` rounded to 2 digits is
 * `"10"` with `carry: 1`, meaning the result's own decimal exponent is one higher than the
 * input's). */
function roundHalfEven(digits: string, keep: number): { digits: string; carry: 0 | 1 } {
  const kept = digits.slice(0, keep).padEnd(keep, "0").split("");
  const rest = digits.length > keep ? digits.slice(keep) : "";
  const firstRest = rest.length > 0 ? rest[0] : "0";
  let roundUp = false;
  if (firstRest !== undefined && firstRest > "5") roundUp = true;
  else if (firstRest === "5") {
    const restIsZero = /^0*$/.test(rest.slice(1));
    roundUp = restIsZero ? Number(kept[kept.length - 1]) % 2 === 1 : true;
  }
  let carry: 0 | 1 = 0;
  if (roundUp) {
    let i = kept.length - 1;
    while (i >= 0) {
      if (kept[i] === "9") {
        kept[i] = "0";
        i--;
      } else {
        kept[i] = String(Number(kept[i]) + 1);
        break;
      }
    }
    if (i < 0) {
      carry = 1;
      kept.unshift("1");
      kept.length = keep; // drop the now-extra trailing digit; carry shifts the exponent instead
    }
  }
  return { digits: kept.join(""), carry };
}

/** `value`'s own exact integer and fractional-decimal-digit strings (`value >= 0`): the
 * digits before the point, and every digit after it, with no rounding, no truncation and no
 * normalisation (unlike `exactDigits`, which strips leading/trailing zeros and reports a
 * decimal exponent instead — convenient for `%.9g`'s own significant-digit rounding, but the
 * wrong shape for `formatT`'s fixed 6-places-after-the-point rounding: normalising first and
 * re-deriving `keep` from `exp10` is exactly what produced the P3 ship-review bug, since a
 * value whose first significant digit falls more than 6 places after the point still needs
 * `fracPart`'s own leading zeros kept, not reconstructed from a `keep` that collapsed to 0).
 * `fracPart` is exact and can be arbitrarily long (a float64 denormal needs over 1,000
 * fractional digits in the worst case) — `formatT` only ever reads its first 7. */
function rawIntFrac(value: number): { intPart: string; fracPart: string } {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, value);
  const bits = view.getBigUint64(0);
  const expBits = Number((bits >> 52n) & 0x7ffn);
  const fracBits = bits & 0xfffffffffffffn;
  const mantissa = expBits === 0 ? fracBits : fracBits | (1n << 52n);
  const e2 = expBits === 0 ? -1074 : expBits - 1075; // value = mantissa * 2**e2
  if (e2 >= 0) return { intPart: (mantissa << BigInt(e2)).toString(), fracPart: "" };
  const k = -e2;
  const numerator = mantissa * 5n ** BigInt(k); // mantissa * 2**e2 = mantissa * 5**k / 10**k
  const padded = numerator.toString().padStart(k + 1, "0");
  return { intPart: padded.slice(0, padded.length - k) || "0", fracPart: padded.slice(padded.length - k) };
}

/** `t`'s own canonical form (`docs/trace-format.md` "Value formatting"): exactly 6 fixed
 * decimal places, even when the value is a whole number (`t: 0` prints `"0.000000"`, never
 * `"0"`) — the one field this spec exempts from `%.9g`. Rounds the 7th fractional digit on
 * (and everything past it) to even, matching C's/Python's `"%.6f"` rather than JS's
 * `toFixed`, which rounds a tie up — and, unlike an earlier version of this function (ship-
 * review P3 on PR #775), does so directly on `rawIntFrac`'s own fixed-point digit strings,
 * never through `exactDigits`' normalised significant-digit form: a value with its first
 * significant digit more than 6 places past the point (`5.49e-7`) needs `fracPart`'s own
 * leading zeros preserved through the rounding, not reconstructed afterwards from a `keep`
 * count that could run negative — exactly where the earlier version printed `0.000000` for
 * every such value regardless of what came after those leading zeros, a case none of this
 * package's own traces (whose `t` only ever grows from accumulated positive `dt`s on the
 * order of 1/60 s) previously exercised, but `%.6f`'s own contract does not get to assume
 * that domain. */
function formatT(value: number): string {
  if (value === 0) return "0.000000";
  const sign = value < 0 ? "-" : "";
  const { intPart, fracPart } = rawIntFrac(Math.abs(value));
  const kept = fracPart.slice(0, 6).padEnd(6, "0");
  const rest = fracPart.slice(6);
  const firstRest: string = rest.length > 0 ? (rest[0] as string) : "0";
  let roundUp = false;
  if (firstRest > "5") roundUp = true;
  else if (firstRest === "5") {
    const restIsZero = /^0*$/.test(rest.slice(1));
    const lastKeptDigit = kept.length > 0 ? Number(kept[kept.length - 1]) : Number(intPart[intPart.length - 1] ?? "0");
    roundUp = restIsZero ? lastKeptDigit % 2 === 1 : true;
  }
  const intDigits = intPart.split("");
  const keptDigits = kept.split("");
  if (roundUp) {
    let i = keptDigits.length - 1;
    while (i >= 0) {
      if (keptDigits[i] === "9") {
        keptDigits[i] = "0";
        i--;
      } else {
        keptDigits[i] = String(Number(keptDigits[i]) + 1);
        break;
      }
    }
    if (i < 0) {
      // the carry ran past the fractional part's own leftmost digit: propagate into the
      // integer part the same way (990.999999 + 1 ulp in the 7th place -> 991.000000).
      let j = intDigits.length - 1;
      let carry = true;
      while (j >= 0 && carry) {
        if (intDigits[j] === "9") {
          intDigits[j] = "0";
          j--;
        } else {
          intDigits[j] = String(Number(intDigits[j]) + 1);
          carry = false;
        }
      }
      if (carry) intDigits.unshift("1");
    }
  }
  return `${sign}${intDigits.join("")}.${keptDigits.join("")}`;
}

/** Every other number's canonical form: `%.9g` (`docs/trace-format.md` "Value formatting"):
 * 9 significant digits, fixed notation unless the decimal exponent is under -4 or at least 9
 * (then scientific, two-digit signed exponent), trailing zeros and an unneeded decimal point
 * trimmed. An integral value's `%.9g` has no decimal point at all (`"2"`, not `"2.0"`), which
 * is exactly the canonical spelling this spec requires for a JSON int — so this one function
 * serves every numeric field, integer-typed (`f`, `s`, `dt.n`, an `int8`/`int32` variable) or
 * not, except `t` above. Rounds ties to even (see `exactDigits`/`roundHalfEven`): C's and
 * Python's `%.9g` do, and JS's `toExponential`, which this used, rounds a tie up instead —
 * `2**-13` (`0.0001220703125`, an exact tie at 9 significant digits) printed
 * `"0.000122070313"` before this fix; the correct, round-to-even form is
 * `"0.000122070312"`. */
function formatG9(value: number): string {
  if (value === 0) return "0"; // covers -0 too: this spec leaves -0 open, so never emit it.
  const sign = value < 0 ? "-" : "";
  const precision = 9;
  const { digits, exp10 } = exactDigits(value);
  const { digits: rd, carry } = roundHalfEven(digits, precision);
  const decExp = exp10 + carry - 1; // %g's own exponent: the power of 10 of the first digit
  if (decExp < -4 || decExp >= precision) {
    const rest = rd.slice(1).replace(/0+$/, "");
    const mantissa = rest.length > 0 ? `${rd[0]}.${rest}` : rd[0];
    const expSign = decExp < 0 ? "-" : "+";
    return `${sign}${mantissa}e${expSign}${String(Math.abs(decExp)).padStart(2, "0")}`;
  }
  if (decExp >= 0) {
    const intPart = rd.slice(0, decExp + 1).padEnd(decExp + 1, "0");
    const fracPart = rd.slice(decExp + 1).replace(/0+$/, "");
    return `${sign}${intPart}${fracPart.length > 0 ? `.${fracPart}` : ""}`;
  }
  const frac = ("0".repeat(-decExp - 1) + rd).replace(/0+$/, "");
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
    const declaredEvents = new Map(this.graph.declaredEvents().map((n) => [foldCase(n), n]));
    let s = 0;
    for (const given of inputs.events ?? []) {
      const name = declaredEvents.get(foldCase(given));
      if (name === undefined) continue;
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
