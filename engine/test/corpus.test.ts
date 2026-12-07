// Runs on the real converted corpus when ~/skyrim-data-extracted/xml exists; skips otherwise
// (absent on this anchor; see engine/README.md). Loads a real graph into a Graph and steps it
// a few frames, just to show the stepper does not throw on real data; it does not assert any
// particular behavior, since v0's semantics are largely guessed (see "Guessed semantics").
import { test } from "node:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { Loader } from "../../model/src/index.ts";
import { Graph } from "../src/graph.ts";

const root = join(homedir(), "skyrim-data-extracted", "xml");
const skip = existsSync(join(root, "_manifest.tsv")) ? false : `no corpus at ${root}`;

test("0_master steps a few frames without throwing", { skip }, () => {
  const loader = new Loader(root);
  const project = loader.project("meshes/actors/character/defaultmale.xml");
  const master = project?.characters[0]?.behavior;
  if (master === undefined) throw new Error("fixture file missing in corpus");
  const g = new Graph(master);
  for (let i = 0; i < 5; i++) g.step(1 / 60);
});
