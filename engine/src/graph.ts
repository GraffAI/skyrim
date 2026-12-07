// A minimal behavior-graph stepper (006 M78). Clean side (D289): built only from `model`'s
// typed objects (the structure the XML loader exposes) and docs/trace-format.md. Every place
// this file states a rule the loaded data does not give is marked GUESS; see engine/README.md
// "Guessed semantics" for the numbered list these comments refer back to.

import { is, variables, events } from "../../model/src/index.ts";
import type { BehaviorFile } from "../../model/src/loader.ts";
import type {
  HkObject,
  hkbStateMachine,
  hkbStateMachineStateInfo,
  hkbStateMachineTransitionInfoArray__transitions,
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
 * does, but without following hkbBehaviorReferenceGenerator into another file). */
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
    if (is(o, "hkbBehaviorReferenceGenerator")) continue; // out of scope for v0 (README "Not done")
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

  constructor(behavior: BehaviorFile) {
    this.behavior = behavior;
    const vs = variables(behavior);
    const entries: [string, number][] = [];
    for (const [i, v] of vs.entries()) if (v.name !== null && v.name !== "") entries.push([v.name, i]);
    this.varIndexByName = new Map(entries);
    this.varValues = vs.map((v) => this.decodeInitial(v.type, v.initial));
    this.eventNames = events(behavior).map((e) => e.name);
    const root = behavior.graph.rootGenerator;
    for (const sm of nestedMachines(root)) {
      const state = sm.states.find((s) => s.stateId === sm.startStateId);
      this.machines.push({ machine: sm, currentStateId: sm.startStateId, currentState: state });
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

  /** Every active state machine's current state, by machine name. Exposed for tests. */
  states(): ReadonlyMap<string, { readonly stateId: number; readonly name: string | undefined }> {
    const out = new Map<string, { stateId: number; name: string | undefined }>();
    for (const m of this.machines) out.set(m.machine.name, { stateId: m.currentStateId, name: m.currentState?.name });
    return out;
  }

  /** The current value of a declared variable, by name. */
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

  /** Walks every active clip generator reachable (through implemented generators only) from
   * a machine's current state, and advances its local time. GUESS 6: local time accumulates
   * without bound; "loop" is not implemented. */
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
        c.localTime += dt * o.playbackSpeed;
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
   * transitions, first match wins (GUESS 2: at most one transition per event per machine). */
  private tryTransitions(m: MachineState, eventIndex: number, out: OutEvent[]): boolean {
    const ownArray = m.currentState?.transitions;
    const wildArray = m.machine.wildcardTransitions;
    for (const arr of [ownArray, wildArray]) {
      if (arr === null || arr === undefined) continue;
      for (const t of arr.transitions) {
        if (t.eventId !== eventIndex) continue;
        if (t.flags.includes("FLAG_DISABLED")) continue;
        this.fireTransition(m, t, out);
        return true;
      }
    }
    return false;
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
   * every reachable clip generator's local time by `dt`, and returns what changed.
   */
  step(dt: number, inputs: StepInputs = {}): StepResult {
    const outVars: OutVar[] = [];
    const outEvents: OutEvent[] = [];
    for (const [name, value] of Object.entries(inputs.vars ?? {})) this.setVariable(name, value, outVars);
    for (const name of inputs.events ?? []) {
      const index = this.eventNames.findIndex((n) => n === name);
      if (index < 0) continue; // not a declared event: ignored
      for (const m of this.machines) this.tryTransitions(m, index, outEvents);
    }
    for (const m of this.machines) this.advanceClips(m.currentState?.generator ?? null, dt);
    return { vars: outVars, events: outEvents };
  }

  /** The declared variable names, in index order (for a trace's `graph.vars`). */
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

function sameValue(a: VarValue, b: VarValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => x === b[i]);
  return a === b;
}
