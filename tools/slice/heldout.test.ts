// The checks of heldout.ts and bar.ts that need no replay of a trace (made-up input only).
//   node --test tools/slice/heldout.test.ts
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { test } from "node:test";
import { applyPatches, cellVerdict, decide67, episodeSpans, PROBE, VARIANTS, walkRows, walksOf, type WalkRow } from "./heldout.ts";

const root = new URL("../../", import.meta.url).pathname;
const run = (script: string, ...args: string[]) => spawnSync("node", [`${root}tools/slice/${script}`, ...args], { encoding: "utf8" });

test("ids that are spaced, unknown, used or repeated are refused", () => {
  for (const args of [["aaaaaaaa", "bbbbbbbb"], ["02b0e384"], ["aaaaaaaa,aaaaaaaa"], ["aaaaaaaa", "--drawn", "aaaaaaab"]]) {
    assert.match(run("bar.ts", ...args).stderr, /usage: bar\.ts/, args.join(" "));
  }
  assert.match(run("bar.ts", "aaaaaaaa").stderr, /no trace aaaaaaaa/);
  for (const args of [["held=aaaaaaaa", "bbbbbbbb"], ["held=02b0e384"], ["held=aaaaaaaa,aaaaaaaa"]]) {
    assert.match(run("heldout.ts", "report", ...args, "--", "/nowhere").stderr, /usage: heldout\.ts/, args.join(" "));
  }
  assert.match(run("heldout.ts", "score", "aaaaaaaa", "/nowhere").stderr, /no trace aaaaaaaa/);
});

test("a start soon after a stop extends the episode to its own stop", () => {
  const inputs = [["blockStart", 100], ["blockStop", 200], ["blockStart", 250], ["blockStop", 600], ["blockStart", 900]]
    .map(([n, f]) => ({ n: n as string, f: f as number, ok: f !== 900 }));
  assert.deepEqual(episodeSpans(inputs, 2000).map((x) => [x.f, x.to, x.ok]), [[100, 720, true], [900, 2000, false]]);
});

