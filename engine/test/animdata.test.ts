// A hand-made animationdatasinglefile.txt, not game data: the same framing
// tools/census/census.py's own README documents (N, N project names, then per project
// L and L lines, a has-motion-data flag, then blank-line-separated clip blocks). Every field
// below (clip id, speed, crop, event names, times) is invented for this test, not taken from
// any real project's block (I152: no game data in git).
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAnimationData, parseClipDurations } from "../src/animdata.ts";

function makeFile(): string {
  const lines = [
    "2", // N projects
    "ProjA.txt",
    "ProjB.txt",
    // ProjA block
    String(20), // L (line count of this project's own block, below)
    "1", // always-1 marker
    "1", // path count
    "Behaviors\\A.hkx",
    "0", // has-motion-data flag: none
    "RunClip",
    "42",
    "2.5",
    "0.1",
    "0.2",
    "2",
    "HandLeft:1.5",
    "HandRight:2.75",
    "", // blank separator after the one clip block
    "NoTrig",
    "7",
    "0.5",
    "0.3",
    "0.4",
    "0",
    "", // trailing blank after the project's last clip block
  ];
  return lines.join("\n") + "\n";
}

test("parseAnimationData finds the named project and parses its clip blocks", () => {
  const text = makeFile();
  const triggers = parseAnimationData(text, "ProjA.txt");
  assert.ok(triggers);
  assert.deepEqual(triggers.get("RunClip"), [
    { eventName: "HandLeft", localTime: 1.5 },
    { eventName: "HandRight", localTime: 2.75 },
  ]);
  assert.deepEqual(triggers.get("NoTrig"), []);
});

test("parseAnimationData returns undefined for a project name not in the file", () => {
  const text = makeFile();
  assert.equal(parseAnimationData(text, "NotThere.txt"), undefined);
});

test("parseClipDurations joins motion data to clip names by clip id (GUESS 30)", () => {
  const lines = ["1", "ProjA.txt", "11", "1", "1", "Behaviors\\A.hkx", "1", "RunClip", "42", "1", "0", "0", "0", "", "7", "42", "2.5", "1", "2.5 0 0 0", "1", "2.5 0 0 0 1", ""];
  assert.deepEqual([...parseClipDurations(lines.join("\n"), "ProjA.txt")], [["RunClip", 2.5]]);
});

/** One clip's trigger times as parsed, from a hand-made block (not game data). */
function timesOf(...printed: string[]): number[] {
  const clip = ["Clip", "1", "1", "0", "0", String(printed.length), ...printed.map((t) => `Ev:${t}`), ""];
  const block = ["1", "1", "Behaviors\\A.hkx", "0", ...clip];
  const text = ["1", "ProjA.txt", String(block.length), ...block].join("\n") + "\n";
  return parseAnimationData(text, "ProjA.txt")!.get("Clip")!.map((t) => t.localTime);
}

test("a trigger time printed below its k/30 is the float32 of k/30 (GUESS 68)", () => {
  assert.deepEqual(timesOf("0.0333333"), [Math.fround(1 / 30)]);
  assert.ok(timesOf("0.0333333")[0]! > 0.0333333);
});

test("a trigger time printed above its k/30 is the float32 of k/30 (GUESS 68)", () => {
  assert.deepEqual(timesOf("0.0666667", "-0.733333"), [Math.fround(2 / 30), Math.fround(-22 / 30)]);
  assert.ok(timesOf("0.0666667")[0]! < 0.0666667);
});

test("a trigger time that is no print of a k/30 stays as printed (GUESS 68)", () => {
  assert.deepEqual(timesOf("0.033", "0.0333334", "0.295"), [0.033, 0.0333334, 0.295]);
});

test("a trigger time printed as its clip's length stays with the length (GUESS 68)", () => {
  const clip = ["Clip", "1", "1", "0", "0", "2", "Ev:0.0333333", "Ev:0.0666667", ""];
  const block = ["1", "1", "Behaviors\\A.hkx", "1", ...clip];
  const motion = ["1", "0.0666667", "0", "0", ""];
  const text = ["1", "ProjA.txt", String(block.length), ...block, String(motion.length), ...motion].join("\n") + "\n";
  assert.equal(parseClipDurations(text, "ProjA.txt").get("Clip"), 0.0666667);
  assert.deepEqual(parseAnimationData(text, "ProjA.txt")!.get("Clip")!.map((t) => t.localTime), [Math.fround(1 / 30), 0.0666667]);
});
