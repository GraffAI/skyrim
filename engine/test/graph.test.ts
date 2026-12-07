// Hand-written fixtures (not game data): test/fixtures/stepper/behaviors/main.xml, a root
// state machine with an own-state transition, a wildcard transition, and enter/exit notify
// events; and model's own test/fixtures/tiny, reused for the variable round-trip.
import { test } from "node:test";
import assert from "node:assert/strict";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Loader } from "../../model/src/index.ts";
import { Graph } from "../src/graph.ts";

const here = dirname(fileURLToPath(import.meta.url));
const stepperRoot = join(here, "fixtures", "stepper");
const tinyRoot = join(here, "..", "..", "model", "test", "fixtures", "tiny");

function loadStepper(): Graph {
  const loader = new Loader(stepperRoot);
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  return new Graph(bf);
}

test("initial state: the machine starts in its startStateId's state", () => {
  const g = loadStepper();
  assert.deepEqual([...g.states()], [["RootSM", { stateId: 0, name: "Idle" }]]);
});

test("an event drives a state transition (Idle -> Walking on Walk)", () => {
  const g = loadStepper();
  const r = g.step(1 / 60, { events: ["Walk"] });
  assert.deepEqual(g.states().get("RootSM"), { stateId: 1, name: "Walking" });
  // exit Idle (ExitedIdle), enter Walking (EnteredWalking), in that order (GUESS 4).
  assert.deepEqual(r.events.map((e) => e.name), ["ExitedIdle", "EnteredWalking"]);
});

test("a wildcard transition fires (any state -> Falling on Fall)", () => {
  const g = loadStepper();
  g.step(1 / 60, { events: ["Walk"] }); // Idle -> Walking first, to show it fires from a non-start state too
  const r = g.step(1 / 60, { events: ["Fall"] });
  assert.deepEqual(g.states().get("RootSM"), { stateId: 2, name: "Falling" });
  assert.deepEqual(r.events.map((e) => e.name), [], "Falling and Walking declare no notify events");
});

test("enter/exit notify events are emitted on every transition", () => {
  const g = loadStepper();
  const r1 = g.step(1 / 60, { events: ["Walk"] });
  assert.deepEqual(r1.events.map((e) => e.name), ["ExitedIdle", "EnteredWalking"]);
  const r2 = g.step(1 / 60, { events: ["Fall"] }); // wildcard: Walking has no exit notify events
  assert.deepEqual(r2.events.map((e) => e.name), []);
});

test("an event not matching any transition is a no-op", () => {
  const g = loadStepper();
  const r = g.step(1 / 60, { events: ["EnteredIdle"] }); // a notify event, not a transition trigger
  assert.equal(g.states().get("RootSM")?.stateId, 0);
  assert.deepEqual(r.events, []);
});

test("variables round-trip: set, read back, and only a real change is reported", () => {
  const g = loadStepper();
  assert.equal(g.variable("fSpeed"), 0);
  assert.equal(g.variable("bMoving"), false);
  const r1 = g.step(1 / 60, { vars: { fSpeed: 3.5, bMoving: true } });
  assert.equal(g.variable("fSpeed"), 3.5);
  assert.equal(g.variable("bMoving"), true);
  assert.deepEqual(r1.vars, [
    { name: "fSpeed", value: 3.5, prev: 0 },
    { name: "bMoving", value: true, prev: false },
  ]);
  const r2 = g.step(1 / 60, { vars: { fSpeed: 3.5 } }); // same value: no out.var
  assert.deepEqual(r2.vars, []);
});

test("variables round-trip on the tiny fixture: a REAL and a VECTOR4 initial value", () => {
  const loader = new Loader(tinyRoot);
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const g = new Graph(bf);
  assert.equal(g.variable("fSpeed"), 1, "word 1065353216 is float32 1.0");
  assert.deepEqual(g.variable(" leadingSpace"), [1, 2, 3, 4]);
});

test("hkbClipGenerator accumulates local time and has no pose", () => {
  const g = loadStepper();
  const clip = g.behavior.graph.rootGenerator?.states[0]?.generator;
  assert.ok(clip);
  assert.equal(g.clipLocalTime(clip), undefined, "not yet advanced");
  g.step(1 / 60);
  assert.ok(Math.abs((g.clipLocalTime(clip) ?? 0) - 1 / 60) < 1e-9);
  g.step(1 / 60);
  assert.ok(Math.abs((g.clipLocalTime(clip) ?? 0) - 2 / 60) < 1e-9, "accumulates, never resets (GUESS 6)");
});

test("an unknown event name is ignored, not an error", () => {
  const g = loadStepper();
  const r = g.step(1 / 60, { events: ["NoSuchEvent"] });
  assert.equal(g.states().get("RootSM")?.stateId, 0);
  assert.deepEqual(r.events, []);
});

test("declaredVariables/declaredEvents expose the graph's own dictionary", () => {
  const g = loadStepper();
  assert.deepEqual(g.declaredVariables(), [
    { name: "fSpeed", type: "real" },
    { name: "bMoving", type: "bool" },
  ]);
  assert.deepEqual(g.declaredEvents(), ["Walk", "Fall", "EnteredIdle", "ExitedIdle", "EnteredWalking"]);
});
