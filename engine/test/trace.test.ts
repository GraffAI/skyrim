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
