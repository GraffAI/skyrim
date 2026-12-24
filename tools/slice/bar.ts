// The locked bar of engine/docs/replay-25.md ("The bar", third wording), clause by clause; the
// numbers below are its clauses. `align` and `wrap` are align.patch and wrap.patch beside this file,
// applied to a temporary copy of engine/ and model/. No engine change.
// `align` is in the engine since (GUESS 67), so the patches no longer apply: run this at `7e21bfdd`.
//
//   lockf -k ~/.skyrim-replay.lock nice -n 10 node tools/slice/bar.ts [<released id,..>] [--drawn <id,..>]
//
// With released ids: 7 and 11 on them, 8 on them and the nineteen used traces. With none: all of it
// on the used traces, an illustration. `--drawn`: the recordings the Scope's list says began with the
// weapon drawn. The output holds counts, names, frame numbers and offsets; no traced variable value.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { engine, FITTED, type Step } from "./heldout.ts";

const root = new URL("../../", import.meta.url).pathname;
const data = `${homedir()}/skyrim-data-extracted`;
const { parseTrace, framesOf, firstGraphRecord } = await import(`${root}engine/src/replay.ts`);

const args = process.argv.slice(2);
const at = args.indexOf("--drawn");
const drawnAtStart = new Set(at < 0 ? [] : args.splice(at, 2)[1]!.split(","));
const released = args[0]?.split(",") ?? [];
const scored = released.length > 0 ? released : FITTED;
const ids = [...released, ...drawnAtStart];
if (args.length > 1 || ids.some((x) => !/^[0-9a-f]{8}$/.test(x)) || new Set(released).size !== released.length
  || released.some((x) => FITTED.includes(x)) || [...drawnAtStart].some((x) => !scored.includes(x)))
  throw new Error("usage: bar.ts [<id>,<id>,..] [--drawn <id>,..]: 8-digit ids, comma-separated, none repeated, none of the nineteen");
// 9 (Scope): the released recordings by their full names, before any is opened
for (const id of released) {
  const file = readdirSync(`${data}/clean`).find((n) => n.startsWith(id));
  if (file === undefined) throw new Error(`no trace ${id}`);
  console.log(`released file: ${file}`);
}
const all = [...new Set([...released, ...FITTED])];

const FEET = ["FootLeft", "FootRight"] as const;
type Foot = (typeof FEET)[number];
const NAMES = ["unchanged", "align", "wrap"] as const;
type Name = (typeof NAMES)[number];

const middle = (xs: number[]): number | undefined => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const round = (a: number, b: number): number => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

function load(id: string) {
  const file = readdirSync(`${data}/clean`).find((n) => n.startsWith(id));
  if (file === undefined) throw new Error(`no trace ${id}`);
  const records = parseTrace(readFileSync(`${data}/clean/${file}`, "utf8"));
  const g = firstGraphRecord(records);
  const frames = framesOf(records, g.actor, g.graphIndex);
  const own = (k: string) => records.filter((r: any) => r.k === k && r.a === g.actor && r.g === g.graphIndex) as any[];
  return { id, frames, inputs: own("in.evt"), directions: own("in.var").filter((r) => r.n === "Direction") };
}

