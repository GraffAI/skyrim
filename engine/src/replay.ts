// Replay harness (clean side, D289): reads a clean trace (docs/trace-format.md), loads the
// behavior graph its own `graph` record names through model's Loader, drives this package's
// Graph with the trace's own in.var/in.evt/dt, and compares the engine's out.var/out.evt
// against the trace's. Built from the trace's own records and from model's typed objects
// only; no reverse-engineered source was read for this file.
//
// This harness does not know how a trace's `project` name maps to a project file path: the
// trace format states no such mapping (docs/trace-format.md names only `graph.project`/
// `graph.behavior` as strings, with no rule for turning either into a loader path). The CLI
// takes the game-data root and the project's XML file path as explicit arguments for that
// reason, rather than guessing one from the trace's `project` string.
//
// in.evt.ok ( "whether the graph accepted it", docs/trace-format.md's own words) is not acted
// on here: every in.evt name the trace carries is fed to Graph.step the same way regardless of
// its own `ok` value, accepted or not.

import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Loader } from "../../model/src/index.ts";
import type { BehaviorFile } from "../../model/src/loader.ts";
import { parseAnimationData, parseClipDurations } from "./animdata.ts";
import { Graph, type GraphOptions, type VarValue } from "./graph.ts";
import { parseSpeedData } from "./speeddata.ts";

export interface TraceRecord {
  readonly k: string;
  readonly f?: number;
  readonly t?: number;
  readonly a?: string;
  readonly g?: number;
  readonly [key: string]: unknown;
}

/** Parses a trace file's lines into records, skipping blank lines. */
export function parseTrace(text: string): TraceRecord[] {
  const out: TraceRecord[] = [];
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    out.push(JSON.parse(line) as TraceRecord);
  }
  return out;
}

/** One frame's worth of trace records for one actor+graph, grouped by kind. */
export interface TraceFrame {
  readonly f: number;
  readonly dt: number;
  readonly inVar: ReadonlyMap<string, VarValue>;
  readonly inEvt: readonly string[];
  readonly outVar: ReadonlyMap<string, VarValue>;
  readonly outEvt: readonly string[];
}

function toVarValue(v: unknown): VarValue {
  if (typeof v === "number" || typeof v === "boolean") return v;
  if (Array.isArray(v) && v.length === 4) return [v[0], v[1], v[2], v[3]] as const;
  throw new Error(`unrecognised in.var/out.var value: ${JSON.stringify(v)}`);
}

/** Groups a trace's records (for the first actor+graph seen, matching `a`/`g` if given) into
 * one TraceFrame per frame after the header, in frame order; the frame-0 `graph` record is
 * returned separately, not as a TraceFrame. */
export function framesOf(records: readonly TraceRecord[], actor?: string, graphIndex?: number): TraceFrame[] {
  const byFrame = new Map<number, TraceRecord[]>();
  for (const r of records) {
    if (r.k === "run" || r.k === "graph") continue;
    if (actor !== undefined && r.a !== actor) continue;
    if (graphIndex !== undefined && r.g !== graphIndex) continue;
    const f = r.f as number;
    const list = byFrame.get(f);
    if (list === undefined) byFrame.set(f, [r]);
    else list.push(r);
  }
  const frames: TraceFrame[] = [];
  for (const f of [...byFrame.keys()].sort((a, b) => a - b)) {
    const recs = byFrame.get(f) as TraceRecord[];
    const dtRec = recs.find((r) => r.k === "dt");
    if (dtRec === undefined) continue; // no dt record: not a steppable frame (frame 0 may carry none)
    const inVar = new Map<string, VarValue>();
    const outVar = new Map<string, VarValue>();
    const inEvt: string[] = [];
    const outEvt: string[] = [];
    for (const r of recs) {
      if (r.k === "in.var") inVar.set(r.n as string, toVarValue(r.v));
      else if (r.k === "out.var") outVar.set(r.n as string, toVarValue(r.v));
      // in.evt.ok records whether the real engine accepted the event, not an instruction for
      // this harness: every in.evt name is fed to the engine the same way regardless of its
      // own `ok` value (15 of 38 in.evt records in the first crossed trace carry `ok: false`,
      // and are still fed here — see docs/first-trace-observations.md observation 7).
      else if (r.k === "in.evt") inEvt.push(r.n as string);
      else if (r.k === "out.evt") outEvt.push(r.n as string);
    }
    frames.push({ f, dt: dtRec.dt as number, inVar, inEvt, outVar, outEvt });
  }
  return frames;
}

/** The trace's own `graph` record identifying which behavior to load, and the actor/graph it
 * belongs to (the first `graph` record in the trace). */
