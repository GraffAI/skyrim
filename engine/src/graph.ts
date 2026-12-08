// A minimal behavior-graph stepper (006 M78, extended in a follow-up). Clean side (D289): built
// only from `model`'s typed objects (the structure the XML loader exposes) and
// docs/trace-format.md. Every place this file states a rule the loaded data does not give is
// marked GUESS; see engine/README.md "Guessed semantics" for the numbered list these comments
// refer back to.

import { is, variables, events } from "../../model/src/index.ts";
import type { BehaviorFile } from "../../model/src/loader.ts";
import type {
  HkObject,
  hkbBehaviorReferenceGenerator,
  hkbStateMachine,
  hkbStateMachineStateInfo,
  hkbStateMachineTransitionInfoArray__transitions,
  hkbVariableBindingSet,
} from "../../model/src/generated/classes.ts";

/** A variable's runtime value: a plain number for scalar types, a 4-tuple for vector/quaternion. */
export type VarValue = number | boolean | readonly [number, number, number, number];

export interface OutVar {
  readonly name: string;
  readonly value: VarValue;
  readonly prev: VarValue;
}

export interface OutEvent {
  readonly name: string;
  readonly payload: string;
}

export interface StepInputs {
  /** Variable writes to apply before events are delivered this frame (GUESS 7). */
  readonly vars?: Readonly<Record<string, VarValue>>;
  /** Events to deliver this frame, in order. */
  readonly events?: readonly string[];
}

export interface StepResult {
  readonly vars: readonly OutVar[];
  readonly events: readonly OutEvent[];
}

interface MachineState {
  readonly machine: hkbStateMachine;
  currentStateId: number;
  currentState: hkbStateMachineStateInfo | undefined;
}

interface ClipState {
  localTime: number;
}

/** Re-reads a word (the raw int stored for a scalar variable) as an IEEE-754 float32. */
function wordAsReal(word: number): number {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setInt32(0, word, true);
  return new DataView(buf).getFloat32(0, true);
}

/** `model`'s `references()` walk, restricted to direct state-machine descendants: stops at
 * any generator this package does not step (GUESS: a state's generator subtree is searched
 * for a directly-nested hkbStateMachine, the same way model/src/query.ts's stateMachineTree
 * does, but without following hkbBehaviorReferenceGenerator into another file — a behavior
 * reference's own nested state machines are stepped separately, as a child Graph; see
 * "Behavior references" below). */
function nestedMachines(start: HkObject | null): hkbStateMachine[] {
  const out: hkbStateMachine[] = [];
  if (start === null) return out;
  const seen = new Set<HkObject>();
  const stack: HkObject[] = [start];
  while (stack.length > 0) {
    const o = stack.pop();
    if (o === undefined || seen.has(o)) continue;
    seen.add(o);
    if (is(o, "hkbStateMachine")) {
      out.push(o);
      continue;
    }
    if (is(o, "hkbBehaviorReferenceGenerator")) continue; // out of scope here: a child Graph steps it, see below
    for (const v of Object.values(o as unknown as Record<string, unknown>)) {
      if (v === null || typeof v !== "object") continue;
      if (Array.isArray(v)) {
        for (const x of v) if (isObj(x)) stack.push(x);
        continue;
      }
      if (isObj(v)) stack.push(v);
    }
  }
  return out;
}

/** Every `hkbBehaviorReferenceGenerator` under a state machine's own states' generator
 * subtrees (GUESS, "Behavior references"): the same restricted walk as `nestedMachines` —
 * stops at another state machine (nested-machine stepping beyond the one found by
 * `nestedMachines` stays out of scope for v0, unchanged) — so a reference reached only
 * through a nested machine is not found; one reached directly under a state's generator, the
 * common case, is. */
function behaviorRefsUnder(machine: hkbStateMachine): hkbBehaviorReferenceGenerator[] {
  const out: hkbBehaviorReferenceGenerator[] = [];
  const seen = new Set<HkObject>();
  const stack: HkObject[] = machine.states.map((s) => s.generator).filter(isObj);
  while (stack.length > 0) {
    const o = stack.pop();
    if (o === undefined || seen.has(o)) continue;
    seen.add(o);
    if (is(o, "hkbBehaviorReferenceGenerator")) {
      out.push(o);
      continue;
    }
    if (is(o, "hkbStateMachine")) continue; // a deeper nested machine: out of scope, see above
    for (const v of Object.values(o as unknown as Record<string, unknown>)) {
      if (v === null || typeof v !== "object") continue;
      if (Array.isArray(v)) {
        for (const x of v) if (isObj(x)) stack.push(x);
        continue;
      }
      if (isObj(v)) stack.push(v);
    }
  }
  return out;
}

