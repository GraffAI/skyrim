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

function loadFixture(dir: string): Graph {
  const loader = new Loader(join(here, "fixtures", dir));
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

// #682 item 5: the same wildcard-transition fixture, but FLAG_IS_LOCAL_WILDCARD instead of
// FLAG_IS_GLOBAL_WILDCARD, to test GUESS 5's claim that the two are treated the same.
test("a FLAG_IS_LOCAL_WILDCARD transition fires the same way as FLAG_IS_GLOBAL_WILDCARD (GUESS 5)", () => {
  const g = loadFixture("stepper-local-wildcard");
  g.step(1 / 60, { events: ["Walk"] });
  const r = g.step(1 / 60, { events: ["Fall"] });
  assert.deepEqual(g.states().get("RootSM"), { stateId: 2, name: "Falling" });
  assert.deepEqual(r.events.map((e) => e.name), []);
});

// Variable bindings (hkbVariableBindingSet): a clip's playbackSpeed tracks a bound variable.
test("a bound hkbClipGenerator.playbackSpeed reads the graph variable, not the stored constant", () => {
  const g = loadFixture("stepper-binding");
  const clip = g.behavior.graph.rootGenerator?.states[0]?.generator;
  assert.ok(clip);
  g.step(1 / 60); // fSpeedMult starts at 2 (fixture's own initial value)
  assert.ok(Math.abs((g.clipLocalTime(clip) ?? 0) - 2 / 60) < 1e-9, "bound speed (2), not the stored 1.0");
  g.step(1 / 60, { vars: { fSpeedMult: 0.5 } });
  assert.ok(Math.abs((g.clipLocalTime(clip) ?? 0) - (2 / 60 + 0.5 / 60)) < 1e-9, "the binding tracks a later write too");
});

// Behavior references (hkbBehaviorReferenceGenerator): a referenced graph is loaded and
// stepped as a child, with its own variables and events, and events propagate by name both
// ways (GUESS).
test("a state with a behavior reference loads and steps the referenced graph as a child", () => {
  const loader = new Loader(join(here, "fixtures", "stepper-behavior-ref"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const g = new Graph(bf);
  assert.deepEqual([...g.states()].sort(), [
    ["RootSM", { stateId: 0, name: "ToSub" }],
    ["SubSM", { stateId: 0, name: "SubIdle" }],
  ]);
  assert.equal(g.variable("fSpeed"), undefined, "the child's variables are not the parent's");
  const r = g.step(1 / 60, { events: ["SubWalk"] }); // declared only by the child
  assert.deepEqual(g.states().get("SubSM"), { stateId: 1, name: "SubWalking" });
  assert.deepEqual(r.events.map((e) => e.name), ["EnteredSubWalking"], "the child's own out-event surfaces on the parent's step()");
});

test("an event the child emits propagates up to the parent's own transitions (GUESS)", () => {
  const loader = new Loader(join(here, "fixtures", "stepper-behavior-ref"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const g = new Graph(bf);
  const r = g.step(1 / 60, { events: ["SubWalk"] }); // child: ToSub -> SubWalking, emits EnteredSubWalking
  assert.deepEqual(g.states().get("RootSM"), { stateId: 1, name: "ToldByChild" }, "the parent's own wildcard reacts to the child's event");
  assert.ok(r.events.some((e) => e.name === "EnteredSubWalking"));
});

// Transition conditions: the simple forms this package evaluates (GUESS).
test("a transition's simple condition (variable == constant) gates whether it fires", () => {
  const g = loadFixture("stepper-condition");
  const blocked = g.step(1 / 60, { events: ["Go"] }); // condition fGate == 1, fGate starts at 0
  assert.equal(g.states().get("RootSM")?.stateId, 0, "condition false: transition does not fire");
  assert.deepEqual(blocked.events, []);
  g.step(1 / 60, { vars: { fGate: 1 } });
  const allowed = g.step(1 / 60, { events: ["Go"] });
  assert.equal(g.states().get("RootSM")?.stateId, 1, "condition true: transition fires");
  assert.deepEqual(allowed.events.map((e) => e.name), ["Arrived"]);
});

test("an hkbExpressionCondition this package cannot parse is treated as always true (unsupported)", () => {
  const g = loadFixture("stepper-condition-unsupported");
  const r = g.step(1 / 60, { events: ["Go"] });
  assert.equal(g.states().get("RootSM")?.stateId, 1, "an unparseable expression does not block the transition");
  assert.deepEqual(r.events.map((e) => e.name), ["Arrived"]);
});