/** 1, 2, 3, 6 (the rate), 7 (weapon drawn) and 9, from the trace alone. */
function walksOf(t: ReturnType<typeof load>) {
  const { frames, inputs, directions } = t;
  const last = frames.at(-1)!.f as number;
  const direction = (f: number): number | undefined => directions.filter((r) => r.f <= f).at(-1)?.v;
  const time = (from: number, to: number): number => frames.reduce((s: number, x: any) => (x.f >= from && x.f < to ? s + x.dt : s), 0);
  const steps: { f: number; n: Foot }[] = frames.flatMap((x: any) => x.outEvt.filter((n: string) => (FEET as readonly string[]).includes(n)).map((n: Foot) => ({ f: x.f, n })));
  const starts = [...new Set<number>(inputs.filter((r) => r.n === "moveStart").map((r) => r.f))];
  const equips = inputs.filter((r) => /^(weapequip|unequip)$/i.test(r.n));
  return starts.map((start, i) => {
    const next = starts[i + 1];
    const stop: number | undefined = inputs.find((r) => r.n === "moveStop" && r.f > start && (next === undefined || r.f < next))?.f;
    const end = Math.min(stop === undefined ? Infinity : stop + 2, next === undefined ? Infinity : next - 1, last);
    const own = steps.filter((s) => s.f >= start && s.f <= end);
    // 2 and 3: "the value at the first step"; a walk with no step has none, and is read at its start
    const value = direction(own[0]?.f ?? start);
    const share = value === undefined ? 0 : Math.abs(value * 8 - Math.round(value * 8));
    const reasons: string[] = [];
    const inside = inputs.filter((r) => r.f >= start && r.f <= end && /attack|bash|block|sprint|sneak|swim|jump|fall|land|stagger|weapequip|unequip/i.test(r.n));
    if (inside.length) reasons.push(`in window: ${[...new Set(inside.map((r) => r.n))].join(" ")}`);
    for (const what of ["block", "sprint", "sneak", "swim"]) {
      const marks = inputs.filter((r) => r.f < start && new RegExp(`${what}(start|stop)`, "i").test(r.n));
      if (/start/i.test(marks.at(-1)?.n ?? "")) reasons.push(`starts in ${what}`);
    }
    for (const [pattern, within] of [[/attack|bash/i, 2], [/weapequip|unequip/i, 2.5]] as const) {
      const before = inputs.filter((r) => r.f < start && pattern.test(r.n)).at(-1);
      if (before && time(before.f, start) <= within + 1e-4) reasons.push(`${time(before.f, start).toFixed(2)} s after ${before.n}`);
    }
    if (value !== undefined && frames.some((x: any) => x.f >= start && x.f < (stop ?? end + 1) && direction(x.f) !== undefined && round(direction(x.f)!, value) > 0.01)) reasons.push("turns");
    const dts: number[] = frames.filter((x: any) => x.f >= start && x.f <= end).map((x: any) => x.dt);
    const dt = middle(dts)!;
    const equip = equips.filter((r) => r.f < start).at(-1);
    const drawn = equip !== undefined ? /^weapequip$/i.test(equip.n) : /^unequip$/i.test(equips[0]?.n ?? "") || drawnAtStart.has(t.id);
    return {
      id: t.id, start, end, steps: own, value, between: share >= 0.01, reasons, drawn,
      fps: Math.abs(dt - 1 / 30) < Math.abs(dt - 1 / 60) ? 30 : 60,
      slow: dts.filter((d) => d > 1.5 * dt).length,
    };
  });
}
type Walk = ReturnType<typeof walksOf>[number];

/** 4: pairing over the whole trace, as replay-10.md. */
function pairing(t: ReturnType<typeof load>, steps: Step[]) {
  const list = (events: string[][]) => events.flatMap((es, i) => es.filter((n) => (FEET as readonly string[]).includes(n)).map((n) => ({ f: t.frames[i].f as number, n })));
  const free = list(steps.map((s) => s.events)).map((e) => ({ ...e, used: false }));
  const offsets = new Map<string, number>(); // by trace step: frame and name
  for (const s of list(t.frames.map((x: any) => x.outEvt))) {
    let best: (typeof free)[number] | undefined;
    for (const e of free) if (!e.used && e.n === s.n && Math.abs(e.f - s.f) <= 20 && (best === undefined || Math.abs(e.f - s.f) < Math.abs(best.f - s.f))) best = e;
    if (best) {
      best.used = true;
      offsets.set(`${s.f} ${s.n}`, best.f - s.f);
    }
  }
  return { offsets, untaken: free.filter((e) => !e.used) };
}

/** 4 and 5: one walk under one engine. */
function measure(w: Walk, p: ReturnType<typeof pairing>) {
  const feet = FEET.map((n) => {
    const own = w.steps.filter((s) => s.n === n);
    const offsets = own.flatMap((s) => p.offsets.get(`${s.f} ${s.n}`) ?? []);
    return { median: middle(offsets), unpaired: own.length - offsets.length, extra: p.untaken.filter((e) => e.n === n && e.f >= w.start && e.f <= w.end).length };
  });
  return { feet, fails4: feet.some((f) => f.unpaired > 1 || f.extra > 1) };
}
type Measured = ReturnType<typeof measure>;

const label = (w: Walk): string => `${w.id} @${w.start}`;
const show = (m: Measured): string => `${m.feet.map((f) => f.median ?? "-").join(" / ")}${m.fails4 ? ` (fails 4: unpaired ${m.feet.map((f) => f.unpaired).join("/")}, extra ${m.feet.map((f) => f.extra).join("/")})` : ""}`;

// 3: listed before any scoring
const traces = all.map(load);
const walks = traces.filter((t) => scored.includes(t.id)).flatMap(walksOf);
console.log(released.length > 0 ? `released: ${released.join(" ")}` : "ILLUSTRATION on the used traces: not the test");
console.log(`\n== walks, from the traces alone (${walks.length})`);
for (const w of walks) console.log(`${label(w)}..${w.end}: ${w.steps.length} steps, ${w.between ? "between two" : "one child"}, ${w.drawn ? "drawn" : "not drawn"}, ${w.fps} fps, slow frames ${w.slow}${w.reasons.length ? `; LEFT OUT: ${w.reasons.join("; ")}` : ""}`);

