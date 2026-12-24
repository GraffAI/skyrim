// Parses `meshes/animationdatasinglefile.txt`, the game's own per-clip trigger data (clean
// side, D289): built only from the file's own framing, already documented and measured by
// `tools/census/census.py`'s `animationdata_triggers`/`clip_blocks` (its own README gives the
// exact byte-count check this file's framing matches: 429 projects, ending at line 170724 of
// 170725). This package reads it independently (not by importing census, a tool script, not a
// library) because `engine/docs/replay-2.md`'s own gap — `FootLeft`/`FootRight`, the trace's
// two biggest missing `out.evt` names — trace to clip-level triggers this file carries that
// `MT_Behavior.hkx`'s own `hkbClipGenerator.triggers` do not (every forward-locomotion clip
// under `MT_ForwardBlend` has `triggers: null` in the behavior XML; the same clip's name in
// this text file carries `FootLeft`/`FootRight` with times, confirmed directly against both
// sources, `python3 -I`, for `MT_WalkForward*`/`MT_RunForward*` under the `DefaultMale`
// project this package's own trace drives).
//
// GUESS 19 (`engine/README.md`): a clip listed in this file takes its triggers from here, in
// place of the behavior XML's `hkbClipGenerator.triggers`, keyed by the clip
// generator's own `name` field (not `animationName`: `engine/README.md`'s existing
// `GraphOptions.clipDurations` already keys by `animationName`, but this file's own clip
// blocks are one per clip *generator* name — several clips share one `animationName`
// (`MT_WalkForward`/`MT_WalkForwardSlow`/`MT_WalkForwardFast` all play
// `Animations\male\MT_WalkForward.hkx` at different `playbackSpeed`s, each its own distinct
// clip-name block here with its own trigger times) — confirmed no two clip blocks share one
// name within one project (`DefaultMale`: 2,520 clip blocks, 0 duplicate names, measured
// directly against this file). No rule in this file or in the behavior XML states that a clip
// generator's own `name` is *the* key into this file rather than something else (a path, an
// id) — it is the one field both sides give in the same vocabulary, confirmed by exact-name
// matches for every forward-locomotion clip this package's trace exercises, so it is read as
// the join key, not a byte-for-byte derivation.
//
// The trigger time itself (`eventName:time`, e.g. `SomeEvent:1.25`) is this file's own local
// time, the same units `hkbClipGenerator`'s own `triggers.triggers[].localTime` already uses
// (seconds since the clip's own start) — nothing in this file states that explicitly, but it
// is the only reading consistent with how `hkbClipTriggerArray__triggers.localTime` is used.
// The list is the fuller of the two sources (`engine/docs/replay-4.md`): a behavior-XML
// trigger measured from the clip's end appears here with its absolute time, alongside triggers
// the XML does not have at all. A trigger from this file is read as `acyclic: false`,
// `isAnnotation: false`, `relativeToEndOfClip: false` (GUESS: the file has no such fields).

export interface AnimDataTrigger {
  readonly eventName: string;
  readonly localTime: number;
}

/** One project's clip-trigger table, keyed by clip generator name (see module doc: GUESS 19's
 * own join key). */
export type AnimDataTriggers = ReadonlyMap<string, readonly AnimDataTrigger[]>;

/** Splits lines into their blank-line-separated blocks. */
function blocksOf(lines: readonly string[]): string[][] {
  const blocks: string[][] = [];
  let cur: string[] = [];
  for (const l of lines) {
    if (l.trim() === "") {
      if (cur.length > 0) blocks.push(cur);
      cur = [];
    } else {
      cur.push(l);
    }
  }
  if (cur.length > 0) blocks.push(cur);
  return blocks;
}

/** GUESS 68: a time printed as `k / 30` to six significant digits is the float32 of `k / 30`,
 * except one printed as its clip's length, which stays with that length (`engine/docs/replay-32.md`). */
function triggerTime(printed: number): number {
  const frame = Math.round(printed * 30) / 30;
  return Number(frame.toPrecision(6)) === printed ? Math.fround(frame) : printed;
}