function isObj(v: unknown): v is HkObject {
  return typeof v === "object" && v !== null && "$class" in v;
}

export class Graph {
  readonly behavior: BehaviorFile;
  /** Variable values by index, parallel to model's `variables(bf)`. */
  private readonly varValues: VarValue[];
  private readonly varIndexByName: Map<string, number>;
  private readonly eventNames: readonly (string | null)[];
  private readonly machines: MachineState[] = [];
  private readonly clips = new Map<HkObject, ClipState>();
  /** hkbBehaviorReferenceGenerators reached directly from the root (not through another
   * reference), each stepped as a child Graph of its own (GUESS, "Behavior references"). */
  private readonly children = new Map<hkbBehaviorReferenceGenerator, Graph>();

  constructor(behavior: BehaviorFile, visitedFiles: ReadonlySet<string> = new Set()) {
    this.behavior = behavior;
    const vs = variables(behavior);
    const entries: [string, number][] = [];
    for (const [i, v] of vs.entries()) if (v.name !== null && v.name !== "") entries.push([v.name, i]);
    this.varIndexByName = new Map(entries);
    this.varValues = vs.map((v) => this.decodeInitial(v.type, v.initial));
    this.eventNames = events(behavior).map((e) => e.name);
    const root = behavior.graph.rootGenerator;
    const machines = nestedMachines(root);
    const refs = machines.flatMap((sm) => behaviorRefsUnder(sm));
    for (const sm of machines) {
      // GUESS, "Variable bindings": a state machine's own startStateId is itself a bindable
      // member, and it is one of the two members the stepper actually reads through a
      // binding (the other is hkbClipGenerator.playbackSpeed, below); resolved once at
      // construction, since it only ever matters at the start.
      const startStateId = this.boundNumber(sm.variableBindingSet, "startStateId", sm.startStateId);
      const state = sm.states.find((s) => s.stateId === startStateId);
      this.machines.push({ machine: sm, currentStateId: startStateId, currentState: state });
    }
    const seenFiles = new Set(visitedFiles);
    seenFiles.add(behavior.path);
    for (const ref of refs) {
      const target = behavior.references.find((r) => r.node === ref)?.target;
      if (target === undefined) continue; // unresolved (missing file, or the Loader did not reach it): opaque, like v0
      if (seenFiles.has(target.path)) continue; // a cycle of behavior references (GUESS: stepped once, not re-entered)
      this.children.set(ref, new Graph(target, seenFiles));
    }
  }

  private decodeInitial(type: string, initial: unknown): VarValue {
    if (type === "VARIABLE_TYPE_REAL" && typeof initial === "number") return wordAsReal(initial);
    if (type === "VARIABLE_TYPE_BOOL" && typeof initial === "number") return initial !== 0;
    if ((type === "VARIABLE_TYPE_VECTOR4" || type === "VARIABLE_TYPE_QUATERNION") && Array.isArray(initial)) {
      const [a, b, c, d] = initial as readonly number[];
      return [a ?? 0, b ?? 0, c ?? 0, d ?? 0];
    }
    return typeof initial === "number" ? initial : 0;
  }

  /** Every active state machine's current state, by machine name. Exposed for tests. Includes
   * every child graph's machines too (GUESS: a child's states are visible the same way its
   * own would be — one flat namespace by machine name, since nothing in the data says two
   * graphs' machine names are ever disambiguated). */
  states(): ReadonlyMap<string, { readonly stateId: number; readonly name: string | undefined }> {
    const out = new Map<string, { stateId: number; name: string | undefined }>();
    for (const m of this.machines) out.set(m.machine.name, { stateId: m.currentStateId, name: m.currentState?.name });
    for (const child of this.children.values()) for (const [k, v] of child.states()) out.set(k, v);
    return out;
  }