export interface TraceGraphRecord {
  readonly actor: string;
  readonly graphIndex: number;
  readonly project: string;
  readonly behavior: string;
}

export function firstGraphRecord(records: readonly TraceRecord[]): TraceGraphRecord | undefined {
  const r = records.find((rec) => rec.k === "graph");
  if (r === undefined) return undefined;
  return { actor: r.a as string, graphIndex: r.g as number, project: r.project as string, behavior: r.behavior as string };
}

function countBy(names: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return counts;
}

// A real-trace variable's own value is a float32 (the game's own hkbVariableValue word,
// docs/trace-format.md's graph.vars "real" type), written by %.9g text and parsed back into a
// JS double that represents that float32 value exactly; this engine's own arithmetic runs in
// JS doubles throughout (no field here rounds to float32 after each operation), so two values
// that are the same float32 can still differ in their low double-precision bits (the first
// crossed trace's own evidence: engine/docs/replay-1.md, guess G1). A number is therefore
// compared after `Math.fround` (float32 rounding) on both sides — the tolerance this harness
// states for every real/vector/quaternion variable, applied uniformly since the trace format
// gives every one of them the same float32 origin; a bool or int compares exactly, as before.
function sameNumber(a: number, b: number): boolean {
  return Math.fround(a) === Math.fround(b);
}

function sameValue(a: VarValue, b: VarValue): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    return a.length === b.length && a.every((x, i) => sameNumber(x, (b as readonly number[])[i] as number));
  }
  if (typeof a === "number" && typeof b === "number") return sameNumber(a, b);
  return a === b;
}

export interface VarComparison {
  frames: number;
  matches: number;
  mismatches: number;
  firstMismatch: { readonly f: number; readonly expected: VarValue; readonly actual: VarValue } | undefined;
}

export interface EventComparison {
  tracePresent: number; // how many times the trace recorded this event
  enginePresent: number; // how many times the engine produced it
  bothSameFrame: number; // frames where both the trace and the engine have it
  firstDivergenceFrame: number | undefined; // first frame where one has it and the other doesn't
}

export interface ReplayReport {
  readonly framesCompared: number;
  readonly perVariable: ReadonlyMap<string, VarComparison>;
  readonly perEvent: ReadonlyMap<string, EventComparison>;
  readonly firstDivergence: { readonly f: number; readonly what: string } | undefined;
}

/** Drives `graph` frame by frame with `frames`' own in.var/in.evt/dt, comparing the engine's
 * out.var/out.evt against the trace's own, per frame. */
export function replay(graph: Graph, frames: readonly TraceFrame[]): ReplayReport {
  const perVariable = new Map<string, VarComparison>();
  const perEvent = new Map<string, EventComparison>();
  let firstDivergence: { f: number; what: string } | undefined;

  function note(f: number, what: string): void {
    if (firstDivergence === undefined) firstDivergence = { f, what };
  }

  function varStats(name: string): VarComparison {
    let c = perVariable.get(name);
    if (c === undefined) {
      c = { frames: 0, matches: 0, mismatches: 0, firstMismatch: undefined };
      perVariable.set(name, c);
    }
    return c;
  }

  function evtStats(name: string): EventComparison {
    let c = perEvent.get(name);
    if (c === undefined) {
      c = { tracePresent: 0, enginePresent: 0, bothSameFrame: 0, firstDivergenceFrame: undefined };
      perEvent.set(name, c);
    }
    return c;
  }

  for (const frame of frames) {
    const vars: Record<string, VarValue> = {};
    for (const [name, value] of frame.inVar) vars[name] = value;
    const result = graph.step(frame.dt, { vars, events: frame.inEvt });

    const engineVar = new Map(result.vars.map((v) => [v.name, v.value] as const));
    const expectedNames = new Set([...frame.outVar.keys(), ...engineVar.keys()]);
    for (const name of expectedNames) {
      const stats = varStats(name);
      stats.frames += 1;
      const expected = frame.outVar.get(name);
      const actual = engineVar.get(name);
      const match = expected !== undefined && actual !== undefined && sameValue(expected, actual);
      if (match) {
        stats.matches += 1;
      } else {
        stats.mismatches += 1;
        if (stats.firstMismatch === undefined) {
          stats.firstMismatch = { f: frame.f, expected: expected as VarValue, actual: actual as VarValue };
        }
        note(frame.f, `out.var ${name}: trace=${JSON.stringify(expected)} engine=${JSON.stringify(actual)}`);
      }
    }

    // A name can appear more than once in one frame's own out.evt (this package has no rule
    // against it, and the real engine's out.evt is ordered by `s`, not deduplicated): compared
    // as a multiset per frame, not a Set, so two out.evt of the same name in one frame is not
    // silently collapsed into one match.
    const engineEvtCounts = countBy(result.events.map((e) => e.name));
    const traceEvtCounts = countBy(frame.outEvt);
    for (const name of new Set([...traceEvtCounts.keys(), ...engineEvtCounts.keys()])) {
      const stats = evtStats(name);
      const traceCount = traceEvtCounts.get(name) ?? 0;
      const engineCount = engineEvtCounts.get(name) ?? 0;
      stats.tracePresent += traceCount;
      stats.enginePresent += engineCount;
      const both = Math.min(traceCount, engineCount);
      stats.bothSameFrame += both;
      if (traceCount !== engineCount) {
        if (stats.firstDivergenceFrame === undefined) stats.firstDivergenceFrame = frame.f;
        note(frame.f, `out.evt ${name}: trace x${traceCount} engine x${engineCount}`);
      }
    }
  }

  return { framesCompared: frames.length, perVariable, perEvent, firstDivergence };
}

