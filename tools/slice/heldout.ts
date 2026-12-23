// The measures of engine/docs/replay-24.md. No engine change: rule alternatives are text patches
// on a temporary copy of engine/ and model/.
//
//   node tools/slice/heldout.ts score <trace id prefix> <out.json>   one trace, all three modes
//   node tools/slice/heldout.ts report fitted|<label>=<id,id,..> ... -- <dir of out.json>
//
// The output holds counts, names, frame numbers and offsets; no traced variable value.
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";

const root = new URL("../../", import.meta.url).pathname;
const data = `${homedir()}/skyrim-data-extracted`;

/** The traces every rule up to GUESS 64 has seen. */
const FITTED = [
  "02b0e384", "07910b98", "4df1f645", "82423f40", "8b84f0f0", "91a8322e", "9dfe1c91", "9e334864", "9fd281bb", "bac6f175",
  "c9b20381", "cc37eda7", "d5a5cf50", "f88384db", "fa30b3ff",
];
const COMBO_VARS = ["iRegularAttack", "bLeftHandAttack"];
const FOOT = ["FootLeft", "FootRight"];
const WALK_EVENTS = [...FOOT, "FootSprintLeft", "FootSprintRight", "IdleOffsetStop"];
const ATTACK_EVENTS = [
  "preHitFrame", "weaponSwing", "weaponLeftSwing", "HitFrame", "AttackWinStart", "AttackWinStartLeft", "AttackWinEnd",
  "AttackWinEndLeft", "attackStop", "PowerAttack_Start_end", "PowerAttackStop", "blockStop", "blockStartOut", "bashStop",
  "bashExit", "InitiateWinBegin", "InitiateWinEnd", "CastOKStart", "CastOKStop", "InterruptCast",
];
const WALK_VARS = ["SpeedSampled", "SpeedDamped"];
const ATTACK_VARS = ["IsAttacking", "IsAttackReady", "iRegularAttack", "bLeftHandAttack", "IsBlocking", "bAllowRotation", "i1HMState"];
/** Measure 6's action inputs; releases are not among them. */
const isAction = (n: string): boolean => /^(attack(Power)?Start|AttackStartH2H|bashStart|blockStart|blockStop)/.test(n);
const isAttackStart = (n: string): boolean => /^(attack(Power)?Start|AttackStartH2H)/.test(n);
const CYCLIC = ["CyclicFreeze", "CyclicCrossBlend"];
/** The trace's own event that says where an attack stands, for an input that arrives after it. */
const PHASE: Record<string, string> = {
  preHitFrame: "before swing", PowerAttack_Start_end: "before swing",
  weaponSwing: "swung, window not open", weaponLeftSwing: "swung, window not open",
  AttackWinStart: "window open", AttackWinStartLeft: "window open",
  AttackWinEnd: "window closed", AttackWinEndLeft: "window closed",
  attackStop: "no attack", PowerAttackStop: "no attack",
};

