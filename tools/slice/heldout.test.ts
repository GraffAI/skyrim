// The checks of heldout.ts and bar.ts that need no replay of a trace.
//   node --test tools/slice/heldout.test.ts
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { episodeSpans, PROBE } from "./heldout.ts";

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
