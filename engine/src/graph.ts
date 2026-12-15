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
  hkbClipTriggerArray__triggers,
  hkbStateMachine,
  hkbStateMachineStateInfo,
  hkbStateMachineTransitionInfoArray__transitions,
  hkbVariableBindingSet,
} from "../../model/src/generated/classes.ts";

/** Lets a replay supply each clip's duration by animation path, something no behavior XML
 * states (`docs/design/006-m78-stepper-v0.md` item 1): without it, `hkbClipGenerator` local
 * time never wraps (GUESS 6, unchanged); with it, a `MODE_LOOPING` clip's local time is read
 * modulo the duration for trigger purposes, so a trigger can fire on every loop. */
export interface GraphOptions {
  readonly clipDurations?: ReadonlyMap<string, number>;
}

/** How many times the periodic point `pos` (`0 <= pos < duration`) is crossed while a clip's
 * local time advances from `prev` to `next` (`prev < next`), for a point repeating every
 * `duration` seconds — used to fire a clip trigger once per loop it crosses, including more
 * than one loop in a single frame. The crossing window is half-open, `[prev, next)`: a point
 * exactly at `prev` counts (so a trigger at the clip's own start fires on the very first step,
 * when `prev` is the clip's `startTime`), a point exactly at `next` does not (so the same
 * crossing is not counted again on the following step, when it becomes that step's `prev`) —
 * fixing a P2 the reviewer found in the first `--strict`-ready version of this function, which
 * used `(prev, next]` and so missed a trigger at local time 0 entirely, and fired one period
 * late at every loop boundary. For integers `k` with `prev - pos <= k * duration < next - pos`,
 * the count is `ceil(b) - ceil(a)` where `a = (prev - pos) / duration`, `b = (next - pos) /
 * duration` — the standard closed form for counting integers in a half-open real interval. */
function countCrossings(prev: number, next: number, duration: number, pos: number): number {
  if (duration <= 0) return 0;
  const a = (prev - pos) / duration;
  const b = (next - pos) / duration;
  return Math.ceil(b) - Math.ceil(a);
}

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
  /** Trigger indices (into `triggers.triggers`) already fired once and never again: every
   * `acyclic` trigger, and (GUESS 11) every trigger on a clip whose duration this package was
   * not given, or whose `mode` is not `MODE_LOOPING` — "no wrap" (`engine/README.md`
   * "Guessed semantics") means a trigger with no known period can only be observed crossing
   * its `localTime` once, not repeatedly, since there is no period to repeat it on. */
  readonly firedOnce: Set<number>;
}

/** How many whole triggers of `t` fire while a clip's local time advances from `prevTime` to
 * `newTime` (GUESS 11, "Clip triggers" — `docs/design/006-m78-stepper-v0.md`): a
 * `relativeToEndOfClip` trigger is never fired (this package has no clean-side rule for what
 * "end of clip" means without a measured clip length, so it is left opaque — see
 * engine/README.md "Not done"); an `acyclic` trigger, or a trigger on a clip this package has
 * no known duration for, or whose `mode` is not `MODE_LOOPING`, fires at most once, the first
 * time local time crosses `t.localTime` (tracked in `firedOnce`); otherwise (a known duration,
 * `MODE_LOOPING`, not `acyclic`) it fires once per period of `duration` it crosses, looping
 * included, using `countCrossings` — including more than once if `dt` crossed more than one
 * period in a single frame. */
function clipTriggerCount(
  prevTime: number,
  newTime: number,
  duration: number | undefined,
  mode: string,
  t: hkbClipTriggerArray__triggers,
  firedOnce: Set<number>,
  index: number,
): number {
  if (t.relativeToEndOfClip) return 0; // not done: no clean-side rule for "end of clip" without a measured length
  const pos = t.localTime;
  const loopsWithKnownDuration = duration !== undefined && duration > 0 && mode === "MODE_LOOPING";
  if (t.acyclic || !loopsWithKnownDuration) {
    if (firedOnce.has(index)) return 0;
    // Half-open [prevTime, newTime): prevTime itself counts, matching countCrossings below and
    // fixing the same P2 — a trigger at local time 0 now fires on the clip's very first step,
    // where prevTime is the clip's own startTime.
    if (prevTime <= pos && pos < newTime) {
      firedOnce.add(index);
      return 1;
    }
    return 0;
  }
  return countCrossings(prevTime, newTime, duration, pos);
}

