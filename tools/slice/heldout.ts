// The measures of engine/docs/replay-38.md (from replay-24.md and replay-27.md). No engine change: rule
// alternatives are text patches on a temporary copy of engine/ and model/. HELDOUT_TRACES names another
// folder for the scored traces (the tests' made-up ones).
//
//   node tools/slice/heldout.ts list <id,id,..>                     the files' full names, none opened
//   node tools/slice/heldout.ts score <trace id prefix> <out.json>   one trace, all three modes
//   node tools/slice/heldout.ts report fitted|<label>=<id,id,..> ... -- <dir of out.json>
//
// The output holds counts, names, frame numbers and offsets; no traced variable value. A failure's
// message can quote one: keep stderr out of the repository (heldout4-run.sh does).
import { appendFileSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir, tmpdir } from "node:os";

const root = new URL("../../", import.meta.url).pathname;
const data = `${homedir()}/skyrim-data-extracted`;
const traceDir = process.env["HELDOUT_TRACES"] ?? `${data}/clean`;

/** The traces every rule up to GUESS 74 has seen. */
export const FITTED = [
  "02b0e384", "07910b98", "4df1f645", "82423f40", "8b84f0f0", "91a8322e", "9dfe1c91", "9e334864", "9fd281bb", "bac6f175",
  "c9b20381", "cc37eda7", "d5a5cf50", "f88384db", "fa30b3ff", "7313f2cc", "58f6fdb4", "d4028199", "42e6dc52",
  "44ae2707", "9c127790", "62086fda", "c235c28d", "87c29735", "c314eabc",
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
const OTHER_TIMERS = ["BowRelease", "BowReleaseFast", "blockStopInstant", "GetUpStart"];
/** The behaviours replay-24.md did not reach: the inputs that start one and, for a state, stop it. */
const FAMILIES: Record<string, { readonly start: RegExp; readonly stop?: RegExp }> = {
  block: { start: /^blockStart/i, stop: /^blockStop/i },
  bash: { start: /bash/i },
  sprint: { start: /^sprintStart/i, stop: /^sprintStop/i },
  sneak: { start: /^sneakStart/i, stop: /^sneakStop/i },
  jump: { start: /jump|fall|land/i },
};
/** The trace's own event that says where an attack stands, for an input that arrives after it. */
const PHASE: Record<string, string> = {
  preHitFrame: "before swing", PowerAttack_Start_end: "before swing",
  weaponSwing: "swung, window not open", weaponLeftSwing: "swung, window not open",
  AttackWinStart: "window open", AttackWinStartLeft: "window open",
  AttackWinEnd: "window closed", AttackWinEndLeft: "window closed",
  attackStop: "no attack", PowerAttackStop: "no attack",
};

/** Measure 12's episodes, from the inputs alone: the frames each covers and whether the input that
 * started it was accepted. */
export function episodeSpans(inputs: readonly { readonly f: number; readonly n: string; readonly ok: boolean }[], last: number) {
  return Object.entries(FAMILIES).flatMap(([family, { start, stop }]) => {
    const out: { family: string; f: number; to: number; ok: boolean }[] = [];
    let until = -1;
    for (const r of inputs) {
      if (!start.test(r.n) || r.f <= until) continue;
      if (stop) {
        const endOf = (f: number) => (inputs.find((o) => o.f > f && stop.test(o.n))?.f ?? Infinity) + 120;
        until = endOf(r.f);
        for (const o of inputs) if (o.f > r.f && o.f <= until && start.test(o.n)) until = Math.max(until, endOf(o.f));
      } else {
        until = r.f + 120;
        for (const o of inputs) if (o.f > r.f && o.f <= until && start.test(o.n)) until = o.f + 120;
      }
      until = Math.min(until, last);
      out.push({ family, f: r.f, to: until, ok: r.ok });
    }
    return out;
  });
}

/** A text replacement, in engine/src/graph.ts unless another file of engine/src is named. */
type Patch = readonly [from: string, to: string, file?: string];
const HOLD = "if (this.root.leaving.some((l) => l.graph.assignments(l.node, l.sent).some(([held]) => held === name))) return;";
const PUSH = "if (this.root.delay > 0 && sent !== undefined) this.root.leaving.push({ graph: this, node, sent, left: this.root.delay, made: false });";
const EXPIRE = "this.leaving = this.leaving.filter((l) => l.left > 0);\n    for (const l of this.leaving) l.left = remaining(l.left, dt);";
const FORGET_HELD = 'if (flag === "FLAG_USE_TRIGGER_INTERVAL" && m.held?.transition === t) m.held = undefined;';
const RECHECK = "if (!graph.conditionHolds(held.transition)) continue;";
const LONE = "if (!triggered) continue; // GUESS 64";
const HELD_LINE = "m.held = { transition: t, openSteps: 0 }; // GUESS 62";
// GUESS 66-72 and 74, the lines the alternatives and the case counts hang on
const SELF_FLAG = '"FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE"';
const REWIND = "this.rewind(from.generator);";
const TURN = "if (mixed !== undefined && (o.flags & 32) !== 0 && t.looping) {";
const MIX = "mixed = mixed === undefined ? t : mixTimelines(mixed, t, share / total);\n    }\n    return mixed;";
const ONCE = "if (!o.enable || this.modifiedOnce.has(o)) return;";
const LATE = "if (this.inputDt > 0) this.deliverRaised(name, outEvents);\n        else this.deliver(name, outEvents);";
const SELF = "t.toStateId === m.currentStateId && !m.currentState?.transitions?.transitions.includes(t) &&";
const SELF_END = `!t.flags.includes(${SELF_FLAG})\n      ) continue;`;
const NESTED = "if (nested !== undefined && nested !== t.fromNestedStateId) continue;";
const REPEAT = 'else if (e.payload === "" || !first || !notified) continue;';
/** Without GUESS 71, GUESS 66's restart needs its own flag test again. */
const RESTART_FLAG: Patch = [
  '(mode === "SELF_TRANSITION_MODE_BLEND" || mode === "SELF_TRANSITION_MODE_RESET")\n',
  `(mode === "SELF_TRANSITION_MODE_BLEND" || mode === "SELF_TRANSITION_MODE_RESET") &&\n      (from.transitions?.transitions.includes(t) || t.flags.includes(${SELF_FLAG}))\n`,
];
const met = (guess: number): string => `(globalThis as any).probe("case ${guess}", {});`;
/** GUESS 65 and its alternatives' variables. */
const HELD_VARS = [...COMBO_VARS, "bAttached"];
/** Logging only, on its own copy: where a hold, a held input or a passed-over transition happens.
 * The copy's output is checked against the engine's. */
export const PROBE: readonly Patch[] = [
  [PUSH, "if (this.root.delay > 0 && sent !== undefined) { const record = { graph: this, node, sent, left: this.root.delay, made: false }; this.root.leaving.push(record); const names = this.assignments(node, sent).map(([n]) => n); if (names.length) (globalThis as any).probe(\"hold\", { key: record, names }); }"],
  [EXPIRE, 'for (const l of this.leaving) if (!(l.left > 0)) (globalThis as any).probe("free", { key: l });\n    ' + EXPIRE],
  ['this.root.processAll = effect?.eventMode === "EVENT_MODE_PROCESS_ALL";', 'this.root.processAll = effect?.eventMode === "EVENT_MODE_PROCESS_ALL";\n    (globalThis as any).probe("fire", { machine: m.machine.name, from: from?.name, to: to?.name, duration: this.root.blending });'],
  // before the transition clears it; a machine dropped because its parent changed state is not seen
  ["m.open.clear();", 'if (m.held) (globalThis as any).probe("held input lost as its state is left", {});\n    m.open.clear();'],
  [FORGET_HELD, 'if (flag === "FLAG_USE_TRIGGER_INTERVAL" && m.held?.transition === t) { m.held = undefined; (globalThis as any).probe("held input forgotten as its interval closes (62)", {}); }'],
  [RECHECK, 'if (!graph.conditionHolds(held.transition)) { (globalThis as any).probe("held input discarded, condition false (63)", {}); continue; }'],
  [LONE, 'if (!triggered) { (globalThis as any).probe("lone initiate flag passed over (64)", {}); continue; } // GUESS 64'],
  [HELD_LINE, HELD_LINE + '\n        (globalThis as any).probe("input held (62)", {});'],
  // how often the engine meets each newer rule's case, whether or not an output shows it
  [REWIND, `${met(66)}\n      ${REWIND}`],
  [ONCE, `${ONCE}\n      ${met(69)}`],
  ["this.late.set(node, state);", `{ this.late.set(node, state); ${met(70)} }`],
  [SELF_END, `!t.flags.includes(${SELF_FLAG})\n      ) { ${met(71)} if (!(globalThis as any).atInput) (globalThis as any).probe("case 71 raised", {}); continue; }`],
  // a recorded input's own delivery, against that of an event the graph raises
  ["      this.deliver(name, outEvents);\n      feedBack();\n", "      (globalThis as any).atInput = true;\n      this.deliver(name, outEvents);\n      (globalThis as any).atInput = false;\n      feedBack();\n"],
  [NESTED, `if (nested !== undefined && nested !== t.fromNestedStateId) { ${met(72)} continue; }`],
  ["else repeats.add(e);", `else { repeats.add(e); ${met(74)} }`],
  // a payload repeat the engine merges: the case of "74 every payload repeat"
  [REPEAT, `else if (e.payload === "" || !first || !notified) { if (e.payload !== "" && first !== undefined) (globalThis as any).probe("case 74 merged", {}); continue; }`],
];
const HELD_HOOK = "this.releaseHeld(outEvents);\n    feedBack();\n    this.ended";
const BEFORE_INPUTS: readonly Patch[] = [
  [HELD_HOOK, "this.ended"],
  ["this.late.clear();\n    this.inputDt = dt;\n", "this.late.clear();\n    this.inputDt = dt;\n    this.releaseHeld(outEvents);\n    feedBack();\n"],
  ["++held.openSteps < 2", "++held.openSteps < 1"],
];
const TRIGGER = "if (triggered && !m.open.has(intervalKey(t.triggerInterval))) continue;";
const INITIATE = 'if (t.flags.includes("FLAG_USE_INITIATE_INTERVAL") && !m.open.has(intervalKey(t.initiateInterval))) {';
const FADES = '(is(node, "hkbEventDrivenModifier") || is(node, "hkbTimerModifier"))';
/** Each alternative to one of GUESS 53-56, 61-64 and 65-74, as patches of engine/src. */
export const VARIANTS: Record<string, readonly Patch[]> = {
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
  "63 condition not read again": [[RECHECK, ""]],
  // the engine before GUESS 65: the entered state's value is written on entry and stands
  "65 old GUESS 50 order": [[HOLD, ""]],
  // replay-26.md's rule B: what is on makes the dropped modifier's assignments again after the blend
  "65 assigned again after the blend": [
    [HOLD, "if (this.root.leaving.some((l) => l.graph.assignments(l.node, l.sent).some(([held]) => held === name))) { state.sent.add(entry); return; }"],
    [EXPIRE, `const over = this.leaving.filter((l) => !(l.left > 0));
    ${EXPIRE}
    for (const l of over) for (const [name] of l.graph.assignments(l.node, l.sent)) for (const { graph, node } of this.active.modifiers) {
      for (const [n, value] of graph.assignments(node, graph.conditions.get(node)?.sent ?? new Set())) if (n === name) graph.assign(n, value, outVars);
    }`],
  ],
  "65 on the step the blend ends": [[EXPIRE, "for (const l of this.leaving) l.left = remaining(l.left, dt);\n    this.leaving = this.leaving.filter((l) => l.left > 0);"]],
  "65 every assignment waits": [[HOLD, "if (this.root.leaving.length > 0) return;"]],
  "66 off": [[REWIND, ""]],
  "67 off": [[TURN, "if (false) {"]],
  // replay-15.md's `wrap`: places from the child at 0 or 1 on the axis, else the lower one
  "67 wrap": [[TURN, "if (false) {"], [MIX,
    "mixed = mixed === undefined ? t : (o.flags & 32) === 0 ? mixTimelines(mixed, t, share / total)\n" +
    "        : { ...mixTimelines(mixed, t, share / total), events: mixTimelines(mixed, t, child.weight === 0 || child.weight === 1 ? 1 : 0).events };\n    }\n    return mixed;"]],
  "68 off": [["return Number(frame.toPrecision(6)) === printed ? Math.fround(frame) : printed;", "return printed;", "animdata.ts"]],
  "69 off": [[ONCE, "return;"]],
  "70 off": [[LATE, "this.deliver(name, outEvents);"]],
  "71 off": [[SELF, `false && ${SELF}`], RESTART_FLAG],
  "71 recorded inputs only": [
    ["  private inputDt = 0;\n", "  private inputDt = 0;\n  private atInput = false;\n"],
    ["      this.deliver(name, outEvents);\n      feedBack();\n", "      this.atInput = true;\n      this.deliver(name, outEvents);\n      this.atInput = false;\n      feedBack();\n"],
    [SELF, `this.root.atInput && ${SELF}`], RESTART_FLAG,
  ],
  "72 off": [[NESTED, ""]],
  "74 off": [[REPEAT, "else if (first !== undefined) continue;"]],
  "74 every payload repeat": [[REPEAT, 'else if (e.payload === "") continue;']],
  "65 a cut of no length ends the hold": [
    [PUSH, "if (this.root.delay > 0 && sent !== undefined) this.root.leaving.push({ graph: this, node, sent, left: this.root.delay, made: false, by: (this.root as any).firing });"],
    ['this.root.processAll = effect?.eventMode === "EVENT_MODE_PROCESS_ALL";', 'this.root.processAll = effect?.eventMode === "EVENT_MODE_PROCESS_ALL";\n    (this.root as any).firing = m.machine;\n    if (this.root.blending === 0) this.root.leaving = this.root.leaving.filter((l) => (l as any).by !== m.machine);'],
  ],
};

/** Applies patches to the copy of engine/src under `dir`; each must match exactly once. */
export function applyPatches(dir: string, name: string, patches: readonly Patch[]): void {
  for (const [from, to, file = "graph.ts"] of patches) {
    const path = `${dir}/engine/src/${file}`;
    const source = readFileSync(path, "utf8");
    if (source.split(from).length !== 2) throw new Error(`patch of "${name}" does not match once: ${from}`);
    writeFileSync(path, source.replace(from, () => to));
  }
}

/** "bare" is replay-21.md's plain (no data file); "plain" is replay-9.md's (speed data). */
type Mode = "bare" | "plain" | "full";
export interface Step { events: string[]; vars: Map<string, string> }

export async function engine(dir: string): Promise<(mode: Mode, frames: any[]) => { report: any; steps: Step[] }> {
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
        (globalThis as any).probeStep = steps.length;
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

/** Measure 14's walks, from the inputs and the trace alone: replay-25.md's bar clauses 1-3, with
 * sneaking and swimming a part of the cell instead of a reason to leave a walk out. */
export function walksOf(
  inputs: readonly { readonly f: number; readonly n: string; readonly ok: boolean }[],
  frames: readonly { readonly f: number; readonly dt: number; readonly outEvt: readonly string[] }[],
  directions: readonly { readonly f: number; readonly v: number }[],
) {
  const last = frames.at(-1)!.f;
  const direction = (f: number): number | undefined => directions.filter((r) => r.f <= f).at(-1)?.v;
  const time = (from: number, to: number): number => frames.reduce((s, x) => (x.f >= from && x.f < to ? s + x.dt : s), 0);
  const steps = frames.flatMap((x) => x.outEvt.filter((n) => FOOT.includes(n)).map((n) => ({ f: x.f, n })));
  const starts = [...new Set(inputs.filter((r) => r.n === "moveStart").map((r) => r.f))];
  const equips = inputs.filter((r) => /^(weapequip|unequip)$/i.test(r.n));
  // sneaking and swimming, from accepted inputs: where the first one is a stop, the recording began in it
  const inStance = (what: string, f: number): boolean => {
    const marks = inputs.filter((r) => r.ok && new RegExp(`^${what}(start|stop)`, "i").test(r.n));
    const before = marks.filter((r) => r.f < f).at(-1);
    return before !== undefined ? /start/i.test(before.n) : /stop/i.test(marks[0]?.n ?? "");
  };
  return starts.map((start, i) => {
    const next = starts[i + 1];
    const stop = inputs.find((r) => r.n === "moveStop" && r.f > start && (next === undefined || r.f < next))?.f;
    const end = Math.min(stop === undefined ? Infinity : stop + 2, next === undefined ? Infinity : next - 1, last);
    const own = steps.filter((s) => s.f >= start && s.f <= end);
    const value = direction(own[0]?.f ?? start);
    const eighth = value === undefined ? undefined : value * 8;
    const between = eighth !== undefined && Math.abs(eighth - Math.round(eighth)) >= 0.01;
    // which child a one-child walk is on would give its traced Direction away (I152)
    const sector = eighth === undefined ? "unknown" : between ? `between ${Math.floor(eighth) % 8}-${(Math.floor(eighth) + 1) % 8}` : "on a child";
    const left: string[] = [];
    const inside = inputs.filter((r) => r.f >= start && r.f <= end && /attack|bash|block|sprint|jump|fall|land|stagger|weapequip|unequip|(sneak|swim)(start|stop)/i.test(r.n));
    if (inside.length) left.push(`in window: ${[...new Set(inside.map((r) => r.n))].join(" ")}`);
    // bar clause 3: the last block or sprint start, refused or not, with no stop after it
    for (const what of ["block", "sprint"]) {
      const before = inputs.filter((r) => r.f < start && new RegExp(`^${what}(start|stop)`, "i").test(r.n)).at(-1);
      if (/start/i.test(before?.n ?? "")) left.push(`starts in ${what}`);
    }
    for (const [pattern, within] of [[/attack|bash/i, 2], [/weapequip|unequip/i, 2.5]] as const) {
      const before = inputs.filter((r) => r.f < start && pattern.test(r.n)).at(-1);
      if (before && time(before.f, start) <= within + 1e-4) left.push(`too soon after ${before.n}`);
    }
    const turns = (x: number) => Math.min(Math.abs(x - value!), 1 - Math.abs(x - value!)) > 0.01;
    if (value !== undefined && frames.some((x) => x.f >= start && x.f < (stop ?? end + 1) && direction(x.f) !== undefined && turns(direction(x.f)!))) left.push("turns");
    const dts = frames.filter((x) => x.f >= start && x.f <= end).map((x) => x.dt).sort((a, b) => a - b);
    const dt = dts[Math.floor(dts.length / 2)]!;
    const fps = Math.abs(dt - 1 / 30) < Math.abs(dt - 1 / 60) ? 30 : 60;
    const equip = equips.filter((r) => r.f < start).at(-1);
    const weapon = equips.length === 0 ? "weapon unknown"
      : (equip !== undefined ? /^weapequip$/i.test(equip.n) : /^unequip$/i.test(equips[0]!.n)) ? "drawn" : "not drawn";
    const stance = inStance("swim", start) ? "swim" : inStance("sneak", start) ? "sneak" : "walk";
    return { start, end, steps: own, between, fps, left, stance, cell: `${stance}, ${weapon}, ${sector}, ${fps} fps` };
  });
}

/** The bar's clauses 4-7 for one trace's walks under each engine (`engine` is the one tested; the
 * baseline is its one-child walks'). */
export function walkRows(numbers: number[], trace: string[][], walks: ReturnType<typeof walksOf>, engines: Record<string, Step[]>) {
  const middle = (xs: number[]): number | undefined => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const pairs = Object.fromEntries(Object.entries(engines).map(([name, steps]) => [name, FOOT.map((n) => {
    const p = pair(numbers, trace, steps, [n]);
    return { offset: new Map(p.paired.map((x) => [x.f, x.offset])), extra: p.extra };
  })]));
  const offsets = (w: (typeof walks)[number], name: string, foot: number): number[] =>
    w.steps.filter((s) => s.n === FOOT[foot]).flatMap((s) => pairs[name]![foot]!.offset.get(s.f) ?? []);
  const baselineOf = (stance: string, fps: number): number | null => {
    const all = walks.filter((w) => w.stance === stance && w.fps === fps && !w.between && w.left.length === 0).flatMap((w) => [0, 1].flatMap((i) => offsets(w, "engine", i)));
    return all.length >= 8 ? middle(all)! : null;
  };
  return walks.map((w) => {
    const base = baselineOf(w.stance, w.fps);
    const by = Object.fromEntries(Object.keys(engines).map((name) => {
      const feet = [0, 1].map((i) => {
        const own = w.steps.filter((s) => s.n === FOOT[i]);
        const o = offsets(w, name, i);
        return { median: middle(o) ?? null, unpaired: own.length - o.length, extra: pairs[name]![i]!.extra.filter((f) => f >= w.start && f <= w.end).length, within4: o.filter((x) => Math.abs(x) <= 4).length };
      });
      const pass = base !== null && feet.every((f) => f.unpaired <= 1 && f.extra <= 1 && f.median !== null && Math.abs(f.median - base) <= 1);
      return [name, { pass, medians: feet.map((f) => f.median), unpaired: feet.map((f) => f.unpaired), extra: feet.map((f) => f.extra), within4: feet[0]!.within4 + feet[1]!.within4, key: JSON.stringify([0, 1].map((i) => [
        w.steps.filter((s) => s.n === FOOT[i]).map((s) => pairs[name]![i]!.offset.get(s.f) ?? null),
        pairs[name]![i]!.extra.filter((f) => f >= w.start && f <= w.end),
      ])) }];
    }));
    const differs = Object.fromEntries(Object.keys(engines).filter((n) => n !== "engine").map((n) => [n, by[n]!.key !== by["engine"]!.key]));
    for (const b of Object.values(by)) delete (b as { key?: string }).key;
    return { start: w.start, end: w.end, cell: w.cell, between: w.between, steps: w.steps.length, left: w.left, base, by, differs };
  });
}

export interface WalkRow {
  readonly cell: string;
  readonly by: Record<string, { readonly pass: boolean }>;
  readonly differs: Record<string, boolean>;
}
/** Walks the engine passes and `alt` fails, and the reverse, over those the two time differently. */
function wonLost(rows: readonly WalkRow[], alt: string) {
  const own = rows.filter((r) => r.differs[alt]);
  return { n: own.length, won: own.filter((r) => r.by["engine"]!.pass && !r.by[alt]!.pass).length, lost: own.filter((r) => !r.by["engine"]!.pass && r.by[alt]!.pass).length };
}
export function cellVerdict(rows: readonly WalkRow[], alt: string): string {
  const { n, won, lost } = wonLost(rows, alt);
  return n === 0 ? "not exercised" : won && lost ? "MIXED" : lost ? "FAIL" : won ? "PASS" : "TIE";
}
const sectorOf = (cell: string): string => cell.split(", ")[2]!;
const besideForward = (cell: string): boolean => sectorOf(cell) === "between 7-0" || sectorOf(cell) === "between 0-1";
/** What the pooled held-out walks mean for GUESS 67 (replay-38.md "When GUESS 67 is limited or
 * withdrawn"). A walk is decided where one of the two engines passes it and the other does not. */
export function decide67(rows: readonly WalkRow[]): string[] {
  let rest = [...rows];
  const excluded: string[] = [];
  const fails = (x: { won: number; lost: number }): boolean => x.lost >= 2 && x.lost > x.won;
  const exclude = (label: string, member: (cell: string) => boolean): void => {
    const x = wonLost(rest.filter((r) => member(r.cell)), "off");
    if (!fails(x)) return;
    excluded.push(`${label} (${x.won} won, ${x.lost} lost)`);
    rest = rest.filter((r) => !member(r.cell));
  };
  for (const cell of new Set(rows.map((r) => r.cell))) exclude(`cell [${cell}]`, (c) => c === cell);
  for (const sector of new Set(rows.map((r) => sectorOf(r.cell)))) exclude(`direction ${sector}`, (c) => sectorOf(c) === sector);
  exclude("every direction not beside forward", (c) => !besideForward(c));
  const x = wonLost(rest, "off");
  // something excluded and no won walk left is a failure, however few walks show it
  const verdict = (excluded.length > 0 && x.won === 0) || fails(x) ? "WITHDRAW" : x.won + x.lost < 4 || x.won <= x.lost ? "not decided" : "stands";
  const out = [`GUESS 67: ${verdict}${excluded.length ? `, limited: without ${excluded.join("; ")}` : ""}; on what is left ${x.won} walks won, ${x.lost} lost`];
  // reported, never a reason to limit
  const groups = new Map<string, WalkRow[]>();
  for (const r of rows) {
    const [stance, weapon, , fps] = r.cell.split(", ") as [string, string, string, string];
    for (const g of [stance, weapon, fps]) groups.set(g, [...(groups.get(g) ?? []), r]);
  }
  for (const [g, own] of groups) out.push(`GUESS 67 in ${g}: ${wonLost(own, "off").won} won, ${wonLost(own, "off").lost} lost (reported only)`);
  const unshown = [...new Set(rows.map((r) => r.cell))].filter((cell) => {
    const changed = rows.filter((r) => r.cell === cell && r.differs["off"]);
    return changed.length > 0 && 2 * changed.filter((r) => r.by["engine"]!.pass).length < changed.length;
  });
  out.push(`GUESS 67: not confirmed where the engine passes under half of the walks it times differently: ${unshown.join("; ") || "nowhere"}`);
  // `wonLost` counts for the engine: wrap's wins are the engine's losses
  const w = wonLost(rows, "wrap");
  if (w.won + w.lost >= 4 && w.lost > w.won) out.push(`GUESS 67: wrap does better (wins ${w.lost} walks, loses ${w.won}): align should give way to it`);
  return out;
}

async function score(id: string, out: string): Promise<void> {
  const file = readdirSync(traceDir).find((n) => n.startsWith(id));
  if (file === undefined) throw new Error(`no trace ${id}`);
  console.log(`scoring file: ${file}`);
  const { parseTrace, framesOf, firstGraphRecord } = await import(`${root}engine/src/replay.ts`);
  const records = parseTrace(readFileSync(`${traceDir}/${file}`, "utf8"));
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
    applyPatches(dir, name, patches);
    return dir;
  };

  const base = await engine(root.replace(/\/$/, ""));
  const probe = await engine(copy("probe", PROBE));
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

  // Measures 6 and 8 replay once per input. Each such result is kept in <out>.cache as it is made, so a
  // turn that is cut off goes on from there. A line cut off half written is made again.
  const cache = new Map<string, { o: string; e: number; t: ReturnType<typeof totals> }>();
  if (existsSync(`${out}.cache`)) {
    for (const line of readFileSync(`${out}.cache`, "utf8").split("\n")) {
      try {
        const { key, ...value } = JSON.parse(line);
        cache.set(key, value);
      } catch { /* the cut-off line, or the empty last one */ }
    }
    appendFileSync(`${out}.cache`, "\n");
  }
  const hash = (text: string): string => createHash("sha256").update(text).digest("hex");
  /** The unchanged engine without the inputs at `drop`: its output's hash, errors and totals. */
  const ablate = (mode: Mode, drop: Set<number>) => {
    const key = `${mode} ${[...drop].sort((a, b) => a - b).join(",")}`;
    let value = cache.get(key);
    if (value === undefined) {
      const { report, steps } = base(mode, without(drop));
      value = { o: hash(outputs(steps)), e: errors(report), t: totals(report) };
      cache.set(key, value);
      appendFileSync(`${out}.cache`, `${JSON.stringify({ key, ...value })}\n`);
    }
    return value;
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

    const refusedAll = inputs.flatMap((r, i) => (r.ok ? [] : [i]));
    const noRefused = ablate(mode, new Set(refusedAll)).o;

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
      // corrected (replay-24.md "Two measures that fell short"): the window of the combo writes ends at
      // the next accepted action input, not at a refused one
      const accepted = Math.min(inputs.find((o) => o.ok && isAction(o.n) && o.f > r.f)?.f ?? Infinity, r.f + 121);
      const comboWrites = (vars: Map<string, string>[]) =>
        JSON.stringify(vars.flatMap((m, j) => (numbers[j]! >= r.f && numbers[j]! < accepted ? COMBO_VARS.filter((n) => m.has(n)).map((n) => [numbers[j]! - r.f, n, m.get(n)]) : [])));
      const dropped = ablate(mode, new Set([i]));
      return [{
        f: r.f, n: r.n, ok: r.ok, phase: phase === undefined ? "no attack" : PHASE[phase.n],
        // corrected (same section): with every refused input left out of both runs
        engineHears: r.ok ? ablate(mode, new Set([...refusedAll, i])).o !== noRefused : dropped.o !== hash(baseOut),
        errors: errors(report), errorsWithout: dropped.e,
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
      const dropped = ablate(mode, new Set(x.at));
      return { n: x.n, f: x.f, count: x.at.length, engineHears: dropped.o !== hash(baseOut), errors: errors(report), errorsWithout: dropped.e, with: totals(report), without: dropped.t };
    });


    const log: any[] = [];
    (globalThis as any).probe = (kind: string, data: object) => log.push({ kind, i: (globalThis as any).probeStep, ...data });
    const probed = probe(mode, frames);
    if (outputs(probed.steps) !== baseOut) throw new Error("the probe changes the output");
    const others = variants.map(({ name, run }) => ({ name, ...run(mode, frames) }));

    const traceVars: Map<string, string>[] = frames.map((x: any) => new Map([...(x.outVar as Map<string, unknown>)].map(([k, v]) => [k, JSON.stringify(v)])));
    const writes = (vars: Map<string, string>[], names: string[], from = 0, to = frames.length - 1): string[] =>
      vars.slice(from, to + 1).flatMap((m, j) => names.filter((n) => m.has(n)).map((n) => `${numbers[from + j]} ${n} ${Math.fround(Number(JSON.parse(m.get(n)!)))}`));
    const unmatched = (a: string[], b: string[]): number => a.filter((x) => !b.includes(x)).length + b.filter((x) => !a.includes(x)).length;

    // GUESS 65: every write of the three variables, and each hold's window of writes
    const writeCounts = Object.fromEntries(HELD_VARS.map((n) => {
      const t = writes(traceVars, [n]), e = writes(steps.map((x) => x.vars), [n]);
      return [n, [t.length, e.length, t.filter((x) => e.includes(x)).length]];
    }));
    const freed = (key: unknown): number => log.find((l) => l.kind === "free" && l.key === key)?.i ?? frames.length - 1;
    const holds = log.flatMap((h, at) => {
      if (h.kind !== "hold") return [];
      const names = [...new Set(h.names as string[])];
      let end = freed(h.key);
      // the machine whose transition dropped the modifier, and what it does while the hold lasts
      const by = log.slice(0, at).findLast((l) => l.kind === "fire" && l.i === h.i);
      const during = log.slice(at + 1).filter((l) => l.kind === "fire" && l.i > h.i && l.i < end && l.machine === by?.machine);
      const second = during.filter((l) => l.duration > 0);
      for (const l of log.filter((l) => l.kind === "hold" && l.i > h.i && l.i < end)) end = Math.max(end, freed(l.key));
      const to = Math.min(end + 1, frames.length - 1);
      const kinds = [
        ...(during.some((l) => l.duration === 0) ? ["cut short"] : []),
        ...(second.some((l) => /^(AttackRight|AttackLeft|LeftHandAttack)_State$/.test(l.to)) ? ["second combo inside"] : []),
        ...(second.some((l) => !/^(AttackRight|AttackLeft|LeftHandAttack)_State$/.test(l.to)) ? ["left by another blend"] : []),
        ...(second.some((l) => /Power/.test(l.to)) ? ["power attack inside"] : []),
        // only a weapon/magic switch has an entered state that writes bAttached against the hold
        ...(!names.includes("bAttached") ? [] : /Magic_(Equip|Unequip)_State/.test([by, ...during].map((l) => `${l?.from} ${l?.to}`).join(" ")) ? ["bAttached, weapon/magic switch"] : ["bAttached, elsewhere"]),
      ];
      if (during.length === 0 && !names.includes("bAttached")) kinds.push("single");
      const t = writes(traceVars, names, h.i, to);
      const wrong = (vars: Map<string, string>[]) => unmatched(t, writes(vars, names, h.i, to));
      const own = writes(steps.map((x) => x.vars), names, h.i, to);
      // neither side nor any alternative writes one of them in the window: nothing to compare
      const empty = t.length === 0 && own.length === 0 && others.every((o) => writes(o.steps.map((x) => x.vars), names, h.i, to).length === 0);
      return [{
        empty, f: numbers[h.i], to: numbers[to], names, kinds, states: [by, ...during].map((l) => `${l?.from}>${l?.to}`), wrong: wrong(steps.map((x) => x.vars)),
        rules: others.filter((o) => o.name.startsWith("65")).map((o) => ({ name: o.name, differs: JSON.stringify(writes(o.steps.map((x) => x.vars), names, h.i, to)) !== JSON.stringify(own), wrong: wrong(o.steps.map((x) => x.vars)) })),
      }];
    });

    // errors on frames from..to: non-footstep event instances only one side has, and wrong variables
    // (SpeedDamped within cause (g)'s 0.00005 apart is not counted here)
    const windowErrors = (from: number, to: number, skip: readonly string[] = []) => {
      let events = 0, vars = 0;
      const names = new Set<string>();
      for (let i = from; i <= to; i++) {
        const t = count(trace[i]!.filter((n) => !FOOT.includes(n)), String), e = count(steps[i]!.events.filter((n) => !FOOT.includes(n)), String);
        for (const n of new Set([...Object.keys(t), ...Object.keys(e)])) {
          const d = skip.includes(n) ? 0 : Math.abs((t[n] ?? 0) - (e[n] ?? 0));
          events += d;
          if (d) names.add(n);
        }
        for (const n of new Set([...traceVars[i]!.keys(), ...steps[i]!.vars.keys()])) {
          const a = traceVars[i]!.get(n), b = steps[i]!.vars.get(n);
          const x = a === undefined ? undefined : JSON.parse(a), y = b === undefined ? undefined : JSON.parse(b);
          const same = a !== undefined && b !== undefined && (typeof x === "number" ? Math.fround(x) === Math.fround(Number(y)) || (n === "SpeedDamped" && Math.abs(x - Number(y)) <= 5e-5) : a === b);
          if (!same && !skip.includes(n)) {
            vars++;
            names.add(n);
          }
        }
      }
      return { events, vars, names: [...names] };
    };
    const lastIndex = frames.length - 1;
    const indexOf = (f: number): number => Math.max(0, numbers.findIndex((n) => n >= f));

    // GUESS 62-64's rare paths, each with the 60 frames from it
    const paths = log.filter((l) => !["hold", "free", "fire"].includes(l.kind) && !l.kind.startsWith("case ")).map((l) => ({ kind: l.kind as string, f: numbers[l.i], ...windowErrors(l.i, Math.min(l.i + 60, lastIndex), [...WALK_EVENTS, ...WALK_VARS]) }));

    // blocks, bashes, sprinting, sneaking, jumps: episodes from the inputs, refused ones included
    const episodes = episodeSpans(inputs, numbers[lastIndex]!).map((x) => {
      const own = feet.filter((p) => p.f >= x.f && p.f <= x.to);
      return {
        ...x, ...windowErrors(indexOf(x.f), indexOf(x.to)),
        steps: [own.length, ...[0, 2, 4].map((n) => own.filter((p) => p.offset !== null && Math.abs(p.offset) <= n).length)],
      };
    });

    const timerEvents = Object.fromEntries(OTHER_TIMERS.map((n) => {
      const p = pair(numbers, trace, steps, [n]);
      return [n, { offsets: p.paired.map((x) => x.offset), extra: p.extra.length }];
    }));

    /** Trace footsteps with an engine step within 4 frames. */
    const within4 = (s: Step[]): number => pair(numbers, trace, s, FOOT).paired.filter((p) => p.offset !== null && Math.abs(p.offset) <= 4).length;
    /** The names whose errors differ under the alternative, each with its errors both ways and the
     * first frame on which the two engines' outputs of it differ. */
    const changedBy = (other: { report: any; steps: Step[] }): [string, number, number, number | null][] => {
      const rows: [string, number, number, number | null][] = [];
      for (const [kind, per, errorsOf, of] of [
        ["event", "perEvent", (c: any) => c.tracePresent + c.enginePresent - 2 * c.bothSameFrame, (x: Step, n: string) => x.events.filter((e) => e === n).length],
        ["variable", "perVariable", (c: any) => c.mismatches, (x: Step, n: string) => x.vars.get(n)],
      ] as const) {
        for (const n of new Set<string>([...report[per].keys(), ...other.report[per].keys()])) {
          const was = report[per].has(n) ? errorsOf(report[per].get(n)) : 0;
          const now = other.report[per].has(n) ? errorsOf(other.report[per].get(n)) : 0;
          if (was === now) continue;
          const i = steps.findIndex((x, j) => of(x, n) !== of(other.steps[j]!, n));
          rows.push([`${kind} ${n}`, was, now, i < 0 ? null : numbers[i]!]);
        }
      }
      return rows;
    };
    const rules = others.map((other) => {
      const { name } = other;
      return { name, changed: changedBy(other), exercised: outputs(other.steps) !== baseOut, errors: errors(report), errorsOther: errors(other.report), feet: within4(steps), feetOther: within4(other.steps), base: totals(report), other: totals(other.report), idle: totals(other.report, (n) => n === "IdleOffsetStop") };
    });
    const cases = count(log.filter((l) => l.kind.startsWith("case ")), (l) => l.kind.slice(5));
    const walked = mode !== "full" ? [] : walkRows(numbers, trace, walksOf(inputs, frames, directions), {
      engine: steps, off: others.find((o) => o.name === "67 off")!.steps, wrap: others.find((o) => o.name === "67 wrap")!.steps,
    });

    const walkEvent = (n: string) => WALK_EVENTS.includes(n), attackEvent = (n: string) => ATTACK_EVENTS.includes(n);
    modes[mode] = {
      ...headline,
      walking: totals(report, walkEvent, (n) => WALK_VARS.includes(n)),
      attack: totals(report, attackEvent, (n) => ATTACK_VARS.includes(n)),
      other: totals(report, (n) => !walkEvent(n) && !attackEvent(n), (n) => !WALK_VARS.includes(n) && !ATTACK_VARS.includes(n)),
      idle: { offsets: idle.paired.map((p) => p.offset), missed: idle.paired.filter((p) => p.offset === null).map((p) => p.f), extra: idle.extra },
      timers, actions, refused, rules, writeCounts, holds, paths, episodes, timerEvents, cases, walked,
    };
  }
  rmSync(tmp, { recursive: true });
  // written whole or not at all: a job cut off leaves nothing half written under the trace's name
  writeFileSync(`${out}.part`, JSON.stringify({ id: file.slice(0, 8), scenario, frames: frames.length, inputs: inputs.length, nearest, modes }));
  renameSync(`${out}.part`, out);
  rmSync(`${out}.cache`, { force: true });
}

/** A large difference would give the traced value away (I152). */
const showDifference = (d: number): string => (d > 1e-4 ? "over 0.0001" : d.toFixed(6));

function count<T>(xs: T[], key: (x: T) => string): Record<string, number> {
  const c: Record<string, number> = {};
  for (const x of xs) c[key(x)] = (c[key(x)] ?? 0) + 1;
  return c;
}

const verdictOf = (right: number, wrong: number): string => (wrong === 0 ? "PASS" : right === 0 ? "FAIL" : "MIXED");
/** A walk's unpaired and extra steps under one engine, where either foot has more than one: it fails on them. */
const stepFaults = (b: { unpaired: number[]; extra: number[] }): string =>
  [...b.unpaired, ...b.extra].some((n) => n > 1) ? ` (unpaired ${b.unpaired.join("/")}, extra ${b.extra.join("/")})` : "";

/** Measure 9's words, from each instance's errors with the alternative minus errors with the rule. */
const against = (d: number[]): string =>
  d.length === 0 ? "not exercised" : d.some((x) => x > 0) && d.some((x) => x < 0) ? "MIXED" : d.some((x) => x > 0) ? "PASS" : d.some((x) => x < 0) ? "FAIL" : "TIE";

function report(groups: string[], dir: string): void {
  const show = (t: any) => `events ${t.same}/${t.engine}/${t.trace} vars ${t.ok}/${t.wrong}`;
  for (const group of groups) {
    const [label, ids] = group.split("=") as [string, string];
    const wanted = ids.split(",");
    const failed = wanted.filter((id) => !existsSync(`${dir}/${id}.json`));
    if (failed.length) console.log(`\nINCOMPLETE, ${label}: no output for ${failed.join(", ")}; every figure and verdict below is over the other ${wanted.length - failed.length}`);
    const traces = wanted.filter((id) => !failed.includes(id)).map((id) => JSON.parse(readFileSync(`${dir}/${id}.json`, "utf8")));
    if (traces.length === 0) continue;
    if (label !== "fitted") for (const t of traces) console.log(`${t.id}: scenario ${t.scenario}, ${t.frames} frames, ${t.inputs} inputs, ${t.nearest.shared} on the same frame with the same name in ${t.nearest.id || "no fitted trace"}`);
    for (const mode of ["bare", "plain", "full"]) {
      const ms = traces.map((t) => ({ id: t.id as string, ...t.modes[mode] }));
      const add = (key: string) => Object.fromEntries(["same", "engine", "trace", "ok", "wrong"].map((k) => [k, sum(ms.map((m) => m[key][k]))]));
      console.log(`\n== ${label}, ${mode} (${traces.length} traces)`);
      const nf = add("notFoot"), feet = ms.flatMap((m) => m.walks as any[]);
      console.log(`HEADLINE: non-footstep events on the frame ${nf.same} of ${nf.trace} (engine ${nf.engine}); footsteps within 4 frames ${sum(feet.map((w) => w.at[3]))} of ${sum(feet.map((w) => w.steps))}`);
      for (const key of ["all", "foot", "notFoot", "noDamped", "walking", "attack", "other"]) if (ms[0]![key]) console.log(`${key}: ${show(add(key))}`);
      const walks = ms.flatMap((m) => m.walks as any[]);
      const medians = walks.filter((w) => w.median !== null);
      const within = (i: number) => sum(walks.map((w) => w.at[i]));
      console.log(`steps paired ${sum(walks.map((w) => w.paired))}/${sum(walks.map((w) => w.steps))}; on frame/within 1/2/4 ${[0, 1, 2, 3].map(within).join("/")}`);
      console.log(`walks with a median ${medians.length}/${walks.length}; median 0/within 1/2/4 ${[0, 1, 2, 4].map((n) => medians.filter((w) => Math.abs(w.median) <= n).length).join("/")}`);
      if (mode === "full") {
        const rows = ms.flatMap((m) => (m.walked as any[]).map((r) => ({ id: m.id as string, ...r })));
        const scored = rows.filter((r) => r.between && r.left.length === 0 && r.steps >= 8 && r.base !== null);
        console.log(`walks ${rows.length}: left out ${rows.filter((r) => r.left.length).length}; without a baseline ${rows.filter((r) => !r.left.length && r.base === null).length}; between two children with 8 or more steps, scored ${scored.length}; under 8 steps ${rows.filter((r) => r.between && !r.left.length && r.base !== null && r.steps < 8).length}`);
        const one = rows.filter((r) => !r.between && r.left.length === 0);
        console.log(`one-child walks ${one.length}: GUESS 67 changes ${one.filter((r) => r.differs.off).length}`);
        for (const cell of [...new Set(scored.map((r) => r.cell as string))].sort()) {
          const own = scored.filter((r) => r.cell === cell);
          const sumOf = (name: string) => sum(own.map((r) => r.by[name].within4));
          console.log(`cell [${cell}]: ${own.length} walk${own.length === 1 ? " (one walk)" : "s"}, passing engine/without 67/wrap ${["engine", "off", "wrap"].map((n) => own.filter((r) => r.by[n].pass).length).join("/")}; footsteps within 4 ${["engine", "off", "wrap"].map(sumOf).join("/")} of ${sum(own.map((r) => r.steps))}; against without 67 ${cellVerdict(own, "off")}, against wrap ${cellVerdict(own, "wrap")}`);
        }
        // decided for the pooled held-out recordings alone
        if (label === "held") for (const line of decide67(scored)) console.log(line);
        for (const [alt, what] of [["off", "without 67"], ["wrap", "wrap"]] as const) {
          for (const r of scored.filter((r) => r.differs[alt] && !r.by.engine.pass && r.by[alt].pass)) console.log(`LOST: ${r.id} @${r.start} [${r.cell}] to ${what}${stepFaults(r.by.engine)}`);
        }
        for (const r of one.filter((r) => r.differs.off)) console.log(`one-child walk GUESS 67 changes: ${r.id} @${r.start} [${r.cell}]`);
        for (const r of rows) {
          const why = r.left.length ? `LEFT OUT: ${r.left.join("; ")}`
            : !r.between ? "one child, not scored" : r.base === null ? "NOT SCORED: no baseline" : r.steps < 8 ? "NOT SCORED: under 8 steps" : null;
          const engines = (["engine", "off", "wrap"] as const).map((n) => `${n === "off" ? "without" : n} ${r.by[n].medians.join("/")}${why === null ? (r.by[n].pass ? " pass" : " FAIL") : ""}${stepFaults(r.by[n])}`).join(", ");
          console.log(`walk ${r.id} @${r.start}..${r.end} [${r.cell}] ${r.steps} steps${why === null ? "" : `; ${why}`}${r.left.length ? "" : `; base ${r.base}; medians ${engines}`}`);
        }
      }
      for (const kind of ["on", "between"]) {
        const own = walks.filter((w) => w.direction.startsWith(kind));
        console.log(`  ${kind}: walks ${own.length}, steps ${sum(own.map((w) => w.steps))}, within 4 ${sum(own.map((w) => w.at[3]))}`);
      }
      console.log(`SpeedDamped frames both write and differ ${sum(ms.map((m) => m.damped[0]))}, by at most 0.00005 ${sum(ms.map((m) => m.damped[2]))}, largest difference ${showDifference(Math.max(...ms.map((m) => m.damped[1])))}`);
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
      for (const n of OTHER_TIMERS) {
        const offsets = ms.flatMap((m) => m.timerEvents[n].offsets as (number | null)[]), extra = sum(ms.map((m) => m.timerEvents[n].extra));
        const right = offsets.filter((o) => o === 0).length;
        console.log(`other timers' ${n}: ${offsets.length + extra === 0 ? "not exercised" : `${verdictOf(right, offsets.length - right + extra)}; offsets ${JSON.stringify(count(offsets, String))}, engine extra ${extra}`}`);
      }
      for (const [n, c] of Object.entries(ms[0]!.writeCounts as Record<string, number[]>)) {
        const [t, e, same] = c.map((_, i) => sum(ms.map((m) => m.writeCounts[n][i])));
        console.log(`writes of ${n}: trace/engine/same ${t}/${e}/${same}`);
      }
      const holds = ms.flatMap((m) => (m.holds as any[]).map((h) => ({ id: m.id, ...h })));
      for (const kind of ["single", "second combo inside", "left by another blend", "power attack inside", "cut short", "bAttached, weapon/magic switch", "bAttached, elsewhere"]) {
        const all = holds.filter((h) => h.kinds.includes(kind)), own = all.filter((h) => !h.empty);
        if (own.length === 0) {
          console.log(`GUESS 65, ${kind}: not exercised${all.length ? ` (${all.length} holds with nothing to compare)` : ""}`);
          continue;
        }
        const right = own.filter((h) => h.wrong === 0).length;
        console.log(`GUESS 65, ${kind}: ${verdictOf(right, own.length - right)}, ${right}/${own.length} holds with every write on the trace's frame; ${all.length - own.length} with nothing to compare`);
        for (const { name } of own[0]!.rules) {
          const pairs = own.map((h) => [h.wrong, h.rules.find((r: any) => r.name === name)]).filter(([, r]) => r.differs);
          console.log(`  against [${name}]: ${against(pairs.map(([w, r]) => r.wrong - w))}; wrong writes ${sum(pairs.map(([w]) => w))} -> ${sum(pairs.map(([, r]) => r.wrong))} over ${pairs.length} holds it changes`);
        }
      }
      for (const h of holds) console.log(`hold ${h.id} @${h.f}..${h.to} ${h.names.join(" ")} [${h.kinds.join(", ")}] ${h.states.join(" ")}: ${h.empty ? "nothing to compare" : `wrong writes ${h.wrong}`}`);
      const paths = ms.flatMap((m) => (m.paths as any[]).map((p) => ({ id: m.id, ...p })));
      for (const kind of ["input held (62)", "held input forgotten as its interval closes (62)", "held input lost as its state is left", "held input discarded, condition false (63)", "lone initiate flag passed over (64)"]) {
        const own = paths.filter((p) => p.kind === kind);
        const right = own.filter((p) => p.events + p.vars === 0).length;
        console.log(`${kind}: ${own.length === 0 ? "not exercised" : `${verdictOf(right, own.length - right)}, ${right}/${own.length} with no error in the 60 frames from it`}`);
        for (const p of own.filter((p) => p.events + p.vars > 0)) console.log(`  ${p.id} @${p.f}: events ${p.events}, variables ${p.vars} (${p.names.join(" ")})`);
      }
      const episodes = ms.flatMap((m) => (m.episodes as any[]).map((x) => ({ id: m.id, ...x })));
      for (const family of Object.keys(FAMILIES)) {
        const own = episodes.filter((x) => x.family === family);
        const right = own.filter((x) => x.events + x.vars === 0).length;
        const accepted = own.filter((x) => x.ok), acceptedRight = accepted.filter((x) => x.events + x.vars === 0).length;
        console.log(`${family}: ${own.length === 0 ? "not exercised" : `${verdictOf(right, own.length - right)}, ${right}/${own.length} episodes with no error (accepted starts ${acceptedRight}/${accepted.length}); footsteps ${sum(own.map((x) => x.steps[0]))}, on frame/within 2/4 ${[1, 2, 3].map((i) => sum(own.map((x) => x.steps[i]))).join("/")}`}`);
        for (const x of own) console.log(`  ${x.id} @${x.f}..${x.to}${x.ok ? "" : " [start refused]"}: events ${x.events}, variables ${x.vars}${x.names.length ? ` (${x.names.join(" ")})` : ""}, steps ${x.steps.join("/")}`);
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
      console.log(`cases the engine met, times: ${[66, 69, 70, 71, 72, 74].map((g) => `${g}: ${sum(ms.map((m) => m.cases[g] ?? 0))}`).join(", ")}`);
      const verdicts = new Map<string, string[]>();
      for (const name of Object.keys(VARIANTS)) {
        const own = ms.map((m) => ({ id: m.id, ...(m.rules as any[]).find((r) => r.name === name) }));
        const on = own.filter((r) => r.exercised);
        // footsteps decide only for GUESS 67's two alternatives (errors leave them out)
        const feet = name.startsWith("67");
        const better = on.filter((r) => r.errorsOther > r.errors || (feet && r.feetOther < r.feet)).length;
        const worse = on.filter((r) => r.errorsOther < r.errors || (feet && r.feetOther > r.feet)).length;
        const verdict = better && worse ? "MIXED" : better ? "PASS" : worse ? "FAIL" : "TIE";
        const guess = name.split(" ")[0]!;
        // how often the engine met the rule's case, where that is counted
        // the two narrower alternatives differ only on part of their rule's cases
        const key = name === "74 every payload repeat" ? "74 merged" : name === "71 recorded inputs only" ? "71 raised" : guess;
        const counted = ["66", "69", "70", "71", "72", "74"].includes(guess);
        const times = counted ? sum(ms.map((m) => m.cases[key] ?? 0)) : 0;
        const none = times > 0 ? `met, not shown (${times})` : "not exercised";
        const note = guess === "67" || guess === "68" ? " (no case count)" : "";
        verdicts.set(guess, [...(verdicts.get(guess) ?? []), on.length === 0 ? none : verdict]);
        console.log(`rule [${name}]${note}: ${on.length === 0 ? none : `${verdict}; exercised on ${on.length}, errors ${sum(on.map((r) => r.errors))} -> ${sum(on.map((r) => r.errorsOther))}, footsteps within 4 ${sum(on.map((r) => r.feet))} -> ${sum(on.map((r) => r.feetOther))}; traces better/worse ${better}/${worse}`}`);
        for (const r of on) if (r.changed.length) console.log(`  ${r.id}: ${r.changed.map(([n, was, now, f]: [string, number, number, number | null]) => `${n} errors ${was} -> ${now} @${f ?? "-"}`).join(", ")}`);
      }
      for (const [guess, v] of verdicts) {
        const overall = v.includes("FAIL") ? "an alternative is better" : v.includes("MIXED") ? "mixed" : v.includes("PASS") ? "better than its alternatives" : v.includes("TIE") ? "tie" : v.find((x) => x.startsWith("met")) ?? "not exercised";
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

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [command, ...rest] = process.argv.slice(2);
  const usage = "usage: heldout.ts check <id>,<id>,... | list <id>,<id>,... | score <id> <out.json> | report fitted|<label>=<id>,<id>,... ... -- <dir>: 8-digit ids, comma-separated, none repeated, none of the used traces under another label";
  const end = rest.indexOf("--");
  const ids = (group: string): string[] => (/^[^=]+=[0-9a-f]{8}(,[0-9a-f]{8})*$/.test(group) ? group.split("=")[1]!.split(",") : []);
  const valid = (group: string): boolean => {
    const own = ids(group);
    return own.length > 0 && new Set(own).size === own.length && !own.some((x) => FITTED.includes(x));
  };
  if (command === "check" && rest.length === 1) {
    if (!valid(`held=${rest[0]}`)) throw new Error("ids: 8-digit, comma-separated, none repeated, none a used trace");
  } else if (command === "list" && rest.length === 1 && /^[0-9a-f]{8}(,[0-9a-f]{8})*$/.test(rest[0]!)) {
    for (const id of rest[0]!.split(",")) {
      const file = readdirSync(traceDir).find((n) => n.startsWith(id));
      if (file === undefined) throw new Error(`no trace ${id}`);
      console.log(`released file: ${file}`);
    }
  } else if (command === "score" && rest.length === 2 && /^[0-9a-f]{8}$/.test(rest[0]!)) await score(rest[0]!, rest[1]!);
  else if (command === "report" && end > 0 && rest.length === end + 2 && rest.slice(0, end).every((g) => g === "fitted" || valid(g))) {
    report(rest.slice(0, end).map((g) => (g === "fitted" ? `fitted=${FITTED.join(",")}` : g)), rest.at(-1)!);
  } else throw new Error(usage);
}