type Patch = readonly [from: string, to: string];
const HELD_HOOK = "this.releaseHeld(outEvents);\n    feedBack();\n    this.ended";
const BEFORE_INPUTS: readonly Patch[] = [
  [HELD_HOOK, "this.ended"],
  ["this.inputDt = dt;\n", "this.inputDt = dt;\n    this.releaseHeld(outEvents);\n    feedBack();\n"],
  ["++held.openSteps < 2", "++held.openSteps < 1"],
];
const TRIGGER = "if (triggered && !m.open.has(intervalKey(t.triggerInterval))) continue;";
const INITIATE = 'if (t.flags.includes("FLAG_USE_INITIATE_INTERVAL") && !m.open.has(intervalKey(t.initiateInterval))) {';
const FADES = '(is(node, "hkbEventDrivenModifier") || is(node, "hkbTimerModifier"))';
/** Each alternative to one of GUESS 53-56 and 61-64, as patches of engine/src/graph.ts. */
const VARIANTS: Record<string, readonly Patch[]> = {
  "53 no timer": [["if (before === Infinity || !o.enable) return;", "return;"]],
  "53 fires past the time": [["time >= Math.fround(o.alarmTimeSeconds)", "time > Math.fround(o.alarmTimeSeconds)"]],
  "53 float64 sum": [["Math.fround(before + Math.fround(dt))", "before + dt"]],
  "53 activating step does not count": [["this.timers.get(o) ?? 0;", "this.timers.get(o) ?? -Math.fround(dt);"]],
  "54 count and alarm kept": [["this.timers.delete(node);", ""]],
  "54 unraised count resumes": [["this.timers.delete(node);", "if (this.timers.get(node) === Infinity) this.timers.delete(node);"]],
  "55 off": [[FADES, 'is(node, "hkbEventDrivenModifier")']],
  "55 timer through any blend": [[
    `this.root.processAll && this.root.delay > 0 && ${FADES}`,
    `this.root.delay > 0 && ((this.root.processAll && is(node, "hkbEventDrivenModifier")) || is(node, "hkbTimerModifier"))`,
  ]],
  "55 input frame not taken off": [[
    "this.root.fading.set(node, { graph: this, left: this.root.delay });",
    'this.root.fading.set(node, { graph: this, left: is(node, "hkbTimerModifier") ? this.root.blending : this.root.delay });',
  ]],
  "56 reached again starts over": [[
    'is(node, "hkbTimerModifier")) this.root.fading.delete(node);',
    'is(node, "hkbTimerModifier") && this.root.fading.delete(node)) this.forget(node);',
  ]],
  "60-64 off (flags ignored)": [[TRIGGER, ""], [INITIATE, "if (false) {"]],
  "61 off": [[TRIGGER, ""]],
  "62 dropped, not held": [["m.held = { transition: t, openSteps: 0 }; // GUESS 62\n        return false;", "continue;"]],
  "62 held past the trigger interval": [['if (flag === "FLAG_USE_TRIGGER_INTERVAL" && m.held?.transition === t) m.held = undefined;', ""]],
  "63 end of the opening step": [["++held.openSteps < 2", "++held.openSteps < 1"]],
  "63 before the next step's inputs": BEFORE_INPUTS,
  "63 one step later": [["++held.openSteps < 2", "++held.openSteps < 3"]],
  "64 flag ignored": [["if (!triggered) continue; // GUESS 64", "if (!triggered) { this.fireTransition(m, t, out); return true; }"]],
  "64 held": [["if (!triggered) continue; // GUESS 64", ""]],
};

/** "bare" is replay-21.md's plain (no data file); "plain" is replay-9.md's (speed data). */
type Mode = "bare" | "plain" | "full";
interface Step { events: string[]; vars: Map<string, string> }

async function engine(dir: string): Promise<(mode: Mode, frames: any[]) => { report: any; steps: Step[] }> {
  const { Loader } = await import(`${dir}/model/src/index.ts`);
  const { Graph } = await import(`${dir}/engine/src/graph.ts`);
  const { replay } = await import(`${dir}/engine/src/replay.ts`);
  const { parseAnimationData, parseClipDurations } = await import(`${dir}/engine/src/animdata.ts`);
  const { parseSpeedData } = await import(`${dir}/engine/src/speeddata.ts`);
  const behavior = new Loader(`${data}/xml`).behavior("meshes/actors/character/behaviors/0_master.xml");
  const anim = readFileSync(`${data}/raw/meshes/animationdatasinglefile.txt`, "latin1");
  const speedTables = parseSpeedData(readFileSync(`${data}/raw/meshes/speeddatasinglefile.txt`, "latin1"), "DefaultMale.spd");
  const full = { speedTables, animTriggers: parseAnimationData(anim, "DefaultMale.txt"), animDurations: parseClipDurations(anim, "DefaultMale.txt") };
  return (mode, frames) => {
    const graph = new Graph(behavior, undefined, mode === "full" ? full : mode === "plain" ? { speedTables } : {});
    const steps: Step[] = [];
    const report = replay({
      step: (dt: number, inputs: unknown) => {
        const r = graph.step(dt, inputs);
        steps.push({ events: r.events.map((e: any) => e.name), vars: new Map(r.vars.map((v: any) => [v.name, JSON.stringify(v.value)])) });
        return r;
      },
    }, frames);
    return { report, steps };
  };
}

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
/** events: same frame / engine / trace; vars: ok / wrong. */
function totals(report: any, names: (n: string) => boolean = () => true, vars: (n: string) => boolean = () => true) {
  const e = [...report.perEvent].filter(([n]) => names(n)).map(([, c]) => c);
  const v = [...report.perVariable].filter(([n]) => vars(n)).map(([, c]) => c);
  return {
    same: sum(e.map((c) => c.bothSameFrame)), engine: sum(e.map((c) => c.enginePresent)), trace: sum(e.map((c) => c.tracePresent)),
    ok: sum(v.map((c) => c.matches)), wrong: sum(v.map((c) => c.mismatches)),
  };
}
/** Non-footstep event instances only one side has on a frame, plus wrong variables. */
const errors = (report: any): number => {
  const t = totals(report, (n) => !FOOT.includes(n));
  return t.trace - t.same + (t.engine - t.same) + t.wrong;
};
/** Whether two JSON lists are equal; null if both are empty. */
const compare = (a: string, b: string): boolean | null => (a === "[]" && b === "[]" ? null : a === b);
const outputs = (steps: Step[]): string => JSON.stringify(steps.map((s) => [[...s.events].sort(), [...s.vars].sort()]));

