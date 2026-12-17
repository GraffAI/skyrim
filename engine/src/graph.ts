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
  /** GUESS 19 (`engine/README.md`, `engine/docs/blend-1.md`): per-clip trigger data from
   * `meshes/animationdatasinglefile.txt` (`src/animdata.ts`'s own `parseAnimationData`),
   * keyed by clip generator name — used only for a clip whose own `hkbClipGenerator.triggers`
   * is null, since a clip that already carries its own trigger array in the behavior XML is
   * read from there, unchanged (GUESS, "Clip triggers", item 11/12, both still apply to that
   * case). Without this option the engine's behavior is exactly as before (GUESS 11/12
   * unchanged, this file's own data simply never consulted) — the same backward-compatible
   * shape `clipDurations` already has. */
  readonly animTriggers?: ReadonlyMap<string, readonly { readonly eventName: string; readonly localTime: number }[]>;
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
  /** The ancestor machine whose *current state*'s generator subtree is where this machine was
   * found nested (`undefined` for a machine reached directly from the graph's root, with no
   * nesting state machine above it) — see `active()`: a nested machine only steps while its
   * parent is still in that very state (GUESS confirmed by the first crossed trace, M78
   * addendum "Not done" item 3/"Guessed semantics": before this, every nested machine this
   * package could find at all was stepped every frame regardless of whether its parent had
   * ever been in, or had since left, the one state that held it — so thirty-odd combat/
   * locomotion sub-machines the real master graph's `Default_State` never visits this trace's
   * scenario fired their own clips' triggers and modifiers from frame 0, unconditionally). */
  readonly parent: MachineState | undefined;
  /** The state id, in `parent.machine`, whose generator subtree this machine was found
   * nested under (meaningless when `parent` is `undefined`). */
  readonly viaStateId: number;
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

/** `model`'s `references()` walk, following every `hkbStateMachine` found, at any depth, into
 * its own states' generator subtrees in turn — so a state machine nested inside another
 * state's generator subtree (not reached through an `hkbBehaviorReferenceGenerator`) is found
 * and stepped too (GUESS confirmed by the first crossed trace, M78 addendum "Not done" item
 * 3: the real master graph's own root state's generator is an `hkbModifierGenerator` wrapping
 * an `hkbManualSelectorGenerator`, under which the actual locomotion/combat state machine,
 * `RootBehaviorGraph`, sits nested — before this fix the stepper found and stepped only the
 * outermost machine, `Master_Behavior`, which has no states this trace's scenario ever
 * leaves, so every transition, clip, modifier and behavior reference this package could step
 * was unreachable). `hkbBehaviorReferenceGenerator` still stops the walk in every direction
 * (GUESS, unchanged: a behavior reference's own nested state machines are stepped separately,
 * as a child Graph; see "Behavior references" below) — only a *directly* nested state machine
 * (no reference in between) is followed here. */
/** Walks `start`'s own generator subtree (through implemented generators only, via
 * `childrenOf`), collecting every `hkbStateMachine` and every `hkbBehaviorReferenceGenerator`
 * it meets — *without* descending past either (a state machine's own nested states, and a
 * behavior reference's own target file, are each scanned separately, only once that machine
 * is known to be active or that reference's own child Graph is built; see `Graph`'s
 * constructor and `activateNested`). One combined walk, since both stop-classes share the
 * exact same restricted descent `advanceClips`/`modifiersUnder` also use. */
function scanGenerator(
  start: HkObject | null,
  readVar: (index: number) => VarValue | undefined,
): { readonly machines: hkbStateMachine[]; readonly refs: hkbBehaviorReferenceGenerator[] } {
  const machines: hkbStateMachine[] = [];
  const refs: hkbBehaviorReferenceGenerator[] = [];
  if (start === null) return { machines, refs };
  const seen = new Set<HkObject>();
  const stack: HkObject[] = [start];
  while (stack.length > 0) {
    const o = stack.pop();
    if (o === undefined || seen.has(o)) continue;
    seen.add(o);
    if (is(o, "hkbStateMachine")) {
      machines.push(o);
      continue;
    }
    if (is(o, "hkbBehaviorReferenceGenerator")) {
      refs.push(o);
      continue;
    }
    for (const child of childrenOf(o, readVar)) stack.push(child);
  }
  return { machines, refs };
}

