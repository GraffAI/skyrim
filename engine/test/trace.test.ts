// Checks that this package's own emitted traces pass tools/trace/check in default mode
// (docs/trace-format.md; the project's clean spec). Hand-written fixture, not game data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { Loader } from "../../model/src/index.ts";
import { Graph } from "../src/graph.ts";
import { TraceWriter } from "../src/trace.ts";

const here = dirname(fileURLToPath(import.meta.url));
const stepperRoot = join(here, "fixtures", "stepper");
const skyrimRoot = join(here, "..", "..");
const checkScript = join(skyrimRoot, "tools", "trace", "check");

function runCheck(path: string, strict = false): { code: number; output: string } {
  try {
    const output = execFileSync("python3", ["-I", checkScript, ...(strict ? ["--strict"] : []), path], { encoding: "utf8" });
    return { code: 0, output };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, output: (err.stdout ?? "") + (err.stderr ?? "") };
  }
}

test("a trace of a short run passes tools/trace/check in default mode", () => {
  const loader = new Loader(stepperRoot);
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const graph = new Graph(bf);
  const writer = new TraceWriter(graph, { project: "StepperFixture", behavior: "Behaviors\\Main.hkx", actor: "00000001" });
  writer.step(1 / 60, { vars: { fSpeed: 2 } });
  writer.step(1 / 60, { events: ["Walk"] });
  writer.step(1 / 60, { events: ["Fall"] });

  const dir = mkdtempSync(join(tmpdir(), "skyrim-engine-trace-"));
  const file = join(dir, "trace.jsonl");
  try {
    writeFileSync(file, writer.text());
    const { code, output } = runCheck(file);
    assert.equal(code, 0, output);
    assert.match(output, /: ok /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Reviewer P2 fix (ship-review hold #268885 on PR #758): TraceWriter must write canonical
// lines (docs/trace-format.md "Canonical form"/"Value formatting"), not merely valid JSON a
// human reads the same way — a whole fixture's trace, covering every kind this package emits
// (run, graph, frame, dt, in.var, in.evt, out.evt, out.var), must pass --strict's own
// canonical-bytes check line by line, not just its type/range/pattern checks.
test("a trace of a whole fixture run passes tools/trace/check --strict (canonical bytes, every kind this package emits)", () => {
  const loader = new Loader(stepperRoot);
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const graph = new Graph(bf);
  const writer = new TraceWriter(graph, { project: "StepperFixture", behavior: "Behaviors\\Main.hkx", actor: "00000001" });
  writer.step(1 / 60, { vars: { fSpeed: 2, bMoving: true } }); // in.var on both a REAL and a BOOL variable
  writer.step(1 / 60, { events: ["Walk"] }); // in.evt, out.evt (ExitedIdle, EnteredWalking)
  writer.step(1 / 60, { events: ["Fall"] }); // a further in.evt/out.evt pair, further dt/frame lines
  writer.step(1 / 600); // a dt whose %.9g form needs more than one significant-digit style to get right

  const dir = mkdtempSync(join(tmpdir(), "skyrim-engine-trace-"));
  const file = join(dir, "trace.jsonl");
  try {
    writeFileSync(file, writer.text());
    const { code, output } = runCheck(file, true);
    assert.equal(code, 0, output);
    assert.match(output, /: ok /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Fix in passing: TraceWriter's `%.9g` and `t` formatting must round an exact tie to even
// (what C's and Python's own `%.9g`/`"%.6f"` do), not up (what JS's `toExponential`/`toFixed`
// do) — two values whose true decimal expansion lands exactly on the rounding boundary at 9
// significant digits (`%.9g`, via `in.var`/`out.var`/`dt.dt`) or at the 6th decimal place (`t`).
test("formatG9/formatT round an exact tie to even, not up", () => {
  const loader = new Loader(stepperRoot);
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);

  // 2**-13 = 0.0001220703125 exactly: a tie at the 9th significant digit (...031′5′). Rounding
  // up would give 0.000122070313 (odd last digit); round-to-even gives 0.000122070312 (even).
  const graph1 = new Graph(bf);
  const writer1 = new TraceWriter(graph1, { project: "X", behavior: "Y", actor: "00000001" });
  writer1.step(1 / 60, { vars: { fSpeed: Math.pow(2, -13) } });
  const line1 = writer1
    .text()
    .split("\n")
    .find((l) => l.includes('"k":"in.var"'));
  assert.match(line1 ?? "", /"v":0\.000122070312(?!5)/);

  // t = 0.0078125 exactly: a tie at the 6th decimal place (...812′5′). Rounding up would give
  // 0.007813 (odd last digit); round-to-even gives 0.007812 (even). dt=0.0078125 drives t
  // there in one step from t=0.
  const graph2 = new Graph(bf);
  const writer2 = new TraceWriter(graph2, { project: "X", behavior: "Y", actor: "00000001" });
  writer2.step(0.0078125, {});
  const line2 = writer2
    .text()
    .split("\n")
    .find((l) => l.startsWith('{"f":1,"t":'));
  assert.match(line2 ?? "", /^\{"f":1,"t":0\.007812,/);
});

// P3 fix (ship-review hold #283534 on PR #775): for 1e-7 < |t| < 1e-6, formatT must still
// match Python's "%.6f" rounding exactly, not collapse to "0.000000" regardless of what the
// digits past the 6th decimal place are. t=5.49e-7's own first significant digit falls past
// the 6th decimal place; its 7th digit (4) rounds the 6th (nothing yet, i.e. 0) up to 1:
// Python's "%.6f" % 5.49e-7 is "0.000001". dt=5.49e-7 drives t there in one step from t=0.
test("formatT matches Python's %.6f for 1e-7 < |t| < 1e-6 (does not collapse to 0.000000)", () => {
  const loader = new Loader(stepperRoot);
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);

  const graph = new Graph(bf);
  const writer = new TraceWriter(graph, { project: "X", behavior: "Y", actor: "00000001" });
  writer.step(5.49e-7, {});
  const line = writer
    .text()
    .split("\n")
    .find((l) => l.startsWith('{"f":1,"t":'));
  assert.match(line ?? "", /^\{"f":1,"t":0\.000001,/);
});