test("the probe marks a held input lost as its state is left", async () => {
  const dir = mkdtempSync(`${tmpdir()}/heldout-test-`);
  try {
    for (const p of ["engine/src", "model/src"]) cpSync(root + p, `${dir}/${p}`, { recursive: true });
    let source = readFileSync(`${dir}/engine/src/graph.ts`, "utf8");
    for (const [from, to] of PROBE) source = source.replace(from, () => to);
    writeFileSync(`${dir}/engine/src/graph.ts`, source);
    const { Loader } = await import(`${dir}/model/src/index.ts`);
    const { Graph } = await import(`${dir}/engine/src/graph.ts`);
    const graph = new Graph(new Loader(`${root}engine/test/fixtures/stepper-interval`).behavior("behaviors/main.xml"));
    const seen: string[] = [];
    (globalThis as any).probe = (kind: string) => seen.push(kind);
    for (const events of [[], ["TriggerStart"], ["Attack"], ["Leave"]]) graph.step(1 / 60, { events });
    assert.deepEqual(seen, ["input held (62)", "held input lost as its state is left", "fire"]);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("every alternative's patches match the engine exactly once", () => {
  for (const [name, patches] of Object.entries({ probe: PROBE, ...VARIANTS })) {
    const dir = mkdtempSync(`${tmpdir()}/heldout-test-`);
    try {
      cpSync(`${root}engine/src`, `${dir}/engine/src`, { recursive: true });
      applyPatches(dir, name, patches);
    } finally {
      rmSync(dir, { recursive: true });
    }
  }
});

test("a walk's cell says stance, weapon, direction and rate; bar clause 3 leaves walks out", () => {
  const frames = Array.from({ length: 900 }, (_, f) => ({ f, dt: f < 600 ? 1 / 60 : 1 / 30, outEvt: f % 20 === 0 ? ["FootLeft"] : [] }));
  const inputs = [["WeapEquip", 5], ["moveStart", 200], ["moveStop", 280], ["SneakStart", 300], ["moveStart", 320], ["moveStop", 400],
    ["JumpStandingStart", 450], ["moveStart", 440], ["moveStop", 500], ["SneakStart", 560], ["moveStart", 700], ["moveStop", 800]]
    .map(([n, f]) => ({ n: n as string, f: f as number, ok: f !== 560 })).sort((a, b) => a.f - b.f);
  const directions = [{ f: 0, v: 0.0625 }, { f: 300, v: 0.25 }, { f: 430, v: 0 }, { f: 690, v: 0.97 }];
  const walks = walksOf(inputs, frames, directions);
  assert.deepEqual(walks.map((w) => [w.cell, w.left.length > 0, w.between]), [
    ["walk, drawn, between 0-1, 60 fps", false, true],
    ["sneak, drawn, on a child, 60 fps", false, false],
    ["sneak, drawn, on a child, 60 fps", true, false],
    ["sneak, drawn, between 7-0, 30 fps", false, true],
  ]);
  // no equip input: the weapon is unknown. A first stop says the recording began in that state. A
  // refused block start with no stop leaves a walk out
  const other = walksOf([["blockStart", 100, false], ["moveStart", 200, true], ["moveStop", 280, true], ["blockStop", 290, true],
    ["moveStart", 320, true], ["SneakStop", 500, true], ["moveStart", 600, true]]
    .map(([n, f, ok]) => ({ n: n as string, f: f as number, ok: ok as boolean })), frames, directions);
  assert.deepEqual(other.map((w) => [w.cell.split(", ").slice(0, 2).join(", "), w.left.some((x) => x === "starts in block")]), [
    ["sneak, weapon unknown", true],
    ["sneak, weapon unknown", false],
    ["walk, weapon unknown", false],
  ]);
});

const walk = (cell: string, engine: boolean, off: boolean, differs = true, wrap = engine): WalkRow =>
  ({ cell, by: { engine: { pass: engine }, off: { pass: off }, wrap: { pass: wrap } }, differs: { off: differs, wrap: differs && wrap !== engine } });
const at = (pair: string, weapon = "not drawn") => `walk, ${weapon}, between ${pair}, 60 fps`;
const beside = at("0-1");
const times = (n: number, w: WalkRow): WalkRow[] => Array.from({ length: n }, () => w);
const won = (cell: string, n: number) => times(n, walk(cell, true, false));
const lost = (cell: string, n: number) => times(n, walk(cell, false, true));

test("a cell's verdict counts only walks the alternative times differently", () => {
  assert.equal(cellVerdict(won(beside, 1), "off"), "PASS");
  assert.equal(cellVerdict(lost(beside, 1), "off"), "FAIL");
  assert.equal(cellVerdict([...won(beside, 1), ...lost(beside, 1)], "off"), "MIXED");
  assert.equal(cellVerdict([walk(beside, true, true)], "off"), "TIE");
  assert.equal(cellVerdict([walk(beside, false, true, false)], "off"), "not exercised");
});

test("GUESS 67's decision counts decided walks and excludes before it judges", () => {
  const first = (rows: WalkRow[]) => decide67(rows)[0]!;
  assert.match(first([...lost(beside, 1), ...times(3, walk(beside, true, true))]), /^GUESS 67: not decided; on what is left 0 walks won, 1 lost/);
  assert.match(first([...won(beside, 1), ...times(7, walk(beside, false, false))]), /^GUESS 67: not decided; .*1 walks won, 0 lost/);
  assert.match(first([...won(beside, 3), ...lost(at("2-3"), 4)]),
    /^GUESS 67: not decided, limited: without cell \[walk, not drawn, between 2-3, 60 fps\] \(0 won, 4 lost\); on what is left 3 walks won, 0 lost/);
  // three lost elsewhere, one a direction, against three won at 6-7: no group has more lost than won
  assert.match(first([...won(beside, 8), ...won(at("6-7"), 3), ...lost(at("2-3"), 1), ...lost(at("4-5"), 1), ...lost(at("5-6"), 1)]),
    /^GUESS 67: stands; on what is left 11 walks won, 3 lost/);
  // one lost in each of two weapon states of a direction: no cell has two, the direction does
  assert.match(first([...won(beside, 4), ...lost(at("2-3"), 1), ...lost(at("2-3", "drawn"), 1)]),
    /^GUESS 67: stands, limited: without direction between 2-3 \(0 won, 2 lost\)/);
  assert.match(first([...won(beside, 4), ...lost(at("2-3"), 1), ...lost(at("4-5"), 1)]), /without every direction not beside forward \(0 won, 2 lost\)/);
  assert.match(first([...won(beside, 1), ...lost(at("0-1", "drawn"), 1), ...lost(at("7-0"), 1)]), /^GUESS 67: WITHDRAW; .*1 walks won, 2 lost/);
  // something excluded and no won walk left: withdrawn, on as few as two walks
  assert.match(first([...lost(beside, 10), ...lost(at("7-0"), 10)]), /^GUESS 67: WITHDRAW, limited: without cell .*; on what is left 0 walks won, 0 lost/);
  assert.match(first(lost(at("2-3"), 2)), /^GUESS 67: WITHDRAW, limited/);
  assert.match(first([...won(beside, 5), ...lost(at("2-3"), 4)]), /^GUESS 67: stands, limited: without cell .*; on what is left 5 walks won, 0 lost/);
  assert.match(first(times(3, walk(beside, true, true))), /^GUESS 67: not decided; on what is left 0 walks won, 0 lost/);
  // weapon, stance and rate are reported, never a reason to limit
  assert.ok(decide67([...won(beside, 4), ...lost(at("2-3", "drawn"), 1)]).includes("GUESS 67 in drawn: 0 won, 1 lost (reported only)"));
});

test("wrap does better only with 4 or more decided walks and more won than lost against the engine", () => {
  const says = (rows: WalkRow[]) => decide67(rows).some((x) => x.includes("wrap does better"));
  assert.ok(!says([walk(beside, false, false, true, true), ...times(5, walk(beside, true, true))]));
  assert.ok(says(times(4, walk(beside, false, false, true, true))));
});

test("a trace with no output is named and the report says it is incomplete", () => {
  const out = run("heldout.ts", "report", "held=aaaaaaaa", "--", "/nowhere").stdout;
  assert.match(out, /INCOMPLETE, held: no output for aaaaaaaa/);
});

test("a walk passes where each foot's median is within a frame of its stance's one-child baseline", () => {
  const numbers = Array.from({ length: 400 }, (_, f) => f);
  const trace: string[][] = numbers.map((f) => (f % 20 === 0 && f > 0 ? [f % 40 ? "FootRight" : "FootLeft"] : []));
  // an engine `late` frames after the trace from frame `from` on
  const shifted = (late: number, from: number) => numbers.map((f) => ({ events: f >= from ? (trace[f - late] ?? []) : (trace[f] ?? []), vars: new Map<string, string>() }));
  const frames = numbers.map((f) => ({ f, dt: 1 / 60, outEvt: trace[f]! }));
  const inputs = [["moveStart", 1], ["moveStop", 190], ["moveStart", 200], ["moveStop", 390]].map(([n, f]) => ({ n: n as string, f: f as number, ok: true }));
  const walks = walksOf(inputs, frames, [{ f: 0, v: 0 }, { f: 195, v: 0.0625 }]);
  const rows = walkRows(numbers, trace, walks, { engine: shifted(0, 0), off: shifted(5, 200) });
  assert.deepEqual(rows.map((r) => [r.between, r.base, r.by["engine"]!.pass, r.by["off"]!.pass, r.differs["off"]]), [
    [false, 0, true, true, false],
    [true, 0, true, false, true],
  ]);
  // the same paired steps and two more the trace has no step for
  const extra = shifted(0, 0).map((s, f) => (f === 250 || f === 270 ? { ...s, events: [...s.events, "FootLeft"] } : s));
  const [, lostByExtra] = walkRows(numbers, trace, walks, { engine: extra, off: shifted(0, 0) });
  assert.deepEqual([lostByExtra!.by["engine"]!.pass, lostByExtra!.by["off"]!.pass, lostByExtra!.differs["off"]], [false, true, true]);
  assert.deepEqual((lostByExtra!.by["engine"] as unknown as { unpaired: number[]; extra: number[] }).extra, [2, 0]);
});

const data = `${homedir()}/skyrim-data-extracted`;
test("no traced value reaches the report, the names or the error output (I152)", { skip: !existsSync(`${data}/xml`) }, () => {
  const dir = mkdtempSync(`${tmpdir()}/heldout-test-`);
  try {
    /** A made-up recording whose traced outputs are the given values, none of them the engine's. */
    const scoreWith = (name: string, real: number, int: number, bool: boolean, damped: number) => {
      const c = { a: "00000014", g: 0 };
      const records: unknown[] = [{ k: "run", scenario: { name: "made-up" } }, { k: "graph", f: 0, ...c, project: "DefaultMale", behavior: "Behaviors\\0_Master.hkx", vars: {}, evts: [] }];
      for (let f = 1; f < 120; f++) {
        records.push({ k: "dt", f, ...c, dt: 1 / 60 });
        for (const [n, v] of f === 1 ? [["Speed", 150], ["Direction", 0]] as const : f === 40 ? [["Speed", 300]] as const : []) records.push({ k: "in.var", f, ...c, n, v });
        // with the weapon out the engine writes SpeedDamped on most frames
        if (f === 2) records.push({ k: "in.evt", f, ...c, n: "WeapEquip", ok: true });
        if (f === 20) records.push({ k: "in.evt", f, ...c, n: "moveStart", ok: true });
        if (f === 50) records.push({ k: "in.evt", f, ...c, n: "attackStart", ok: false });
        for (const [n, v] of [["SpeedSampled", real], ["iState", int], ["bAllowRotation", bool], ["SpeedDamped", damped]] as const) {
          if (f % 30 === 0 || n === "SpeedDamped") records.push({ k: "out.var", f, ...c, n, v });
        }
      }
      mkdirSync(`${dir}/${name}`);
      writeFileSync(`${dir}/${name}/aaaaaaaa-made-up.jsonl`, records.map((r) => JSON.stringify(r)).join("\n") + "\n");
      const env = { ...process.env, HELDOUT_TRACES: `${dir}/${name}` };
      const go = (...args: string[]) => spawnSync("node", [`${root}tools/slice/heldout.ts`, ...args], { encoding: "utf8", env });
      const all = [go("list", "aaaaaaaa"), go("score", "aaaaaaaa", `${dir}/${name}/aaaaaaaa.json`), go("report", "held=aaaaaaaa", "--", `${dir}/${name}`)];
      assert.deepEqual(all.map((x) => x.status), [0, 0, 0]);
      return all.map((x) => x.stdout + x.stderr).join("");
    };
    const first = scoreWith("one", 4567.8912, 7654321, true, 8912.3456);
    // other values, no more like the engine's: a report that says the same holds none of either
    const second = scoreWith("two", 1234.5678, 2468642, false, 3456.7891);
    assert.ok(second === first, "the report depends on a traced value");
    for (const marker of ["4567.89", "7654321", "8912.34", "1234.56", "2468642", "3456.78"]) assert.ok(!first.includes(marker), marker);
    // a boolean cannot be told by sight: the two runs differ in it, and no line with its variable holds one
    assert.deepEqual(first.split("\n").filter((l) => /bAllowRotation/.test(l) && /\b(true|false)\b/.test(l)), []);
    assert.ok(first.includes("largest difference over 0.0001"), "the engine wrote no SpeedDamped to differ from");
  } finally {
    rmSync(dir, { recursive: true });
  }
});