function isObj(v: unknown): v is HkObject {
  return typeof v === "object" && v !== null && "$class" in v;
}

/** A generator's own *stepped* children for every restricted walk in this file
 * (`nestedMachines`, `behaviorRefsUnder`, `advanceClips`, `modifiersUnder`): every child
 * object the generic field walk would find, except that an `hkbManualSelectorGenerator`
 * contributes only the one generator at its own `selectedGeneratorIndex` — read through its
 * `variableBindingSet` where one binds that member, the same way `hkbStateMachine.
 * startStateId`/`hkbClipGenerator.playbackSpeed` already are (GUESS, "Variable bindings"),
 * since this class's own name and its one index field state unambiguously that exactly one
 * of its `generators` is active at a time, not all of them. Measured effect, isolated on top
 * of the nesting fix that first made the real master graph's selectors reachable at all (the
 * selector bug was latent before that fix: `engine/docs/replay-1.md` "Each fix's own
 * measured effect"): the engine's own total `out.evt` count this trace's scenario drops from
 * 35 (across 50 distinct names, two more than the trace's own 48) to 12 (across 48, the
 * trace's own count) — a reduction in over-production, not shown to be the only cause of
 * every divergence that remains. An index out of `generators`' own bounds (unbound, or bound
 * to a value this package cannot resolve to a valid index) selects nothing, same as `model`'s
 * own `BehaviorFile` gives no further rule for that case. */
function childrenOf(o: HkObject, readVar: (index: number) => VarValue | undefined): readonly HkObject[] {
  if (is(o, "hkbManualSelectorGenerator")) {
    const index = boundIndex(o.variableBindingSet, "selectedGeneratorIndex", o.selectedGeneratorIndex, readVar);
    const selected = o.generators[index];
    return isObj(selected) ? [selected] : [];
  }
  // `BSBoneSwitchGenerator` blends its `ChildrenA` bone data (each one a weight plus its own
  // `pGenerator`) onto a character's skeleton at runtime — which bone is active, and whether
  // more than one applies at once, is a question about a *pose* this package has no model
  // for at all (no bone/skeleton data loaded, SCOPE.md), the same gap that already makes
  // every other generator "Not done" lists opaque. `pDefaultGenerator` is this class's own
  // named fallback (not itself bone-weighted), the one branch this package can follow without
  // inventing a selection rule the data does not give — confirmed by the first crossed trace
  // (M78 addendum): before this fix every `ChildrenA` entry was walked too, alongside
  // `pDefaultGenerator`, the same over-walking `hkbManualSelectorGenerator` had.
  if (is(o, "BSBoneSwitchGenerator")) return isObj(o.pDefaultGenerator) ? [o.pDefaultGenerator] : [];
  const out: HkObject[] = [];
  for (const v of Object.values(o as unknown as Record<string, unknown>)) {
    if (v === null || typeof v !== "object") continue;
    if (Array.isArray(v)) {
      for (const x of v) if (isObj(x)) out.push(x);
      continue;
    }
    if (isObj(v)) out.push(v);
  }
  return out;
}

/** The free-function mirror of `Graph.boundNumber` (GUESS, "Variable bindings"), for the one
 * bindable member (`hkbManualSelectorGenerator.selectedGeneratorIndex`) a module-level walk
 * (`nestedMachines`/`behaviorRefsUnder`, called from the constructor before `this` has a
 * `boundNumber` an outer closure could borrow for a different graph's variables) needs to
 * resolve, given only a variable reader rather than a `Graph` instance. */