  /** The current value of a declared variable, by name — this graph's own variables only
   * (a child behavior reference has its own variable set, GUESS: not shared with its
   * parent's, see "Behavior references"). */
  variable(name: string): VarValue | undefined {
    const i = this.varIndexByName.get(name);
    return i === undefined ? undefined : this.varValues[i];
  }

  private setVariable(name: string, value: VarValue, out: OutVar[]): void {
    const i = this.varIndexByName.get(name);
    if (i === undefined) return; // not a declared variable: ignored (no var dictionary entry)
    const prev = this.varValues[i];
    if (prev === undefined || sameValue(prev, value)) return;
    this.varValues[i] = value;
    out.push({ name, value, prev });
  }

  /**
   * Resolves what a bindable object's bound member should read this frame (GUESS, "Variable
   * bindings"): if `obj.variableBindingSet` carries a `BINDING_TYPE_VARIABLE` binding whose
   * `memberPath` equals `member`, returns that graph variable's current value (numbers only:
   * a bool-valued variable reads as 0/1, since every bound member this package steps,
   * `playbackSpeed`/`startStateId`, is itself numeric); otherwise returns `fallback`
   * (the field's own stored value — unbound, or a binding this package does not apply).
   */
  private boundNumber(bindingSet: hkbVariableBindingSet | null | undefined, member: string, fallback: number): number {
    if (bindingSet === null || bindingSet === undefined) return fallback;
    for (const b of bindingSet.bindings) {
      if (b.memberPath !== member || b.bindingType !== "BINDING_TYPE_VARIABLE") continue;
      const v = this.varValues[b.variableIndex];
      if (v === undefined) return fallback;
      if (typeof v === "boolean") return v ? 1 : 0;
      if (typeof v === "number") return v;
      return fallback; // a vector/quaternion bound to a scalar member: not representable, ignored
    }
    return fallback;
  }

  /** Walks every active clip generator reachable (through implemented generators only) from
   * a machine's current state, and advances its local time. GUESS 6: local time accumulates
   * without bound; "loop" is not implemented. Reads `playbackSpeed` through its variable
   * binding, where one is present (GUESS, "Variable bindings"): `playbackSpeed` is one of the
   * two members this package actually reads from a bound node (the other is
   * `hkbStateMachine.startStateId`, above), so a bound clip's speed is expected to track a
   * variable, not the stored constant. */
  private advanceClips(start: HkObject | null, dt: number): void {
    if (start === null) return;
    const seen = new Set<HkObject>();
    const stack: HkObject[] = [start];
    while (stack.length > 0) {
      const o = stack.pop();
      if (o === undefined || seen.has(o)) continue;
      seen.add(o);
      if (is(o, "hkbClipGenerator")) {
        const c = this.clips.get(o) ?? { localTime: o.startTime };
        const speed = this.boundNumber(o.variableBindingSet, "playbackSpeed", o.playbackSpeed);
        c.localTime += dt * speed;
        this.clips.set(o, c);
        continue;
      }
      if (is(o, "hkbStateMachine") || is(o, "hkbBehaviorReferenceGenerator")) continue;
      for (const v of Object.values(o as unknown as Record<string, unknown>)) {
        if (v === null || typeof v !== "object") continue;
        if (Array.isArray(v)) {
          for (const x of v) if (isObj(x)) stack.push(x);
          continue;
        }
        if (isObj(v)) stack.push(v);
      }
    }
  }

  /** The clip generator's local time, where the current state's generator is one. */
  clipLocalTime(clip: HkObject): number | undefined {
    return this.clips.get(clip)?.localTime;
  }

  /** Tries one event against a state's own transitions, then (GUESS 1) the machine's wildcard
   * transitions, first match wins (GUESS 2: at most one transition per event per machine).
   * A transition carrying a `condition` this package can evaluate (GUESS, "Transition
   * conditions") is skipped when the condition is false, unless `FLAG_DISABLE_CONDITION` is
   * set, which v0 already (GUESS 3) treats every condition as absent for anyway. */
  private tryTransitions(m: MachineState, eventIndex: number, out: OutEvent[]): boolean {
    const ownArray = m.currentState?.transitions;
    const wildArray = m.machine.wildcardTransitions;
    for (const arr of [ownArray, wildArray]) {
      if (arr === null || arr === undefined) continue;
      for (const t of arr.transitions) {
        if (t.eventId !== eventIndex) continue;
        if (t.flags.includes("FLAG_DISABLED")) continue;
        if (!this.conditionHolds(t)) continue;
        this.fireTransition(m, t, out);
        return true;
      }
    }
    return false;
  }