/** replay-10.md's pairing: each trace instance, in frame order, takes the nearest free engine
 * instance of its name within 20 frames, the earlier of two equally near. */
function pair(frames: number[], trace: string[][], steps: Step[], names: string[]) {
  const at = (events: string[][]) => events.flatMap((es, i) => es.filter((n) => names.includes(n)).map((n) => ({ f: frames[i] as number, n })));
  const free = at(steps.map((s) => s.events)).map((e) => ({ ...e, used: false }));
  const paired = at(trace).map((t) => {
    let best: (typeof free)[number] | undefined;
    for (const e of free) if (!e.used && e.n === t.n && Math.abs(e.f - t.f) <= 20 && (best === undefined || Math.abs(e.f - t.f) < Math.abs(best.f - t.f))) best = e;
    if (best) best.used = true;
    return { f: t.f, offset: best === undefined ? null : best.f - t.f };
  });
  return { paired, extra: free.filter((e) => !e.used).map((e) => e.f) };
}

async function score(id: string, out: string): Promise<void> {
  const file = readdirSync(`${data}/clean`).find((n) => n.startsWith(id));
  if (file === undefined) throw new Error(`no trace ${id}`);
  const { parseTrace, framesOf, firstGraphRecord } = await import(`${root}engine/src/replay.ts`);
  const records = parseTrace(readFileSync(`${data}/clean/${file}`, "utf8"));
  const g = firstGraphRecord(records);
  const frames = framesOf(records, g.actor, g.graphIndex);
  const numbers: number[] = frames.map((f: any) => f.f);
  const inputs = records.filter((r: any) => r.k === "in.evt" && r.a === g.actor && r.g === g.graphIndex) as any[];

  // how much of this trace's input script a fitted trace already has: same name on the same frame
  let nearest = { id: "", shared: 0 };
  for (const other of FITTED.filter((o) => !file.startsWith(o))) {
    const name = readdirSync(`${data}/clean`).find((n) => n.startsWith(other))!;
    const theirs = new Set((parseTrace(readFileSync(`${data}/clean/${name}`, "utf8")) as any[]).filter((r) => r.k === "in.evt").map((r) => `${r.f} ${r.n}`));
    const shared = inputs.filter((r) => theirs.has(`${r.f} ${r.n}`)).length;
    if (shared > nearest.shared) nearest = { id: other, shared };
  }
  const scenario = (records[0] as any).scenario?.name;

  const tmp = mkdtempSync(`${tmpdir()}/heldout-`);
  const copy = (name: string, patches: readonly Patch[]): string => {
    const dir = `${tmp}/${name}`;
    for (const p of ["engine/src", "model/src"]) cpSync(root + p, `${dir}/${p}`, { recursive: true });
    let source = readFileSync(`${dir}/engine/src/graph.ts`, "utf8");
    for (const [from, to] of patches) {
      if (source.split(from).length !== 2) throw new Error(`patch of "${name}" does not match once: ${from}`);
      source = source.replace(from, () => to);
    }
    writeFileSync(`${dir}/engine/src/graph.ts`, source);
    return dir;
  };

  const base = await engine(root.replace(/\/$/, ""));
  const variants = [];
  for (const [i, [name, patches]] of Object.entries(VARIANTS).entries()) variants.push({ name, run: await engine(copy(`v${i}`, patches)) });

  /** The frames without the `in.evt` records at the given indexes of `inputs`. */
  const without = (drop: Set<number>) => {
    const byFrame = new Map<number, string[]>();
    inputs.forEach((r, i) => {
      if (!drop.has(i)) byFrame.set(r.f, [...(byFrame.get(r.f) ?? []), r.n]);
    });
    return frames.map((f: any) => ({ ...f, inEvt: byFrame.get(f.f) ?? [] }));
  };

  const modes: Record<string, unknown> = {};
  for (const mode of ["bare", "plain", "full"] as const) {
    const { report, steps } = base(mode, frames);
    const trace: string[][] = frames.map((f: any) => f.outEvt);
    const baseOut = outputs(steps);

    // footsteps by walk
    const marks = inputs.filter((r) => r.n === "moveStart").map((r) => r.f as number);
    const walkOf = (f: number): number => marks.filter((m) => m <= f).length;
    const feet = pair(numbers, trace, steps, FOOT).paired;
    let direction: number | undefined;
    const directions = records.filter((r: any) => r.k === "in.var" && r.n === "Direction" && r.a === g.actor && r.g === g.graphIndex) as any[];
    const walks = [...new Set(feet.map((p) => walkOf(p.f)))].map((w) => {
      const own = feet.filter((p) => walkOf(p.f) === w);
      const offsets = own.flatMap((p) => (p.offset === null ? [] : [p.offset])).sort((a, b) => a - b);
      const first = own[0]!.f, last = own.at(-1)!.f;
      direction = directions.filter((r) => r.f <= first).at(-1)?.v;
      const seen = [direction, ...directions.filter((r) => r.f > first && r.f <= last).map((r) => r.v)].filter((v) => v !== undefined) as number[];
      return {
        start: w === 0 ? 0 : marks[w - 1],
        // "on": every Direction in effect over the walk's steps is within 0.004 of an eighth (where the
        // walk's direction blends have their children); "changes": one of them is more than 0.008 from
        // the first, around the circle
        direction: (seen.every((v) => Math.abs(v - Math.round(v * 8) / 8) <= 0.004) ? "on" : "between") +
          (seen.some((v) => Math.min(Math.abs(v - seen[0]!), 1 - Math.abs(v - seen[0]!)) > 0.008) ? ", changes" : ""),
        steps: own.length, paired: offsets.length,
        median: offsets.length ? offsets[Math.floor(offsets.length / 2)] : null,
        at: [0, 1, 2, 4].map((n) => own.filter((p) => p.offset !== null && Math.abs(p.offset) <= n).length),
      };
    });

    const events = Object.fromEntries([...report.perEvent].map(([n, c]: any) => [n, [c.tracePresent, c.enginePresent, c.bothSameFrame, c.firstDivergenceFrame ?? null]]));
    const vars = Object.fromEntries([...report.perVariable].map(([n, c]: any) => [n, [c.matches, c.mismatches, c.firstMismatch?.f ?? null]]));
    // SpeedDamped frames both sides write and differ on
    const damped = steps.flatMap((s, i) => {
      const a = frames[i].outVar.get("SpeedDamped"), b = s.vars.get("SpeedDamped");
      return a === undefined || b === undefined || Math.fround(a) === Math.fround(Number(b)) ? [] : [Math.abs(a - Number(b))];
    });
    const headline = {
      all: totals(report),
      foot: totals(report, (n) => FOOT.includes(n)),
      notFoot: totals(report, (n) => !FOOT.includes(n)),
      noDamped: totals(report, undefined, (n) => n !== "SpeedDamped"),
      events, vars, walks,
      // how many differ, the largest difference, how many by at most cause (g)'s 0.00005
      damped: [damped.length, Math.max(0, ...damped), damped.filter((d) => d <= 5e-5).length],
    };
    if (mode === "bare") {
      modes[mode] = headline;
      continue;
    }

    // IdleOffsetStop, and each walk's class for the timer rules
    const idle = pair(numbers, trace, steps, ["IdleOffsetStop"]);
    const time = (from: number, to: number): number => sum(frames.filter((f: any) => f.f >= from && f.f < to).map((f: any) => f.dt));
    const accepted = inputs.filter((r) => r.ok && (r.n === "moveStart" || r.n === "moveStop"));
    const idleFrames = (events: string[][], from: number, to: number): number[] =>
      events.flatMap((es, i) => (numbers[i]! >= from && numbers[i]! < to ? es.filter((n) => n === "IdleOffsetStop").map(() => numbers[i]!) : []));
    const starts = accepted.filter((r) => r.n === "moveStart");
    const timers = starts.map((s, i) => {
      const to = starts[i + 1]?.f ?? Infinity;
      const stop = accepted.find((r) => r.n === "moveStop" && r.f > s.f && r.f < to);
      const d = stop === undefined ? Infinity : time(s.f, stop.f);
      const before = accepted.filter((r) => r.n === "moveStop" && r.f <= s.f).at(-1);
      const t = idleFrames(trace, s.f, to), e = idleFrames(steps.map((x) => x.events), s.f, to);
      return {
        start: s.f,
        class: d >= 0.3999 ? "alarm while walking" : d >= 0.0999 ? "alarm in the stop blend" : "stopped before the alarm",
        restart: before !== undefined && time(before.f, s.f) < 0.2999,
        trace: t, engine: e, pass: JSON.stringify(t) === JSON.stringify(e),
      };
    });

    // action inputs: what the trace's attack stood at, and whether the engine's reaction is the same
    const traceFlat = trace.flatMap((es, i) => es.map((n) => ({ f: numbers[i]!, n })));
    const actions = inputs.flatMap((r, i) => {
      if (!isAction(r.n) && !/Release$/.test(r.n)) return [];
      const next = inputs.find((o) => isAction(o.n) && o.f > r.f);
      const to = Math.min(next?.f ?? Infinity, r.f + 121);
      const window = (events: string[][]) =>
        JSON.stringify(events.flatMap((es, j) => (numbers[j]! >= r.f && numbers[j]! < to ? es.filter((n) => ATTACK_EVENTS.includes(n)).sort().map((n) => [numbers[j]! - r.f, n]) : [])));
      const hit = (events: string[][]): number | null => {
        const j = events.findIndex((es, k) => numbers[k]! >= r.f && numbers[k]! <= r.f + 120 && es.includes("preHitFrame"));
        return j < 0 ? null : numbers[j]! - r.f;
      };
      const phase = traceFlat.filter((e) => e.f < r.f && PHASE[e.n] !== undefined).at(-1);
      const engineEvents = steps.map((x) => x.events);
      const comboWrites = (vars: Map<string, string>[]) =>
        JSON.stringify(vars.flatMap((m, j) => (numbers[j]! >= r.f && numbers[j]! < to ? COMBO_VARS.filter((n) => m.has(n)).map((n) => [numbers[j]! - r.f, n, m.get(n)]) : [])));
      const dropped = base(mode, without(new Set([i])));
      return [{
        f: r.f, n: r.n, ok: r.ok, phase: phase === undefined ? "no attack" : PHASE[phase.n],
        engineHears: outputs(dropped.steps) !== baseOut,
        errors: errors(report), errorsWithout: errors(dropped.report),
        // null: nothing to compare (not an action input, or neither side has an attack event)
        reaction: isAction(r.n) ? compare(window(trace), window(engineEvents)) : null,
        preHit: isAttackStart(r.n) ? [hit(trace), hit(engineEvents)] : null,
        // the combo variables' writes in the same window, when the input arrives inside an attack; null:
        // it does not, or neither side writes one
        combo: isAttackStart(r.n) && /window open|swung/.test(phase === undefined ? "" : PHASE[phase.n]!)
          ? compare(comboWrites(frames.map((x: any) => new Map([...(x.outVar as Map<string, unknown>)].map(([k, v]) => [k, JSON.stringify(v)])))), comboWrites(steps.map((x) => x.vars)))
          : null,
      }];
    });

    // refused inputs: each dropped alone (the two cyclic-blend names as one group each), and all
    const refusedAt = inputs.flatMap((r, i) => (r.ok ? [] : [i]));
    const groups = [
      ...refusedAt.filter((i) => !CYCLIC.includes(inputs[i].n)).map((i) => ({ n: inputs[i].n as string, f: inputs[i].f as number | null, at: [i] })),
      ...CYCLIC.map((n) => ({ n, f: null, at: refusedAt.filter((i) => inputs[i].n === n) })).filter((x) => x.at.length > 0),
      ...(refusedAt.length ? [{ n: "all refused", f: null, at: refusedAt }] : []),
    ];
    const refused = groups.map((x) => {
      const dropped = base(mode, without(new Set(x.at)));
      return { n: x.n, f: x.f, count: x.at.length, engineHears: outputs(dropped.steps) !== baseOut, errors: errors(report), errorsWithout: errors(dropped.report), with: totals(report), without: totals(dropped.report) };
    });

    const rules = variants.map(({ name, run }) => {
      const other = run(mode, frames);
      return { name, exercised: outputs(other.steps) !== baseOut, errors: errors(report), errorsOther: errors(other.report), base: totals(report), other: totals(other.report), idle: totals(other.report, (n) => n === "IdleOffsetStop") };
    });

    const walkEvent = (n: string) => WALK_EVENTS.includes(n), attackEvent = (n: string) => ATTACK_EVENTS.includes(n);
    modes[mode] = {
      ...headline,
      walking: totals(report, walkEvent, (n) => WALK_VARS.includes(n)),
      attack: totals(report, attackEvent, (n) => ATTACK_VARS.includes(n)),
      other: totals(report, (n) => !walkEvent(n) && !attackEvent(n), (n) => !WALK_VARS.includes(n) && !ATTACK_VARS.includes(n)),
      idle: { offsets: idle.paired.map((p) => p.offset), missed: idle.paired.filter((p) => p.offset === null).map((p) => p.f), extra: idle.extra },
      timers, actions, refused, rules,
    };
  }
  rmSync(tmp, { recursive: true });
  writeFileSync(out, JSON.stringify({ id: file.slice(0, 8), scenario, frames: frames.length, inputs: inputs.length, nearest, modes }));
}