export interface ReplayCliResult {
  readonly report: ReplayReport;
  readonly graphRecord: TraceGraphRecord;
}

/** Loads the trace, loads the named behavior through `Loader`, and replays it. `projectPath`
 * is the root-relative path to the project XML file to load (the trace's own `project` name
 * has no stated mapping to a file path — see this file's header comment — so the caller
 * supplies the path explicitly; `behaviorPath`, when given, is loaded directly instead,
 * skipping the project/character walk). */
export function runReplay(opts: {
  readonly traceText: string;
  readonly dataRoot: string;
  readonly projectPath?: string;
  readonly behaviorPath?: string;
  /** GUESS 19 (`src/animdata.ts`, `engine/docs/blend-1.md`): the whole text of
   * `meshes/animationdatasinglefile.txt`, when the caller wants a clip's missing trigger
   * data filled in from it — not read from the filesystem here, same reasoning as the trace
   * text itself. */
  readonly animDataText?: string;
  /** The project block to read from `animDataText` (its own file-name key, e.g.
   * `"DefaultMale.txt"` — `src/animdata.ts`'s own `parseAnimationData`); required when
   * `animDataText` is given. */
  readonly animDataProject?: string;
  /** GUESS 17: the whole of `meshes/speeddatasinglefile.txt` read as latin-1, and the project
   * in it (e.g. `"DefaultMale.spd"`). */
  readonly speedDataText?: string;
  readonly speedDataProject?: string;
}): ReplayCliResult {
  const records = parseTrace(opts.traceText);
  const graphRecord = firstGraphRecord(records);
  if (graphRecord === undefined) throw new Error("trace has no graph record");
  const frames = framesOf(records, graphRecord.actor, graphRecord.graphIndex);

  const loader = new Loader(opts.dataRoot);
  let behavior: BehaviorFile | undefined;
  if (opts.behaviorPath !== undefined) {
    behavior = loader.behavior(opts.behaviorPath);
  } else if (opts.projectPath !== undefined) {
    const project = loader.project(opts.projectPath);
    behavior = project?.characters[0]?.behavior;
  }
  if (behavior === undefined) {
    throw new Error(
      `could not load the behavior graph (project=${JSON.stringify(graphRecord.project)} behavior=${JSON.stringify(graphRecord.behavior)}); ` +
        `pass --project or --behavior naming a path under ${opts.dataRoot}`,
    );
  }
  let animTriggers: ReturnType<typeof parseAnimationData>;
  if (opts.animDataText !== undefined && opts.animDataProject !== undefined) {
    animTriggers = parseAnimationData(opts.animDataText, opts.animDataProject);
    if (animTriggers === undefined) {
      throw new Error(`project ${JSON.stringify(opts.animDataProject)} not found in --anim-data`);
    }
  }
  let speedTables: GraphOptions["speedTables"];
  if (opts.speedDataText !== undefined && opts.speedDataProject !== undefined) {
    speedTables = parseSpeedData(opts.speedDataText, opts.speedDataProject);
    if (speedTables === undefined) {
      throw new Error(`project ${JSON.stringify(opts.speedDataProject)} not found in --speed-data`);
    }
  }
  const graph = new Graph(behavior, undefined, {
    ...(animTriggers !== undefined ? { animTriggers, animDurations: parseClipDurations(opts.animDataText!, opts.animDataProject!) } : {}),
    ...(speedTables !== undefined ? { speedTables } : {}),
  });
  const report = replay(graph, frames);
  return { report, graphRecord };
}

