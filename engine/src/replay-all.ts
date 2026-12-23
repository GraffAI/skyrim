// Runs replay.ts over many traces, plain and full (docs/replay-9.md "Commands"), and sums the
// reports. The one way to replay more than one trace: every runner, from any checkout, takes the
// same lock in the user's home folder first, so that user's runners have at most MAX_JOBS replay
// processes running between them. See README.md.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { getPriority, homedir, setPriority } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_JOBS = 4;
const MODES = ["plain", "full"] as const;
const USAGE = `usage: replay-all.ts <outdir> [sha-prefix ...] [--traces <dir>] [--engine <engine dir>] [--compare <earlier outdir>] [--jobs 1..${MAX_JOBS}]\n`;

interface Counts {
  same: number;
  engine: number;
  trace: number;
}

interface Summary {
  events: Counts; // out.evt instances, footsteps apart
  feet: Counts;
  names: number; // event names that differ, footsteps included
  ok: number;
  wrong: number;
}

function empty(): Summary {
  return { events: { same: 0, engine: 0, trace: 0 }, feet: { same: 0, engine: 0, trace: 0 }, names: 0, ok: 0, wrong: 0 };
}

/** Reads replay.ts's formatReport text; undefined where it has no summary line (not a report). */
function summarise(report: string): Summary | undefined {
  if (!report.includes("\nsummary: ")) return undefined;
  const s = empty();
  let section = "";
  for (const line of report.split("\n")) {
    if (line.startsWith("per-")) section = line.startsWith("per-event") ? "event" : "variable";
    // formatReport's two row shapes, matched from the end: a name may itself hold ": 1 2 3".
    const m = /^  (.+): (\d+) (\d+) (\d+)(?: first-divergence@\d+| first@\d+ trace=\S+ engine=\S+)?$/.exec(line);
    if (m === null) continue;
    const [a, b, c] = [Number(m[2]), Number(m[3]), Number(m[4])];
    if (section === "variable") {
      s.ok += b; // frames matches mismatches
      s.wrong += c;
    } else {
      const into = (m[1] as string).startsWith("Foot") ? s.feet : s.events;
      into.trace += a; // trace engine both
      into.engine += b;
      into.same += c;
      if (a !== c || b !== c) s.names += 1;
    }
  }
  return s;
}

function add(into: Summary, s: Summary): void {
  for (const key of ["events", "feet"] as const) {
    into[key].same += s[key].same;
    into[key].engine += s[key].engine;
    into[key].trace += s[key].trace;
  }
  into.names += s.names;
  into.ok += s.ok;
  into.wrong += s.wrong;
}

function row(label: string, mode: string, s: Summary): string {
  const counts = (c: Counts) => `${c.same}/${c.engine}/${c.trace}`;
  return `${label.padEnd(8)} ${mode.padEnd(5)} events ${counts(s.events)}  names ${s.names}  vars ${s.ok}/${s.wrong}  feet ${counts(s.feet)}`;
}

/** Takes the lock all runners share and returns its descriptor. The lock belongs to the open file, so
 * it lasts while this process or a replay that inherited the descriptor lives: after a runner is
 * killed outright, the next one waits only until that runner's replays have ended. */
function takeLock(): number {
  const path = join(homedir(), ".skyrim-replay.lock");
  const fd = openSync(path, "a");
  // lockf locks the descriptor it is handed as its 3; the lock stays when lockf exits.
  const lockf = (args: readonly string[]) => spawnSync("/usr/bin/lockf", [...args, "3"], { stdio: ["ignore", "inherit", "inherit", fd] }).status;
  let status = lockf(["-s", "-t", "0"]);
  if (status === 75) {
    process.stderr.write(`replay-all: waiting for ${path}: another replay run holds it\n`);
    status = lockf([]);
  }
  if (status !== 0) throw new Error(`could not lock ${path} with /usr/bin/lockf (macOS), status ${status}`);
  return fd;
}