function count<T>(xs: T[], key: (x: T) => string): Record<string, number> {
  const c: Record<string, number> = {};
  for (const x of xs) c[key(x)] = (c[key(x)] ?? 0) + 1;
  return c;
}

function report(groups: string[], dir: string): void {
  const show = (t: any) => `events ${t.same}/${t.engine}/${t.trace} vars ${t.ok}/${t.wrong}`;
  for (const group of groups) {
    const [label, ids] = group.split("=") as [string, string];
    const traces = ids.split(",").map((id) => JSON.parse(readFileSync(`${dir}/${id}.json`, "utf8")));
    if (label !== "fitted") for (const t of traces) console.log(`${t.id}: scenario ${t.scenario}, ${t.frames} frames, ${t.inputs} inputs, ${t.nearest.shared} on the same frame with the same name in ${t.nearest.id || "no fitted trace"}`);
    for (const mode of ["bare", "plain", "full"]) {
      const ms = traces.map((t) => ({ id: t.id as string, ...t.modes[mode] }));
      const add = (key: string) => Object.fromEntries(["same", "engine", "trace", "ok", "wrong"].map((k) => [k, sum(ms.map((m) => m[key][k]))]));
      console.log(`\n== ${label}, ${mode} (${traces.length} traces)`);
      for (const key of ["all", "foot", "notFoot", "noDamped", "walking", "attack", "other"]) if (ms[0]![key]) console.log(`${key}: ${show(add(key))}`);
      const walks = ms.flatMap((m) => m.walks as any[]);
      const medians = walks.filter((w) => w.median !== null);
      const within = (i: number) => sum(walks.map((w) => w.at[i]));
      console.log(`steps paired ${sum(walks.map((w) => w.paired))}/${sum(walks.map((w) => w.steps))}; on frame/within 1/2/4 ${[0, 1, 2, 3].map(within).join("/")}`);
      console.log(`walks with a median ${medians.length}/${walks.length}; median 0/within 1/2/4 ${[0, 1, 2, 4].map((n) => medians.filter((w) => Math.abs(w.median) <= n).length).join("/")}`);
      for (const kind of ["on", "between"]) {
        const own = walks.filter((w) => w.direction.startsWith(kind));
        console.log(`  ${kind}: walks ${own.length}, steps ${sum(own.map((w) => w.steps))}, within 4 ${sum(own.map((w) => w.at[3]))}`);
      }
      console.log(`SpeedDamped frames both write and differ ${sum(ms.map((m) => m.damped[0]))}, by at most 0.00005 ${sum(ms.map((m) => m.damped[2]))}, largest difference ${Math.max(...ms.map((m) => m.damped[1])).toFixed(6)}`);
      for (const m of ms) {
        for (const w of m.walks as any[]) console.log(`walk ${m.id} @${w.start} ${w.direction}: median ${w.median}, within 4 ${w.at[3]}/${w.steps}`);
        const differ = Object.entries(m.events as Record<string, number[]>).filter(([, c]) => c[0] !== c[2] || c[1] !== c[2]);
        console.log(`names that differ ${m.id} (trace/engine/same @first): ${differ.map(([n, c]) => `${n} ${c[0]}/${c[1]}/${c[2]} @${c[3]}`).join(", ")}`);
        console.log(`first wrong ${m.id}: ${Object.entries(m.vars as Record<string, number[]>).filter(([, v]) => v[1]! > 0).map(([n, v]) => `${n} ${v[0]}/${v[1]} @${v[2]}`).join(", ")}`);
      }
      const wrong: Record<string, number[]> = {};
      for (const m of ms) for (const [n, [ok, bad]] of Object.entries(m.vars as Record<string, number[]>)) {
        const w = (wrong[n] ??= [0, 0]);
        w[0]! += ok!; w[1]! += bad!;
      }
      console.log(`wrong variables (ok/wrong): ${Object.entries(wrong).filter(([, w]) => w[1]! > 0).map(([n, w]) => `${n} ${w[0]}/${w[1]}`).join(", ")}`);
      if (mode === "bare") continue;
      const offsets = ms.flatMap((m) => m.idle.offsets as (number | null)[]);
      console.log(`IdleOffsetStop offsets ${JSON.stringify(count(offsets, String))}, engine extra ${sum(ms.map((m) => m.idle.extra.length))}`);
      const timers = ms.flatMap((m) => m.timers as any[]);
      for (const cls of ["alarm while walking", "alarm in the stop blend", "stopped before the alarm", "restart"]) {
        const own = timers.filter((t) => (cls === "restart" ? t.restart : t.class === cls));
        const seen = own.filter((t) => t.trace.length + t.engine.length > 0);
        console.log(`  ${cls}: ${own.length === 0 ? "not exercised" : `${own.filter((t) => t.pass).length}/${own.length} walks pass; with the event on either side ${seen.filter((t) => t.pass).length}/${seen.length}`}`);
      }
      for (const n of ["BowRelease", "BowReleaseFast", "blockStopInstant", "GetUpStart"]) {
        const c = [0, 1, 2].map((i) => sum(ms.map((m) => (m.events[n]?.[i] as number) ?? 0)));
        console.log(`other timers' ${n}: ${c[0]! + c[1]! === 0 ? "not exercised" : `trace/engine/same ${c.join("/")}`}`);
      }
      const actions = ms.flatMap((m) => m.actions as any[]);
      const acted = actions.filter((a) => isAction(a.n) && a.ok);
      const scored = acted.filter((a) => a.reaction !== null);
      console.log(`accepted action inputs reproduced ${scored.filter((a) => a.reaction).length}/${scored.length}; nothing to compare ${acted.length - scored.length}`);
      for (const phase of new Set(Object.values(PHASE))) {
        const own = acted.filter((a) => isAttackStart(a.n) && a.phase === phase);
        const compared = own.filter((a) => a.reaction !== null), same = (a: any) => a.preHit[0] === a.preHit[1];
        console.log(`  attack start, ${phase}: ${own.length === 0 ? "not exercised" : `${compared.filter((a) => a.reaction).length}/${compared.length} reproduced; preHit same ${own.filter(same).length}/${own.length}`}`);
        // the early input passes if both hold
        if (phase === "swung, window not open" && own.length > 0) console.log(`  early input passes: ${compared.filter((a) => a.reaction && same(a)).length}/${compared.length}`);
      }
      const combos = actions.filter((a) => a.ok && a.combo !== null);
      console.log(`combo assignments on the trace's frames: ${combos.length === 0 ? "not exercised" : `${combos.filter((a) => a.combo).length}/${combos.length}`}`);
      console.log(`accepted action inputs the engine ignores: ${JSON.stringify(count(actions.filter((a) => a.ok && !a.engineHears), (a) => a.n))}`);
      const refused = ms.flatMap((m) => m.refused as any[]).filter((r) => r.n !== "all refused");
      const verdict = (r: any) => (!r.engineHears ? "engine unaffected, pass" : r.errorsWithout < r.errors ? "engine takes it, fail" : r.errorsWithout > r.errors ? "needed by the engine" : "engine takes it, no error either way");
      console.log(`refused inputs ${sum(refused.map((r) => r.count))} in ${refused.length} groups: ${JSON.stringify(count(refused, verdict))}`);
      for (const r of refused.filter((r) => r.engineHears)) console.log(`  ${r.n}${r.f === null ? ` x${r.count}` : ` @${r.f}`}: ${verdict(r)} (errors ${r.errors} -> ${r.errorsWithout})`);
      const all = ms.flatMap((m) => m.refused as any[]).filter((r) => r.n === "all refused");
      console.log(`with every refused input left out, ${all.length} traces: ${show(Object.fromEntries(["same", "engine", "trace", "ok", "wrong"].map((k) => [k, sum(all.map((r) => r.with[k]))])))} -> ${show(Object.fromEntries(["same", "engine", "trace", "ok", "wrong"].map((k) => [k, sum(all.map((r) => r.without[k]))])))}`);
      const verdicts = new Map<string, string[]>();
      for (const name of Object.keys(VARIANTS)) {
        const own = ms.map((m) => ({ id: m.id, ...(m.rules as any[]).find((r) => r.name === name) }));
        const on = own.filter((r) => r.exercised);
        const better = on.filter((r) => r.errorsOther > r.errors).length, worse = on.filter((r) => r.errorsOther < r.errors).length;
        const verdict = better && worse ? "MIXED" : better ? "PASS" : worse ? "FAIL" : "TIE";
        const guess = name.split(" ")[0]!;
        verdicts.set(guess, [...(verdicts.get(guess) ?? []), on.length === 0 ? "not exercised" : verdict]);
        console.log(`rule [${name}]: ${on.length === 0 ? "not exercised" : `${verdict}; exercised on ${on.length}, errors ${sum(on.map((r) => r.errors))} -> ${sum(on.map((r) => r.errorsOther))}; traces better/worse/tie ${better}/${worse}/${on.length - better - worse}`}`);
      }
      for (const [guess, v] of verdicts) {
        const overall = v.includes("FAIL") ? "an alternative is better" : v.includes("MIXED") ? "mixed" : v.includes("PASS") ? "better than its alternatives" : v.includes("TIE") ? "tie" : "not exercised";
        console.log(`GUESS ${guess}, against its alternatives: ${overall}`);
      }
      for (const m of ms) {
        for (const a of m.actions as any[]) if (/swung|window/.test(a.phase) || (a.ok && (a.reaction === false || !a.engineHears || (a.preHit && a.preHit[0] !== a.preHit[1])))) console.log(`input ${m.id} @${a.f} ${a.n}${a.ok ? "" : " [refused]"} (${a.phase}): engine hears ${a.engineHears}, reproduced ${a.reaction}, preHit trace/engine ${JSON.stringify(a.preHit)}`);
        for (const t of m.timers as any[]) if (!t.pass) console.log(`timer ${m.id} @${t.start} ${t.class}: trace ${JSON.stringify(t.trace)} engine ${JSON.stringify(t.engine)}`);
      }
      for (const m of ms) console.log(`trace ${m.id}: all ${show(m.all)}; foot ${m.foot.same}/${m.foot.engine}/${m.foot.trace}; walking ${show(m.walking)}; attack ${show(m.attack)}; other ${show(m.other)}`);
    }
  }
}

const [command, ...rest] = process.argv.slice(2);
if (command === "report" && rest[0] === "fitted") rest[0] = `fitted=${FITTED.join(",")}`;
if (command === "score") await score(rest[0]!, rest[1]!);
else if (command === "report") report(rest.slice(0, rest.indexOf("--")), rest.at(-1)!);
else throw new Error("usage: heldout.ts score <id> <out.json> | report <label>=<ids> ... -- <dir>");
