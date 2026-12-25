// replay-39.md: diagnosis of the cut-off attack. No engine change: each reading is a text patch on a
// temporary copy of engine/ and model/. Output holds names, counts and frame numbers only.
//
//   node tools/slice/attack-stop.ts run <trace id> <outdir>
//   node tools/slice/attack-stop.ts report <outdir>
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir, tmpdir } from "node:os";
import { applyPatches, engine } from "./heldout.ts";

const root = new URL("../../", import.meta.url).pathname;
const clean = `${homedir()}/skyrim-data-extracted/clean`;
const FOOT = ["FootLeft", "FootRight"];
/** The attack starts of replay-38.md's failure, their follow-ups, and the five that are right. */
const STARTS: Record<string, number[]> = {
  "796fef31": [2257, 2588, 2919, 3250, 3581, 3913, 4244, 4574, 4907, 5557, 5592, 5978, 6013, 6401, 6435, 6822, 6857, 7567],
  "91a8322e": [5744, 5759],
  "d4028199": [1812, 1905, 1998],
};
type Patch = [string, string];
const PUSH = "if (this.root.delay > 0) this.root.pending.push({ graph: this, event: node.event, left: this.root.delay });";
const DUE = "if ((d.left = remaining(d.left, dt)) <= 0) d.graph.emitEvent(d.event, outEvents);";
const REACHED = "          this.root.restoring.delete(node);\n";
const FIRE = 'this.root.processAll = effect?.eventMode === "EVENT_MODE_PROCESS_ALL";';
const P = "(globalThis as any).probe";
/** Logging, the same in every variant. */
const LOG: Patch[] = [
  [PUSH, "if (this.root.delay > 0) { this.root.pending.push({ graph: this, event: node.event, left: this.root.delay, node } as any); " +
    `${P}("push", { name: this.eventNames[node.event.id] }); }`],
  [DUE, `if ((d.left = remaining(d.left, dt)) <= 0) { ${P}("due", { name: d.graph.eventNames[d.event.id] }); d.graph.emitEvent(d.event, outEvents); }`],
  [FIRE, `${FIRE}\n    ${P}("fire", { machine: m.machine.name, from: from?.name, to: to?.name });`],
];
const A: Patch[] = [[REACHED, REACHED +
  "          if (!this.modifiers.has(node)) for (const d of [...this.root.pending]) if ((d as any).node === node && d.graph === this) {\n" +
  `            this.root.pending.splice(this.root.pending.indexOf(d), 1); ${P}("cancel", { name: this.eventNames[d.event.id] });\n          }\n`]];
const PICK = "          const state = this.blends.get(o) ?? this.root.kept.get(o)?.state ?? { phase: (syncStart ?? 0) / timeline.clipLength, marks: new Map(), parameter };\n";
const KEEP = "if (left > 0) this.root.kept.set(node, { graph: this, state, left });";
const SINGLE = "this.timeline(node, state.parameter?.())?.looping === false";
/** The kept clock of a single-play synchronised blend, picked up again, wraps like a cycle. */
const W1: Patch[] = [
  [PICK, "          const again = !this.blends.has(o) && this.root.kept.has(o);\n" + PICK +
    "          if (again && !timeline.looping) (state as any).wraps = true;\n"],
  ["const passed = e.once ?", "const passed = e.once && !(b as any).wraps ?"],
];
/** It starts over when the state is left, runs on unheard, and is picked up. */
const W2: Patch[] = [[KEEP, `if (left > 0) this.root.kept.set(node, { graph: this, state: ${SINGLE} ? { ...state, phase: 0, marks: new Map() } : state, left });`]];
/** It is not kept. */
const R: Patch[] = [[KEEP, `if (left > 0 && !(${SINGLE})) this.root.kept.set(node, { graph: this, state, left });`]];
// the first run also had B (raised only if the modifier is then off) and "no wait"; replay-39-raw.txt
export const VARIANTS: Record<string, Patch[]> = { engine: [], A, "A W1": [...A, ...W1], "A W2": [...A, ...W2], "A R": [...A, ...R], "W1 alone": W1 };