const tmp = mkdtempSync(`${tmpdir()}/bar-`);
const engines = {} as Record<Name, Awaited<ReturnType<typeof engine>>>;
for (const name of NAMES) {
  const dir = `${tmp}/${name}`;
  for (const p of ["engine/src", "model/src"]) cpSync(root + p, `${dir}/${p}`, { recursive: true });
  if (name !== "unchanged") execFileSync("patch", ["-p1", "-s", "-F0", "-d", dir, "-i", `${root}tools/slice/${name}.patch`]);
  engines[name] = await engine(dir);
}

const measured = new Map<Walk, Record<Name, Measured>>();
const offsetsOf = new Map<Walk, Record<Name, Map<string, number>>>();
const rows: string[] = [];
let holds = true;
for (const t of traces) {
  const pairs = {} as Record<Name, ReturnType<typeof pairing>>;
  // 8: every name but FootLeft and FootRight, and the variables
  const counts = {} as Record<string, number[]>;
  for (const mode of ["plain", "full"] as const) {
    for (const name of NAMES) {
      const { report, steps } = engines[name](mode, t.frames);
      if (mode === "full") pairs[name] = pairing(t, steps);
      const es = [...report.perEvent].filter(([n]) => !(FEET as readonly string[]).includes(n)).map(([, c]: any) => c);
      const vs = [...report.perVariable].map(([, c]: any) => c);
      const sum = (xs: any[], f: (c: any) => number) => xs.reduce((s, c) => s + f(c), 0);
      counts[name] = [sum(es, (c) => c.bothSameFrame), sum(es, (c) => c.enginePresent - c.bothSameFrame), sum(vs, (c) => c.matches), sum(vs, (c) => c.mismatches)];
    }
    const u = counts.unchanged!, a = counts.align!;
    const ok = a[0]! >= u[0]! && a[1]! <= u[1]! && a[2]! >= u[2]! && a[3]! <= u[3]!;
    holds &&= ok;
    rows.push(`${t.id} ${mode}: unchanged ${u.join(" ")}, align ${a.join(" ")}${ok ? "" : "  FAILS"}; wrap ${counts.wrap!.join(" ")}`);
  }
  for (const w of walks.filter((w) => w.id === t.id)) {
    measured.set(w, Object.fromEntries(NAMES.map((n) => [n, measure(w, pairs[n])])) as Record<Name, Measured>);
    offsetsOf.set(w, Object.fromEntries(NAMES.map((n) => [n, pairs[n].offsets])) as Record<Name, Map<string, number>>);
  }
}
rmSync(tmp, { recursive: true });

// 6: one baseline per recording and rate, from the unchanged engine
const baselines = new Map<string, { value: number; steps: number }>();
const key = (w: Walk): string => `${w.id} ${w.fps}`;
for (const k of new Set(walks.map(key))) {
  const offsets = walks.filter((w) => key(w) === k && !w.between && w.reasons.length === 0)
    .flatMap((w) => w.steps.flatMap((s) => offsetsOf.get(w)!.unchanged.get(`${s.f} ${s.n}`) ?? []));
  if (offsets.length >= 8) baselines.set(k, { value: middle(offsets)!, steps: offsets.length });
}
console.log("\n== 6. baselines (recording, fps: median, steps)");
for (const k of new Set(walks.map(key))) console.log(`${k}: ${baselines.has(k) ? `${baselines.get(k)!.value}, ${baselines.get(k)!.steps} steps` : "none"}`);
const base = (w: Walk): number | undefined => baselines.get(key(w))?.value;

const kept = walks.filter((w) => w.reasons.length === 0);
const unscored = kept.filter((w) => base(w) === undefined);
console.log(`\nwalks not scored for want of a baseline (${unscored.length}; ${unscored.filter((w) => w.between && w.steps.length >= 8).length} between two with 8 or more steps): ${unscored.map(label).join(", ")}`);
const short = kept.filter((w) => w.between && w.steps.length < 8 && base(w) !== undefined);
console.log(`two-child walks under 8 steps, not scored (${short.length}): ${short.map(label).join(", ")}`);

// 7(a)
const passesA = (w: Walk, n: Name): boolean => {
  const m = measured.get(w)![n];
  return !m.fails4 && m.feet.every((f) => f.median !== undefined && Math.abs(f.median - base(w)!) <= 1);
};
const a = kept.filter((w) => w.between && w.steps.length >= 8 && base(w) !== undefined);
console.log(`\n== 7(a). ${a.length} walks; median left / right`);
for (const w of a) console.log(`${label(w)} (${w.drawn ? "drawn" : "not drawn"}, base ${base(w)}): ${NAMES.map((n) => `${n} ${show(measured.get(w)![n])} ${passesA(w, n) ? "pass" : "FAIL"}`).join("; ")}`);
console.log(`passing: ${NAMES.map((n) => `${n} ${a.filter((w) => passesA(w, n)).length}`).join(", ")} of ${a.length}`);