async function main(argv: readonly string[]): Promise<number> {
  const data = join(homedir(), "skyrim-data-extracted");
  const options = new Map([
    ["--traces", join(data, "clean")],
    ["--engine", join(dirname(fileURLToPath(import.meta.url)), "..")],
    ["--compare", ""],
    ["--jobs", String(MAX_JOBS)],
  ]);
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (!arg.startsWith("-")) {
      positional.push(arg);
      continue;
    }
    const value = argv[++i];
    if (!options.has(arg) || value === undefined) {
      process.stderr.write(USAGE);
      return 2;
    }
    options.set(arg, value);
  }
  const [out, ...prefixes] = positional;
  const jobs = Number(options.get("--jobs"));
  if (out === undefined || !Number.isInteger(jobs) || jobs < 1 || jobs > MAX_JOBS) {
    process.stderr.write(USAGE);
    return 2;
  }
  const traces = options.get("--traces") as string;
  const all = readdirSync(traces).filter((f) => f.endsWith(".jsonl")).sort();
  const unknown = prefixes.filter((p) => !all.some((f) => f.startsWith(p)));
  const files = prefixes.length === 0 ? all : all.filter((f) => prefixes.some((p) => f.startsWith(p)));
  if (unknown.length > 0 || files.length === 0) {
    process.stderr.write(`replay-all: no trace in ${traces}${unknown.length > 0 ? ` starts with ${unknown.join(", ")}` : ""}\n`);
    return 2;
  }
  const replay = resolve(options.get("--engine") as string, "src", "replay.ts");
  if (!existsSync(replay)) {
    process.stderr.write(`replay-all: no ${replay}\n`);
    return 2;
  }

  const planned = files.flatMap((file) => {
    const sha = file.slice(0, -".jsonl".length).slice(0, 8);
    return MODES.map((mode) => ({ file, sha, mode, name: `${sha}.${mode}` }));
  });
  const twice = planned.find((job, i) => planned.findIndex((other) => other.name === job.name) !== i);
  if (twice !== undefined) {
    process.stderr.write(`replay-all: two traces in ${traces} start with ${twice.sha}: their reports would overwrite each other\n`);
    return 2;
  }

  const fd = takeLock();
  // Read under the lock, so a run still writing that folder has finished, and before anything is
  // written, so it may also be the output folder.
  const earlier = new Map<string, Summary>();
  const compare = options.get("--compare") as string;
  if (compare !== "") {
    for (const { name } of planned) {
      const path = join(compare, `${name}.txt`);
      const s = existsSync(path) ? summarise(readFileSync(path, "utf8")) : undefined;
      if (s !== undefined) earlier.set(name, s);
    }
    if (earlier.size === 0) {
      process.stderr.write(`replay-all: no report in ${compare} to compare with\n`);
      return 2;
    }
  }
  mkdirSync(out, { recursive: true });
  // Low priority, inherited by the replays; never raised where the caller is lower already.
  setPriority(Math.max(getPriority(), 10));
  const running = new Set<{ kill(signal?: string): boolean }>();
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(signal, () => {
      for (const child of running) child.kill("SIGKILL");
      process.exit(130);
    });
  }

  const xml = ["--data-root", join(data, "xml"), "--behavior", "meshes/actors/character/behaviors/0_master.xml"];
  const speed = ["--speed-data", join(data, "raw/meshes/speeddatasinglefile.txt"), "--speed-data-project", "DefaultMale.spd"];
  const anim = ["--anim-data", join(data, "raw/meshes/animationdatasinglefile.txt"), "--anim-data-project", "DefaultMale.txt"];
  const results = new Map<string, Summary>();

  function run({ file, mode, name }: (typeof planned)[number]): Promise<void> {
    const args = [replay, "--trace", join(traces, file), ...xml, ...speed, ...(mode === "full" ? anim : [])];
    // The fourth descriptor hands the replay the lock (takeLock).
    const child = spawn("node", args, { stdio: ["ignore", "pipe", "pipe", fd] });
    running.add(child);
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
    return new Promise((done) => {
      child.on("close", (status) => {
        running.delete(child);
        writeFileSync(join(out as string, `${name}.txt`), stdout);
        // replay.ts exits 1 on a divergence, and node does on a crash: the report tells them apart.
        const summary = status === 0 || status === 1 ? summarise(stdout) : undefined;
        if (summary !== undefined) results.set(name, summary);
        else process.stderr.write(`replay-all: ${name} failed (status ${status}): ${stderr.trim()}\n`);
        done();
      });
    });
  }

  const queue = [...planned];
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      for (let job = queue.shift(); job !== undefined; job = queue.shift()) await run(job);
    }),
  );

  const totals = { plain: empty(), full: empty() };
  for (const { sha, mode, name } of planned) {
    const s = results.get(name);
    if (s === undefined) {
      process.stdout.write(`${sha.padEnd(8)} ${mode.padEnd(5)} FAILED\n`);
      continue;
    }
    add(totals[mode], s);
    const before = earlier.get(name);
    let mark = "";
    if (compare !== "" && before === undefined) mark = "  (not in --compare)";
    if (before !== undefined && s.events.same < before.events.same) mark += `  FALL same ${before.events.same} -> ${s.events.same}`;
    if (before !== undefined && s.ok < before.ok) mark += `  FALL vars ok ${before.ok} -> ${s.ok}`;
    process.stdout.write(row(sha, mode, s) + mark + "\n");
  }
  const failed = planned.length - results.size;
  for (const mode of MODES) process.stdout.write(row("total", mode, totals[mode]) + "\n");
  if (failed > 0) process.stdout.write(`${failed} of ${planned.length} replays FAILED; the totals leave them out\n`);
  return failed > 0 ? 1 : 0;
}

process.exitCode = await main(process.argv.slice(2));
