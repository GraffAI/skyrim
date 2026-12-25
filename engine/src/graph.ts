// A minimal behavior-graph stepper (006 M78, extended in a follow-up). Clean side (D289): built
// only from `model`'s typed objects (the structure the XML loader exposes) and
// docs/trace-format.md. Every place this file states a rule the loaded data does not give is
// marked GUESS; see engine/README.md "Guessed semantics" for the numbered list these comments
// refer back to.

import { is, variables, events, reachable } from "../../model/src/index.ts";
import type { BehaviorFile } from "../../model/src/loader.ts";
import { sampleSpeed, type SpeedTables } from "./speeddata.ts";
import type {
  HkObject,
  hkbBehaviorReferenceGenerator,
  hkbBlenderGenerator,
  hkbClipGenerator,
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
  /** GUESS 19 (`engine/README.md`): per-clip trigger data from
   * `meshes/animationdatasinglefile.txt` (`src/animdata.ts`), keyed by clip generator name.
   * A clip listed there takes its triggers from that list alone; an unlisted one (or every
   * clip, without this option) takes them from its own `hkbClipGenerator.triggers`. */
  readonly animTriggers?: ReadonlyMap<string, readonly { readonly eventName: string; readonly localTime: number }[]>;
  /** GUESS 30: clip lengths by clip generator name (`parseClipDurations`); ahead of
   * `clipDurations` where both know a clip. */
  readonly animDurations?: ReadonlyMap<string, number>;
  /** GUESS 17: the project's speed tables (`parseSpeedData`); without them
   * `BSSpeedSamplerModifier` relays its goal speed. */
  readonly speedTables?: SpeedTables;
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

type BlenderChild = hkbBlenderGenerator["children"][number];

/** GUESS 25: a parametric blender's (`flags` bit 16) children either side of `value` on the axis
 * of their `weight`s, each with its share of the blend (linear in the distance, adding to 1). On
 * a child, or beyond the last one of an axis that does not wrap, that child alone. Bit 32: the
 * axis wraps at `max - min`. */
function blendPair(o: hkbBlenderGenerator, value: number): readonly { readonly child: BlenderChild; readonly share: number }[] {
  const period = (o.flags & 32) !== 0 ? o.maxCyclicBlendParameter - o.minCyclicBlendParameter : 0;
  const wrap = (x: number): number => (period > 0 ? ((x % period) + period) % period : x);
  // How far below and above `value` each child sits, going round a wrapping axis.
  let below: { child: BlenderChild; d: number } | undefined;
  let above: { child: BlenderChild; d: number } | undefined;
  for (const child of o.children) {
    const down = wrap(value - child.weight);
    const up = wrap(child.weight - value);
    if (down >= 0 && (below === undefined || down < below.d)) below = { child, d: down };
    if (up >= 0 && (above === undefined || up < above.d)) above = { child, d: up };
  }
  const only = (c: BlenderChild) => [{ child: c, share: 1 }];
  if (below === undefined) return above === undefined ? [] : only(above.child);
  if (above === undefined || below.d === 0) return only(below.child);
  if (above.d === 0) return only(above.child);
  const share = below.d / (below.d + above.d);
  return [
    { child: below.child, share: 1 - share },
    { child: above.child, share },
  ];
}

/** One cycle of a synchronised blend (GUESS 34, 35): its length in seconds, the same in clip time
 * (before `playbackSpeed`, the axis of a `startTime`) and the events in it, each at its place in
 * the cycle (0 to 1). `once`: fires in the first cycle only. */
interface Timeline {
  readonly duration: number;
  readonly clipLength: number;
  readonly looping: boolean;
  readonly events: readonly { readonly id: number; readonly at: number; readonly once: boolean; readonly payload: string }[];
}

/** GUESS 35: two timelines mixed, `share` of the way from `a` to `b`. The nth occurrence of an
 * event in one is the nth in the other and lands between them, the shorter way round a looping
 * cycle; an occurrence only one side has stays where it is. */
function mixTimelines(a: Timeline, b: Timeline, share: number): Timeline {
  const rest = [...b.events].sort((x, y) => x.at - y.at);
  const events = [...a.events]
    .sort((x, y) => x.at - y.at)
    .map((e) => {
      const i = rest.findIndex((x) => x.id === e.id);
      if (i < 0) return e;
      const [other] = rest.splice(i, 1) as [Timeline["events"][number]];
      let d = other.at - e.at;
      if (a.looping) d -= Math.round(d);
      const at = e.at + share * d;
      return { id: e.id, at: a.looping ? at - Math.floor(at) : at, once: e.once && other.once, payload: e.payload };
    });
  return {
    duration: a.duration + share * (b.duration - a.duration),
    clipLength: a.clipLength + share * (b.clipLength - a.clipLength),
    looping: a.looping,
    events: [...events, ...rest],
  };
}

/** GUESS 67: `second` with every event turned round the cycle by what puts its first `FootLeft` (the
 * lowest place any holds) on `first`'s; `second` as it is where either has none. */
function turnTo(first: Timeline, second: Timeline, names: readonly (string | null)[]): Timeline {
  const left = (t: Timeline): number => Math.min(...t.events.filter((e) => foldCase(names[e.id] ?? "") === "footleft").map((e) => e.at));
  const turn = left(first) - left(second);
  if (!Number.isFinite(turn)) return second;
  return { ...second, events: second.events.map((e) => ({ ...e, at: e.at + turn - Math.floor(e.at + turn) })) };
}

/** A synchronised blend: its place in cycles since it started (GUESS 34), the parameter imposed
 * on it (GUESS 32), and for each event occurrence the place it holds (GUESS 36) and how many
 * times the blend has passed it. */
interface BlendState {
  phase: number;
  marks: Map<string, { readonly at: number; passed: number }>;
  parameter: (() => number) | undefined;
  /** GUESS 76: the state that left this blend has taken it up again. */
  returned?: boolean;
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
  /** The `toNestedStateId` of the transition that entered `currentState`, for the first machine
   * activated under it (GUESS 23). */
  nestedStart: number | undefined;
  /** The transition intervals open since the current state was entered (GUESS 60). */
  readonly open: Set<string>;
  /** A transition waiting for its initiate interval, and for how many steps that has been open
   * (GUESS 62). */
  held: { readonly transition: Transition; openSteps: number } | undefined;
}

type Transition = hkbStateMachineTransitionInfoArray__transitions;

/** GUESS 60: an interval is the pair of events that open and close it. */
function intervalKey(i: Transition["triggerInterval"]): string {
  return `${i.enterEventId}:${i.exitEventId}`;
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

/** Re-reads a word (the raw int stored for a scalar variable) as an IEEE-754 float32. */
function wordAsReal(word: number): number {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setInt32(0, word, true);
  return new DataView(buf).getFloat32(0, true);
}

function isObj(v: unknown): v is HkObject {
  return typeof v === "object" && v !== null && "$class" in v;
}

/** A generator's own *stepped* children for every restricted walk in this file
 * (`Graph.walk`): every child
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
function childrenOf(
  o: HkObject,
  readVar: (index: number) => VarValue | undefined,
  parameter?: number,
): readonly HkObject[] {
  if (is(o, "hkbManualSelectorGenerator")) {
    const index = boundIndex(o.variableBindingSet, "selectedGeneratorIndex", o.selectedGeneratorIndex, readVar);
    const selected = o.generators[index];
    return isObj(selected) ? [selected] : [];
  }
  // GUESS 52: a `BSBoneSwitchGenerator`'s `ChildrenA` (each a bone weight array and its own
  // `pGenerator`) drive their bones beside `pDefaultGenerator`, so all of them are active. No pose
  // is made.
  if (is(o, "BSBoneSwitchGenerator")) return [o.pDefaultGenerator, ...o.ChildrenA].filter(isObj);
  // A parametric blender plays the pair either side of its parameter (GUESS 25), each clip on
  // its own clock. A synchronised one (bit 1) gets here only when the pair has no common
  // timeline (`Graph.timeline`), and plays the nearer child alone. `parameter` is the one a
  // `BSCyclicBlendTransitionGenerator` above imposes (GUESS 32).
  if (is(o, "hkbBlenderGenerator") && (o.flags & 16) !== 0) {
    const value = parameter ?? boundIndex(o.variableBindingSet, "blendParameter", o.blendParameter, readVar);
    let pair = blendPair(o, value);
    if ((o.flags & 1) !== 0 && pair.length === 2) pair = [(pair[1]?.share ?? 0) > (pair[0]?.share ?? 0) ? pair[1]! : pair[0]!];
    return pair.map((p) => p.child);
  }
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

/** The free-function mirror of `Graph.boundNumber` (GUESS, "Variable bindings"), for the
 * bindable members a walk (`childrenOf`, `Graph.walk`) needs to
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

/** A blender's clips, through the blenders and cyclic blend generators nested in it. */
function blendedClips(o: HkObject): hkbClipGenerator[] {
  if (is(o, "hkbClipGenerator")) return [o];
  if (is(o, "BSCyclicBlendTransitionGenerator")) return isObj(o.pBlenderGenerator) ? blendedClips(o.pBlenderGenerator) : [];
  if (!is(o, "hkbBlenderGenerator")) return [];
  return o.children.flatMap((c) => (isObj(c.generator) ? blendedClips(c.generator) : []));
}

/** What the last walk found active across the whole tree, each with the graph whose event and
 * variable names it speaks. */
interface Active {
  readonly machines: { readonly graph: Graph; readonly m: MachineState }[];
  readonly modifiers: { readonly graph: Graph; readonly node: HkObject }[];
  readonly clips: { readonly graph: Graph; readonly node: hkbClipGenerator }[];
  readonly blends: { readonly graph: Graph; readonly node: hkbBlenderGenerator }[];
}

/** An event and the payload object the data puts beside it (`hkbEventProperty` and its kind). */
interface EventProperty {
  readonly id: number;
  readonly payload?: HkObject | null;
}

/** GUESS 43: a string payload goes out with its event. */
function payloadOf(e: EventProperty): string {
  return e.payload != null && is(e.payload, "hkbStringEventPayload") ? (e.payload.data ?? "") : "";
}

/** A node whose bound variables follow it (GUESS 44-46), and the state it was last written in. */
interface Writer {
  readonly graph: Graph;
  readonly node: HkObject;
  readonly state: number | undefined;
}

/** GUESS 47: an expression of the form `<variable> = <number>`. */
const ASSIGN = /^\s*([A-Za-z_]\w*)\s*=\s*(-?\d+(?:\.\d+)?)\s*$/;

/** GUESS 51: what is left of a blend's time after `dt`, counted in float32, the game's own number
 * type; the blend is over at zero, with no tolerance. */
function remaining(left: number, dt: number): number {
  return Math.fround(Math.fround(left) - Math.fround(dt));
}

/** GUESS 31: event names match whatever their letter case (`docs/trace-format.md` "Case"). */
export function foldCase(name: string): string {
  return name.toLowerCase();
}

/** GUESS 39: an expression of the form `<event> if <condition>`. */
const EVENT_IF = /^\s*([^\s=()]+)\s+if\b\s*(.+?)\s*$/;

/** GUESS 42: the clip generators of a behavior file and the files it references whose XML
 * triggers are not in the animation data's list for their name, where that list does hold the
 * XML triggers of another generator of the name: the list is the other one's. */
function otherClipsList(
  behavior: BehaviorFile,
  lists: NonNullable<GraphOptions["animTriggers"]>,
  durations: GraphOptions["animDurations"],
): Set<hkbClipGenerator> {
  const byName = new Map<string, { readonly clip: hkbClipGenerator; readonly held: boolean }[]>();
  const seen = new Set<string>();
  const scan = (bf: BehaviorFile): void => {
    if (seen.has(bf.path)) return;
    seen.add(bf.path);
    const names = events(bf).map((e) => e.name);
    for (const o of bf.packfile.objects.values()) {
      if (!is(o, "hkbClipGenerator") || o.name === null) continue;
      const list = lists.get(o.name);
      const triggers = o.triggers?.triggers ?? [];
      if (list === undefined || triggers.length === 0) continue;
      const length = durations?.get(o.name);
      const held = triggers.every((t) => {
        const name = foldCase(names[t.event.id] ?? "");
        // An end-of-clip time is counted from the length; without one, the name alone is compared.
        const at = !t.relativeToEndOfClip ? t.localTime : length === undefined ? undefined : length + t.localTime;
        return list.some((l) => foldCase(l.eventName) === name && (at === undefined || Math.abs(l.localTime - at) < 1e-3));
      });
      const same = byName.get(o.name);
      if (same === undefined) byName.set(o.name, [{ clip: o, held }]);
      else same.push({ clip: o, held });
    }
    for (const r of bf.references) if (r.target !== undefined) scan(r.target);
  };
  scan(behavior);
  const out = new Set<hkbClipGenerator>();
  for (const same of byName.values()) {
    if (same.some((c) => c.held)) for (const c of same) if (!c.held) out.add(c.clip);
  }
  return out;
}

/** At most this many graph-raised events are fed back in one step (GUESS 20): a guard against
 * transitions raising each other's events forever. */
const MAX_RAISED_PER_STEP = 200;

export class Graph {
  readonly behavior: BehaviorFile;
  /** Variable values by name, one set shared by the root and every referenced behavior
   * (GUESS 21): the root's initial value wins, a child adds only names the root lacks. */
  private readonly shared: Map<string, VarValue>;
  private readonly varNames: readonly (string | null)[];
  /** Each variable's declared `hkbBehaviorGraphData__variableInfos.type`, by index (needed so a
   * written value can be cast to the variable's own declared type, GUESS, "Modifiers",
   * `hkbEvaluateExpressionModifier`). */
  private readonly varTypes: readonly string[];
  private readonly eventNames: readonly (string | null)[];
  /** `eventNames` folded, for every match against an arriving name (GUESS 31). */
  private readonly foldedEvents: readonly (string | null)[];
  /** The state of every *active* machine, clip, modifier and child graph; dropped as soon as
   * the node stops being reachable through current states (GUESS 9b, revised). */
  private machines = new Map<hkbStateMachine, MachineState>();
  private clips = new Map<hkbClipGenerator, ClipState>();
  private modifiers = new Set<HkObject>();
  private blends = new Map<hkbBlenderGenerator, BlendState>();
  private children = new Map<hkbBehaviorReferenceGenerator, Graph>();
  /** This graph's own file and its ancestors', against a cycle of behavior references. */
  private readonly seenFiles: ReadonlySet<string>;
  private readonly graphOptions: GraphOptions;
  /** Clip duration by animation path, supplied by the caller (a replay, later); not in the
   * loaded data itself (`docs/design/006-m78-stepper-v0.md` item 1). */
  private readonly clipDurations: ReadonlyMap<string, number>;
  /** `BSEventOnFalseToTrueModifier`'s own per-pair previous value, by node (GUESS,
   * "Modifiers"). */
  private readonly falseToTrue = new Map<HkObject, readonly [boolean, boolean, boolean]>();
  /** `BSEventEveryNEventsModifier`'s own running count, by node (GUESS, "Modifiers"). */
  private readonly eventCounts = new Map<HkObject, number>();
  /** `hkbEventDrivenModifier`'s own active flag, by node (GUESS 18), starting from
   * `activeByDefault`. */
  private readonly eventDrivenActive = new Map<HkObject, boolean>();
  /** `hkbTimerModifier`'s time since it was activated, by node (GUESS 53); `Infinity` once it has
   * raised its alarm. */
  private readonly timers = new Map<HkObject, number>();
  /** `BSModifyOnceModifier`s that have made their activate assignments and not yet their
   * deactivate ones (GUESS 69). */
  private readonly modifiedOnce = new Set<HkObject>();
  private stepped = false;
  /** `<event> if` (GUESS 39) and `<variable> = <number>` (GUESS 47) expressions, by modifier
   * node: the entries whose condition held at its last step, and those that have sent. */
  private readonly conditions = new Map<HkObject, { readonly held: Set<number>; readonly sent: Set<number> }>();
  /** Root only: clips whose name's animation-data list is another generator's (GUESS 42). */
  private notListed: ReadonlySet<hkbClipGenerator> = new Set();
  /** Root only: this step's `dt` while its input events are delivered, else 0 (GUESS 41). */
  private inputDt = 0;
  /** Root only: the events raised from a state's enter or exit notifies (GUESS 74). */
  private readonly notified = new WeakSet<OutEvent>();
  /** Root only: what an event the graph raised entered while an input was handled this step, each
   * machine with its state (GUESS 70). */
  private readonly late = new Map<HkObject, number | undefined>();
  /** Root only: the blend time of the transition now being applied, and the deactivate events
   * waiting for their blend to finish (GUESS 28). */
  private blending = 0;
  /** Root only: how long that transition's deactivate events still wait (GUESS 41). */
  private delay = 0;
  /** Root only: whether that transition's effect has `eventMode` `EVENT_MODE_PROCESS_ALL` (GUESS 40). */
  private processAll = false;
  /** Root only: the states the transition now being applied leaves and enters, each with the graph
   * whose machine it is (GUESS 75): a behavior referenced twice has one state object and two
   * graphs. */
  private exited: { readonly graph: Graph; readonly state: hkbStateMachineStateInfo } | undefined;
  private entering: Graph["exited"];
  private pending: { readonly graph: Graph; readonly node: HkObject; readonly event: EventProperty; readonly from: Graph["exited"]; left: number }[] = [];
  /** Root only: the expression modifiers a blend has dropped, each with the entries it had sent,
   * until that blend ends; `made` once they are written again (GUESS 50, 65). */
  private leaving: { readonly graph: Graph; readonly node: HkObject; readonly sent: ReadonlySet<number>; left: number; made: boolean }[] = [];
  /** Root only: the interpolating (GUESS 37) and event-driven (GUESS 40) modifiers of a state
   * being blended out. */
  private readonly fading = new Map<HkObject, { readonly graph: Graph; left: number }>();
  /** Root only: dropped `BSModifyOnceModifier`s whose deactivate assignments wait for the blend
   * to end (GUESS 69). */
  private readonly restoring = new Map<HkObject, { readonly graph: Graph; left: number }>();
  private root: Graph = this;
  /** Root only: the active machines and `BSIsActiveModifier`s, whose bound variables were last
   * written (GUESS 44-46), and how long a dropped one stays on while its blend runs (GUESS 48). */
  private writers = new Map<HkObject, Writer>();
  private readonly lingering = new Map<HkObject, number>();
  /** Root only: the variables a stopping writer has written since the last step's writes
   * (GUESS 49). */
  private readonly cleared = new Set<string>();
  /** Root only: the writers on at the end of the last step. What a clip trigger started there is
   * not written yet, and may be left again before it is. */
  private ended = new Map<HkObject, Writer>();
  /** Root only: synchronised blends a transition dropped, for its blend time (GUESS 38). */
  private readonly kept = new Map<hkbBlenderGenerator, { readonly graph: Graph; readonly state: BlendState; readonly from: Graph["exited"]; left: number }>();
  /** Filled on the root only. */
  private active: Active = { machines: [], modifiers: [], clips: [], blends: [] };

  constructor(
    behavior: BehaviorFile,
    visitedFiles: ReadonlySet<string> = new Set(),
    options: GraphOptions = {},
    shared?: Map<string, VarValue>,
  ) {
    this.behavior = behavior;
    this.clipDurations = options.clipDurations ?? new Map();
    this.graphOptions = options;
    this.shared = shared ?? new Map();
    const vs = variables(behavior);
    this.varNames = vs.map((v) => v.name);
    for (const v of vs) {
      if (v.name !== null && !this.shared.has(v.name)) this.shared.set(v.name, this.decodeInitial(v.type, v.initial));
    }
    this.varTypes = vs.map((v) => v.type);
    this.eventNames = events(behavior).map((e) => e.name);
    this.foldedEvents = this.eventNames.map((n) => (n === null ? null : foldCase(n)));
    this.seenFiles = new Set([...visitedFiles, behavior.path]);
    if (shared === undefined) {
      if (options.animTriggers !== undefined) this.notListed = otherClipsList(behavior, options.animTriggers, options.animDurations);
      // What is active before the first step raises no events: nothing has happened yet.
      this.sync([]);
    }
  }

  /** Re-derives what is active from the current states (root only): activates what became
   * reachable and drops what no longer is (GUESS 22). */
  private sync(out: OutEvent[]): void {
    const active: Active = { machines: [], modifiers: [], clips: [], blends: [] };
    this.walk(active, out, undefined);
    this.active = active;
  }

  /** A clip's start time, read through its binding when it has one (GUESS 33). */
  private startTime(clip: hkbClipGenerator): number {
    return this.boundNumber(clip.variableBindingSet, "startTime", clip.startTime);
  }

  private walk(active: Active, out: OutEvent[], nestedStart: number | undefined): void {
    const machines = new Map<hkbStateMachine, MachineState>();
    const clips = new Map<hkbClipGenerator, ClipState>();
    const modifiers = new Set<HkObject>();
    const blends = new Map<hkbBlenderGenerator, BlendState>();
    const children = new Map<hkbBehaviorReferenceGenerator, Graph>();
    const seen = new Set<HkObject>();
    const readVar = (index: number): VarValue | undefined => this.readVar(index);
    // `syncStart`: the clip start time a synchronised blender above imposes (GUESS 26).
    // `parameter`: the blend parameter a cyclic blend generator imposes on its own blender (GUESS 32).
    const visit = (o: HkObject, nested: number | undefined, syncStart?: number, parameter?: () => number): void => {
      if (seen.has(o)) return;
      seen.add(o);
      if (is(o, "hkbStateMachine")) {
        let m = this.machines.get(o);
        if (m === undefined) {
          // GUESS 29: a `START_STATE_MODE_SYNC` machine starts in the state its sync variable names.
          const synced = o.startStateMode === "START_STATE_MODE_SYNC" ? this.readVar(o.syncVariableIndex) : undefined;
          const id =
            [nested, synced].find((v): v is number => o.states.some((s) => s.stateId === v)) ??
            this.boundNumber(o.variableBindingSet, "startStateId", o.startStateId);
          m = { machine: o, currentStateId: id, currentState: o.states.find((s) => s.stateId === id), nestedStart: undefined, open: new Set(), held: undefined };
          this.machines.set(o, m);
          this.emitNotify(m.currentState?.enterNotifyEvents, out);
        }
        machines.set(o, m);
        active.machines.push({ graph: this, m });
        const g = m.currentState?.generator;
        if (isObj(g)) visit(g, m.nestedStart);
        return;
      }
      if (is(o, "hkbBehaviorReferenceGenerator")) {
        let child = this.children.get(o);
        if (child === undefined) {
          const target = this.behavior.references.find((r) => r.node === o)?.target;
          // unresolved (missing file, or the Loader did not reach it) or a cycle: opaque
          if (target === undefined || this.seenFiles.has(target.path)) return;
          child = new Graph(target, this.seenFiles, this.graphOptions, this.shared);
          child.root = this.root;
        }
        children.set(o, child);
        child.walk(active, out, nested);
        return;
      }
      if (is(o, "hkbClipGenerator")) {
        clips.set(o, this.clips.get(o) ?? { localTime: syncStart ?? this.startTime(o), firedOnce: new Set<number>() });
        active.clips.push({ graph: this, node: o });
        return;
      }
      if (is(o, "hkbModifierGenerator")) {
        const found: HkObject[] = [];
        this.collectModifiers(o.modifier, found, new Set());
        for (const node of found) {
          if (modifiers.has(node)) continue;
          modifiers.add(node);
          active.modifiers.push({ graph: this, node });
          // GUESS 40: reached again while it runs on, it starts over.
          if (!this.modifiers.has(node) && is(node, "hkbEventDrivenModifier") && this.root.fading.delete(node)) this.forget(node);
          // GUESS 56: a timer reached again while it runs on goes on.
          if (!this.modifiers.has(node) && is(node, "hkbTimerModifier")) this.root.fading.delete(node);
          // GUESS 69: reached again before its blend ends, it was never dropped.
          this.root.restoring.delete(node);
          // GUESS 75: reached again by the state that left it, its waiting event is dropped.
          this.root.pending = this.root.pending.filter((d) => d.node !== node || !this.root.comesBack(d.from));
        }
        if (isObj(o.generator)) visit(o.generator, nested, syncStart);
        return;
      }
      if (is(o, "BSCyclicBlendTransitionGenerator")) {
        const value = () => boundIndex(o.variableBindingSet, "fBlendParameter", o.fBlendParameter, readVar);
        if (isObj(o.pBlenderGenerator)) visit(o.pBlenderGenerator, nested, syncStart, value);
        return;
      }
      if (is(o, "hkbBlenderGenerator") && (o.flags & 1) !== 0) {
        const starts = blendedClips(o).map((c) => this.startTime(c));
        if (starts.length > 0) syncStart = Math.min(...starts);
        // GUESS 34: the outermost blend with a timeline runs everything under it on one clock.
        const timeline = this.timeline(o, parameter?.());
        if (timeline !== undefined) {
          const kept = this.root.kept.get(o);
          const state: BlendState = this.blends.get(o) ?? kept?.state ?? { phase: (syncStart ?? 0) / timeline.clipLength, marks: new Map(), parameter };
          // GUESS 76: taken up again by the state that left it.
          if (kept !== undefined && state === kept.state && this.root.comesBack(kept.from)) state.returned = true;
          state.parameter = parameter;
          blends.set(o, state);
          this.root.kept.delete(o);
          active.blends.push({ graph: this, node: o });
          return;
        }
      }
      for (const child of childrenOf(o, readVar, parameter?.())) visit(child, nested, syncStart);
    };
    const root = this.behavior.graph.rootGenerator;
    if (root !== null) visit(root, nestedStart);
    for (const [node, state] of this.blends) if (!blends.has(node)) this.keep(node, state);
    for (const [ref, child] of this.children) if (!children.has(ref)) child.deactivate(out);
    for (const [sm, m] of this.machines) {
      if (machines.has(sm)) continue;
      this.linger(sm);
      this.emitNotify(m.currentState?.exitNotifyEvents, out);
    }
    for (const node of this.modifiers) {
      if (modifiers.has(node)) continue;
      // GUESS 37: an interpolation runs on until the blend that leaves it ends.
      const left = this.root.blending;
      if (left > 0 && is(node, "BSInterpValueModifier")) this.root.fading.set(node, { graph: this, left });
      this.deactivateModifier(node, out);
    }
    this.machines = machines;
    this.clips = clips;
    this.modifiers = modifiers;
    this.blends = blends;
    this.children = children;
  }

  /** The common timeline of what `o` plays, when it has one: a looping or single-play clip of
   * known length, or a synchronised parametric blend (`flags` bits 1 and 16) of such. */
  private timeline(o: HkObject, parameter?: number): Timeline | undefined {
    if (is(o, "hkbClipGenerator")) {
      const length = this.clipDuration(o);
      const speed = this.boundNumber(o.variableBindingSet, "playbackSpeed", o.playbackSpeed);
      const looping = o.mode === "MODE_LOOPING";
      if (length === undefined || length <= 0 || speed <= 0 || (!looping && o.mode !== "MODE_SINGLE_PLAY")) return undefined;
      const events = this.clipTriggers(o)
        .filter((t) => !t.relativeToEndOfClip)
        .map((t) => ({ id: t.event.id, at: t.localTime / length, once: t.acyclic || !looping, payload: payloadOf(t.event) }));
      return { duration: length / speed, clipLength: length, looping, events };
    }
    if (is(o, "BSCyclicBlendTransitionGenerator")) {
      const value = this.boundNumber(o.variableBindingSet, "fBlendParameter", o.fBlendParameter);
      return isObj(o.pBlenderGenerator) ? this.timeline(o.pBlenderGenerator, value) : undefined;
    }
    if (!is(o, "hkbBlenderGenerator") || (o.flags & 17) !== 17) return undefined;
    const value = parameter ?? this.boundNumber(o.variableBindingSet, "blendParameter", o.blendParameter);
    let mixed: Timeline | undefined;
    let total = 0;
    let listed = 0; // where the child before this one stands in the blender's list
    for (const { child, share } of blendPair(o, value)) {
      let t = isObj(child.generator) ? this.timeline(child.generator) : undefined;
      if (t === undefined || (mixed !== undefined && mixed.looping !== t.looping)) return undefined;
      total += share;
      // GUESS 67: round a wrapping axis, the second-listed child of the pair turns onto the first.
      const place = o.children.indexOf(child);
      if (mixed !== undefined && (o.flags & 32) !== 0 && t.looping) {
        if (place > listed) t = turnTo(mixed, t, this.eventNames);
        else mixed = turnTo(t, mixed, this.eventNames);
      }
      listed = place;
      mixed = mixed === undefined ? t : mixTimelines(mixed, t, share / total);
    }
    return mixed;
  }

  private clipDuration(o: hkbClipGenerator): number | undefined {
    return this.graphOptions.animDurations?.get(o.name ?? "") ?? this.clipDurations.get(o.animationName);
  }

  /** A clip's triggers (GUESS 19, revised, `engine/docs/replay-4.md`): where
   * `GraphOptions.animTriggers` lists the clip generator's own `name`, that list *is* the clip's
   * triggers (absolute times, end-of-clip ones already resolved), in place of the behavior XML's
   * array. A name this graph declares in that very spelling wins over another differing in case.
   * A list that is another generator's is not taken (GUESS 42). */
  private clipTriggers(o: hkbClipGenerator): readonly hkbClipTriggerArray__triggers[] {
    if (this.root.notListed.has(o)) {
      // GUESS 42: the generator's own array, its end-of-clip triggers placed by the length.
      const length = this.clipDuration(o);
      return (o.triggers?.triggers ?? []).map((t) =>
        t.relativeToEndOfClip && length !== undefined ? { ...t, localTime: length + t.localTime, relativeToEndOfClip: false } : t,
      );
    }
    const listed = o.name === null ? undefined : this.graphOptions.animTriggers?.get(o.name);
    return (
      listed?.map((t) => {
        const exact = this.eventNames.indexOf(t.eventName);
        return {
          localTime: t.localTime,
          acyclic: false,
          relativeToEndOfClip: false,
          isAnnotation: false,
          event: { id: exact >= 0 ? exact : this.foldedEvents.indexOf(foldCase(t.eventName)), payload: this.listedPayload(o, t) },
        };
      }) ?? o.triggers?.triggers ?? []
    );
  }

  /** GUESS 43: the animation data's list carries no payloads; an entry takes the payload of the
   * generator's own XML trigger of the same event at the same time. */
  private listedPayload(o: hkbClipGenerator, entry: { readonly eventName: string; readonly localTime: number }): hkbClipTriggerArray__triggers["event"]["payload"] {
    const length = this.clipDuration(o);
    const name = foldCase(entry.eventName);
    const own = o.triggers?.triggers.find((t) => {
      if (t.event.payload === null || this.foldedEvents[t.event.id] !== name) return false;
      const at = !t.relativeToEndOfClip ? t.localTime : length === undefined ? undefined : length + t.localTime;
      return at !== undefined && Math.abs(entry.localTime - at) < 1e-3;
    });
    return own?.event.payload ?? null;
  }

  /** Advances one synchronised blend and fires the events it passes (GUESS 34-36): the clock
   * moves, past places that stay where they were when each event joined. */
  private advanceBlend(o: hkbBlenderGenerator, b: BlendState | undefined, dt: number, out: OutEvent[], away = false): void {
    const t = b === undefined ? undefined : this.timeline(o, b.parameter?.());
    if (b === undefined || t === undefined) return; // left by a transition earlier this step
    const prev = b.phase;
    b.phase += dt / t.duration;
    const nth = new Map<number, number>();
    const marks: BlendState["marks"] = new Map(); // an occurrence no longer in the mix is forgotten
    for (const e of t.events) {
      const n = nth.get(e.id) ?? 0;
      nth.set(e.id, n + 1);
      const key = `${e.id}:${n}`;
      // A `once` event still ahead has not been passed: one at place 1 waits for the clock.
      // GUESS 76: a single-play blend comes round once its state is back; what it passes while away
      // is counted the same way, so that none of it is raised on return.
      const once = e.once && (t.looping || !(away || b.returned));
      const before = Math.ceil(prev - e.at);
      const mark = b.marks.get(key) ?? { at: e.at, passed: e.once ? Math.max(0, before) : before };
      marks.set(key, mark);
      // Half-open, as `countCrossings`; a count already reached is not fired again.
      const passed = once ? Math.min(1, Math.ceil(b.phase - mark.at)) : Math.ceil(b.phase - mark.at);
      for (; mark.passed < passed; mark.passed++) this.emitEventId(e.id, out, e.payload);
    }
    b.marks = marks;
  }

  /** A whole child graph going inactive. */
  private deactivate(out: OutEvent[]): void {
    for (const [node, state] of this.blends) this.keep(node, state);
    for (const child of this.children.values()) child.deactivate(out);
    for (const m of this.machines.values()) {
      this.linger(m.machine);
      this.emitNotify(m.currentState?.exitNotifyEvents, out);
    }
    for (const node of this.modifiers) this.deactivateModifier(node, out);
  }

  /** Whether the transition now being applied enters the state that `left` names (root only). */
  private comesBack(left: Graph["exited"]): boolean {
    return left !== undefined && left.graph === this.entering?.graph && left.state === this.entering.state;
  }

  /** GUESS 38: what a blending transition drops keeps its clock and step places. */
  private keep(node: hkbBlenderGenerator, state: BlendState): void {
    const left = this.root.blending;
    if (left <= 0) return;
    state.returned = false;
    this.root.kept.set(node, { graph: this, state, from: this.root.exited, left });
  }

  /** GUESS 48: a node a blending transition drops stays on until the blend ends, as GUESS 28's
   * deactivate events wait. */
  private linger(node: HkObject): void {
    if (this.root.delay > 0) this.root.lingering.set(node, this.root.delay);
  }

  private deactivateModifier(node: HkObject, out: OutEvent[]): void {
    this.linger(node);
    if (is(node, "hkbEventDrivenModifier")) {
      const inner: HkObject[] = [];
      this.collectModifiers(node.modifier, inner, new Set());
      for (const m of inner) this.linger(m);
    }
    // GUESS 40: an event-driven modifier runs on, its state kept, through a blend that leaves it
    // and processes all events, as long as that blend's deactivate events wait. GUESS 55: so does
    // a timer.
    if (this.root.processAll && this.root.delay > 0 && (is(node, "hkbEventDrivenModifier") || is(node, "hkbTimerModifier"))) {
      this.root.fading.set(node, { graph: this, left: this.root.delay });
    } else {
      const sent = this.conditions.get(node)?.sent;
      if (this.root.delay > 0 && sent !== undefined) this.root.leaving.push({ graph: this, node, sent, left: this.root.delay, made: false });
      this.forget(node);
    }
    if (this.modifiedOnce.has(node)) this.root.restoring.set(node, { graph: this, left: this.root.delay });
    if (!is(node, "BSEventOnDeactivateModifier")) return;
    if (this.root.delay > 0) this.root.pending.push({ graph: this, node, event: node.event, from: this.root.exited, left: this.root.delay });
    else this.emitEvent(node.event, out);
  }

  /** Drops a modifier's own state. */
  private forget(node: HkObject): void {
    this.falseToTrue.delete(node);
    this.eventCounts.delete(node);
    this.eventDrivenActive.delete(node);
    this.forgetConditions(node);
  }

  /** What `node`'s expressions have sent and its timer has counted, and those of the modifiers it
   * wraps (GUESS 39, 54). */
  private forgetConditions(node: HkObject): void {
    this.conditions.delete(node);
    this.timers.delete(node);
    if (!is(node, "hkbEventDrivenModifier")) return;
    const inner: HkObject[] = [];
    this.collectModifiers(node.modifier, inner, new Set());
    for (const m of inner) this.forgetConditions(m);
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
   * every child graph's machines too (GUESS: one flat namespace by machine name). */
  states(): ReadonlyMap<string, { readonly stateId: number; readonly name: string | undefined }> {
    const out = new Map<string, { stateId: number; name: string | undefined }>();
    for (const m of this.machines.values()) out.set(m.machine.name, { stateId: m.currentStateId, name: m.currentState?.name });
    for (const child of this.children.values()) for (const [k, v] of child.states()) out.set(k, v);
    return out;
  }

  /** The current value of a variable, by name (one set for the whole tree, GUESS 21). */
  variable(name: string): VarValue | undefined {
    return this.shared.get(name);
  }

  private readVar(index: number): VarValue | undefined {
    const name = this.varNames[index];
    return name === undefined || name === null ? undefined : this.shared.get(name);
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
    const prev = this.shared.get(name);
    if (prev === undefined || sameValue(prev, value)) return; // undeclared (ignored) or unchanged
    this.shared.set(name, value);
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
      const v = this.readVar(b.variableIndex);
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
      const v = this.readVar(b.variableIndex);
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

  /** Advances one active clip generator's local time and fires the triggers it crosses
   * (`clipTriggerCount`). GUESS 6: local time accumulates without bound; `playbackSpeed` is
   * read through its variable binding (GUESS, "Variable bindings"). An event this graph does
   * not declare is skipped. */
  private advanceClip(o: hkbClipGenerator, dt: number, out: OutEvent[]): void {
    const c = this.clips.get(o);
    if (c === undefined) return; // left by a transition earlier this step
    const prevTime = c.localTime;
    c.localTime += dt * this.boundNumber(o.variableBindingSet, "playbackSpeed", o.playbackSpeed);
    const duration = this.clipDuration(o);
    for (const [i, t] of this.clipTriggers(o).entries()) {
      const n = clipTriggerCount(prevTime, c.localTime, duration, o.mode, t, c.firedOnce, i);
      for (let k = 0; k < n; k++) this.emitEventId(t.event.id, out, payloadOf(t.event));
    }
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
   * - `hkbEvaluateExpressionModifier`: an entry of the form `<event> if <condition>` sends the
   *   event (GUESS 39, `sendIf`), one of the form `<variable> = <number>` writes it (GUESS 47,
   *   `assignFrom`). Otherwise each of `expressions.expressionsData`'s simple forms
   *   (the same `evalExpression` grammar transition conditions use, read here as an
   *   assignment target) is evaluated — a bare name/`!name` or `name op const` — and the
   *   boolean result is written to the variable at `assignmentVariableIndex` (GUESS: a
   *   boolean 0/1, since this package's variable storage has no separate float-expression
   *   evaluator and the field itself carries no type hint beyond being an index into the
   *   same variable array `evalExpression` already reads); `assignmentEventIndex`
   *   fires unconditionally alongside the write, when non-negative (GUESS: `eventMode`'s
   *   four send-timing variants — every frame once true, once, on false-to-true, while true
   *   — are read but not honoured, so this package fires the event every frame the
   *   expression is evaluated, the simplest reading, not the field's own stated one).
   * - `BSEventOnFalseToTrueModifier`: on each of up to three variable/event pairs
   *   (`bVariableToTestN`/`EventToSendN`) whose test variable just went from false to true
   *   this step (GUESS: tracked per node across steps, one `prev` flag per pair, since the
   *   class's own name states exactly this transition, not a one-shot condition), fires the
   *   paired event, if `bEnableEventN`.
   *
   * `BSSpeedSamplerModifier` (GUESS 17), `BSInterpValueModifier` (GUESS 37),
   * `hkbTimerModifier` (GUESS 53), `hkbEventDrivenModifier` (GUESS 18) and
   * `BSModifyOnceModifier`'s activate assignments (GUESS 69) are below;
   * `BSEventEveryNEventsModifier` acts as events arrive (`onEvent`) and
   * `BSEventOnDeactivateModifier` when it is dropped (`deactivateModifier`). Every other class
   * is a no-op (`engine/README.md` "Not done").
   */
  private stepModifier(o: HkObject, dt: number, out: OutVar[], outEvents: OutEvent[]): void {
    if (is(o, "hkbEvaluateExpressionModifier")) {
      for (const [i, e] of o.expressions.expressionsData.entries()) {
        const conditional = EVENT_IF.exec(e.expression);
        if (conditional !== null) {
          this.sendIf(o, i, conditional[1] as string, conditional[2] as string, e.eventMode, outEvents);
          continue;
        }
        const assigned = ASSIGN.exec(e.expression);
        if (assigned !== null) {
          this.assignFrom(o, i, assigned[1] as string, Number(assigned[2]), e.eventMode, out);
          continue;
        }
        const result = evalExpression(e.expression, (name) => this.variable(name));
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
      const pairs: readonly (readonly [boolean, boolean, EventProperty])[] = [
        [o.bEnableEvent1, cur1, o.EventToSend1],
        [o.bEnableEvent2, cur2, o.EventToSend2],
        [o.bEnableEvent3, cur3, o.EventToSend3],
      ];
      const next: [boolean, boolean, boolean] = [cur1, cur2, cur3];
      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i];
        if (pair === undefined) continue;
        const [enable, cur, evt] = pair;
        if (enable && !prev[i] && cur) this.emitEvent(evt, outEvents);
      }
      this.falseToTrue.set(o, next);
      return;
    }
    if (is(o, "BSSpeedSamplerModifier")) {
      // GUESS 17: while `enable` holds, `speedOut` is `goalSpeed` looked up in the project's
      // speed table for `state` and `direction` (`src/speeddata.ts`), or `goalSpeed` itself
      // without tables; all five read or written through the node's own bindings.
      const bindings = o.variableBindingSet;
      if (!this.boundBool(bindings, "enable", o.enable)) return;
      const goal = this.boundNumber(bindings, "goalSpeed", o.goalSpeed);
      const tables = this.graphOptions.speedTables;
      const sampled =
        tables === undefined
          ? goal
          : sampleSpeed(tables, this.boundNumber(bindings, "state", o.state), this.boundNumber(bindings, "direction", o.direction), goal);
      const speedOutName = this.boundMemberVariableName(bindings, "speedOut");
      if (speedOutName !== undefined) this.setVariable(speedOutName, sampled, out);
      return;
    }
    if (is(o, "BSInterpValueModifier")) {
      // GUESS 37: each frame `result` goes `gain * dt * 30` of the way from `source` to `target`.
      const bindings = o.variableBindingSet;
      if (!this.boundBool(bindings, "enable", o.enable)) return;
      const source = Math.fround(this.boundNumber(bindings, "source", o.source));
      const target = Math.fround(this.boundNumber(bindings, "target", o.target));
      const gain = Math.fround(this.boundNumber(bindings, "gain", o.gain));
      const share = Math.fround(Math.fround(Math.fround(dt) * 30) * gain);
      const resultName = this.boundMemberVariableName(bindings, "result");
      if (resultName !== undefined) {
        this.setVariable(resultName, Math.fround(source + Math.fround(Math.fround(target - source) * share)), out);
      }
      return;
    }
    if (is(o, "hkbTimerModifier")) {
      // GUESS 53: once per activation, the step whose `dt` takes the time active to
      // `alarmTimeSeconds` raises `alarmEvent`; the activating step counts. No instance in the data
      // binds a variable, so the stored fields are read.
      const before = this.timers.get(o) ?? 0;
      if (before === Infinity || !o.enable) return;
      if (!this.timers.has(o) && this.root.late.has(o)) return; // GUESS 70: counts from the next step
      const time = Math.fround(before + Math.fround(dt));
      const due = time >= Math.fround(o.alarmTimeSeconds);
      this.timers.set(o, due ? Infinity : time);
      if (due) this.emitEvent(o.alarmEvent, outEvents);
      return;
    }
    if (is(o, "hkbEventDrivenModifier")) {
      // GUESS 18 (replay-3): wiring around a gate, which `onEvent` flips as events arrive.
      if (!(this.eventDrivenActive.get(o) ?? o.activeByDefault)) return;
      const inner: HkObject[] = [];
      this.collectModifiers(o.modifier, inner, new Set());
      for (const m of inner) this.stepModifier(m, dt, out, outEvents);
      return;
    }
    if (is(o, "BSModifyOnceModifier")) {
      // GUESS 69: the activate assignments once, on its first step; the deactivate ones are made
      // from `step`, after it is dropped.
      if (!o.enable || this.modifiedOnce.has(o)) return;
      this.modifiedOnce.add(o);
      this.assignAll(o.pOnActivateModifier, out);
      return;
    }
    // Every other modifier class: no-op (engine/README.md "Not done").
  }

  /** Every `<variable> = <number>` entry of an expression modifier (GUESS 69). */
  private assignAll(node: HkObject | null, out: OutVar[]): void {
    if (node === null) return;
    for (const [name, value] of this.assignments(node)) this.assign(name, value, out);
  }

  /** GUESS 39: one `<event> if <condition>` entry sends its event while the condition holds, as
   * `eventMode` says. A condition `evalExpression` cannot read never holds. */
  private sendIf(node: HkObject, entry: number, event: string, condition: string, mode: string, out: OutEvent[]): void {
    let state = this.conditions.get(node);
    if (state === undefined) this.conditions.set(node, (state = { held: new Set(), sent: new Set() }));
    const before = state.held.delete(entry);
    if (evalExpression(condition, (name) => this.variable(name)) !== true) return;
    state.held.add(entry);
    if (mode === "EVENT_MODE_SEND_ON_FALSE_TO_TRUE" && before) return;
    if (mode === "EVENT_MODE_SEND_ONCE" && state.sent.has(entry)) return;
    state.sent.add(entry);
    const exact = this.eventNames.indexOf(event);
    this.emitEventId(exact >= 0 ? exact : this.foldedEvents.indexOf(foldCase(event)), out);
  }

  /** GUESS 47: one `<variable> = <number>` entry writes the number, once while the modifier stays
   * active where its `eventMode` is `EVENT_MODE_SEND_ONCE`. GUESS 65: it waits while a modifier a
   * blend dropped holds the variable. */
  private assignFrom(node: HkObject, entry: number, name: string, value: number, mode: string, out: OutVar[]): void {
    let state = this.conditions.get(node);
    if (state === undefined) this.conditions.set(node, (state = { held: new Set(), sent: new Set() }));
    if (mode === "EVENT_MODE_SEND_ONCE" && state.sent.has(entry)) return;
    if (this.root.leaving.some((l) => l.graph.assignments(l.node, l.sent).some(([held]) => held === name))) return;
    state.sent.add(entry);
    this.assign(name, value, out);
  }

  /** A graph-written number or flag, in the variable's own declared type. */
  private assign(name: string, value: number, out: OutVar[]): void {
    const type = this.varTypes[this.varNames.indexOf(name)];
    if (type === undefined || type === "VARIABLE_TYPE_VECTOR4" || type === "VARIABLE_TYPE_QUATERNION" || type === "VARIABLE_TYPE_POINTER") return;
    this.setVariable(name, type === "VARIABLE_TYPE_BOOL" ? value !== 0 : value, out);
  }

  /** The `<variable> = <number>` assignments among the entries `sent` of `node`, or among all. */
  private assignments(node: HkObject, sent?: ReadonlySet<number>): (readonly [string, number])[] {
    if (!is(node, "hkbEvaluateExpressionModifier")) return [];
    return node.expressions.expressionsData.flatMap((e, i) => {
      const assigned = sent === undefined || sent.has(i) ? ASSIGN.exec(e.expression) : null;
      return assigned === null ? [] : [[assigned[1] as string, Number(assigned[2])] as const];
    });
  }

  /** The active modifiers of this graph under `node`: itself, and what an open event-driven
   * gate lets through. */
  private running(node: HkObject, out: HkObject[]): void {
    if (!is(node, "hkbEventDrivenModifier")) {
      out.push(node);
      return;
    }
    if (!(this.eventDrivenActive.get(node) ?? node.activeByDefault)) return;
    const inner: HkObject[] = [];
    this.collectModifiers(node.modifier, inner, new Set());
    for (const m of inner) this.running(m, out);
  }

  /** What a writer's bound members set (GUESS 44-46): `on` when it starts or changes state, off
   * when it stops. */
  private writeMembers(w: Writer, on: boolean, out: OutVar[], stopped?: Set<string>, only?: ReadonlySet<string>): void {
    const bindings = (w.node as unknown as { variableBindingSet: hkbVariableBindingSet | null }).variableBindingSet;
    for (const b of bindings?.bindings ?? []) {
      if (b.bindingType !== "BINDING_TYPE_VARIABLE") continue;
      const name = w.graph.varNameByIndex(b.variableIndex);
      if (name === undefined || (only !== undefined && !only.has(name))) continue;
      if (is(w.node, "hkbStateMachine")) {
        if (b.memberPath === "isActive") {
          w.graph.assign(name, on ? 1 : 0, out);
          stopped?.add(name);
        }
        if (b.memberPath === "currentStateId" && on) w.graph.assign(name, w.state as number, out);
      } else if (is(w.node, "BSIsActiveModifier")) {
        const i = /^bIsActive([0-4])$/.exec(b.memberPath)?.[1];
        if (i === undefined) continue;
        const invert = (w.node as unknown as Record<string, unknown>)[`bInvertActive${i}`] === true;
        w.graph.assign(name, on !== invert ? 1 : 0, out);
        stopped?.add(name);
      }
    }
  }

  /** The nodes that write while they are on (root only): the active machines and the
   * `BSIsActiveModifier`s that run and are enabled. */
  private activeWriters(): Map<HkObject, Writer> {
    const on = new Map<HkObject, Writer>();
    for (const { graph, m } of this.active.machines) on.set(m.machine, { graph, node: m.machine, state: m.currentStateId });
    for (const { graph, node } of this.active.modifiers) {
      const found: HkObject[] = [];
      graph.running(node, found);
      for (const n of found) if (is(n, "BSIsActiveModifier") && graph.boundBool(n.variableBindingSet, "enable", n.enable)) on.set(n, { graph, node: n, state: undefined });
    }
    return on;
  }

  /** GUESS 44-46, 48: writes the bound variables of what started, stopped or changed state since
   * the last time (root only). `silent`: what the graph starts in writes nothing.
   * First, what is still on writes the flags the last stops set again (GUESS 49).
   * Called before the clips advance: what a clip trigger moves is written the next step, also when
   * that step has left it again. */
  private writeActive(out: OutVar[], silent: boolean): void {
    const next = this.activeWriters();
    // GUESS 70: what is late is not written yet, so it stays as last written.
    for (const [node, state] of this.late) {
      if (!next.has(node) || next.get(node)?.state !== state) continue;
      const before = this.writers.get(node);
      if (before === undefined) next.delete(node);
      else next.set(node, before);
    }
    // GUESS 49: what a writer's stop set last time, those still on write again, before this time's stops.
    const again = new Set(this.cleared);
    this.cleared.clear();
    for (const node of this.writers.keys()) {
      const w = next.get(node);
      if (w !== undefined && !silent) this.writeMembers(w, true, out, undefined, again);
    }
    // What the last step ended with and is gone already was on all the same: it has its own pass.
    if ([...this.ended.keys()].some((node) => !next.has(node))) this.writeChanges(this.ended, out, silent);
    for (const node of next.keys()) this.lingering.delete(node); // reached again: its blend no longer holds it
    this.writeChanges(next, out, silent);
  }

  /** One pass from the writers last written to `active`, stops first; what lingers stays on. */
  private writeChanges(active: ReadonlyMap<HkObject, Writer>, out: OutVar[], silent: boolean): void {
    const next = new Map(active);
    for (const [node, w] of this.writers) {
      if (next.has(node)) continue;
      if (this.lingering.has(node)) next.set(node, w);
      else if (!silent) this.writeMembers(w, false, out, this.cleared);
    }
    for (const [node, w] of next) {
      const before = this.writers.get(node);
      if (!silent && (before === undefined || before.state !== w.state)) this.writeMembers(w, true, out);
    }
    this.writers = next;
  }

  private varNameByIndex(index: number): string | undefined {
    return this.varNames[index] ?? undefined;
  }

  /** Whether event `id` of this graph is the one `name` names (GUESS 31): in any letter case,
   * unless this graph declares that very spelling, which then names only itself. */
  private hears(id: number, name: string): boolean {
    return this.eventNames.includes(name) ? this.eventNames[id] === name : this.foldedEvents[id] === foldCase(name);
  }

  /** One event reaching one active modifier: `hkbEventDrivenModifier`'s gate (GUESS 18; an
   * event that both activates and deactivates leaves it off) and `BSEventEveryNEventsModifier`'s
   * count (GUESS 15: every occurrence counts, fed in or raised by the graph). */
  private onEvent(o: HkObject, name: string, out: OutEvent[]): void {
    if (is(o, "hkbEventDrivenModifier")) {
      if (this.hears(o.activateEventId, name)) this.eventDrivenActive.set(o, true);
      if (this.hears(o.deactivateEventId, name)) this.eventDrivenActive.set(o, false);
      if (!(this.eventDrivenActive.get(o) ?? o.activeByDefault)) return;
      const inner: HkObject[] = [];
      this.collectModifiers(o.modifier, inner, new Set());
      for (const m of inner) this.onEvent(m, name, out);
      return;
    }
    if (!is(o, "BSEventEveryNEventsModifier") || !this.hears(o.eventToCheckFor.id, name)) return;
    const count = (this.eventCounts.get(o) ?? 0) + 1;
    const send = count >= o.numberOfEventsBeforeSend;
    this.eventCounts.set(o, send ? 0 : count);
    if (send) this.emitEvent(o.eventToSend, out);
  }

  /** An active clip generator's local time. */
  clipLocalTime(clip: HkObject): number | undefined {
    return this.clips.get(clip as hkbClipGenerator)?.localTime;
  }

  /** The current state's own transitions, then (GUESS 1) the machine's wildcard ones. */
  private transitionsOf(m: MachineState): readonly Transition[] {
    return [...(m.currentState?.transitions?.transitions ?? []), ...(m.machine.wildcardTransitions?.transitions ?? [])];
  }

  /** GUESS 60: an event opens and closes the intervals of the transitions in reach. GUESS 62: a
   * held transition is forgotten when its trigger interval closes. */
  private markIntervals(m: MachineState, name: string): void {
    for (const t of this.transitionsOf(m)) {
      for (const [flag, i] of [["FLAG_USE_TRIGGER_INTERVAL", t.triggerInterval], ["FLAG_USE_INITIATE_INTERVAL", t.initiateInterval]] as const) {
        if (!t.flags.includes(flag)) continue;
        if (this.hears(i.exitEventId, name)) {
          m.open.delete(intervalKey(i));
          if (flag === "FLAG_USE_TRIGGER_INTERVAL" && m.held?.transition === t) m.held = undefined;
        }
        if (this.hears(i.enterEventId, name)) m.open.add(intervalKey(i));
      }
    }
  }

  /** Tries one event against the transitions in reach, first match wins (GUESS 2: at most one
   * transition per event per machine).
   * A transition carrying a `condition` this package can evaluate (GUESS, "Transition
   * conditions") is skipped when the condition is false, unless `FLAG_DISABLE_CONDITION` is
   * set, which v0 already (GUESS 3) treats every condition as absent for anyway. */
  private tryTransitions(m: MachineState, name: string, out: OutEvent[]): boolean {
    for (const t of this.transitionsOf(m)) {
      if (!this.hears(t.eventId, name)) continue;
      if (t.flags.includes("FLAG_DISABLED")) continue;
      if (!this.conditionHolds(t)) continue;
      const triggered = t.flags.includes("FLAG_USE_TRIGGER_INTERVAL");
      // GUESS 61: outside its trigger interval a transition does not hear its event.
      if (triggered && !m.open.has(intervalKey(t.triggerInterval))) continue;
      // GUESS 71: a wildcard does not enter the state the machine is in without the flag for that;
      // the next transition still hears the event.
      if (
        t.toStateId === m.currentStateId && !m.currentState?.transitions?.transitions.includes(t) &&
        !t.flags.includes("FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE")
      ) continue;
      // GUESS 72: a transition from a nested state is taken only while the machine under the
      // current state is in that state; where that cannot be told, it is taken as any other.
      if (t.flags.includes("FLAG_FROM_NESTED_STATE_ID_IS_VALID")) {
        const nested = this.nestedStateId(m);
        if (nested !== undefined && nested !== t.fromNestedStateId) continue;
      }
      if (t.flags.includes("FLAG_USE_INITIATE_INTERVAL") && !m.open.has(intervalKey(t.initiateInterval))) {
        if (!triggered) continue; // GUESS 64
        m.held = { transition: t, openSteps: 0 }; // GUESS 62
        return false;
      }
      this.fireTransition(m, t, out);
      return true;
    }
    return false;
  }

  /** GUESS 72: the state of the one machine nested under `m`'s current state: the outermost active
   * one under its generator, in referenced behaviors too. Undefined with none or several. */
  private nestedStateId(m: MachineState): number | undefined {
    const found: number[] = [];
    const seen = new Set<HkObject>();
    const visit = (graph: Graph, o: HkObject): void => {
      if (seen.has(o)) return;
      seen.add(o);
      if (is(o, "hkbStateMachine")) {
        const nested = graph.machines.get(o);
        if (nested !== undefined) found.push(nested.currentStateId);
      } else if (is(o, "hkbBehaviorReferenceGenerator")) {
        const child = graph.children.get(o);
        const root = child?.behavior.graph.rootGenerator;
        if (child !== undefined && root != null) visit(child, root);
      } else {
        for (const c of childrenOf(o, (index) => graph.readVar(index))) visit(graph, c);
      }
    };
    const g = m.currentState?.generator;
    if (isObj(g)) visit(this, g);
    return found.length === 1 ? found[0] : undefined;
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
    const result = evalExpression(cond.expression, (name) => this.variable(name));
    return result ?? true; // not a recognised simple form: unsupported, always true
  }

  private fireTransition(m: MachineState, t: hkbStateMachineTransitionInfoArray__transitions, out: OutEvent[]): void {
    const from = m.currentState;
    const to = m.machine.states.find((s) => s.stateId === t.toStateId);
    // GUESS 4: exit notify events of the state being left fire first, in file order, then the
    // entered state's enter events. What is nested under either is activated and dropped by the
    // caller's `sync`, right after.
    this.emitNotify(from?.exitNotifyEvents, out);
    // GUESS 60, 62: intervals and a held transition belong to the state being left.
    m.open.clear();
    m.held = undefined;
    // GUESS 28: what the old state held is deactivated when the blend ends.
    const effect = t.transition !== null && is(t.transition, "hkbBlendingTransitionEffect") ? t.transition : undefined;
    this.root.blending = effect === undefined ? 0 : this.boundNumber(effect.variableBindingSet, "duration", effect.duration);
    this.root.processAll = effect?.eventMode === "EVENT_MODE_PROCESS_ALL";
    // GUESS 41: a blend an input starts has this frame behind it already.
    this.root.delay = Math.max(0, remaining(this.root.blending, this.root.inputDt));
    this.root.entering = to === undefined ? undefined : { graph: this, state: to };
    this.root.exited = from === undefined ? undefined : { graph: this, state: from };
    // GUESS 66: a state entering itself starts its clips over where the effect's `selfTransitionMode`
    // says blend or reset.
    const mode = effect?.selfTransitionMode;
    if (
      from !== undefined && from === to && isObj(from.generator) &&
      (mode === "SELF_TRANSITION_MODE_BLEND" || mode === "SELF_TRANSITION_MODE_RESET")
    ) {
      this.rewind(from.generator);
    }
    m.currentStateId = t.toStateId;
    m.currentState = to;
    // GUESS 23: the machine nested under the entered state starts at `toNestedStateId`.
    m.nestedStart = t.flags.includes("FLAG_TO_NESTED_STATE_ID_IS_VALID") ? t.toNestedStateId : undefined;
    this.emitNotify(to?.enterNotifyEvents, out);
    const changeEvent = m.machine.eventToSendWhenStateOrTransitionChanges;
    if (changeEvent !== undefined && changeEvent.id >= 0) this.emitEvent(changeEvent, out);
  }

  /** GUESS 66: the clips and synchronised blends under `node`, in referenced behaviors too, start
   * over at the next `sync`. Nested machines and modifiers keep what they have. */
  private rewind(node: HkObject): void {
    for (const o of reachable(node)) {
      if (is(o, "hkbClipGenerator")) this.clips.delete(o);
      else if (is(o, "hkbBlenderGenerator")) {
        this.blends.delete(o);
        this.root.kept.delete(o);
      } else if (is(o, "hkbBehaviorReferenceGenerator")) {
        const child = this.children.get(o);
        const root = child?.behavior.graph.rootGenerator;
        if (child !== undefined && root != null) child.rewind(root);
      }
    }
  }

  private emitNotify(arr: { events: readonly EventProperty[] } | null | undefined, out: OutEvent[]): void {
    if (arr === null || arr === undefined) return;
    const start = out.length;
    for (const e of arr.events) this.emitEvent(e, out);
    for (const e of out.slice(start)) this.root.notified.add(e);
  }

  /** An event property's event, with its payload (GUESS 43). */
  private emitEvent(e: EventProperty, out: OutEvent[]): void {
    this.emitEventId(e.id, out, payloadOf(e));
  }

  private emitEventId(id: number, out: OutEvent[], payload = ""): void {
    const name = this.eventNames[id];
    if (name !== undefined && name !== null) out.push({ name, payload });
  }

  /** Delivers one event, by name, to the modifiers and machines active when it arrives (root
   * only): a machine it activates does not also react to it, and one an outer transition just
   * left no longer does (machines are in outer-first order). */
  private deliver(name: string, out: OutEvent[]): void {
    const { machines, modifiers } = this.active;
    for (const { graph, node } of modifiers) graph.onEvent(node, name, out);
    for (const { graph, m } of machines) {
      if (!this.active.machines.some((a) => a.m === m)) continue;
      graph.markIntervals(m, name);
      if (graph.tryTransitions(m, name, out)) this.afterTransition(out);
    }
  }

  /** GUESS 70: delivers an event the graph raised while an input was handled. What that enters
   * counts from the next step: a blend it starts does not count this frame (unlike GUESS 41's),
   * and its timers and bound writes wait (root only). */
  private deliverRaised(name: string, out: OutEvent[]): void {
    const before = this.entered();
    const dt = this.inputDt;
    this.inputDt = 0;
    this.deliver(name, out);
    this.inputDt = dt;
    for (const [node, state] of this.entered()) {
      if (!before.has(node) || before.get(node) !== state) this.late.set(node, state);
    }
  }

  /** The active machines, each with its state, and the modifiers that run (root only). */
  private entered(): Map<HkObject, number | undefined> {
    const on = new Map<HkObject, number | undefined>();
    for (const { m } of this.active.machines) on.set(m.machine, m.currentStateId);
    for (const { graph, node } of this.active.modifiers) {
      const found: HkObject[] = [];
      graph.running(node, found);
      for (const n of found) on.set(n, undefined);
    }
    return on;
  }

  private afterTransition(out: OutEvent[]): void {
    this.sync(out);
    this.blending = 0;
    this.delay = 0;
    this.processAll = false;
    this.exited = undefined;
    this.entering = undefined;
  }

  /** GUESS 62: takes each held transition at the end of the step after the one its initiate
   * interval opened in (GUESS 63; root only). */
  private releaseHeld(out: OutEvent[]): void {
    const { machines } = this.active;
    for (const { graph, m } of machines) {
      const held = m.held;
      if (held === undefined || !this.active.machines.some((a) => a.m === m)) continue;
      if (!m.open.has(intervalKey(held.transition.initiateInterval)) || ++held.openSteps < 2) continue;
      m.held = undefined;
      if (!graph.conditionHolds(held.transition)) continue;
      graph.fireTransition(m, held.transition, out);
      this.afterTransition(out);
    }
  }

  /**
   * Advances the whole tree by one frame: applies `inputs.vars` (GUESS 7: before events),
   * delivers `inputs.events` in order, steps every active modifier (GUESS, "Modifiers"), then
   * advances every active clip by `dt`. Every event the graph raises on the way (a clip
   * trigger, a notify event, a modifier's) is fed back in the same step, in the order raised
   * (GUESS 20). Returns what changed.
   */
  step(dt: number, inputs: StepInputs = {}): StepResult {
    const outVars: OutVar[] = [];
    const outEvents: OutEvent[] = [];
    // GUESS 27: a name the graph already raised this step is neither reported nor fed back again.
    // GUESS 74: one with a payload is reported again, still fed back only once, where it and the
    // first of its name both come from a state's notify lists.
    const raised = new Map<string, boolean>(); // whether the first of the name is a notify
    const repeats = new Set<OutEvent>();
    let kept = 0;
    let fed = 0;
    const feedBack = (): void => {
      for (;;) {
        for (const e of outEvents.splice(kept)) {
          const key = foldCase(e.name);
          const notified = this.notified.has(e);
          const first = raised.get(key);
          if (first === undefined) raised.set(key, notified);
          else if (e.payload === "" || !first || !notified) continue;
          else repeats.add(e);
          outEvents.push(e);
          kept++;
        }
        if (fed >= kept || fed >= MAX_RAISED_PER_STEP) return;
        const next = outEvents[fed++] as OutEvent;
        if (repeats.has(next)) continue;
        const { name } = next;
        if (this.inputDt > 0) this.deliverRaised(name, outEvents);
        else this.deliver(name, outEvents);
      }
    };
    for (const [name, value] of Object.entries(inputs.vars ?? {})) this.setVariable(name, value, outVars, false);
    if (!this.stepped) {
      // GUESS 22: what a graph starts in is read after the first frame's writes, silently.
      this.stepped = true;
      this.machines.clear();
      this.clips.clear();
      this.modifiers.clear();
      this.blends.clear();
      this.children.clear();
      this.sync([]);
      this.writeActive(outVars, true);
    }
    this.sync(outEvents); // a written variable can move a manual selector's branch
    for (const [node, left] of this.lingering) {
      const still = remaining(left, dt);
      if (still <= 0) this.lingering.delete(node);
      else this.lingering.set(node, still);
    }
    for (const d of this.pending) if ((d.left = remaining(d.left, dt)) <= 0) d.graph.emitEvent(d.event, outEvents);
    this.pending = this.pending.filter((d) => d.left > 0);
    for (const [node, d] of this.fading) {
      if ((d.left = remaining(d.left, dt)) > 0) continue;
      this.fading.delete(node);
      d.graph.forget(node);
    }
    for (const [node, d] of this.kept) if ((d.left = remaining(d.left, dt)) <= 0) this.kept.delete(node);
    for (const d of this.restoring.values()) d.left = remaining(d.left, dt);
    // GUESS 65: a dropped modifier holds its variables until the step after its blend ends.
    this.leaving = this.leaving.filter((l) => l.left > 0);
    for (const l of this.leaving) l.left = remaining(l.left, dt);
    feedBack();
    this.late.clear();
    this.inputDt = dt;
    for (const name of inputs.events ?? []) {
      this.deliver(name, outEvents);
      feedBack();
    }
    this.inputDt = 0;
    for (const l of this.leaving) {
      if (l.made) continue;
      l.made = true;
      for (const [name, value] of l.graph.assignments(l.node, l.sent)) l.graph.assign(name, value, outVars);
    }
    for (const { graph, node } of this.active.modifiers) graph.stepModifier(node, dt, outVars, outEvents);
    for (const [node, { graph }] of this.fading) {
      if (!this.active.modifiers.some((m) => m.node === node)) graph.stepModifier(node, dt, outVars, outEvents);
    }
    feedBack();
    // GUESS 69: with GUESS 48's flags, once the blend that dropped the modifier has ended.
    for (const [node, d] of this.restoring) {
      if (d.left > 0) continue;
      this.restoring.delete(node);
      d.graph.modifiedOnce.delete(node);
      if (is(node, "BSModifyOnceModifier")) d.graph.assignAll(node.pOnDeactivateModifier, outVars);
    }
    this.writeActive(outVars, false);
    for (const { graph, node } of this.active.clips) graph.advanceClip(node, dt, outEvents);
    for (const { graph, node } of this.active.blends) graph.advanceBlend(node, graph.blends.get(node), dt, outEvents);
    for (const [node, k] of this.kept) k.graph.advanceBlend(node, k.state, dt, [], true); // silent
    feedBack();
    this.releaseHeld(outEvents);
    feedBack();
    this.ended = this.activeWriters();
    for (const node of this.ended.keys()) this.lingering.delete(node); // on again: an earlier blend no longer holds it
    return { vars: netChanges(outVars), events: outEvents };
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

/** One record per variable, from the step's start to its end (`out.var`, docs/trace-format.md). */
function netChanges(changes: readonly OutVar[]): OutVar[] {
  const net = new Map<string, OutVar>();
  for (const c of changes) net.set(c.name, { name: c.name, value: c.value, prev: net.get(c.name)?.prev ?? c.prev });
  return [...net.values()].filter((c) => !sameValue(c.value, c.prev));
}

/**
 * Evaluates an `hkbExpressionCondition.expression` (GUESS, "Transition conditions"): a variable
 * compared with a numeric constant (`name op number`, `op` one of `== != < <= > >=`), a bare
 * (optionally negated) boolean variable name, a number (true unless 0), and `&&`/`||`/parentheses
 * over those (GUESS 24,
 * `&&` binding tighter). Returns `undefined` for anything else — an unrecognised shape, a name
 * that is not a declared variable — so the caller falls back to "unsupported, always true".
 */
function evalExpression(expression: string, lookup: (name: string) => VarValue | undefined): boolean | undefined {
  const tokens = (expression.match(/&&|\|\||[()]|(?:!=|[^()&|])+/g) ?? []).map((t) => t.trim()).filter((t) => t !== "");
  let i = 0;
  const atom = (): boolean | undefined => {
    const t = tokens[i++];
    if (t === undefined) return undefined;
    if (t !== "(") return evalComparison(t, lookup);
    const v = or();
    return tokens[i++] === ")" ? v : undefined;
  };
  const chain = (op: string, next: () => boolean | undefined, join: (a: boolean, b: boolean) => boolean) => (): boolean | undefined => {
    let v = next();
    while (tokens[i] === op) {
      i++;
      const w = next();
      v = v === undefined || w === undefined ? undefined : join(v, w);
    }
    return v;
  };
  const and = chain("&&", atom, (a, b) => a && b);
  const or = chain("||", and, (a, b) => a || b);
  const result = or();
  return i === tokens.length ? result : undefined;
}

function evalComparison(s: string, lookup: (name: string) => VarValue | undefined): boolean | undefined {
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
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s) !== 0;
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