async function run(id: string, out: string): Promise<void> {
  const file = readdirSync(clean).find((n) => n.startsWith(id))!;
  const { parseTrace, framesOf, firstGraphRecord } = await import(`${root}engine/src/replay.ts`);
  const records = parseTrace(readFileSync(`${clean}/${file}`, "utf8"));
  const g = firstGraphRecord(records);
  const frames = framesOf(records, g.actor, g.graphIndex);
  const at: number[] = frames.map((f: any) => f.f);
  let log: any[] = [];
  (globalThis as any).probe = (k: string, x: any) => log.push({ f: at[(globalThis as any).probeStep], k, ...x });
  const tmp = mkdtempSync(`${tmpdir()}/attack-stop-`);
  const result: Record<string, unknown> = {};
  const hash = (steps: unknown) => createHash("sha1").update(JSON.stringify(steps, (_, v) => (v instanceof Map ? [...v].sort() : v))).digest("hex");
  const unpatched = hash((await engine(root))("full", frames).steps);
  for (const [name, patches] of Object.entries(VARIANTS)) {
    const dir = `${tmp}/${name.replace(/ /g, "-")}`;
    for (const p of ["engine/src", "model/src"]) cpSync(root + p, `${dir}/${p}`, { recursive: true });
    applyPatches(dir, name, name === "engine" ? LOG : [...LOG, ...patches]);
    log = [];
    const { report, steps } = (await engine(dir))("full", frames);
    const events = [...report.perEvent].filter(([n]) => !FOOT.includes(n));
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    const same = sum(events.map(([, c]) => c.bothSameFrame));
    const starts = (STARTS[id] ?? []).map((f) => {
      const i = at.indexOf(f);
      const span = (ofTrace: boolean, n: string) => at.flatMap((g, j) =>
        g >= f - 40 && g <= f + 80 && (ofTrace ? frames[j]!.outEvt : steps[j]!.events).includes(n) ? [g - f] : []);
      return {
        f, i,
        trace: { stop: span(true, "attackStop"), hit: span(true, "preHitFrame") },
        engine: { stop: span(false, "attackStop"), hit: span(false, "preHitFrame") },
        fires: log.filter((l) => l.k === "fire" && l.f >= f - 40 && l.f <= f && l.machine === "1HM_Behavior").map((l) => `${l.f - f} ${l.from}>${l.to}`),
        waiting: log.filter((l) => l.k === "push" && l.name === "attackStop" && l.f <= f && l.f > f - 13).map((l) => l.f - f),
        cancelled: log.filter((l) => l.k === "cancel" && l.f === f).map((l) => l.name),
      };
    });
    result[name] = {
      same: hash(steps) === unpatched,
      output: hash(steps),
      missed: sum(events.map(([, c]) => c.tracePresent)) - same,
      extra: sum(events.map(([, c]) => c.enginePresent)) - same,
      wrong: sum([...report.perVariable].map(([, c]) => c.mismatches)),
      stops: [report.perEvent.get("attackStop")?.bothSameFrame ?? 0, report.perEvent.get("attackStop")?.enginePresent ?? 0, report.perEvent.get("attackStop")?.tracePresent ?? 0],
      events: Object.fromEntries(events.filter(([, c]) => c.bothSameFrame !== c.tracePresent || c.bothSameFrame !== c.enginePresent)
        .map(([n, c]) => [n, [c.tracePresent - c.bothSameFrame, c.enginePresent - c.bothSameFrame]])),
      vars: Object.fromEntries([...report.perVariable].filter(([, c]) => c.mismatches > 0).map(([n, c]) => [n, c.mismatches])),
      differ: at.flatMap((f, j) => [...steps[j]!.events].filter((n) => !FOOT.includes(n)).sort().join() === frames[j]!.outEvt.filter((n: string) => !FOOT.includes(n)).sort().join() ? [] : [f]),
      cancels: log.filter((l) => l.k === "cancel").map((l) => `${l.f} ${l.name}`),
      starts,
    };
  }
  rmSync(tmp, { recursive: true, force: true });
  writeFileSync(`${out}/${id}.json`, JSON.stringify(result));
}

function report(dir: string): void {
  const all = readdirSync(dir).filter((n) => n.endsWith(".json")).sort().map((n) => [n.slice(0, 8), JSON.parse(readFileSync(`${dir}/${n}`, "utf8"))] as const);
  console.log(`traces ${all.length}; logging leaves the engine's output as it was: ${all.filter(([, r]) => r.engine.same).length}`);
  for (const v of Object.keys(VARIANTS)) {
    if (v !== "engine" && v !== "A") console.log(`\n${v}: output differs from A's on ${all.filter(([, r]) => r[v].output !== r.A.output).map(([id]) => id).join(", ") || "none"}`);
    const t = (k: string) => all.reduce((a, [, r]) => a + r[v][k], 0);
    const stops = [0, 1, 2].map((i) => all.reduce((a, [, r]) => a + r[v].stops[i], 0));
    console.log(`\n== ${v}: missed ${t("missed")}, extra ${t("extra")}, wrong variables ${t("wrong")}; attackStop same/engine/trace ${stops.join("/")}; cancels ${all.reduce((a, [, r]) => a + r[v].cancels.length, 0)}`);
    for (const [id, r] of all) {
      const x = r[v];
      if (v !== "engine" && x.output === r.engine.output) continue;
      console.log(`${id}: missed ${x.missed}, extra ${x.extra}, wrong ${x.wrong}; attackStop ${x.stops.join("/")}; cancels ${x.cancels.join(", ") || "none"}`);
      if (id in STARTS) {
        console.log(`  events missed/extra ${JSON.stringify(x.events)}\n  wrong ${JSON.stringify(x.vars)}\n  frames whose non-footstep events differ (${x.differ.length}): ${x.differ.join(" ")}`);
        for (const s of x.starts) console.log(`  @${s.f}: trace stop ${s.trace.stop.join(",") || "-"} hit ${s.trace.hit.join(",") || "-"} | engine stop ${s.engine.stop.join(",") || "-"} hit ${s.engine.hit.join(",") || "-"} | pushed ${s.waiting.join(",") || "-"} cancelled ${s.cancelled.join(",") || "-"} | ${s.fires.join("; ")}`);
      }
    }
  }
}

if (process.argv[2] === undefined) {} else if (process.argv[2] === "run") await run(process.argv[3]!, process.argv[4]!);
else report(process.argv[3]!);