// 7(b)
const b = kept.filter((w) => !w.between && base(w) !== undefined);
const failsB = (w: Walk, n: Name): boolean => {
  const m = measured.get(w)![n], u = measured.get(w)!.unchanged;
  return (m.fails4 && !u.fails4) || m.feet.some((f, i) => {
    const was = u.feet[i]!.median;
    if (was === undefined) return false;
    return f.median === undefined || Math.abs(f.median - base(w)!) > Math.abs(was - base(w)!) + 1;
  });
};
console.log(`\n== 7(b). ${b.length} one-child walks in ${new Set(b.map((w) => w.id)).size} recordings`);
const differ = b.filter((w) => show(measured.get(w)!.align) !== show(measured.get(w)!.unchanged));
console.log(`align differs from unchanged on ${differ.length}`);
for (const w of differ) console.log(`  ${label(w)}: unchanged ${show(measured.get(w)!.unchanged)}, align ${show(measured.get(w)!.align)}`);
const bad = b.filter((w) => failsB(w, "align"));
console.log(`align fails 7(b) on ${bad.length}: ${bad.map(label).join(", ")}`);

const failedA = a.filter((w) => !passesA(w, "align"));
for (const w of failedA) {
  // "Where a walk fails (a) and a one-child walk on either of its children is off on the same foot"
  const children = [Math.floor(w.value! * 8), Math.ceil(w.value! * 8)].map((c) => c % 8);
  const m = measured.get(w)!.align;
  for (const [i, f] of m.feet.entries()) {
    if (f.median !== undefined && Math.abs(f.median - base(w)!) <= 1) continue;
    // a drawn walk's children are other clips than an undrawn one's: same weapon state only
    for (const o of walks.filter((o) => !o.between && o.drawn === w.drawn && o.value !== undefined && children.includes(Math.round(o.value * 8) % 8))) {
      const median = measured.get(o)!.unchanged.feet[i]!.median;
      if (median !== undefined && Math.abs(median - (base(o) ?? base(w)!)) > 1) console.log(`${label(w)} ${FEET[i]}: child walk ${label(o)} off in the unchanged engine, median ${median} (${base(o) === undefined ? "no baseline, read against the failing walk's" : `base ${base(o)}`}${o.reasons.length ? "; left out" : ""})`);
    }
  }
}

const missing = [
  a.some((w) => w.drawn) ? "" : "no walk with a weapon drawn",
  a.some((w) => !w.drawn) ? "" : "no walk without one",
  a.some((w) => !passesA(w, "unchanged")) ? "" : "no walk the unchanged engine fails",
].filter((x) => x !== "");
console.log(`7(a) walks the unchanged engine fails: ${a.filter((w) => !passesA(w, "unchanged")).length} by 7(a)'s test (the one used), ${a.filter((w) => measured.get(w)!.unchanged.fails4).length} by clause 4 alone`);
const seven = failedA.length + bad.length > 0 ? "align FAILS" : missing.length ? `NOT DECIDED (${missing.join("; ")})` : "PASS";
console.log(`\n== 7: ${seven}. (a) fails on ${failedA.map(label).join(", ") || "none"}; (b) fails on ${bad.map(label).join(", ") || "none"}`);

console.log("\n== 8. same-frame events, engine events unmatched, variables matching, wrong (FootLeft and FootRight left out)");
for (const r of rows) console.log(r);
console.log(`8 ${holds ? "HOLDS" : "FAILS"}`);
console.log(`\n== 9. slow frames, scored walks: ${[...a, ...b].filter((w) => w.slow > 0).map((w) => `${label(w)} ${w.slow}`).join(", ") || "none"}`);
console.log(`\n== 10. ${seven === "PASS" && holds ? "ADOPT align" : "do not adopt align"}`);

const apart = a.filter((w) => FEET.some((n) => {
  const o = offsetsOf.get(w)!;
  const d = w.steps.filter((s) => s.n === n).flatMap((s) => {
    const x = o.align.get(`${s.f} ${s.n}`), y = o.wrap.get(`${s.f} ${s.n}`);
    return x === undefined || y === undefined ? [] : [Math.abs(x - y)];
  });
  return d.length > 0 && middle(d)! >= 3;
}));
console.log(`\n== 11. walks 3 or more apart: ${apart.map((w) => `${label(w)} (align ${passesA(w, "align") ? "pass" : "fail"}, wrap ${passesA(w, "wrap") ? "pass" : "fail"})`).join(", ") || "none"}`);
console.log(`beats wrap: ${apart.length === 0 ? "NOT DECIDED" : apart.every((w) => !passesA(w, "wrap") && passesA(w, "align")) ? "YES" : "NO"}`);