  /** Evaluates a transition's `condition` (GUESS, "Transition conditions"): a
   * `FLAG_DISABLE_CONDITION` transition, or one with no condition object, always holds — v0's
   * existing GUESS 3 already ignores conditions it cannot evaluate, so this only narrows that
   * for the forms it can: an `hkbExpressionCondition` whose `expression` is exactly one of
   * the two simple forms below. Anything else (an unsupported expression shape, or an
   * `hkbStringCondition`, whose own semantics this package does not read a rule for from the
   * loaded data) is treated as always true, the same as v0 did for every condition before
   * this: unsupported, not evaluated, logged nowhere else. */
  private conditionHolds(t: hkbStateMachineTransitionInfoArray__transitions): boolean {
    if (t.flags.includes("FLAG_DISABLE_CONDITION")) return true;
    const cond = t.condition;
    if (cond === null || cond === undefined) return true;
    if (!is(cond, "hkbExpressionCondition")) return true; // hkbStringCondition, or unknown: unsupported, always true
    const result = evalSimpleExpression(cond.expression, (name) => this.variable(name));
    return result ?? true; // not a recognised simple form: unsupported, always true
  }

  private fireTransition(m: MachineState, t: hkbStateMachineTransitionInfoArray__transitions, out: OutEvent[]): void {
    const from = m.currentState;
    const to = m.machine.states.find((s) => s.stateId === t.toStateId);
    // GUESS 4: exit notify events of the state being left fire first, in file order.
    this.emitNotify(from?.exitNotifyEvents, out);
    m.currentStateId = t.toStateId;
    m.currentState = to;
    // then enter notify events of the state being entered.
    this.emitNotify(to?.enterNotifyEvents, out);
    const changeEvent = m.machine.eventToSendWhenStateOrTransitionChanges;
    if (changeEvent !== undefined && changeEvent.id >= 0) this.emitEventId(changeEvent.id, out);
  }

  private emitNotify(arr: { events: readonly { id: number }[] } | null | undefined, out: OutEvent[]): void {
    if (arr === null || arr === undefined) return;
    for (const e of arr.events) this.emitEventId(e.id, out);
  }

  private emitEventId(id: number, out: OutEvent[]): void {
    const name = this.eventNames[id];
    if (name !== undefined && name !== null) out.push({ name, payload: "" });
  }

  /**
   * Advances every active state machine by one frame: applies `inputs.vars` (GUESS 7: before
   * events), delivers `inputs.events` in order against every machine's transitions, advances
   * every reachable clip generator's local time by `dt`, steps every behavior-reference child
   * graph (GUESS, "Behavior references"), and returns what changed — this graph's own events
   * and variables, plus every child's (so a trace of the root graph sees the whole tree; a
   * child's own `variable()`/`states()` still read its own namespace separately).
   */
  step(dt: number, inputs: StepInputs = {}): StepResult {
    const outVars: OutVar[] = [];
    const outEvents: OutEvent[] = [];
    for (const [name, value] of Object.entries(inputs.vars ?? {})) this.setVariable(name, value, outVars);
    const eventIndex = (name: string): number => this.eventNames.findIndex((n) => n === name);
    for (const name of inputs.events ?? []) {
      const index = eventIndex(name);
      if (index < 0) continue; // not a declared event: ignored
      for (const m of this.machines) this.tryTransitions(m, index, outEvents);
    }
    for (const m of this.machines) this.advanceClips(m.currentState?.generator ?? null, dt);
    // GUESS ("Behavior references", child lifetime): every child graph reached from the root is
    // stepped unconditionally, every frame, whether or not the parent's state machine is still
    // in the state whose generator subtree held the hkbBehaviorReferenceGenerator that found it.
    // `this.children` is built once at construction from a fixed walk of the whole graph (see
    // the constructor), not re-derived from the current state each frame, so a child found under
    // a state the parent has since left keeps stepping — the data gives no rule for stopping it,
    // and nothing here currently detects "the parent left that state" to act on.
    // GUESS ("Behavior references", event propagation): every event delivered to the parent
    // this frame is also delivered to each child, by name, if the child declares it; an event
    // a child emits is delivered back to the parent the same way, and both appear in this
    // step's own out.evt — the obvious "events flow both ways by name" guess, with no data to
    // say child events do not also propagate to a child's own siblings (not implemented: v0
    // has at most one level of behavior reference nesting under any one state). Children are
    // stepped, and their events delivered back to the parent's machines, only after this
    // frame's own clips have already advanced above: an event a child emits this frame can
    // trigger a parent transition this same frame, but arrives too late to affect how far the
    // parent's own clips moved for this `dt` (GUESS: ordering within one step, not measured).
    for (const child of this.children.values()) {
      const childResult = child.step(dt, { events: inputs.events ?? [] });
      outEvents.push(...childResult.events);
      for (const e of childResult.events) {
        const parentIndex = eventIndex(e.name);
        if (parentIndex >= 0) for (const m of this.machines) this.tryTransitions(m, parentIndex, outEvents);
      }
    }
    return { vars: outVars, events: outEvents };
  }

