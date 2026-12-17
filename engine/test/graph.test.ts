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
import { Loader } from "../../model/src/index.ts";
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

// P1 fix (ship-review hold #283534 on PR #775): re-entering a state must not add a second
// MachineState for the same already-known hkbStateMachine. Idle -> Walking -> Idle
// ("Back") re-enters Idle, whose own generator is the nested InnerSM found the first time
// Idle was entered. Without the fix, re-entry pushed a second MachineState for the same
// InnerSM object, so InnerSM's own clip (InnerClip, shared ClipState by object identity) was
// advanced twice per frame from then on -- every machine stepping it independently -- which
// this test catches by its external effect: InnerClip's local time advancing by 2*dt in one
// step, not dt, and InnerFired's acyclic trigger (fired once, on the very first Idle entry)
// never firing a second time on re-entry either way, so the clip-rate check is what actually
// distinguishes the fix from its absence here.
test("re-entering a state does not add a duplicate MachineState for its already-known nested machine", () => {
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
  assert.deepEqual(r3.events.map((e) => e.name), [], "InnerFired's acyclic trigger already fired once: it must not fire again on re-entry");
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

test("a clip's own non-null triggers still take priority over animTriggers of the same name", () => {
  const loader = new Loader(join(here, "fixtures", "stepper-clip-trigger"));
  const bf = loader.behavior("behaviors/main.xml");
  assert.ok(bf);
  // RunClip's own triggers fire "Once"/"EveryLoop" (ids 0/1); animTriggers names an event this
  // graph does not declare at all, to prove it is never consulted when triggers is non-null.
  const animTriggers = new Map([["RunClip", [{ eventName: "NotARealEvent", localTime: 0.1 }]]]);
  const g = new Graph(bf, undefined, { animTriggers });
  const r = g.step(0.6);
  assert.ok(r.events.some((e) => e.name === "Once"), "the clip's own trigger still fires");
  assert.ok(!r.events.some((e) => e.name === "NotARealEvent"), "animTriggers is not consulted when triggers is non-null");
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