/** How many times `name` appears in `names` (GUESS, "Modifiers": `BSEventEveryNEventsModifier`
 * counts each occurrence of its checked event, not merely whether it occurred at all — two
 * `Tick`s delivered in one step count as 2). */
function countOccurrences(names: readonly string[], name: string): number {
  let n = 0;
  for (const x of names) if (x === name) n++;
  return n;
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
  /** Each variable's declared `hkbBehaviorGraphData__variableInfos.type`, by index, parallel
   * to `varValues` (needed so a written value can be cast to the variable's own declared
   * type, not just whatever JS type the writer happens to produce — GUESS, "Modifiers",
   * `hkbEvaluateExpressionModifier`). */
  private readonly varTypes: readonly string[];
  private readonly varIndexByName: Map<string, number>;
  private readonly eventNames: readonly (string | null)[];
  private readonly machines: MachineState[] = [];
  private readonly clips = new Map<HkObject, ClipState>();
  /** hkbBehaviorReferenceGenerators reached directly from the root (not through another
   * reference), each stepped as a child Graph of its own (GUESS, "Behavior references"). */
  private readonly children = new Map<hkbBehaviorReferenceGenerator, Graph>();
  /** Clip duration by animation path, supplied by the caller (a replay, later); not in the
   * loaded data itself (`docs/design/006-m78-stepper-v0.md` item 1). */
  private readonly clipDurations: ReadonlyMap<string, number>;
  /** `BSEventOnFalseToTrueModifier`'s own per-pair previous value, by node (GUESS,
   * "Modifiers"). */
  private readonly falseToTrue = new Map<HkObject, readonly [boolean, boolean, boolean]>();
  /** `BSEventEveryNEventsModifier`'s own running count, by node (GUESS, "Modifiers"). */
  private readonly eventCounts = new Map<HkObject, number>();

  constructor(behavior: BehaviorFile, visitedFiles: ReadonlySet<string> = new Set(), options: GraphOptions = {}) {
    this.behavior = behavior;
    this.clipDurations = options.clipDurations ?? new Map();
    const vs = variables(behavior);
    const entries: [string, number][] = [];
    for (const [i, v] of vs.entries()) if (v.name !== null && v.name !== "") entries.push([v.name, i]);
    this.varIndexByName = new Map(entries);
    this.varValues = vs.map((v) => this.decodeInitial(v.type, v.initial));
    this.varTypes = vs.map((v) => v.type);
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
      this.children.set(ref, new Graph(target, seenFiles, options));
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

  /** Same resolution as `boundNumber`, for a bool-valued bound member (GUESS, "Variable
   * bindings"): `BSEventOnFalseToTrueModifier.bVariableToTestN` is the one bool member this
   * package reads through a binding; a number-valued bound variable reads as truthy/falsy
   * (0 is false, anything else true), the mirror of `boundNumber`'s own bool-as-0/1 reading. */
  private boundBool(bindingSet: hkbVariableBindingSet | null | undefined, member: string, fallback: boolean): boolean {
    if (bindingSet === null || bindingSet === undefined) return fallback;
    for (const b of bindingSet.bindings) {
      if (b.memberPath !== member || b.bindingType !== "BINDING_TYPE_VARIABLE") continue;
      const v = this.varValues[b.variableIndex];
      if (v === undefined) return fallback;
      if (typeof v === "boolean") return v;
      if (typeof v === "number") return v !== 0;
      return fallback; // a vector/quaternion bound to a scalar member: not representable, ignored
    }
    return fallback;
  }

  /** Walks every active clip generator reachable (through implemented generators only) from
   * a machine's current state, and advances its local time. GUESS 6: local time accumulates
   * without bound unless the caller supplied this clip's animation a duration (`GraphOptions.
   * clipDurations`, "Clip triggers", `docs/design/006-m78-stepper-v0.md` item 1); "loop" is
   * only implemented for the trigger-crossing count below, not for the local time value
   * itself, which still accumulates unboundedly regardless of a known duration — only
   * `clipTriggerCount` reads it modulo the duration. Reads `playbackSpeed` through its
   * variable binding, where one is present (GUESS, "Variable bindings"): `playbackSpeed` is
   * one of the two members this package actually reads from a bound node (the other is
   * `hkbStateMachine.startStateId`, above), so a bound clip's speed is expected to track a
   * variable, not the stored constant.
   *
   * GUESS, "Clip triggers" (item 1 of the addendum): each of the clip's own `triggers.
   * triggers` whose `localTime` the clip's local time crosses this frame fires its `event`,
   * by id, including more than one crossing in a single frame for a clip with a known,
   * `MODE_LOOPING` duration (`clipTriggerCount`, above) — the only rule this package can
   * state without a measured clip length: the behavior XML itself gives no duration for any
   * clip (`SCOPE.md`), so without one from the caller a trigger can only be observed to cross
   * once, never loop.
   */
  private advanceClips(start: HkObject | null, dt: number, out: OutEvent[]): void {
    if (start === null) return;
    const seen = new Set<HkObject>();
    const stack: HkObject[] = [start];
    while (stack.length > 0) {
      const o = stack.pop();
      if (o === undefined || seen.has(o)) continue;
      seen.add(o);
      if (is(o, "hkbClipGenerator")) {
        const c = this.clips.get(o) ?? { localTime: o.startTime, firedOnce: new Set<number>() };
        const prevTime = c.localTime;
        const speed = this.boundNumber(o.variableBindingSet, "playbackSpeed", o.playbackSpeed);
        c.localTime += dt * speed;
        this.clips.set(o, c);
        const duration = this.clipDurations.get(o.animationName);
        const triggers = o.triggers?.triggers ?? [];
        for (const [i, t] of triggers.entries()) {
          const n = clipTriggerCount(prevTime, c.localTime, duration, o.mode, t, c.firedOnce, i);
          for (let k = 0; k < n; k++) this.emitEventId(t.event.id, out);
        }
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

  /** Every actual modifier object (`hkbDampingModifier`, `hkbEvaluateExpressionModifier`,
   * `BSEventEveryNEventsModifier`, and so on) wired in through an `hkbModifierGenerator`'s
   * own `modifier` field or an `hkbModifierList`'s `modifiers` array, reachable (through
   * implemented generators only, the same restricted walk `advanceClips` uses) from a
   * machine's current state's generator, in the order `model`'s own field order encounters
   * them (GUESS, "Modifiers"). `hkbModifierGenerator` and `hkbModifierList` are themselves
   * only wiring — neither is a modifier with its own behavior — so this walks the
   * *generator* subtree (the same restricted walk `nestedMachines`/`advanceClips` use) for
   * `hkbModifierGenerator` nodes, and from each one found, separately walks its `modifier`
   * field (resolving a nested `hkbModifierList` the same way) to collect the actual modifier
   * objects — so a non-modifier generator reached through `hkbModifierGenerator.generator`
   * (a blender, a bone switch) is never mistaken for a modifier itself; a modifier reached
   * only through an unimplemented generator is not found, same as a clip reached the same
   * way is not advanced. */
  private modifiersUnder(start: HkObject | null): HkObject[] {
    const out: HkObject[] = [];
    if (start === null) return out;
    const seen = new Set<HkObject>();
    const stack: HkObject[] = [start];
    while (stack.length > 0) {
      const o = stack.pop();
      if (o === undefined || seen.has(o)) continue;
      seen.add(o);
      if (is(o, "hkbModifierGenerator")) {
        this.collectModifiers(o.modifier, out, new Set());
        if (isObj(o.generator)) stack.push(o.generator);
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
    return out;
  }

  /** Resolves one `hkbModifierGenerator.modifier` reference into the actual modifier
   * object(s) it names (GUESS, "Modifiers"): an `hkbModifierList` contributes every modifier
   * in its own `modifiers` array (recursively, for a nested list), in file order; any other
   * class is itself one modifier object. */
  private collectModifiers(o: HkObject | null, out: HkObject[], seen: Set<HkObject>): void {
    if (o === null || seen.has(o)) return;
    seen.add(o);
    if (is(o, "hkbModifierList")) {
      for (const m of o.modifiers) if (isObj(m)) this.collectModifiers(m, out, seen);
      return;
    }
    out.push(o);
  }

  /**
   * Steps one modifier node: `hkbModifierGenerator` and `hkbModifierList` only wire their
   * child modifier(s) in (GUESS, "Modifiers"); the actual per-class behavior below is
   * implemented only for the classes whose fields make their job plain without any
   * reverse-engineered source, each marked GUESS; every other modifier class is a no-op
   * (`engine/README.md` "Not done" lists them).
   *
   * - `hkbEvaluateExpressionModifier`: each of `expressions.expressionsData`'s simple forms
   *   (the same `evalSimpleExpression` grammar transition conditions use, read here as an
   *   assignment target) is evaluated — a bare name/`!name` or `name op const` — and the
   *   boolean result is written to the variable at `assignmentVariableIndex` (GUESS: a
   *   boolean 0/1, since this package's variable storage has no separate float-expression
   *   evaluator and the field itself carries no type hint beyond being an index into the
   *   same variable array `evalSimpleExpression` already reads); `assignmentEventIndex`
   *   fires unconditionally alongside the write, when non-negative (GUESS: `eventMode`'s
   *   four send-timing variants — every frame once true, once, on false-to-true, while true
   *   — are read but not honoured, so this package fires the event every frame the
   *   expression is evaluated, the simplest reading, not the field's own stated one).
   * - `BSEventOnFalseToTrueModifier`: on each of up to three variable/event pairs
   *   (`bVariableToTestN`/`EventToSendN`) whose test variable just went from false to true
   *   this step (GUESS: tracked per node across steps, one `prev` flag per pair, since the
   *   class's own name states exactly this transition, not a one-shot condition), fires the
   *   paired event, if `bEnableEventN`.
   * - `BSEventEveryNEventsModifier`: counts a delivered `eventToCheckFor` occurrence (GUESS:
   *   "events" in the class's own name are graph events, the only kind this package's event
   *   queue carries); once the running count reaches `numberOfEventsBeforeSend`, fires
   *   `eventToSend` and resets the count to 0 (GUESS: `minimumNumberOfEventsBeforeSend` and
   *   `randomizeNumberOfEvents` state a randomised threshold this package has no rule to
   *   pick within, so the fixed `numberOfEventsBeforeSend` is used every time).
   *
   * Every other modifier class this package's data shows (`hkbDampingModifier`,
   * `hkbEventDrivenModifier`, `BSIsActiveModifier`, ragdoll/foot-IK/keyframe/timer/rotate/
   * twist/transform-vector modifiers, and the rest) is a no-op: present as a node, inert —
   * `engine/README.md` "Not done" explains why for each (its job is not plain from its own
   * fields without a reverse-engineered source: a PID gain, a ragdoll control block, a bone
   * index and IK gain carry no rule this package can read cleanly for *when* or *what* they
   * write to a graph variable or event).
   */
  private stepModifier(o: HkObject, inputs: StepInputs, out: OutVar[], outEvents: OutEvent[]): void {
    if (is(o, "hkbEvaluateExpressionModifier")) {
      for (const e of o.expressions.expressionsData) {
        const result = evalSimpleExpression(e.expression, (name) => this.variable(name));
        if (result === undefined) continue; // unsupported form: no-op, like every other unparsed expression
        // GUESS, "Modifiers": the boolean result is cast to the TARGET variable's own declared
        // type, not left as a JS boolean — a BOOL-typed target writes true/false (the trace
        // format's own bool type), but a REAL/INT8/INT16/INT32/POINTER-typed target writes the
        // number 0 or 1: the trace format's out.var.v must have the JSON type the variable's
        // own declared type calls for (docs/trace-format.md "Value formatting"), and a bool
        // written where a number is declared fails `--strict` ("type: out.var.v = True, not
        // variable").
        const index = e.assignmentVariableIndex;
        const varName = this.varNameByIndex(index);
        const varType = this.varTypes[index];
        if (varName !== undefined && varType !== undefined) {
          if (varType === "VARIABLE_TYPE_BOOL") this.setVariable(varName, result, out);
          else if (varType !== "VARIABLE_TYPE_VECTOR4" && varType !== "VARIABLE_TYPE_QUATERNION" && varType !== "VARIABLE_TYPE_POINTER") {
            this.setVariable(varName, result ? 1 : 0, out); // a REAL/INT8/INT16/INT32 target: 0/1
          }
          // a VECTOR4/QUATERNION/POINTER target: no clean rule for what a boolean result means
          // there, so left unwritten, same as every other guess this package declines to make.
        }
        if (e.assignmentEventIndex >= 0) this.emitEventId(e.assignmentEventIndex, outEvents);
      }
      return;
    }
    if (is(o, "BSEventOnFalseToTrueModifier")) {
      // GUESS, "Variable bindings": bVariableToTestN is read through the node's own
      // variableBindingSet, the same way boundNumber/boundBool already read
      // hkbClipGenerator.playbackSpeed/hkbStateMachine.startStateId — the stored field is only
      // the fallback for an unbound node, since a graph variable is exactly what this class's
      // own name ("on false to true") would be testing in practice.
      const prev = this.falseToTrue.get(o) ?? [false, false, false];
      const cur1 = this.boundBool(o.variableBindingSet, "bVariableToTest1", o.bVariableToTest1);
      const cur2 = this.boundBool(o.variableBindingSet, "bVariableToTest2", o.bVariableToTest2);
      const cur3 = this.boundBool(o.variableBindingSet, "bVariableToTest3", o.bVariableToTest3);
      const pairs: readonly (readonly [boolean, boolean, { readonly id: number }])[] = [
        [o.bEnableEvent1, cur1, o.EventToSend1],
        [o.bEnableEvent2, cur2, o.EventToSend2],
        [o.bEnableEvent3, cur3, o.EventToSend3],
      ];
      const next: [boolean, boolean, boolean] = [cur1, cur2, cur3];
      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i];
        if (pair === undefined) continue;
        const [enable, cur, evt] = pair;
        if (enable && !prev[i] && cur) this.emitEventId(evt.id, outEvents);
      }
      this.falseToTrue.set(o, next);
      return;
    }
    if (is(o, "BSEventEveryNEventsModifier")) {
      // GUESS, "Modifiers": every occurrence of eventToCheckFor delivered this frame counts
      // separately — two "Tick"s in inputs.events, or an external "Tick" plus one the graph
      // itself emitted earlier this same step (a transition's own event, an enter/exit notify,
      // an earlier modifier's event), count as two, not one. outEvents already holds every
      // event this graph has emitted so far this step, before this modifier ran (transitions,
      // notify events, earlier modifiers in file order); an event a later clip trigger or a
      // later modifier emits this same frame is not yet in outEvents when this modifier runs,
      // so it is not counted here — the natural limit of counting events "as delivered", not
      // by a second pass over the whole frame.
      const checkName = this.eventNames[o.eventToCheckFor.id];
      if (checkName === undefined || checkName === null) return;
      const occurrences = countOccurrences(inputs.events ?? [], checkName) + countOccurrences(outEvents.map((e) => e.name), checkName);
      if (occurrences <= 0) return;
      let count = this.eventCounts.get(o) ?? 0;
      for (let i = 0; i < occurrences; i++) {
        count += 1;
        if (count >= o.numberOfEventsBeforeSend) {
          count = 0;
          this.emitEventId(o.eventToSend.id, outEvents);
        }
      }
      this.eventCounts.set(o, count);
      return;
    }
    // Every other modifier class: no-op (engine/README.md "Not done").
  }

  private varNameByIndex(index: number): string | undefined {
    for (const [name, i] of this.varIndexByName) if (i === index) return name;
    return undefined;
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
   * events), delivers `inputs.events` in order against every machine's transitions, steps
   * every modifier reachable from each machine's current state (GUESS, "Modifiers"), advances
   * every reachable clip generator's local time by `dt` (firing any clip trigger it crosses,
   * GUESS, "Clip triggers"), steps every behavior-reference child graph (GUESS, "Behavior
   * references"), and returns what changed — this graph's own events and variables, plus
   * every child's (so a trace of the root graph sees the whole tree; a child's own
   * `variable()`/`states()` still read its own namespace separately).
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
    // GUESS, "Modifiers": every modifier reachable from a machine's *current* state (not a
    // fixed set found at construction, unlike behavior-reference children — a modifier's own
    // state is read fresh each frame, same as a clip's) is stepped once, in the order found,
    // reading this frame's own inputs.events/vars (already applied above) and writing any
    // variable change into outVars and any event it fires into outEvents; a clip trigger event
    // emitted below, this same frame, is not seen by a modifier step (modifiers run first).
    for (const m of this.machines) {
      for (const mod of this.modifiersUnder(m.currentState?.generator ?? null)) this.stepModifier(mod, inputs, outVars, outEvents);
    }
    for (const m of this.machines) this.advanceClips(m.currentState?.generator ?? null, dt, outEvents);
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
