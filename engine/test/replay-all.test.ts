// replay-all.ts against a stub engine folder and a home of its own (so its own lock): no real
// trace is replayed. The stub logs when it starts and ends, its pid and its priority, and fails a
// trace named "ff...". The priority check says nothing where the tests run at nice 10 or lower.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/** How long a stub replay lasts where a test needs two runs to overlap; elsewhere it ends at once. */
const overlap = { STUB_MS: "1000" };
const runner = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "replay-all.ts");
const skip = existsSync("/usr/bin/lockf") ? false : "needs macOS lockf";

const stub = `
import { appendFileSync } from "node:fs";
import { getPriority } from "node:os";
const trace = process.argv[process.argv.indexOf("--trace") + 1];
const full = process.argv.includes("--anim-data");
appendFileSync(process.env.HOME + "/started", process.pid + " " + getPriority() + "\\n");
appendFileSync(process.env.HOME + "/log", "+");
await new Promise((done) => setTimeout(done, Number(process.env.STUB_MS ?? 0)));
appendFileSync(process.env.HOME + "/log", "-");
if (trace.split("/").pop().startsWith("ff")) throw new Error("boom");
console.log("per-variable:\\n  Speed: 3 2 1\\n\\nper-event:\\n  FootLeft: 2 2 1\\n  attackStop: 4 " + (full ? "4 4" : "1 1") + "\\n\\nsummary: x");
process.exitCode = 1;
`;

function home(names: readonly string[]): string {
  const dir = mkdtempSync(join(tmpdir(), "replay-all-"));
  mkdirSync(join(dir, "skyrim-data-extracted", "clean"), { recursive: true });
  mkdirSync(join(dir, "engine", "src"), { recursive: true });
  writeFileSync(join(dir, "engine", "src", "replay.ts"), stub);
  for (const name of names) writeFileSync(join(dir, "skyrim-data-extracted", "clean", `${name}.jsonl`), "");
  return dir;
}

interface Run {
  child: ChildProcess;
  done: Promise<{ status: number | null; stdout: string; stderr: string }>;
}

function start(dir: string, out: string, args: readonly string[], env: Record<string, string> = {}): Run {
  const child = spawn("node", [runner, join(dir, out), "--engine", join(dir, "engine"), ...args], {
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, HOME: dir, ...env },
  });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
  child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
  return { child, done: new Promise((done) => child.on("close", (status) => done({ status, stdout, stderr }))) };
}

function run(dir: string, out: string, ...args: string[]): Run["done"] {
  return start(dir, out, args).done;
}

async function until(what: () => boolean, ms = 30_000): Promise<void> {
  for (const end = performance.now() + ms; !what(); ) {
    assert.ok(performance.now() < end, `not within ${ms} ms: ${what}`);
    await new Promise((done) => setTimeout(done, 20));
  }
}

function read(dir: string, name: string): string {
  return existsSync(join(dir, name)) ? readFileSync(join(dir, name), "utf8") : "";
}

/** The most stub replays that were running at once. */
function peak(dir: string): number {
  let now = 0;
  let most = 0;
  for (const c of read(dir, "log")) most = Math.max(most, (now += c === "+" ? 1 : -1));
  return most;
}

function replays(dir: string): { pid: number; priority: number }[] {
  return read(dir, "started").trim().split("\n").map((line) => {
    const [pid, priority] = line.split(" ").map(Number) as [number, number];
    return { pid, priority };
  });
}