export function formatReport(result: ReplayCliResult): string {
  const { report, graphRecord } = result;
  const lines: string[] = [];
  lines.push(`graph: project=${graphRecord.project} behavior=${graphRecord.behavior} actor=${graphRecord.actor} g=${graphRecord.graphIndex}`);
  lines.push(`frames compared: ${report.framesCompared}`);
  lines.push("");
  lines.push("per-variable (name: frames matches mismatches [first mismatch]):");
  for (const [name, c] of [...report.perVariable].sort(([a], [b]) => a.localeCompare(b))) {
    const fm = c.firstMismatch !== undefined ? ` first@${c.firstMismatch.f} trace=${JSON.stringify(c.firstMismatch.expected)} engine=${JSON.stringify(c.firstMismatch.actual)}` : "";
    lines.push(`  ${name}: ${c.frames} ${c.matches} ${c.mismatches}${fm}`);
  }
  lines.push("");
  lines.push("per-event (name: trace engine both [first divergent frame]):");
  for (const [name, c] of [...report.perEvent].sort(([a], [b]) => a.localeCompare(b))) {
    const fd = c.firstDivergenceFrame !== undefined ? ` first-divergence@${c.firstDivergenceFrame}` : "";
    lines.push(`  ${name}: ${c.tracePresent} ${c.enginePresent} ${c.bothSameFrame}${fd}`);
  }
  lines.push("");
  const totalVarMatches = [...report.perVariable.values()].reduce((s, c) => s + c.matches, 0);
  const totalVarMismatches = [...report.perVariable.values()].reduce((s, c) => s + c.mismatches, 0);
  const totalEvtDiverge = [...report.perEvent.values()].filter((c) => c.tracePresent !== c.bothSameFrame || c.enginePresent !== c.bothSameFrame).length;
  lines.push(`summary: ${totalVarMatches} var matches, ${totalVarMismatches} var mismatches, ${totalEvtDiverge} event names with a divergence`);
  if (report.firstDivergence !== undefined) {
    lines.push(`first divergence: frame ${report.firstDivergence.f}: ${report.firstDivergence.what}`);
  } else {
    lines.push("first divergence: none");
  }
  return lines.join("\n");
}

function main(argv: readonly string[]): void {
  let traceFile: string | undefined;
  let dataRoot: string | undefined;
  let projectPath: string | undefined;
  let behaviorPath: string | undefined;
  let animDataFile: string | undefined;
  let animDataProject: string | undefined;
  let speedDataFile: string | undefined;
  let speedDataProject: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === undefined) continue;
    if (arg === "--trace") traceFile = argv[++i];
    else if (arg === "--data-root") dataRoot = argv[++i];
    else if (arg === "--project") projectPath = argv[++i];
    else if (arg === "--behavior") behaviorPath = argv[++i];
    else if (arg === "--anim-data") animDataFile = argv[++i];
    else if (arg === "--anim-data-project") animDataProject = argv[++i];
    else if (arg === "--speed-data") speedDataFile = argv[++i];
    else if (arg === "--speed-data-project") speedDataProject = argv[++i];
    else if (!arg.startsWith("--") && traceFile === undefined) traceFile = arg;
  }
  if (traceFile === undefined || dataRoot === undefined) {
    process.stderr.write(
      "usage: replay.ts --trace <trace.jsonl> --data-root <dir of converted xml> [--project <path.xml> | --behavior <path.xml>] " +
        "[--anim-data <meshes/animationdatasinglefile.txt> --anim-data-project <ProjectFile.txt>] " +
        "[--speed-data <meshes/speeddatasinglefile.txt> --speed-data-project <ProjectFile.spd>]\n",
    );
    process.exitCode = 2;
    return;
  }
  const traceText = readFileSync(traceFile, "utf8");
  try {
    const result = runReplay({
      traceText,
      dataRoot,
      ...(projectPath !== undefined ? { projectPath } : {}),
      ...(behaviorPath !== undefined ? { behaviorPath } : {}),
      ...(animDataFile !== undefined ? { animDataText: readFileSync(animDataFile, "latin1") } : {}),
      ...(animDataProject !== undefined ? { animDataProject } : {}),
      ...(speedDataFile !== undefined ? { speedDataText: readFileSync(speedDataFile, "latin1") } : {}),
      ...(speedDataProject !== undefined ? { speedDataProject } : {}),
    });
    process.stdout.write(formatReport(result) + "\n");
    process.exitCode = result.report.firstDivergence === undefined ? 0 : 1;
  } catch (e) {
    process.stderr.write(`replay failed: ${e instanceof Error ? e.message : String(e)}\n`);
    process.exitCode = 2;
  }
}

// Compares real paths, not raw argv[1]/import.meta.url strings, so this still runs as the CLI
// when invoked through a symlink (dev's own worktrees, `node_modules/.bin`, and so on).
function isMainModule(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(entry);
  } catch {
    return false;
  }
}

if (isMainModule()) main(process.argv.slice(2));
