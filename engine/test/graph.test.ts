// Hand-written fixtures (not game data): test/fixtures/stepper/behaviors/main.xml, a root
// state machine with an own-state transition, a wildcard transition, and enter/exit notify
// events; and model's own test/fixtures/tiny, reused for the variable round-trip.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { graphNodes, Loader } from "../../model/src/index.ts";
import { Graph } from "../src/graph.ts";
import { TraceWriter } from "../src/trace.ts";
import type { HkObject } from "../../model/src/generated/classes.ts";

const here = dirname(fileURLToPath(import.meta.url));
const stepperRoot = join(here, "fixtures", "stepper");
const tinyRoot = join(here, "..", "..", "model", "test", "fixtures", "tiny");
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

// A trace's own evidence (the M78 addendum, "confirmed/refuted by the first crossed trace",
// GUESS 7) settles this test's previous assertion the other way: no variable in the first
// real trace ever carries both an `in.var` and an `out.var` in the same frame, so applying
// `inputs.vars` must update storage without producing an `out.var` for that write itself —
// `out.var` means the value changed through the step's own graph update, not merely that the
// caller handed in a new value for it.
test("variables round-trip: set, read back, but an inputs.vars write itself produces no out.var", () => {
  const g = loadStepper();
  assert.equal(g.variable("fSpeed"), 0);
  assert.equal(g.variable("bMoving"), false);
  const r1 = g.step(1 / 60, { vars: { fSpeed: 3.5, bMoving: true } });
  assert.equal(g.variable("fSpeed"), 3.5);
  assert.equal(g.variable("bMoving"), true);
  assert.deepEqual(r1.vars, []);
  const r2 = g.step(1 / 60, { vars: { fSpeed: 3.5 } }); // same value: no out.var either way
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
  assert.equal(g.clipLocalTime(clip), 0, "active from the start, not yet advanced");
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

// "Not done" item 3 fix (M78 addendum, confirmed by the first crossed trace): a state machine
// nested directly inside another state's own generator subtree (no hkbBehaviorReferenceGenerator
// in between) is found and stepped only while that outer state is current — Idle's own InnerSM
// is active from the start and its acyclic trigger fires at local time 0; Walking's own
// OtherSM (an identical shape) is never entered this test, so its own trigger never fires and
// it never even appears in `states()`.
test("a state machine nested directly under another state's generator is stepped only while that state is current", () => {
  const g = loadFixture("stepper-nested-machine");
  assert.deepEqual(g.states(), new Map([["RootSM", { stateId: 0, name: "Idle" }], ["InnerSM", { stateId: 0, name: "InnerOnly" }]]));
  const r = g.step(1 / 60, {});
  assert.deepEqual(r.events.map((e) => e.name), ["InnerFired"]);
  assert.equal(g.states().get("OtherSM"), undefined, "OtherSM, under the never-entered Walking state, is never found");
});

// A nested machine is dropped with the state that holds it (GUESS 22) and starts over when
// that state is entered again: InnerClip is one fresh clip, advanced by one dt per step, never
// by a second instance of the same machine (PR #775's own bug).
test("re-entering a state starts its nested machine over, once", () => {
  const g = loadFixture("stepper-nested-machine");
  function findClip(start: unknown, name: string): unknown {
    const seen = new Set<unknown>();
    const stack: unknown[] = [start];
    while (stack.length > 0) {
      const o = stack.pop();
      if (o === undefined || o === null || seen.has(o)) continue;
      seen.add(o);
      const rec = o as Record<string, unknown>;
      if (rec.$class === "hkbClipGenerator" && rec.name === name) return o;
      for (const v of Object.values(rec)) {
        if (v === null || typeof v !== "object") continue;
        if (Array.isArray(v)) {
          for (const x of v) if (x !== null && typeof x === "object" && "$class" in x) stack.push(x);
          continue;
        }
        if ("$class" in (v as object)) stack.push(v);
      }
    }
    return undefined;
  }
  const innerClip = findClip(g.behavior.graph.rootGenerator, "InnerClip") as HkObject | undefined;
  assert.ok(innerClip, "fixture must have an InnerClip node");

  g.step(1 / 60, {}); // Idle entered for the first time: InnerSM found, InnerFired fires once
  g.step(1 / 60, { events: ["Walk"] }); // Idle -> Walking
  const r3 = g.step(1 / 60, { events: ["Back"] }); // Walking -> Idle: Idle re-entered
  assert.deepEqual(r3.events.map((e) => e.name), ["InnerFired"], "a fresh InnerClip: its trigger at its start fires again");
  const before = g.clipLocalTime(innerClip) ?? 0;
  g.step(1 / 60, {});
  const after = g.clipLocalTime(innerClip) ?? 0;
  assert.ok(Math.abs(after - before - 1 / 60) < 1e-9, `InnerClip must advance by exactly one dt per step after re-entry, not more (advanced by ${after - before})`);
});

// `engine/docs/replay-1.md`'s sole cause of every spurious out.evt the first real replay
// reported: an hkbManualSelectorGenerator's `generators` are all alternatives, not all
// active at once -- only the one named by `selectedGeneratorIndex` (read through its own
// variable binding) is walked and stepped.
test("hkbManualSelectorGenerator steps only its selectedGeneratorIndex branch, read through its binding", () => {
  const g0 = loadFixture("stepper-selector");
  const r0 = g0.step(1 / 60, {});
  assert.deepEqual(r0.events.map((e) => e.name), ["FiredA"], "which=0 (the initial value): only ClipA's trigger fires");

  const g1 = loadFixture("stepper-selector");
  const r1 = g1.step(1 / 60, { vars: { which: 1 } });
  assert.deepEqual(r1.events.map((e) => e.name), ["FiredB"], "which=1: only ClipB's trigger fires, never both");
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
  assert.equal(g.variable("fSpeed"), undefined, "declared by neither graph");
  const r = g.step(1 / 60, { events: ["SubWalk"] }); // declared only by the child
  assert.deepEqual(r.events.map((e) => e.name), ["EnteredSubWalking"], "the child's own out-event surfaces on the parent's step()");
  // The parent's own transition takes that event (GUESS 20), and leaving the state drops the child.
  assert.deepEqual([...g.states()], [["RootSM", { stateId: 1, name: "ToldByChild" }]]);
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

// Clip triggers (006 M78 addendum item 1, docs/design/006-m78-stepper-v0.md): an acyclic
// trigger fires once when local time crosses it; a cyclic one, given a known duration and
// MODE_LOOPING, fires once per loop it crosses (GUESS, engine/README.md "Guessed semantics"
// "Clip triggers").
test("a clip's acyclic trigger fires once when local time crosses it, never again", () => {
  const g = loadFixture("stepper-clip-trigger");
  // step to 0.4s: below the acyclic trigger's localTime (0.5)
  g.step(0.4);
  const r1 = g.step(0.2); // crosses 0.5 (acyclic "Once") — also crosses the cyclic one again, no duration given
  assert.ok(r1.events.some((e) => e.name === "Once"));
  const r2 = g.step(0.2); // local time now well past 0.5; acyclic trigger must not refire
  assert.ok(!r2.events.some((e) => e.name === "Once"));
});

test("a clip's cyclic trigger with no known duration still fires at most once (GUESS: no wrap without a duration)", () => {
  const g = loadFixture("stepper-clip-trigger");
  g.step(0.3); // crosses the cyclic trigger's localTime (0.25) once
  const r1Events = g.step(0.3).events.map((e) => e.name); // local time now > 0.25 again, but no duration: no second fire
  assert.ok(!r1Events.includes("EveryLoop"));
});

test("a clip's cyclic trigger fires once per loop when the caller supplies the clip's duration", () => {
  const loader = new Loader(join(here, "fixtures", "stepper-clip-trigger"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const g = new Graph(bf, undefined, { clipDurations: new Map([["Animations\\Run.hkx", 1.0]]) });
  // duration 1.0s, trigger at localTime 0.25: crossed at t=0.25, t=1.25, t=2.25, ...
  g.step(0.25); // crosses once (t: 0 -> 0.25)
  let fires = 0;
  for (let i = 0; i < 4; i++) fires += g.step(0.25).events.filter((e) => e.name === "EveryLoop").length; // t: 0.25 -> 1.25, crossing one loop boundary
  assert.ok(fires >= 1, "at least one further crossing fired with a known duration");
});

// GUESS 19 (engine/README.md, engine/docs/blend-1.md): a clip generator with no own triggers
// (triggers: null, the shape MT_Behavior.hkx's forward-locomotion clips have) fires from a
// caller-supplied animTriggers table instead, keyed by the clip generator's own name.
test("a clip with triggers: null fires from GraphOptions.animTriggers, keyed by the clip's own name", () => {
  const loader = new Loader(join(here, "fixtures", "stepper-clip-animdata"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const animTriggers = new Map([["RunClip", [{ eventName: "FootLeft", localTime: 0.2 }, { eventName: "FootRight", localTime: 0.7 }]]]);
  const g = new Graph(bf, undefined, { animTriggers });
  const r1 = g.step(0.3); // crosses 0.2 (FootLeft), not yet 0.7
  assert.deepEqual(r1.events.map((e) => e.name), ["FootLeft"]);
  const r2 = g.step(0.5); // local time now 0.8: crosses 0.7 (FootRight)
  assert.deepEqual(r2.events.map((e) => e.name), ["FootRight"]);
  // no known duration, not MODE_LOOPING-with-duration: each fires at most once, ever (GUESS 11).
  const r3 = g.step(1.0);
  assert.deepEqual(r3.events.map((e) => e.name), []);
});

test("a clip listed in animTriggers takes its triggers from there alone", () => {
  const loader = new Loader(join(here, "fixtures", "stepper-clip-trigger"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  // RunClip's own triggers fire "Once"/"EveryLoop"; the list names only "EveryLoop".
  const animTriggers = new Map([["RunClip", [{ eventName: "EveryLoop", localTime: 0.1 }]]]);
  const g = new Graph(bf, undefined, { animTriggers });
  assert.deepEqual(g.step(0.6).events.map((e) => e.name), ["EveryLoop"]);
});

// Modifiers (006 M78 addendum item 2, docs/design/006-m78-stepper-v0.md): hkbModifierGenerator
// wires a modifier in alongside its generator; a few modifier classes whose job is plain from
// their fields are implemented (GUESS, engine/README.md "Guessed semantics" "Modifiers").
test("hkbEvaluateExpressionModifier writes its expression's result to the assigned variable and fires the assigned event", () => {
  const g = loadFixture("stepper-modifier-expr");
  assert.equal(g.variable("bOut"), false);
  const r1 = g.step(1 / 60); // fGate starts 0: "fGate == 1" is false
  assert.equal(g.variable("bOut"), false);
  assert.deepEqual(r1.vars, [], "bOut already false: no out.var");
  assert.ok(r1.events.some((e) => e.name === "Fired"), "the assignment event fires every step the expression is evaluated (GUESS)");
  const r2 = g.step(1 / 60, { vars: { fGate: 1 } });
  assert.equal(g.variable("bOut"), true);
  assert.ok(r2.vars.some((v) => v.name === "bOut" && v.value === true));
  assert.ok(r2.events.some((e) => e.name === "Fired"));
});

test("BSEventEveryNEventsModifier counts a checked event and fires its own event once the threshold is reached", () => {
  const g = loadFixture("stepper-modifier-event");
  const r1 = g.step(1 / 60, { events: ["Tick"] }); // count 1 of 2
  assert.deepEqual(r1.events.map((e) => e.name), []);
  const r2 = g.step(1 / 60, { events: ["Tick"] }); // count 2 of 2: fires
  assert.deepEqual(r2.events.map((e) => e.name), ["Overflow"]);
  const r3 = g.step(1 / 60, { events: ["Tick"] }); // resets to 0, counts 1 again
  assert.deepEqual(r3.events.map((e) => e.name), []);
});

// Reviewer P2 fixes (ship-review hold #268885 on PR #758), each with its own fixture.

// P2 #1: hkbEvaluateExpressionModifier must write the target variable's own declared type,
// not a bare JS boolean, so a REAL-typed target's out.var passes --strict.
test("hkbEvaluateExpressionModifier writes 0/1 to a REAL-typed target, not a JS boolean", () => {
  const g = loadFixture("stepper-modifier-expr-real");
  assert.equal(g.variable("fOut"), 0);
  const r1 = g.step(1 / 60); // fGate starts 0: "fGate == 1" is false
  assert.ok(r1.vars.every((v) => v.name !== "fOut"), "fOut already 0: no out.var");
  const r2 = g.step(1 / 60, { vars: { fGate: 1 } });
  const fOut = r2.vars.find((v) => v.name === "fOut");
  assert.ok(fOut, "fOut changed");
  assert.equal(typeof fOut?.value, "number", "a REAL-typed target gets a number, never a boolean");
  assert.equal(fOut?.value, 1);
  assert.equal(g.variable("fOut"), 1);
});

test("hkbEvaluateExpressionModifier's REAL-typed out.var passes tools/trace/check --strict", () => {
  const loader = new Loader(join(here, "fixtures", "stepper-modifier-expr-real"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const graph = new Graph(bf);
  const writer = new TraceWriter(graph, { project: "StepperFixture", behavior: "Behaviors\\Main.hkx", actor: "00000001" });
  writer.step(1 / 60);
  writer.step(1 / 60, { vars: { fGate: 1 } }); // fOut flips 0 -> 1: an out.var on a REAL-typed variable

  const dir = mkdtempSync(join(tmpdir(), "skyrim-engine-trace-"));
  const file = join(dir, "trace.jsonl");
  try {
    writeFileSync(file, writer.text());
    const { code, output } = runCheck(file, true);
    assert.equal(code, 0, output);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// P2 #2: BSEventOnFalseToTrueModifier must read bVariableToTestN through the node's own
// variableBindingSet, not the stored constant (which this fixture leaves false forever).
test("BSEventOnFalseToTrueModifier reads its test variable through a binding, not the stored constant", () => {
  const g = loadFixture("stepper-modifier-falsetotrue-bound");
  const r1 = g.step(1 / 60); // bGate starts false: the stored bVariableToTest1 is also false, so no fire either way
  assert.deepEqual(r1.events.map((e) => e.name), []);
  const r2 = g.step(1 / 60, { vars: { bGate: true } }); // false -> true: must fire, reading the binding
  assert.ok(r2.events.some((e) => e.name === "Fired"), "the bound variable's false-to-true transition fires the event");
  const r3 = g.step(1 / 60); // stays true: no second fire
  assert.deepEqual(r3.events.map((e) => e.name), []);
});

// P2 #3: BSEventEveryNEventsModifier must count each occurrence of the checked event, not
// just whether it occurred this step — two "Tick"s in one step count as 2 — and must also
// count an occurrence the graph itself emits during the same step (not only inputs.events).
test("BSEventEveryNEventsModifier counts each occurrence, including two in one step", () => {
  const g = loadFixture("stepper-modifier-event");
  const r1 = g.step(1 / 60, { events: ["Tick", "Tick"] }); // two occurrences in one step: count reaches 2, fires once
  assert.deepEqual(r1.events.map((e) => e.name), ["Overflow"]);
  const r2 = g.step(1 / 60, { events: ["Tick"] }); // count 1 of 2 again, after the reset
  assert.deepEqual(r2.events.map((e) => e.name), []);
});

test("BSEventEveryNEventsModifier counts an occurrence the graph itself emits this step, not only external inputs", () => {
  // Idle has a self-transition on "Walk" whose own enterNotifyEvents fires "Ping" every time
  // the state is (re-)entered; a modifier counting "Ping" must see that internally-produced
  // event the same step a transition emits it, not only an event delivered via inputs.events.
  const loader = new Loader(join(here, "fixtures", "stepper-modifier-internal-event"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const g = new Graph(bf);
  const r1 = g.step(1 / 60, { events: ["Walk"] }); // self-transition fires, enters Idle again, emits Ping: occurrence 1 of 2
  assert.ok(r1.events.some((e) => e.name === "Ping"));
  assert.ok(!r1.events.some((e) => e.name === "Overflow"));
  const r2 = g.step(1 / 60, { events: ["Walk"] }); // Ping again: occurrence 2 of 2, fires Overflow the same step
  assert.ok(r2.events.some((e) => e.name === "Ping"));
  assert.ok(r2.events.some((e) => e.name === "Overflow"));
});

// P2 #4: a trigger at exactly the clip's start local time must fire on the clip's first
// step, and (looped with a known duration) on every subsequent loop boundary, with no
// double-fire or one-period-late error at the seam.
test("a clip trigger at local time 0 fires on the clip's very first step (acyclic)", () => {
  const g = loadFixture("stepper-clip-trigger-start");
  const r1 = g.step(1 / 60); // local time goes 0 -> 1/60: must cross the trigger AT 0, the start, not just after it
  assert.ok(r1.events.some((e) => e.name === "AtStart"));
  const r2 = g.step(1 / 60);
  assert.ok(!r2.events.some((e) => e.name === "AtStart"), "acyclic: never fires again");
});

test("a clip trigger at local time 0 fires once per loop, with no double-fire or one-period-late error at the seam", () => {
  const loader = new Loader(join(here, "fixtures", "stepper-clip-trigger-start"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  const g = new Graph(bf, undefined, { clipDurations: new Map([["Animations\\Run.hkx", 0.1]]) });
  const fires: number[] = [];
  for (let i = 0; i < 10; i++) fires.push(g.step(0.05).events.filter((e) => e.name === "Loop").length); // 10 steps of 0.05s = 0.5s = 5 loops of duration 0.1
  assert.equal(fires[0], 1, "the very first step crosses local time 0: must fire immediately, not one period late");
  assert.ok(
    fires.every((n) => n <= 1),
    "never more than one fire per step here (no double-fire at the seam): " + JSON.stringify(fires),
  );
  const total = fires.reduce((a, b) => a + b, 0);
  assert.equal(total, 5, "exactly one fire per loop boundary crossed over 0.5s at duration 0.1 (5 loops), none missed or doubled");
});

// engine/docs/replay-2.md GUESS 17: BSSpeedSamplerModifier relays goalSpeed to speedOut,
// each read/written through its own variableBindingSet (Speed/SpeedSampled here), while
// `enable` holds; no relay, and no write at all, once `enable` goes false.
test("BSSpeedSamplerModifier relays goalSpeed to speedOut through their bindings, gated on enable", () => {
  const g = loadFixture("stepper-modifier-speedsampler");
  const r1 = g.step(1 / 60, { vars: { Speed: 42 } });
  assert.ok(
    r1.vars.some((v) => v.name === "SpeedSampled" && v.value === 42),
    "SpeedSampled relays Speed's new value the same step",
  );
  const r2 = g.step(1 / 60, { vars: { Speed: 42, SamplerEnable: false } }); // enable goes false: no further relay
  assert.ok(!r2.vars.some((v) => v.name === "SpeedSampled"), "no out.var once enable is false, even though Speed is unchanged");
  const r3 = g.step(1 / 60, { vars: { Speed: 7, SamplerEnable: false } }); // still disabled: Speed changes, SpeedSampled does not follow
  assert.ok(!r3.vars.some((v) => v.name === "SpeedSampled"), "disabled: speedOut does not track a new goalSpeed either");
  const r4 = g.step(1 / 60, { vars: { SamplerEnable: true } }); // re-enabled: relays again, from the last Speed value (7)
  assert.ok(
    r4.vars.some((v) => v.name === "SpeedSampled" && v.value === 7),
    "re-enabled: relays the current goalSpeed",
  );
});

// engine/docs/replay-3.md GUESS 18: hkbEventDrivenModifier is wiring around an
// activate/deactivate event gate, not a modifier with its own behavior — its wrapped
// modifier (here a BSEventEveryNEventsModifier) only steps while active, starting from
// activeByDefault (false in this fixture).
test("hkbEventDrivenModifier gates its wrapped modifier on an activate/deactivate event pair", () => {
  const g = loadFixture("stepper-modifier-eventdriven");
  const r1 = g.step(1 / 60, { events: ["Tick", "Tick"] }); // inactive by default: two Ticks, no count at all
  assert.deepEqual(r1.events.map((e) => e.name), [], "inactive: the wrapped EveryN modifier does not even see the Ticks");
  const r2 = g.step(1 / 60, { events: ["Activate", "Tick"] }); // now active: counts 1 of 2
  assert.deepEqual(r2.events.map((e) => e.name), []);
  const r3 = g.step(1 / 60, { events: ["Tick"] }); // still active: counts 2 of 2, fires
  assert.deepEqual(r3.events.map((e) => e.name), ["Overflow"]);
  const r4 = g.step(1 / 60, { events: ["Deactivate", "Tick", "Tick"] }); // deactivated: two more Ticks, no count
  assert.deepEqual(r4.events.map((e) => e.name), [], "deactivated: no further counting even with two Ticks delivered");
  const r5 = g.step(1 / 60, { events: ["Activate", "Deactivate"] }); // both in one step: deactivate wins (GUESS)
  assert.deepEqual(r5.events.map((e) => e.name), []);
  const r6 = g.step(1 / 60, { events: ["Tick", "Tick"] }); // confirms r5 left it inactive: no count
  assert.deepEqual(r6.events.map((e) => e.name), [], "activate+deactivate in the same step: deactivate wins, stays inactive");
});

// GUESS 31: an event matches whatever its letter case; what comes out keeps the graph's spelling.
test("event names match regardless of case, and emitted names keep the graph's spelling", () => {
  const r = loadStepper().step(1 / 60, { events: ["wALK"] });
  assert.deepEqual(r.events.map((e) => e.name), ["ExitedIdle", "EnteredWalking"]);

  // A trigger from the animation data, spelled unlike the graph's declaration.
  const bf = new Loader(join(here, "fixtures", "stepper-selector")).behavior("behaviors/main.xml");
  assert.ok(bf);
  const clip = new Graph(bf, undefined, { animTriggers: new Map([["ClipA", [{ eventName: "fireda", localTime: 0 }]]]) });
  assert.deepEqual(clip.step(1 / 60).events.map((e) => e.name), ["FiredA"]);
});

// Two events may differ only in case (`idleFreaSorrowLoopEnter`): a graph's own spelling wins.
test("a spelling the graph declares names that event alone", () => {
  const bf = new Loader(stepperRoot).behavior("behaviors/main.xml");
  assert.ok(bf);
  const data = bf.graph.data as unknown as { eventInfos: unknown[]; stringData: { eventNames: string[] } };
  data.stringData.eventNames.push("walk");
  data.eventInfos.push(data.eventInfos[0]);
  const g = new Graph(bf);
  assert.deepEqual(g.step(1 / 60, { events: ["walk"] }).events, [], "not the transition on Walk");
  assert.equal(g.step(1 / 60, { events: ["WALK"] }).events.length, 2, "a spelling it does not declare matches any case");
});

// GUESS 32: the cyclic blend generator's bound `fBlendParameter` picks the child of the blender
// under it, whose own `blendParameter` is unbound and 0; the axis wraps.
test("a BSCyclicBlendTransitionGenerator's bound fBlendParameter picks the blender's child", () => {
  const fired = (direction: number) =>
    loadFixture("stepper-cyclic-blend").step(1 / 60, { vars: { Direction: direction } }).events.map((e) => e.name);
  assert.deepEqual(fired(0.25), ["Right"]);
  assert.deepEqual(fired(0.75), ["Left"]);
  assert.deepEqual(fired(0.05), ["Forward"], "nearest to the child at weight 1, across the wrap");
});

// GUESS 33: a bound `startTime` replaces the stored one, alone and as a synchronised start.
test("a bound hkbClipGenerator.startTime reads the graph variable, not the stored constant", () => {
  for (const synchronised of [true, false]) {
    const bf = new Loader(join(here, "fixtures", "stepper-start-time")).behavior("behaviors/main.xml");
    const blender = bf?.graph.rootGenerator?.states[0]?.generator as { flags: number; children: { generator: HkObject }[] };
    if (!synchronised) blender.flags = 16;
    const clip = blender.children[0]!.generator;
    for (const value of [0, 0.5]) {
      const g = new Graph(bf!);
      g.step(1 / 60, { vars: { attackIntroLength: value } });
      assert.ok(Math.abs((g.clipLocalTime(clip) ?? -1) - (value + 1 / 60)) < 1e-9, `synchronised=${synchronised} start ${value}`);
    }
  }
});

// The speed blend (GUESS 25, 34-36, 38): Walk (2 s, weight 100) and Run (1 s, weight 300).
function speedBlend(flags = 17, clip: object = {}, triggers?: ReadonlyMap<string, [number | number[] | null, number]>, fixture = "stepper-speed-blend") {
  const bf = new Loader(join(here, "fixtures", fixture)).behavior("behaviors/main.xml");
  assert.ok(bf);
  const blender = (bf.graph.rootGenerator as unknown as { states: { generator: { flags: number; children: { generator: object }[] } }[] }).states[0]!.generator;
  blender.flags = flags;
  if (flags & 32) Object.assign(blender, { maxCyclicBlendParameter: 400 }); // Walk, at 100, comes round after Run
  for (const child of blender.children) Object.assign(child.generator, clip);
  const feet = (left: number | number[] | null, right: number) => [
    ...[left ?? []].flat().map((localTime) => ({ eventName: "FootLeft", localTime })),
    { eventName: "FootRight", localTime: right },
  ];
  const g = new Graph(bf, undefined, {
    animDurations: new Map([["Walk", 2], ["Run", 1]]),
    animTriggers: new Map([["Walk", feet(...(triggers?.get("Walk") ?? [0.4, 1.4]))], ["Run", feet(...(triggers?.get("Run") ?? [0.4, 0.9]))]]),
  });
  /** `[time, name]` of every event over `seconds`, at `speed(time)`. */
  return (seconds: number, speed: (t: number) => number, events?: ReadonlyMap<number, string>) => {
    const out: [number, string][] = [];
    for (let i = 0; i < seconds * 100; i++) {
      const inputs = { vars: { Speed: speed(i / 100) }, events: events?.has(i) ? [events.get(i)!] : [] };
      for (const e of g.step(0.01, inputs).events) out.push([(i + 1) / 100, e.name]);
    }
    return out;
  };
}

const near = (got: [number, string][], want: [number, string][]) => {
  assert.deepEqual(got.map((e) => e[1]), want.map((e) => e[1]));
  got.forEach(([t], i) => assert.ok(Math.abs(t - want[i]![0]) < 0.015, `event ${i} at ${t}, expected ${want[i]![0]}`));
};

test("a synchronised blend mixes its two children's cycle lengths and trigger places by weight", () => {
  // Halfway: a 1.5 s cycle; FootLeft at (0.2 + 0.4) / 2 = 0.3 of it, FootRight at (0.7 + 0.9) / 2 = 0.8.
  near(speedBlend()(3, () => 200), [[0.45, "FootLeft"], [1.2, "FootRight"], [1.95, "FootLeft"], [2.7, "FootRight"]]);
  near(speedBlend()(2, () => 100), [[0.4, "FootLeft"], [1.4, "FootRight"]]); // on a child: it alone
  near(speedBlend()(1, () => 999), [[0.4, "FootLeft"], [0.9, "FootRight"]]); // beyond the last
});

test("round a wrapping axis the second-listed child turns its FootLeft onto the first's (GUESS 67)", () => {
  // Walk (listed first): FootLeft 0.2 of its cycle, FootRight 0.7. Run: 0.7 and 0.1, so it turns half
  // a cycle, to 0.2 and 0.6, whether its share is the smaller (150) or the larger (250, and 350,
  // where the axis comes round and Run is the lower of the pair).
  const turned = () => speedBlend(49, {}, new Map([["Run", [0.7, 0.1]]]));
  near(turned()(1.3, () => 150), [[0.35, "FootLeft"], [1.18, "FootRight"]]);
  near(turned()(1.0, () => 250), [[0.25, "FootLeft"], [0.78, "FootRight"]]);
  near(turned()(1.0, () => 350), [[0.25, "FootLeft"], [0.78, "FootRight"]]);
  // A child with no FootLeft stays as it is: FootRight 0.4 of the way round from 0.7 to 0.1.
  near(speedBlend(49, {}, new Map([["Run", [null, 0.1]]]))(1.6, () => 150), [[0.35, "FootLeft"], [1.4, "FootRight"]]);
});

test("a turn is measured from the lowest place any FootLeft holds (GUESS 67)", () => {
  // Run: FootLeft 0.9 (listed first) and 0.7, FootRight 0.1. 0.7 goes to Walk's 0.2, so the other
  // lands at 0.4, where Walk has none to mix it with.
  near(speedBlend(49, {}, new Map([["Run", [[0.9, 0.7], 0.1]]]))(1.3, () => 150), [[0.35, "FootLeft"], [0.7, "FootLeft"], [1.18, "FootRight"]]);
});

test("a blend of single-play children is not turned (GUESS 67)", () => {
  // Places mixed as they are: FootLeft a quarter of the way from 0.2 to 0.7, FootRight from 0.7 to 0.1.
  near(speedBlend(49, { mode: "MODE_SINGLE_PLAY" }, new Map([["Run", [0.7, 0.1]]]))(1.7, () => 150), [[0.57, "FootLeft"], [0.96, "FootRight"]]);
});

test("a changing mix fires each event once a cycle, neither skipped nor repeated", () => {
  // The speed sweeps up and down under the clock.
  const got = speedBlend()(20, (t) => 200 + 100 * Math.sin(t * 40)).map((e) => e[1]);
  assert.ok(got.length >= 24);
  got.forEach((name, i) => assert.equal(name, i % 2 === 0 ? "FootLeft" : "FootRight", `event ${i}`));
});

test("a step keeps the place it had when it joined the running blend (GUESS 36)", () => {
  // Joins halfway (FootLeft 0.3, FootRight 0.8 of the cycle), then walks on the 2 s cycle alone:
  // the places stay, where the walk clip's own are 0.2 and 0.7.
  near(speedBlend()(4, (t) => (t < 0.1 ? 200 : 100)), [[0.57, "FootLeft"], [1.57, "FootRight"], [2.57, "FootLeft"], [3.57, "FootRight"]]);
});

test("a blend a transition drops carries its cycle on, silently, for the blend time (GUESS 38)", () => {
  const kept = () => speedBlend(17, {}, undefined, "stepper-kept-blend");
  const restart = (after: number) => new Map([[30, "Stop"], [30 + after, "Go"]]);
  // Walk alone, FootLeft at 0.4 of 2 s. Stopped at 0.3, started 0.2 later: it passed 0.4 unheard
  // while stopped, and FootRight is where it would have been.
  near(kept()(1.6, () => 100, restart(20)), [[1.4, "FootRight"]]);
  // Started 0.4 later, past the blend time: the cycle starts again, at 0.7.
  near(kept()(1.6, () => 100, restart(40)), [[1.1, "FootLeft"]]);
});

/** stepper-blend-return with Walk alone: 2 s long, single-play, FootLeft at 0.4 and FootRight at
 * 1.4. Gives each event raised over `seconds`, at its time, `inputs` by the second they arrive. */
function blendReturn(seconds: number, inputs: Record<string, string | string[]>, fixture = "stepper-blend-return", right = 1.4): [number, string][] {
  const bf = new Loader(join(here, "fixtures", fixture)).behavior("behaviors/main.xml");
  assert.ok(bf);
  for (const o of graphNodes(bf)) if (o.$class === "hkbClipGenerator") (o as unknown as { mode: string }).mode = "MODE_SINGLE_PLAY";
  const g = new Graph(bf, undefined, {
    animDurations: new Map([["Walk", 2], ["Run", 1]]),
    animTriggers: new Map(["Walk", "Run"].map((n) => [n, [{ eventName: "FootLeft", localTime: 0.4 }, { eventName: "FootRight", localTime: right }]])),
  });
  const at = new Map(Object.entries(inputs).map(([second, name]) => [Math.round(Number(second) * 100), name]));
  const got: [number, string][] = [];
  for (let i = 0; i < seconds * 100; i++) {
    const events = [at.get(i) ?? []].flat();
    const vars = i === 0 ? { vars: { Speed: 100 } } : {};
    for (const e of g.step(0.01, { ...vars, events }).events) got.push([i / 100, e.name]);
  }
  return got;
}

const feetAndDone = (got: [number, string][], expected: [number, string][]): void => {
  assert.deepEqual(got.map((e) => e[1]), expected.map((e) => e[1]), JSON.stringify(got));
  for (const [i, [time]] of expected.entries()) assert.ok(Math.abs(got[i]![0] - time) < 0.025, JSON.stringify(got));
};

test("a state entered again inside its blend out drops the waiting deactivate event, and a single-play blend past its end runs on round (GUESS 75, 76)", () => {
  // Stopped at 2.1, past the 2 s end, and back 0.1 s later: no Done, and the cycle comes round.
  feetAndDone(blendReturn(3.6, { "2.1": "Stop", "2.2": "Go" }), [[0.4, "FootLeft"], [1.4, "FootRight"], [2.4, "FootLeft"], [3.4, "FootRight"]]);
});

test("before its end the kept clock goes on as it was, and then round (GUESS 76)", () => {
  feetAndDone(blendReturn(2.6, { "0.6": "Stop", "0.7": "Go" }), [[0.4, "FootLeft"], [1.4, "FootRight"], [2.4, "FootLeft"]]);
});

test("what the kept clock passes while away is not raised on return (GUESS 76)", () => {
  // Left at 2.25 and back at 2.45: the second FootLeft, at 2.4, went by unheard.
  feetAndDone(blendReturn(3.6, { "2.25": "Stop", "2.45": "Go" }), [[0.4, "FootLeft"], [1.4, "FootRight"], [3.4, "FootRight"]]);
});

test("after the blend out the event has been raised and the clock starts afresh, once (GUESS 75, 76)", () => {
  feetAndDone(blendReturn(6, { "2.1": "Stop", "2.6": "Go" }), [[0.4, "FootLeft"], [1.4, "FootRight"], [2.4, "Done"], [3, "FootLeft"], [4, "FootRight"]]);
});

test("another state entered inside the blend changes nothing, though it holds the same modifier and blend (GUESS 75, 76)", () => {
  feetAndDone(blendReturn(3, { "2.1": "Stop", "2.2": "Elsewhere" }), [[0.4, "FootLeft"], [1.4, "FootRight"], [2.4, "Done"]]);
});

test("left and entered twice inside one blend raises nothing; the last exit raises one (GUESS 75)", () => {
  feetAndDone(blendReturn(3, { "0.6": "Stop", "0.65": "Go", "0.7": "Stop", "0.75": "Go", "1.6": "Stop" }), [[0.4, "FootLeft"], [1.4, "FootRight"], [1.9, "Done"]]);
});

const nested = "stepper-blend-return-nested";

test("a state entered again without the modifier it left still raises the deactivate event (GUESS 75)", () => {
  // Moving is left from Act and comes back in Idle: Done is raised when the blend ends.
  feetAndDone(blendReturn(3, { "0.1": "Work", "0.6": "Stop", "0.7": "Go" }, nested), [[0.5, "FootLeft"], [0.9, "Done"]]);
});

test("a kept blend that another state takes up after the return does not come round (GUESS 76)", () => {
  // Left past its end, Moving comes back in Idle, and Peek then takes the blend up.
  feetAndDone(blendReturn(3.6, { "0.1": "Work", "2.2": "Stop", "2.25": "Go", "2.3": "Peek" }, nested), [[0.5, "FootLeft"], [1.5, "FootRight"], [2.5, "Done"]]);
});

test("an event at the clip's very end does not fire when the blend is left and taken up before it first advances (GUESS 76)", () => {
  // Walk's FootRight at its 2 s end, left and taken up again before the blend ever advanced.
  feetAndDone(blendReturn(1.9, { "0": ["Stop", "Go"] }, "stepper-blend-return", 2), [[0.4, "FootLeft"]]);
});

test("an unsynchronised parametric blender plays both children, each on its own clock", () => {
  // Run at 0.4 and 0.9; at 1.4 both Walk's FootRight and the FootLeft of Run's second loop.
  const got = speedBlend(16)(1.5, () => 200);
  near(got.slice(0, 2), [[0.4, "FootLeft"], [0.9, "FootRight"]]);
  assert.deepEqual(got.slice(2).map((e) => e[1]).sort(), ["FootLeft", "FootRight"]);
});

test("a single-play blend's end-of-clip event waits for the end of the cycle, and fires once", () => {
  const ends = new Map<string, [number, number]>([["Walk", [0.4, 2]], ["Run", [0.4, 1]]]);
  near(speedBlend(17, { mode: "MODE_SINGLE_PLAY" }, ends)(5, () => 200), [[0.45, "FootLeft"], [1.5, "FootRight"]]);
});

test("a blend's start time is read in clip time, before playbackSpeed", () => {
  // Walk alone, from 0.5 s of 2 at double speed: FootRight at 1.4 s comes after 0.45 s, FootLeft next loop.
  near(speedBlend(17, { startTime: 0.5, playbackSpeed: 2 })(1.3, () => 100), [[0.45, "FootRight"], [0.95, "FootLeft"]]);
});

/** Steps the `<event> if` fixture, one list of inputs a frame, and returns what each raised. */
function eventIf(g: Graph, frames: readonly (readonly string[])[], dt = 1 / 60): string[][] {
  return frames.map((events) => g.step(dt, { events: [...events] }).events.map((e) => e.name));
}

test("an '<event> if' expression sends its event as its eventMode says (GUESS 39)", () => {
  const g = loadFixture("stepper-event-if");
  assert.deepEqual(eventIf(g, [["Start"], []]), [["Sound", "StartOut", "On", "Level"], ["On"]]);
  g.step(1 / 60, { vars: { State: 1 } });
  assert.deepEqual(g.step(1 / 60, { vars: { State: 0 } }).events.map((e) => e.name), ["On", "Level"]);
});

test("an '<event> if' expression with a false condition sends nothing (GUESS 39)", () => {
  const g = loadFixture("stepper-event-if");
  g.step(1 / 60, { vars: { Rotate: true } });
  assert.deepEqual(eventIf(g, [["Start"]]), [["StartOut", "On", "Level"]]);
});

test("an event-driven modifier runs on through a blend that processes all events (GUESS 40, 41)", () => {
  const g = loadFixture("stepper-event-if"); // the blend is three frames of 1/60, the input's included
  eventIf(g, [["Start"]]);
  // Stop switches its modifier on and leaves its state at once: it still runs, and sends once.
  // `Left`, the deactivate event, waits for the third frame counted from the input's.
  assert.deepEqual(eventIf(g, [["Stop"], [], [], []]), [["Release"], [], ["Left"], []]);
  // Entered again, the once-only entries are new.
  assert.deepEqual(eventIf(g, [["Start"]]), [["Sound", "StartOut", "On", "Level"]]);
});

/** Steps the timer fixture once per entry, at 1/60 s, and returns what each step raised. */
function timerSteps(inputs: string[][]): string[][] {
  const g = loadFixture("stepper-timer");
  return inputs.map((events) => g.step(1 / 60, { events }).events.map((e) => e.name));
}

test("a timer raises its alarm once, on the step that takes it to its time (GUESS 53)", () => {
  // The 0 s one on the activating step, the 0.04 s one on the third, that step counted; the disabled one never.
  assert.deepEqual(timerSteps([["Go"], [], [], [], []]), [["Now"], [], ["Later"], [], []]);
});

test("a timer left without a blend that processes all events stops, and starts over (GUESS 54)", () => {
  for (const leave of ["Cut", "Soft"]) {
    assert.deepEqual(timerSteps([["Go"], [leave], [], [], ["Go"], [], []]), [["Now"], [], [], [], ["Now"], [], ["Later"]], leave);
  }
});

test("a timer runs on through a blend that processes all events (GUESS 55)", () => {
  assert.deepEqual(timerSteps([["Go"], ["Blend"], [], []]), [["Now"], [], ["Later"], []]);
});

test("a timer reached again while it runs on goes on (GUESS 56)", () => {
  // Neither the count nor the alarm already raised starts over.
  // Past the 0.1 s the blend would have lasted: a blend still counted down would then drop both.
  const rest = Array.from({ length: 7 }, () => []);
  assert.deepEqual(timerSteps([["Go"], ["Blend"], ["Go"], ...rest]), [["Now"], [], ["Later"], ...rest]);
});

test("a blend that ends before a timer is due stops it without its alarm (GUESS 55)", () => {
  const rest = Array.from({ length: 18 }, () => []);
  // Left in Timed, the 0.19 s one fires on the twelfth step; the blend ends long before.
  assert.deepEqual(timerSteps([["Go"], [], ...rest]).flat(), ["Now", "Later", "Last"]);
  assert.deepEqual(timerSteps([["Go"], ["Blend"], ...rest]).flat(), ["Now", "Later"]);
});

test("a clip whose shared name's animation-data list is another generator's keeps its own triggers (GUESS 42)", () => {
  const bf = new Loader(join(here, "fixtures", "stepper-shared-clip")).behavior("behaviors/main.xml");
  assert.ok(bf);
  const g = new Graph(bf, undefined, {
    animTriggers: new Map([["Shared", [{ eventName: "Release", localTime: 0.1 }]]]),
    animDurations: new Map([["Shared", 0.5]]),
  });
  const fired = Array.from({ length: 7 }, () => g.step(0.1).events.map((e) => e.name));
  // At the clip's end, not at the list's 0.1 s.
  assert.deepEqual(fired, [[], [], [], [], [], ["Release"], []]);
});

test("a node's bound variables follow it, on through the blend that leaves it (GUESS 44-48)", () => {
  const g = loadFixture("stepper-graph-writes");
  const writes = (events: string[]) => Object.fromEntries(g.step(1 / 60, { events }).vars.map((v) => [v.name, v.value]));
  assert.deepEqual(writes([]), {}); // what a graph starts in (RootSM's bound `isActive`) writes nothing
  assert.equal(g.variable("Rooted"), false);
  // The inverted flag is off while its modifier runs; `Flag = 1` is the expression.
  // RootSM changes state, so its `isActive` is written for the first time.
  assert.deepEqual(writes(["Go"]), { Attacking: true, Current: 5, Ready: true, NotReady: false, Flag: true, Rooted: true });
  // Left through a blend of three frames, the input's included: off on the third, the state id kept.
  assert.deepEqual(writes(["Done"]), {});
  assert.deepEqual(writes([]), {});
  assert.deepEqual(writes([]), { Attacking: false, Ready: false, NotReady: true });
});

/** Steps `g` and returns what was written, by name. */
function writerSteps(g: Graph) {
  return (events: string[] = [], vars: Record<string, boolean> = {}, dt = 1 / 60) =>
    g.step(dt, { events, vars }).vars.map((v) => [v.name, v.value]).sort();
}

/** The writer-rules fixture, one step past the 0.1 s trigger that enters Moving. */
function entered(entry: Record<string, boolean> = {}) {
  const g = loadFixture("stepper-writer-rules");
  const step = writerSteps(g);
  // The writes come before the clips advance: nothing on the trigger's own frame.
  assert.deepEqual(step([], entry, 0.15), []);
  assert.equal(g.states().get("RootSM")?.name, "Moving");
  return { g, step };
}

test("what a clip trigger enters and the next input leaves still writes its fall (GUESS 44, 48)", () => {
  // As in a trace, the rise arrives as an input of the same frame; the state id is kept.
  // `Allowed` is a `BSIsActiveModifier`'s flag.
  assert.deepEqual(entered({ Enabled: true }).step(["Halt"], { Moving: true, Inner: true, Allowed: true }), [["Allowed", false], ["Inner", false], ["Moving", false], ["Step", 3]]);
  // Through a blend of three frames, the input's included: off on the third.
  const { step } = entered();
  assert.deepEqual(step(["Stop"], { Moving: true, Inner: true }), [["Step", 3]]);
  assert.deepEqual(step(), []);
  assert.deepEqual(step(), [["Inner", false], ["Moving", false]]);
});

test("a trigger's swap of two nodes on one flag stops the one before it starts the other (GUESS 44)", () => {
  const { g, step } = entered();
  step([], {}, 0.25); // past the first clip's `Turn` at 0.2 s
  assert.equal(g.states().get("MoveSM")?.name, "Turned");
  // The state left through the blend keeps the flag its second machine holds.
  assert.deepEqual(step(["Stop"]), [["Step", 4]]);
  assert.deepEqual(step(), []);
  assert.deepEqual(step(), [["Inner", false], ["Moving", false]]);
});

test("a blend left behind does not hold what a clip trigger entered again (GUESS 48)", () => {
  const g = loadFixture("stepper-writer-rules");
  const idle = g.behavior.graph.rootGenerator as unknown as { states: { generator: { triggers: { triggers: { localTime: number }[] } } }[] };
  idle.states[0]!.generator.triggers.triggers[0]!.localTime = 0.01; // within one short step
  const step = writerSteps(g);
  step();
  step();
  step(["Stop"]); // left through the blend, and entered again the same step
  assert.equal(g.states().get("RootSM")?.name, "Moving");
  assert.deepEqual(step(["Halt"]), [["Inner", false], ["Moving", false]]);
});

test("a state id is written on a change, one record a variable a step (GUESS 45)", () => {
  const { step } = entered();
  assert.deepEqual(step(), [["Flag", true], ["Inner", true], ["Moving", true], ["Step", 3]]);
  // One bound machine stops and another starts on `Inner`: off and on again is no change.
  assert.deepEqual(step(["Turn"]), [["Step", 4]]);
});

test("BSIsActiveModifier writes only behind an open gate and while enabled (GUESS 46)", () => {
  const { step } = entered();
  assert.deepEqual(step().filter(([n]) => n === "Gated" || n === "Allowed"), []);
  assert.deepEqual(step(["Open"]), [["Gated", true]]);
  assert.deepEqual(step([], { Enabled: true }), [["Allowed", true]]);
  assert.deepEqual(step(["Shut"]), [["Gated", false]]);
  assert.deepEqual(step([], { Enabled: false }), [["Allowed", false]]);
});

test("a send-once assignment writes once while its modifier stays active (GUESS 47)", () => {
  const { g, step } = entered();
  step();
  assert.equal(g.variable("Flag"), true);
  step([], { Flag: false });
  assert.deepEqual(step(), []);
  assert.equal(g.variable("Flag"), false);
});

test("a string payload goes out with its event, from the XML where the list has none (GUESS 43)", () => {
  const bf = new Loader(join(here, "fixtures", "stepper-graph-writes")).behavior("behaviors/main.xml");
  assert.ok(bf);
  const payloads = (localTime?: number) => {
    const g = new Graph(bf, undefined, localTime === undefined ? {} : { animTriggers: new Map([["Swing", [{ eventName: "Hit", localTime }]]]) });
    g.step(1 / 60);
    const first = g.step(0.05, { events: ["Go"] }).events;
    return [...first, ...g.step(0.2).events].map((e) => [e.name, e.payload]);
  };
  assert.deepEqual(payloads(), [["Enter", "Camera"], ["Hit", "Left"]]);
  assert.deepEqual(payloads(0.1), [["Enter", "Camera"], ["Hit", "Left"]]);
  assert.deepEqual(payloads(0.15), [["Enter", "Camera"], ["Hit", ""]]); // no XML trigger at that time
});

/** The shared-flag fixture, inside On: its writes so far are made. */
function shared() {
  const g = loadFixture("stepper-shared-flag");
  const step = writerSteps(g);
  step();
  assert.deepEqual(step(["Go"]), [["Attached", true], ["Ready", true]]);
  return { g, step };
}

test("a writer still on writes a flag again the step after another writer's stop cleared it (GUESS 49)", () => {
  const { step } = shared();
  assert.deepEqual(step(["Cut"]), [["Ready", false], ["Upper", true]]);
  assert.deepEqual(step(), [["Ready", true]]);
  assert.deepEqual(step(), []);
});

test("an assignment made is made once more when a blend drops its modifier, not on a cut (GUESS 50)", () => {
  const blended = shared();
  assert.deepEqual(blended.step(["Fade"], { Attached: false }), [["Attached", true], ["Upper", true]]);
  assert.deepEqual(blended.step([], { Attached: false }), []); // that once
  const cut = shared();
  assert.deepEqual(cut.step(["Cut"], { Attached: false }).filter(([n]) => n === "Attached"), []);
});

test("a variable a blend-dropped modifier wrote is not written again until the step after the blend (GUESS 65)", () => {
  const { step } = shared();
  const attached = (events: string[] = []) => step(events).filter(([n]) => n === "Attached");
  // A 0.05 s blend, the input's frame included: it ends on the third step. `Own`, which only the
  // entered state assigns, is written at once.
  assert.deepEqual(step(["Swap"]).filter(([n]) => n === "Attached" || n === "Own"), [["Own", true]]);
  assert.deepEqual(attached(), []);
  assert.deepEqual(attached(), []);
  assert.deepEqual(attached(), [["Attached", false]]);
  assert.deepEqual(attached(), []); // that once
});

test("a modifier dropped while its own entry waits holds only what it had written (GUESS 65)", () => {
  const { step } = shared();
  const attached = (events: string[] = []) => step(events).filter(([n]) => n === "Attached");
  assert.deepEqual(attached(["Swap"]), []);
  // Third is left, through a longer blend, before its `Attached = 0` is made.
  assert.deepEqual(attached(["Next"]), []);
  assert.deepEqual(attached(), []);
  // The first blend alone held it: Fourth writes the step after that one ends.
  assert.deepEqual(attached(), [["Attached", false]]);
});

test("a blend lasts while any of its time is left, however little (GUESS 51)", () => {
  const { step } = shared();
  step(["Fade"], {}, 0.01); // 0.05 s, less the input's frame: 0.04 s
  assert.deepEqual(step([], {}, 0.03995), []); // 50 µs left
  assert.deepEqual(step([], {}, 0.01), [["Ready", false]]);
});

test("a bone switch runs what is under its ChildrenA beside its default generator (GUESS 52)", () => {
  const { g, step } = shared();
  step(["Cut"]);
  assert.equal(g.variable("Upper"), true);
});

/** The interval fixture: `Ready` hears `Attack` between `TriggerStart` and `WindowEnd` and may
 * take it from `InitiateStart`; `Chain` has an initiate interval alone, then a plain transition.
 * `Leave` goes from `Ready` to `Left` and back. */
function intervals() {
  const g = loadFixture("stepper-interval");
  g.step(1 / 60);
  return (...events: string[]) => {
    g.step(1 / 60, { events });
    return g.states().get("RootSM")?.name;
  };
}

test("an event outside its trigger interval is dropped, not held (GUESS 60, 61)", () => {
  const send = intervals();
  assert.equal(send("Attack"), "Ready");
  send("TriggerStart");
  send("InitiateStart");
  send();
  assert.equal(send(), "Ready");
  assert.equal(send("Attack"), "Attacking"); // inside both: at once
});

test("an event ahead of its initiate interval is held and taken the step after it opens (GUESS 62, 63)", () => {
  const send = intervals();
  send("TriggerStart");
  assert.equal(send("Attack"), "Ready");
  assert.equal(send(), "Ready");
  assert.equal(send("InitiateStart"), "Ready");
  assert.equal(send(), "Attacking");
});

test("an interval closes on its exit event (GUESS 60)", () => {
  const send = intervals();
  send("TriggerStart");
  send("InitiateStart");
  send("WindowEnd");
  assert.equal(send("Attack"), "Ready");
});

test("a held transition is forgotten when its trigger interval closes or the state is left (GUESS 62)", () => {
  const closed = intervals();
  closed("TriggerStart");
  closed("Attack");
  closed("WindowEnd");
  closed("TriggerStart");
  closed("InitiateStart");
  closed();
  assert.equal(closed(), "Ready");
  const left = intervals();
  left("TriggerStart");
  left("Attack");
  assert.equal(left("Leave"), "Left");
  assert.equal(left("Leave"), "Ready");
  left("TriggerStart");
  left("InitiateStart");
  left();
  assert.equal(left(), "Ready");
});

test("leaving a state closes the intervals opened in it (GUESS 60)", () => {
  const send = intervals();
  send("TriggerStart");
  send("InitiateStart");
  send("Leave");
  assert.equal(send("Leave"), "Ready");
  assert.equal(send("Attack"), "Ready");
});

test("with the initiate flag alone, a transition outside its interval is passed over (GUESS 64)", () => {
  assert.equal(intervals()("Chain"), "Left"); // the plain transition after it
  const send = intervals();
  send("InitiateStart");
  assert.equal(send("Chain"), "Attacking");
});

// engine/docs/replay-28.md GUESS 66: a state entering itself starts its clips over where the
// effect's selfTransitionMode says so. The clip raises Ping at its start and only there.
for (const [event, restarts, what] of [
  ["Blend", true, "SELF_TRANSITION_MODE_BLEND"],
  ["Reset", true, "SELF_TRANSITION_MODE_RESET"],
  ["WildFlag", true, "a wildcard that may enter its own state"],
  ["Continue", false, "SELF_TRANSITION_MODE_CONTINUE"],
  ["Cyclic", false, "SELF_TRANSITION_MODE_CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC (not acted on)"],
] as const) {
  test(`a state entering itself ${restarts ? "starts its clip over" : "lets its clip run on"}: ${what} (GUESS 66)`, () => {
    const g = loadFixture("stepper-self-transition");
    assert.deepEqual(g.step(1 / 60).events.map((e) => e.name), ["Ping"]);
    assert.deepEqual(g.step(1 / 60, { events: [event] }).events.map((e) => e.name), restarts ? ["Ping"] : []);
  });
}

// engine/docs/replay-34.md GUESS 71. A state has no clip here: a transition shows by its notify
// events (A's exit raises LeftA; B's enter raises Arrived, its exit LeftB).
function selfWildcard() {
  const g = loadFixture("stepper-self-wildcard");
  g.step(1 / 60);
  return (event: string) => ({ raised: g.step(1 / 60, { events: [event] }).events.map((e) => e.name), state: g.states().get("RootSM")?.name });
}

test("an unflagged wildcard into the current state is not taken (GUESS 71)", () => {
  assert.deepEqual(selfWildcard()("Wild"), { raised: [], state: "A" });
});

test("a flagged wildcard and a state's own transition enter their own state (GUESS 71)", () => {
  assert.deepEqual(selfWildcard()("WildFlag"), { raised: ["LeftA"], state: "A" });
  assert.deepEqual(selfWildcard()("Own"), { raised: ["LeftA"], state: "A" });
});

test("an unflagged wildcard into another state is taken; into its own it is not, raised events included (GUESS 71)", () => {
  const send = selfWildcard();
  // B's enter notify Arrived is fed back to B's own unflagged wildcard: no LeftB.
  assert.deepEqual(send("Other"), { raised: ["LeftA", "Arrived"], state: "B" });
  assert.deepEqual(send("Home"), { raised: ["LeftB"], state: "A" });
});

test("the next transition still hears an event a wildcard into the current state passed over (GUESS 71)", () => {
  assert.deepEqual(selfWildcard()("Both"), { raised: ["LeftA", "Arrived"], state: "B" });
});

// engine/docs/replay-33.md GUESS 69.
/** Steps the modify-once fixture at 1/8 s and returns the values written to `Time`. */
function modifyOnce() {
  const g = loadFixture("stepper-modify-once");
  g.step(0.125);
  return (events: string[] = [], vars: Record<string, number> = {}) => g.step(0.125, { events, vars }).vars.map((v) => v.value);
}

test("BSModifyOnceModifier assigns once on activation, and once when the blend that drops it ends (GUESS 69)", () => {
  const step = modifyOnce();
  assert.deepEqual(step(["Land"]), [0.5]);
  assert.deepEqual(step([], { Time: 1 }), []); // not again while active
  // Left through a blend of the value then current, 0.5 s, the input's frame included: its fourth.
  assert.deepEqual(step(["Done"], { Time: 0.5 }), []);
  assert.deepEqual(step(), []);
  assert.deepEqual(step(), []);
  assert.deepEqual(step(), [0.25]);
  assert.deepEqual(step(), []);
  // New on the next activation; without a blend the deactivate assignment is made at once.
  assert.deepEqual(step(["Land"]), [0.5]);
  assert.deepEqual(step(["Cut"]), [0.25]);
});

test("a BSModifyOnceModifier entered and dropped in the same step assigns nothing (GUESS 69)", () => {
  for (const leave of ["Cut", "Done"]) {
    const step = modifyOnce();
    assert.deepEqual(step(["Land", leave], { Time: 0.5 }), [], leave);
    assert.deepEqual([step(), step(), step(), step(), step()], [[], [], [], [], []], leave);
  }
});

test("a BSModifyOnceModifier reached again before its blend ends was never dropped (GUESS 69)", () => {
  const step = modifyOnce();
  step(["Land"]);
  step(["Back"]);
  assert.deepEqual(step(["Land"], { Time: 1 }), []); // neither assignment again
  assert.deepEqual([step(), step(), step(), step()], [[], [], [], []]);
});

// engine/docs/replay-33.md GUESS 70.
/** Sends one input to the raised-event fixture and steps on at 1/8 s; what each step did. */
function raisedSteps(input: string) {
  const g = loadFixture("stepper-raised");
  g.step(0.125, { vars: { Air: true } });
  return Array.from({ length: 6 }, (_, i) => {
    const r = g.step(0.125, { events: i === 0 ? [input] : [] });
    return [...r.events.map((e) => e.name), ...r.vars.map((v) => `${v.name}=${v.value}`)].filter((n) => n !== "Landed").sort();
  });
}

test("what a graph-raised event enters while an input is handled counts from the next step (GUESS 70)", () => {
  // The flag a step after the input; the timer's two steps from there; the blend's four too.
  assert.deepEqual(raisedSteps("Land"), [[], ["Ground=true"], ["Alarm"], [], ["Air=false", "Left"], []]);
});

test("an input's own transition still counts the input's frame (GUESS 41, 70)", () => {
  assert.deepEqual(raisedSteps("Direct"), [["Ground=true"], ["Alarm"], [], ["Air=false", "Left"], [], []]);
});

// engine/docs/replay-35.md GUESS 72.
function nestedSource() {
  const g = loadFixture("stepper-nested-source");
  g.step(1 / 60);
  return (...events: string[]) => {
    for (const event of events) g.step(1 / 60, { events: [event] });
    return g.states().get("RootSM")?.name;
  };
}

test("a transition from a nested state is taken while the nested machine is in it (GUESS 72)", () => {
  assert.equal(nestedSource()("Block"), "Matched");
  assert.equal(nestedSource()("Either"), "Matched");
});

test("from another nested state it is not taken, and the next transition hears the event (GUESS 72)", () => {
  assert.equal(nestedSource()("Swap", "Block"), "Attack");
  assert.equal(nestedSource()("Swap", "Either"), "Other");
});

test("a transition without the flag does not read the nested state (GUESS 72)", () => {
  assert.equal(nestedSource()("Plain"), "Plainly"); // fromNestedStateId 1, the machine in 0
});

test("with no nested machine, or two, a transition from a nested state is taken as any other (GUESS 72)", () => {
  assert.equal(nestedSource()("Go", "Block"), "Matched");
  assert.equal(nestedSource()("Away", "Block"), "Matched");
});

// engine/docs/replay-37.md GUESS 74.
function repeats(event: string) {
  const g = loadFixture("stepper-repeat");
  g.step(1 / 60);
  const names = g.step(1 / 60, { events: [event] }).events.map((e) => `${e.name}${e.payload === "" ? "" : `.${e.payload}`}`);
  return { names, inner: g.states().get("Inner")?.name };
}

test("an event with a payload that two states raise in one step is reported twice and fed back once (GUESS 74)", () => {
  // Plain, raised by both too, is reported once; Inner hears one Ping of the two.
  assert.deepEqual(repeats("Go"), { names: ["Ping.one", "Plain", "Ping.one"], inner: "Second" });
});

test("a repeat within one state's list is reported; one from two clips is merged (GUESS 74)", () => {
  assert.deepEqual(repeats("Both").names, ["Ping.one", "Ping.two"]);
  assert.deepEqual(repeats("Clips").names, ["Ping.one"]);
});