function alive(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

test("two runners started together: at most 4 replays at once, the second waits and says so", { skip }, async () => {
  const dir = home(["a1", "b2", "c3", "d4"]);
  try {
    const both = await Promise.all([start(dir, "one", [], overlap).done, start(dir, "two", [], overlap).done]);
    assert.equal(peak(dir), 4);
    assert.ok(replays(dir).every((r) => r.priority >= 10));
    assert.deepEqual(both.map((r) => r.status), [0, 0]);
    assert.equal(both.filter((r) => r.stderr.includes("waiting for")).length, 1);
    assert.match(both[0]?.stdout ?? "", /total +plain +events 4\/4\/16 +names 8 +vars 8\/4 +feet 4\/8\/8\ntotal +full +events 16\/16\/16 +names 4 /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a failing replay gives a non-zero exit; --compare marks a fall; --jobs cannot raise the cap", { skip }, async () => {
  const dir = home(["a1", "ff"]);
  try {
    const failed = await run(dir, "one");
    assert.equal(failed.status, 1);
    assert.match(failed.stdout, /ff +plain +FAILED/);
    assert.match(failed.stderr, /ff\.plain failed .*boom/s);
    writeFileSync(join(dir, "one", "a1.plain.txt"), "per-event:\n  attackStop: 4 4 4\n\nsummary: x\n");
    const compared = await run(dir, "two", "a1", "--compare", join(dir, "one"));
    assert.equal(compared.status, 0);
    assert.match(compared.stdout, /a1 +plain .*FALL same 4 -> 1\n/);
    assert.ok(!/a1 +full .*FALL/.test(compared.stdout));
    assert.equal((await run(dir, "three", "--jobs", "5")).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("kill -9 on a runner mid-replay: the next one waits for its replays, never more than 4", { skip }, async () => {
  const dir = home(["a1", "b2", "c3", "d4"]);
  try {
    const first = start(dir, "one", [], { STUB_MS: "3000" });
    await until(() => read(dir, "log") === "++++");
    first.child.kill("SIGKILL");
    await first.done;
    const next = await run(dir, "two");
    assert.equal(next.status, 0);
    assert.match(next.stderr, /waiting for/);
    assert.equal(peak(dir), 4);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("SIGTERM on a runner kills its replays", { skip }, async () => {
  const dir = home(["a1", "b2"]);
  try {
    const runner = start(dir, "one", [], { STUB_MS: "20000" });
    await until(() => read(dir, "log") === "++++");
    runner.child.kill("SIGTERM");
    assert.equal((await runner.done).status, 130);
    await until(() => !replays(dir).some((r) => alive(r.pid)), 5000);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--compare reads the folder only after the run writing it has ended", { skip }, async () => {
  const dir = home(["a1"]);
  try {
    mkdirSync(join(dir, "low", "src"), { recursive: true });
    writeFileSync(join(dir, "low", "src", "replay.ts"), stub.replace('"4 4"', '"0 0"'));
    mkdirSync(join(dir, "one"));
    writeFileSync(join(dir, "one", "a1.full.txt"), "per-event:\n  attackStop: 4 0 0\n\nsummary: x\n");
    const first = start(dir, "one", [], overlap);
    await until(() => read(dir, "log") !== "");
    const second = await run(dir, "two", "--compare", join(dir, "one"), "--engine", join(dir, "low"));
    await first.done;
    assert.match(second.stdout, /a1 +full .*FALL same 4 -> 0\n/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("names holding numbers are read from the line's end; bad arguments are refused before any replay", { skip }, async () => {
  const dir = home(["a1"]);
  try {
    mkdirSync(join(dir, "old"));
    writeFileSync(join(dir, "old", "a1.plain.txt"), "per-event:\n  x: 9 0 0: 4 4 4 first-divergence@7\n\nsummary: x\n");
    assert.match((await run(dir, "one", "--compare", join(dir, "old"))).stdout, /a1 +plain .*FALL same 4 -> 1\n/);
    rmSync(join(dir, "log"));
    for (const [args, message] of [
      [["-h"], /usage:/],
      [["--compare", join(dir, "nothing")], /no report in/],
    ] as const) {
      const refused = await run(dir, "two", ...args);
      assert.equal(refused.status, 2);
      assert.match(refused.stderr, message);
    }
    for (const name of ["12345678a", "12345678b"]) writeFileSync(join(dir, "skyrim-data-extracted", "clean", `${name}.jsonl`), "");
    const clash = await run(dir, "two");
    assert.equal(clash.status, 2);
    assert.match(clash.stderr, /start with 12345678/);
    assert.equal(read(dir, "log"), "");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
