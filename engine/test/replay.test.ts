// Hand-written fixtures (not game data): reuses test/fixtures/stepper (engine/test/graph.test.ts's
// own fixture) to check the replay harness itself — a trace generated from this package's own
// TraceWriter against this package's own Graph must replay with no divergence, and a trace
// hand-edited to disagree must be caught and reported as a mismatch.
import { test } from "node:test";
import assert from "node:assert/strict";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Loader } from "../../model/src/index.ts";
import { Graph } from "../src/graph.ts";
import { TraceWriter } from "../src/trace.ts";
import { runReplay, parseTrace, framesOf, firstGraphRecord, formatReport, replay } from "../src/replay.ts";

const here = dirname(fileURLToPath(import.meta.url));
const stepperRoot = join(here, "fixtures", "stepper");

function makeTraceText(): string {
  const loader = new Loader(stepperRoot);
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const graph = new Graph(bf);
  const writer = new TraceWriter(graph, { project: "StepperFixture", behavior: "Behaviors\\Main.hkx", actor: "00000001" });
  writer.step(1 / 60, {});
  writer.step(1 / 60, { events: ["Walk"] });
  writer.step(1 / 60, { events: ["Fall"] });
  return writer.text();
}

test("parseTrace/framesOf/firstGraphRecord read a trace's own records back", () => {
  const text = makeTraceText();
  const records = parseTrace(text);
  assert.equal(records[0]?.k, "run");
  const g = firstGraphRecord(records);
  assert.deepEqual(g, { actor: "00000001", graphIndex: 0, project: "StepperFixture", behavior: "Behaviors\\Main.hkx" });
  const frames = framesOf(records, g?.actor, g?.graphIndex);
  assert.equal(frames.length, 3);
  assert.deepEqual([...frames[1]?.inEvt ?? []], ["Walk"]);
  assert.deepEqual([...frames[1]?.outEvt ?? []], ["ExitedIdle", "EnteredWalking"]);
});

test("replaying a trace of this package's own Graph against a fresh Graph of the same fixture matches exactly", () => {
  const traceText = makeTraceText();
  const result = runReplay({ traceText, dataRoot: stepperRoot, behaviorPath: "behaviors/main.xml" });
  assert.equal(result.report.firstDivergence, undefined);
  assert.equal(result.report.framesCompared, 3);
  const walkStates = result.report.perEvent.get("EnteredWalking");
  assert.ok(walkStates);
  assert.equal(walkStates.tracePresent, 1);
  assert.equal(walkStates.enginePresent, 1);
  assert.equal(walkStates.bothSameFrame, 1);
  const report = formatReport(result);
  assert.match(report, /first divergence: none/);
});

test("a trace hand-edited to disagree with the engine is caught as a mismatch", () => {
  const traceText = makeTraceText();
  // Flip one out.evt name on frame 2 (Walk -> Fall) so it no longer matches what the engine
  // itself produces when replayed.
  const lines = traceText.split("\n").filter((l) => l !== "");
  const edited = lines.map((l) => {
    const rec = JSON.parse(l) as Record<string, unknown>;
    if (rec.k === "out.evt" && rec.n === "ExitedIdle") rec.n = "NotWhatHappened";
    return JSON.stringify(rec);
  });
  const result = runReplay({ traceText: edited.join("\n") + "\n", dataRoot: stepperRoot, behaviorPath: "behaviors/main.xml" });
  assert.notEqual(result.report.firstDivergence, undefined);
  const made_up = result.report.perEvent.get("NotWhatHappened");
  assert.ok(made_up);
  assert.equal(made_up.tracePresent, 1);
  assert.equal(made_up.enginePresent, 0);
  const exited = result.report.perEvent.get("ExitedIdle");
  assert.ok(exited);
  assert.equal(exited.tracePresent, 0);
  assert.equal(exited.enginePresent, 1);
});

test("out.evt is compared as a multiset, not a Set: two of the same name in one frame are not collapsed into one match", () => {
  const loader = new Loader(stepperRoot);
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const graph = new Graph(bf);
  // The engine emits "EnteredWalking" once on this transition; a trace claiming it fired
  // twice in the same frame must be reported as a mismatch (3 trace vs 1 engine), not as a
  // match just because the name is present in both.
  const report = replay(graph, [
    { f: 1, dt: 1 / 60, inVar: new Map(), inEvt: ["Walk"], outVar: new Map(), outEvt: ["ExitedIdle", "EnteredWalking", "EnteredWalking", "EnteredWalking"] },
  ]);
  const walking = report.perEvent.get("EnteredWalking");
  assert.ok(walking);
  assert.equal(walking.tracePresent, 3);
  assert.equal(walking.enginePresent, 1);
  assert.equal(walking.bothSameFrame, 1);
  assert.notEqual(report.firstDivergence, undefined);
});
