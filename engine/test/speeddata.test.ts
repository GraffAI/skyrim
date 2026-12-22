// A hand-made speed data file, not game data: the framing `src/speeddata.ts` states, with
// invented project names and points (I152).
import { test } from "node:test";
import assert from "node:assert/strict";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Loader } from "../../model/src/index.ts";
import { Graph, type GraphOptions } from "../src/graph.ts";
import { parseSpeedData, sampleSpeed } from "../src/speeddata.ts";

const here = dirname(fileURLToPath(import.meta.url));

/** Little-endian u32 words; a one-number array is a float32. */
function bytes(words: readonly (number | readonly [number])[]): string {
  const view = new DataView(new ArrayBuffer(4 * words.length));
  words.forEach((w, i) => (typeof w === "number" ? view.setUint32(4 * i, w, true) : view.setFloat32(4 * i, w[0], true)));
  return String.fromCharCode(...new Uint8Array(view.buffer));
}
const f = (x: number): readonly [number] => [x];

// ProjA has no data; ProjB has state 3 with two directions, each of (out, in) points.
const file =
  "2\r\nAData\\A.spd\r\nBData\\B.spd\r\n" +
  bytes([0, 1, 1, 3, 2, f(0), 2, f(20), f(10), f(50), f(40), f(0.5), 1, f(100), f(50)]);

function tables() {
  const t = parseSpeedData(file, "B.spd");
  assert.ok(t);
  return t;
}

test("parseSpeedData reads the named project's curves, past a project without data", () => {
  assert.equal(parseSpeedData(file, "A.spd")?.size, 0);
  assert.equal(parseSpeedData(file, "C.spd"), undefined);
  assert.deepEqual(tables().get(3), [
    { direction: 0, points: [[10, 20], [40, 50]] },
    { direction: 0.5, points: [[50, 100]] },
  ]);
});

test("sampleSpeed interpolates from (0, 0), takes the next direction up, wraps, and passes the rest", () => {
  const t = tables();
  assert.equal(sampleSpeed(t, 3, 0, 5), 10);
  assert.equal(sampleSpeed(t, 3, 0, 25), 35);
  assert.equal(sampleSpeed(t, 3, 0.25, 25), 50); // between the two: the one above
  assert.equal(sampleSpeed(t, 3, 0.5, 25), 50);
  assert.equal(sampleSpeed(t, 3, 0.75, 25), 35); // beyond the last: the first
  assert.equal(sampleSpeed(t, 3, 0, 60), 60); // beyond the last point
  assert.equal(sampleSpeed(t, 3, 0, 0), 0);
  assert.equal(sampleSpeed(t, 9, 0, 25), 25); // a state without curves
});

function load(fixture: string, options: GraphOptions = {}): Graph {
  const bf = new Loader(join(here, "fixtures", fixture)).behavior("behaviors/main.xml");
  assert.ok(bf);
  return new Graph(bf, undefined, options);
}

test("BSSpeedSamplerModifier samples through the state and direction its bindings name", () => {
  const g = load("stepper-modifier-speedsampler", { speedTables: tables() });
  g.step(1 / 60, { vars: { Speed: 25, iState: 3 } });
  assert.equal(g.variable("SpeedSampled"), 35);
  g.step(1 / 60, { vars: { Direction: 0.5 } });
  assert.equal(g.variable("SpeedSampled"), 50);
  g.step(1 / 60, { vars: { iState: 9 } });
  assert.equal(g.variable("SpeedSampled"), 25);
});

test("BSInterpValueModifier moves its result gain * dt * 30 of the way to its target each frame", () => {
  const g = load("stepper-modifier-interp");
  const r = g.step(1 / 60, { vars: { Speed: 100 } }); // 0.5 * (1/60) * 30 = 0.25
  assert.deepEqual(r.vars.map((v) => [v.name, v.value]), [["SpeedSampled", 25]]);
  g.step(1 / 30); // twice the time, twice the share: half of the remaining 75
  assert.equal(g.variable("SpeedSampled"), 62.5);
});

test("an interpolation runs on until the blend leaving its state ends, for the bound duration", () => {
  const g = load("stepper-modifier-interp-blend"); // BlendTime starts at 0.05: three frames of 1/60
  g.step(1 / 60, { vars: { Speed: 100 } });
  const values = [["Stop"], [], [], []].map((events) => {
    g.step(1 / 60, { events });
    return g.variable("SpeedSampled") as number;
  });
  assert.deepEqual(values.map((v) => Math.round(v)), [44, 58, 68, 68]);
});