  /** The declared variable names, in index order (for a trace's `graph.vars`). Non-bool types
   * (int/vector/quaternion/pointer) are also labelled `"real"` here: the trace format's own
   * `graph.vars` closed set names only `real`/`bool` (`docs/trace-format.md` "Value
   * formatting"; `tools/trace/check`'s `VAR_TYPE_NAMES`), so there is no other label this
   * package could emit that the checker accepts — this is the format's own limit (OQ5 there),
   * not a claim that a vector is a real. */
  declaredVariables(): readonly { readonly name: string; readonly type: string }[] {
    return variables(this.behavior)
      .filter((v) => v.name !== null)
      .map((v) => ({ name: v.name as string, type: v.type === "VARIABLE_TYPE_BOOL" ? "bool" : "real" }));
  }

  /** The declared event names, in index order (for a trace's `graph.evts`). */
  declaredEvents(): readonly string[] {
    return this.eventNames.filter((n): n is string => n !== null);
  }
}

/**
 * Evaluates the two simple forms of an `hkbExpressionCondition.expression` this package
 * supports (GUESS, "Transition conditions"): a variable compared with a numeric constant
 * (`name op number`, `op` one of `== != < <= > >=`), and a bare boolean variable name
 * (`name`, true when the variable is truthy; `!name`, true when it is not). Returns `undefined`
 * for anything else — an unrecognised shape, a name that is not a declared variable, or a
 * comparison against something other than a bare number — so the caller falls back to
 * "unsupported, always true". No operator precedence, no parentheses, no function calls: the
 * loaded data gives no grammar for `hkbExpressionCondition.expression` (it is read here as an
 * opaque string, `model`'s own typing), so this is a narrow, falsifiable guess at the simplest
 * forms, not a parser for whatever expression language the real engine implements.
 */
function evalSimpleExpression(expression: string, lookup: (name: string) => VarValue | undefined): boolean | undefined {
  const s = expression.trim();
  const cmp = /^([A-Za-z_][A-Za-z0-9_]*)\s*(==|!=|<=|>=|<|>)\s*(-?\d+(?:\.\d+)?)$/.exec(s);
  if (cmp !== null) {
    const [, name, op, numStr] = cmp as unknown as [string, string, string, string];
    const value = lookup(name);
    if (typeof value !== "number" && typeof value !== "boolean") return undefined;
    const lhs = typeof value === "boolean" ? (value ? 1 : 0) : value;
    const rhs = Number(numStr);
    switch (op) {
      case "==": return lhs === rhs;
      case "!=": return lhs !== rhs;
      case "<": return lhs < rhs;
      case "<=": return lhs <= rhs;
      case ">": return lhs > rhs;
      case ">=": return lhs >= rhs;
    }
  }
  const bare = /^(!?)([A-Za-z_][A-Za-z0-9_]*)$/.exec(s);
  if (bare !== null) {
    const [, bang, name] = bare as unknown as [string, string, string];
    const value = lookup(name);
    if (typeof value !== "boolean") return undefined;
    return bang === "!" ? !value : value;
  }
  return undefined;
}

function sameValue(a: VarValue, b: VarValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => x === b[i]);
  return a === b;
}