/** One project block's own clip-name entries, `blk[2 + pathCount]` is the has-motion-data
 * flag (`tools/census/README.md`'s own framing check), motion data (when present) is `M` and
 * `M` lines right after, skipped here — this package has no root-motion model
 * (`engine/README.md` "Not done"). Clip blocks follow, blank-line separated: name, clip id,
 * playback speed, cropStart, cropEnd, trigger count, then that many `eventName:time` lines
 * (the same shape `tools/census/census.py`'s own `clip_blocks` already parses for its
 * aggregate counts, reimplemented here rather than imported since this package has no
 * dependency on the tools directory). */
function parseClipBlocks(lines: readonly string[], lengths: ReadonlyMap<string, number>): Map<string, AnimDataTrigger[]> {
  const out = new Map<string, AnimDataTrigger[]>();
  const blocks = blocksOf(lines);
  for (const b of blocks) {
    if (b.length < 6) continue;
    const name = b[0];
    if (name === undefined || /^-?\d+$/.test(name.trim())) continue; // not a clip name: a stray framing line
    const nt = Number(b[5]);
    if (!Number.isInteger(nt) || nt < 0) continue;
    const triggers: AnimDataTrigger[] = [];
    for (let i = 0; i < nt; i++) {
      const line = b[6 + i];
      if (line === undefined) break;
      const sep = line.lastIndexOf(":");
      if (sep < 0) continue;
      const eventName = line.slice(0, sep);
      const printed = Number(line.slice(sep + 1));
      if (eventName !== "" && Number.isFinite(printed)) triggers.push({ eventName, localTime: lengths.get(name) === printed ? printed : triggerTime(printed) });
    }
    out.set(name, triggers);
  }
  return out;
}

/** The named project's own block and its motion-data lines (empty when it has none), or
 * undefined if the project name is not found. */
function projectBlock(text: string, projectFile: string): { block: string[]; motion: string[] } | undefined {
  const L = text.split("\n").map((l) => l.replace(/\r$/, ""));
  const n = Number(L[0]);
  let i = 1 + n;
  const names = L.slice(1, 1 + n);
  const idx = names.indexOf(projectFile);
  if (idx < 0) return undefined;
  for (let p = 0; p < n; p++) {
    const c = Number(L[i]);
    const blk = L.slice(i + 1, i + 1 + c);
    i += 1 + c;
    const pathCount = Number(blk[1]);
    const hasMotion = (blk[2 + pathCount] ?? "").trim() === "1";
    let motion: string[] = [];
    if (hasMotion) {
      const m = Number(L[i]);
      motion = L.slice(i + 1, i + 1 + m);
      i += 1 + m;
    }
    if (p === idx) return { block: blk, motion };
  }
  return undefined;
}

/** The blank-line-separated blocks of one section, then its clip entries. */
function clipLines(block: readonly string[]): readonly string[] {
  return block.slice(2 + Number(block[1]) + 1); // skip the paths and the has-motion-data flag line
}

/** Parses `meshes/animationdatasinglefile.txt` in full and returns the named project's own
 * clip-trigger table (undefined if the project name is not found). `text` is the whole file
 * (latin-1, per `tools/census/README.md`); this function does not read the filesystem itself,
 * so a caller (a CLI, a test) decides where the file comes from. */
export function parseAnimationData(text: string, projectFile: string): AnimDataTriggers | undefined {
  const project = projectBlock(text, projectFile);
  return project === undefined ? undefined : parseClipBlocks(clipLines(project.block), parseClipDurations(text, projectFile));
}

/** The named project's clip lengths in seconds, by clip generator name: each motion-data entry
 * is a clip id followed by its duration (GUESS 30), joined to the clip blocks by that id. A
 * clip with no motion data has none. */
export function parseClipDurations(text: string, projectFile: string): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  const project = projectBlock(text, projectFile);
  if (project === undefined) return out;
  const byId = new Map(blocksOf(project.motion).map((b) => [b[0], Number(b[1])]));
  for (const b of blocksOf(clipLines(project.block))) {
    const duration = byId.get(b[1]);
    if (b[0] !== undefined && duration !== undefined && duration > 0) out.set(b[0], duration);
  }
  return out;
}