function boundIndex(
  bindingSet: hkbVariableBindingSet | null | undefined,
  member: string,
  fallback: number,
  readVar: (index: number) => VarValue | undefined,
): number {
  if (bindingSet === null || bindingSet === undefined) return fallback;
  for (const b of bindingSet.bindings) {
    if (b.memberPath !== member || b.bindingType !== "BINDING_TYPE_VARIABLE") continue;
    const v = readVar(b.variableIndex);
    if (v === undefined) return fallback;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (typeof v === "number") return v;
    return fallback; // a vector/quaternion bound to a scalar member: not representable, ignored
  }
  return fallback;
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
  /** hkbBehaviorReferenceGenerators found so far (not through another reference), each
   * stepped as a child Graph of its own (GUESS, "Behavior references"). One found under a
   * machine's *current* state is added when that state becomes current (`activateState`
   * below) — at construction for the state a machine starts in, or when a transition enters a
   * state not seen before — and, like a nested state machine found the same way (see
   * `MachineState.parent`/"Not done" item 3), kept forever once found (GUESS 9b, unchanged:
   * no data states a rule for stopping either one when the state that held it is left). */
  private readonly children = new Map<hkbBehaviorReferenceGenerator, Graph>();
  /** Every behavior file already turned into a child Graph, or the root's own file — guards
   * against a cycle of behavior references across the *whole* graph, not just the branch
   * active when each reference was discovered (GUESS, unchanged from v0: a cycle is stepped
   * once, not re-entered). */
  private readonly seenFiles: Set<string>;
  private readonly graphOptions: GraphOptions;
  /** Clip duration by animation path, supplied by the caller (a replay, later); not in the
   * loaded data itself (`docs/design/006-m78-stepper-v0.md` item 1). */
  private readonly clipDurations: ReadonlyMap<string, number>;
  /** `BSEventOnFalseToTrueModifier`'s own per-pair previous value, by node (GUESS,
   * "Modifiers"). */
  private readonly falseToTrue = new Map<HkObject, readonly [boolean, boolean, boolean]>();
  /** `BSEventEveryNEventsModifier`'s own running count, by node (GUESS, "Modifiers"). */
  private readonly eventCounts = new Map<HkObject, number>();
  /** `hkbEventDrivenModifier`'s own active flag, by node (GUESS 18, "Modifiers"), tracked
   * across steps starting from `activeByDefault`: `true` once `activateEventId` has been
   * delivered more recently than `deactivateEventId` (or from construction, when
   * `activeByDefault` is true and neither has arrived yet), `false` otherwise. */
  private readonly eventDrivenActive = new Map<HkObject, boolean>();

  constructor(behavior: BehaviorFile, visitedFiles: ReadonlySet<string> = new Set(), options: GraphOptions = {}) {
    this.behavior = behavior;
    this.clipDurations = options.clipDurations ?? new Map();
    this.graphOptions = options;
    const vs = variables(behavior);
    const entries: [string, number][] = [];
    for (const [i, v] of vs.entries()) if (v.name !== null && v.name !== "") entries.push([v.name, i]);
    this.varIndexByName = new Map(entries);
    this.varValues = vs.map((v) => this.decodeInitial(v.type, v.initial));
    this.varTypes = vs.map((v) => v.type);
    this.eventNames = events(behavior).map((e) => e.name);
    this.seenFiles = new Set(visitedFiles);
    this.seenFiles.add(behavior.path);
    const root = behavior.graph.rootGenerator;
    const readVar = (index: number): VarValue | undefined => this.varValues[index];
    // The graph's own root generator subtree is always "active" — there is no containing
    // state to gate it — so every machine and behavior reference found directly under it
    // (through implemented generators only) is added unconditionally; a machine nested *inside
    // one of those* machines' own states is added only once that state becomes current, below.
    const { machines: rootMachines, refs: rootRefs } = scanGenerator(root, readVar);
    for (const sm of rootMachines) this.addMachine(sm, undefined, -1, readVar);
    for (const ref of rootRefs) this.addChild(ref);
  }

  /** Builds one `MachineState` for `sm` (reading its own bound `startStateId`, GUESS,
   * "Variable bindings", same as v0), adds it to `this.machines`, then activates its own
   * initial state (`activateState`) — which, recursively, is how a state machine nested
   * several levels deep (one state's generator holding another machine, whose own initial
   * state holds a third, and so on) is found at all: each level is only scanned once the
   * level above it is known to be in that very state. `parent`/`viaStateId` record where this
   * machine was found, for `states()`/debugging only — stepping itself does not consult them
   * (once added, `sm` is in `this.machines` for the life of this Graph, GUESS 9b extended, see
   * `children`'s own doc comment above). */
  private addMachine(sm: hkbStateMachine, parent: MachineState | undefined, viaStateId: number, readVar: (index: number) => VarValue | undefined): void {
    // P1 fix (ship-review hold #283534 on PR #775): `sm` can be found more than once —
    // `activateState` is called again every time a transition enters a state not previously
    // current, but a state *re-entered* (a transition back to a state this machine already
    // left once) still runs `activateState` on it again, and `scanGenerator` finds the same
    // `sm` object under it every time. Without this guard, each re-entry pushed a second
    // `MachineState` for the same underlying `hkbStateMachine`, re-reading its own
    // `startStateId` (and so resetting its current state) and re-stepping it as if it were a
    // second, independent machine — doubling its own clip triggers/modifiers/transitions from
    // the frame of the second entry on. `this.machines.some(...)` is a plain reference check
    // on the loaded `hkbStateMachine` object itself, not its name (two distinct machines can
    // share a name; `model`'s own objects are unique by reference, not by name).
    if (this.machines.some((m) => m.machine === sm)) return;
    const startStateId = this.boundNumber(sm.variableBindingSet, "startStateId", sm.startStateId);
    const state = sm.states.find((s) => s.stateId === startStateId);
    const m: MachineState = { machine: sm, currentStateId: startStateId, currentState: state, parent, viaStateId };
    this.machines.push(m);
    this.activateState(state, readVar);
  }

  /** Scans `state`'s own generator subtree (one level: through implemented generators only,
   * stopping at the first nested machine or behavior reference it meets, `scanGenerator`) for
   * a machine or reference not yet known, and adds each: a machine via `addMachine` (which
   * recurses into its own initial state the same way), a reference via `addChild`. Called once
   * for a machine's initial state (from `addMachine`) and again whenever a transition enters a
   * state that machine has not been in before this Graph's life (`fireTransition`) — a state
   * re-entered finds nothing new, since every machine/reference under it was already added the
   * first time. */
  private activateState(state: hkbStateMachineStateInfo | undefined, readVar: (index: number) => VarValue | undefined): void {
    if (state === undefined || !isObj(state.generator)) return;
    const { machines, refs } = scanGenerator(state.generator, readVar);
    for (const sm of machines) this.addMachine(sm, undefined, state.stateId, readVar);
    for (const ref of refs) this.addChild(ref);
  }

  /** Resolves one newly found `hkbBehaviorReferenceGenerator` into a child `Graph`, the same
   * way v0's constructor always did (GUESS, "Behavior references"): skipped when the target is
   * unresolved or already in `seenFiles` (a cycle, GUESS: stepped once). */
  private addChild(ref: hkbBehaviorReferenceGenerator): void {
    if (this.children.has(ref)) return;
    const target = this.behavior.references.find((r) => r.node === ref)?.target;
    if (target === undefined) return; // unresolved (missing file, or the Loader did not reach it): opaque, like v0
    if (this.seenFiles.has(target.path)) return; // a cycle of behavior references (GUESS: stepped once, not re-entered)
    this.seenFiles.add(target.path);
    this.children.set(ref, new Graph(target, this.seenFiles, this.graphOptions));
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

  /** Writes a declared variable's value, recording the change in `out` unless `record` is
   * `false`. `record: false` is for the caller's own `inputs.vars` writes only (see `step`
   * below): the trace format's `out.var` means the value changed through this frame's own
   * graph update, not merely that the caller handed in a new value for it — confirmed by the
   * first crossed trace (M78 addendum "confirmed/refuted", GUESS 7): no variable in it ever
   * carries both an `in.var` and an `out.var` in the same frame, so an `inputs.vars` write
   * must update storage without itself producing an `out.var`; a write from inside the step
   * itself (a modifier, GUESS "Modifiers") still does. */
  private setVariable(name: string, value: VarValue, out: OutVar[], record = true): void {
    const i = this.varIndexByName.get(name);
    if (i === undefined) return; // not a declared variable: ignored (no var dictionary entry)
    const prev = this.varValues[i];
    if (prev === undefined || sameValue(prev, value)) return;
    this.varValues[i] = value;
    if (record) out.push({ name, value, prev });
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

  /** The graph variable name a `BINDING_TYPE_VARIABLE` binding on `member` points at, if any
   * (GUESS, "Variable bindings", extending `boundNumber`/`boundBool` to a member this package
   * writes rather than reads, for `BSSpeedSamplerModifier.speedOut`, GUESS 17 — the member
   * itself has no stored fallback value worth writing to, unlike every other binding this
   * package applies, since `speedOut` is itself the field being driven, so an unbound node has
   * nothing for this package to write at all). */
  private boundMemberVariableName(bindingSet: hkbVariableBindingSet | null | undefined, member: string): string | undefined {
    if (bindingSet === null || bindingSet === undefined) return undefined;
    for (const b of bindingSet.bindings) {
      if (b.memberPath !== member || b.bindingType !== "BINDING_TYPE_VARIABLE") continue;
      return this.varNameByIndex(b.variableIndex);
    }
    return undefined;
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
   *
   * GUESS 19 (`engine/README.md`, `engine/docs/blend-1.md`): a clip whose own `triggers` is
   * null (every forward-locomotion clip under `MT_Behavior.hkx`'s blenders, confirmed by the
   * second replay) instead fires from `GraphOptions.animTriggers`, keyed by the clip
   * generator's own `name` (not `animationName` — see `src/animdata.ts`'s own header), read
   * as `acyclic: false, relativeToEndOfClip: false` (GUESS: this file's own data has neither
   * field, and no clip this package found there also carries a conflicting behavior-XML
   * trigger array to compare against). An event name not declared in this graph's own
   * `eventNames` is skipped, the same as `emitEventId` already does for any other unknown id
   * (`animTriggers` is loaded once per `Loader.behavior` project, not per graph, so it can
   * name events a reference's own namespace does not declare).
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
        const ownTriggers = o.triggers?.triggers;
        if (ownTriggers !== null && ownTriggers !== undefined) {
          for (const [i, t] of ownTriggers.entries()) {
            const n = clipTriggerCount(prevTime, c.localTime, duration, o.mode, t, c.firedOnce, i);
            for (let k = 0; k < n; k++) this.emitEventId(t.event.id, out);
          }
        } else if (o.name !== null) {
          const animTriggers = this.graphOptions.animTriggers?.get(o.name) ?? [];
          for (const [i, at] of animTriggers.entries()) {
            const eventId = this.eventNames.findIndex((n) => n === at.eventName);
            if (eventId < 0) continue;
            const t = { localTime: at.localTime, acyclic: false, relativeToEndOfClip: false, isAnnotation: false, event: { id: eventId, payload: null } };
            const n = clipTriggerCount(prevTime, c.localTime, duration, o.mode, t, c.firedOnce, i);
            for (let k = 0; k < n; k++) this.emitEventId(eventId, out);
          }
        }
        continue;
      }
      if (is(o, "hkbStateMachine") || is(o, "hkbBehaviorReferenceGenerator")) continue;
      for (const child of childrenOf(o, (index) => this.varValues[index])) stack.push(child);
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
      for (const child of childrenOf(o, (index) => this.varValues[index])) stack.push(child);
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
    if (is(o, "BSSpeedSamplerModifier")) {
      // GUESS 17 (engine/docs/replay-2.md): `speedOut` is written to `goalSpeed`'s current
      // value, unconditionally, every frame `enable` holds — a direct relay, not a smoothing
      // filter. The real master graph's own `hkbVariableBindingSet` binds `goalSpeed` to
      // `Speed` and `speedOut` to `SpeedSampled` (the node's only two numeric fields besides
      // `direction`/`state`, both otherwise 0 in every instance this package's census found),
      // so this amounts to a graph-variable relay from `Speed` to `SpeedSampled`, read through
      // each's own binding exactly like `playbackSpeed`/`startStateId` already are. Measured
      // against the first crossed trace (`docs/first-trace-observations.md`): every one of the
      // 147 out.var frames for SpeedSampled is on a frame where Speed itself changed (or, once,
      // a frame where `iState` changed with no Speed write at all — this package's relay
      // cannot reproduce that case, since it has no state/direction rule to trigger a write on
      // its own, only `enable`/`goalSpeed`). Direct relay alone already reproduces the exact
      // float32 value on 28 of the 147 frames (0 before this fix, when the class was a no-op);
      // the rest show the real engine applying further smoothing or hysteresis this package's
      // fields give no rule for (no PID/spring constant, no filter time constant, no state
      // table is present in BSSpeedSamplerModifier's own data) — left as a gap, not guessed
      // further, since nothing in the loaded data distinguishes one smoothing curve from
      // another the way it distinguishes relay-vs-no-relay.
      const enable = this.boundBool(o.variableBindingSet, "enable", o.enable);
      if (!enable) return;
      const goalSpeed = this.boundNumber(o.variableBindingSet, "goalSpeed", o.goalSpeed);
      const speedOutName = this.boundMemberVariableName(o.variableBindingSet, "speedOut");
      if (speedOutName !== undefined) this.setVariable(speedOutName, goalSpeed, out);
      return;
    }
    if (is(o, "hkbEventDrivenModifier")) {
      // GUESS 18 (replay-3): `hkbEventDrivenModifier` is wiring, like `hkbModifierGenerator`/
      // `hkbModifierList` — it is not itself a modifier with behavior, only a gate around the
      // one it names in `modifier`. Its own `isActive` flag (SERIALIZE_IGNORED, not in the
      // loaded data) is tracked here the same way `BSEventOnFalseToTrueModifier`'s prev-value
      // and `BSEventEveryNEventsModifier`'s running count already are: starting from
      // `activeByDefault`, flipped to `true` the frame `activateEventId` is delivered (as an
      // `inputs.events` name this step), to `false` the frame `deactivateEventId` is delivered —
      // both read by exact id against this graph's own event names, the same way every other
      // modifier here reads an id into a name. When both arrive in the same step,
      // `deactivateEventId` wins (checked after `activateEventId`, so it overrides): no data
      // states an order, but deactivating last matches the class's own name (a modifier that is
      // driven off by its own deactivate event, not raced against an activate in the same
      // frame). While active, the wrapped `modifier` (unwrapped through `hkbModifierList` too,
      // `collectModifiers`) is stepped, once, through this same function — so a
      // `BSEventEveryNEventsModifier` wrapped this way only counts an occurrence on a step
      // where the gate is open, not every step regardless (an `hkbEventDrivenModifier` found
      // inert, the way every modifier class was before this fix, could never produce the
      // `HeadTrackingOn`/`HeadTrackingOff` events the sneak trace shows coming from exactly
      // this wiring in `mt_behavior.xml`, `engine/docs/replay-3.md`).
      const activateName = this.eventNames[o.activateEventId];
      const deactivateName = this.eventNames[o.deactivateEventId];
      let active = this.eventDrivenActive.get(o) ?? o.activeByDefault;
      const events = inputs.events ?? [];
      if (activateName !== undefined && activateName !== null && events.includes(activateName)) active = true;
      if (deactivateName !== undefined && deactivateName !== null && events.includes(deactivateName)) active = false;
      this.eventDrivenActive.set(o, active);
      if (!active) return;
      const inner: HkObject[] = [];
      this.collectModifiers(o.modifier, inner, new Set());
      for (const m of inner) this.stepModifier(m, inputs, out, outEvents);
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
    // A state machine, modifier or clip nested under the entered state, not yet known to this
    // Graph (the common case: this machine has not been in `to` before), is scanned for and
    // added now (GUESS, "Not done" item 3/"Behavior references": confirmed by the first
    // crossed trace — a nested machine or behavior reference only ever matters once its own
    // containing state is current, so it is found here rather than everywhere at once, the way
    // v0's unqualified whole-tree walk did before this fix). A clip or modifier reached
    // directly under `to` (not through a further nested machine) needs no such step: `step`'s
    // own `advanceClips`/`modifiersUnder` already re-walk each machine's *current* state fresh
    // every frame.
    this.activateState(to, (index) => this.varValues[index]);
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
    for (const [name, value] of Object.entries(inputs.vars ?? {})) this.setVariable(name, value, outVars, false);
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

// A variable's own stored value is a float32 (the game's hkbVariableValue word): a number
// here is compared after `Math.fround` on both sides, so writing the exact same float32 value
// back through a JS double of slightly different low bits (which is exactly what a replay's
// trace-parsed `in.var` is: text round-tripped through `%.9g`, docs/trace-format.md — see
// engine/README.md guess G1) is not reported as a change. A bool compares exactly, as before.
function sameValue(a: VarValue, b: VarValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameValue(x, b[i] as number));
  if (typeof a === "number" && typeof b === "number") return Math.fround(a) === Math.fround(b);
  return a === b;
}
