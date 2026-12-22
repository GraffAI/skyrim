// Parses `meshes/speeddatasinglefile.txt`, the game's own per-project speed tables (clean side,
// D289; GUESS 17, `engine/docs/replay-8.md`), and looks a speed up in them. The framing below was
// read from the file's own bytes: it consumes the whole file exactly. It is a text header (N,
// then N project names, one per line) followed, per project in that order, by little-endian
// binary: u32 has-data; then u32 state count and per state u32 state, u32 direction count and
// per direction f32 direction, u32 point count and that many (f32 speed out, f32 speed in).

export interface SpeedCurve {
  readonly direction: number;
  /** `[in, out]`, rising in `in`. */
  readonly points: readonly (readonly [number, number])[];
}

/** One project's curves, by `iState` value, in the file's own direction order. */
export type SpeedTables = ReadonlyMap<number, readonly SpeedCurve[]>;

/** The named project's tables (by file name, such as `DefaultMale.spd`), or undefined when the
 * file does not list it. `text` is the whole file read as latin-1, one character per byte. */
export function parseSpeedData(text: string, projectFile: string): SpeedTables | undefined {
  let offset = 0;
  const line = (): string => {
    const end = text.indexOf("\n", offset);
    const s = text.slice(offset, end).replace(/\r$/, "");
    offset = end + 1;
    return s;
  };
  const names = Array.from({ length: Number(line()) }, () => line().split("\\").pop());
  const view = new DataView(new ArrayBuffer(text.length));
  for (let i = offset; i < text.length; i++) view.setUint8(i, text.charCodeAt(i));
  const word = (): number => view.getUint32((offset += 4) - 4, true);
  const real = (): number => view.getFloat32((offset += 4) - 4, true);
  for (const name of names) {
    const tables = new Map<number, SpeedCurve[]>();
    for (let states = word() === 0 ? 0 : word(); states > 0; states--) {
      const state = word();
      const curves = Array.from({ length: word() }, () => {
        const direction = real();
        const points = Array.from({ length: word() }, (): [number, number] => {
          const out = real();
          return [real(), out];
        });
        return { direction, points };
      });
      tables.set(state, curves);
    }
    if (name === projectFile) return tables;
  }
  return undefined;
}

/** GUESS 17: the speed `goal` samples to in `state`, moving in `direction`. The curve is the
 * first whose direction is not below `direction`, else the first (the axis wraps). It runs from
 * (0, 0) through its points, linearly; a state without curves, or a speed beyond the last point,
 * passes unchanged. Each operation is rounded to float32, as the traces' values are. */
export function sampleSpeed(tables: SpeedTables, state: number, direction: number, goal: number): number {
  const curves = tables.get(state);
  const d = Math.fround(direction);
  const curve = curves?.find((c) => c.direction >= d) ?? curves?.[0];
  if (curve === undefined) return goal;
  const x = Math.fround(goal);
  if (x <= 0) return 0;
  let [in0, out0] = [0, 0];
  for (const [in1, out1] of curve.points) {
    if (x <= in1) {
      const w = Math.fround(Math.fround(in1 - x) / Math.fround(in1 - in0));
      return Math.fround(Math.fround(out0 * w) + Math.fround(out1 * Math.fround(1 - w)));
    }
    [in0, out0] = [in1, out1];
  }
  return goal;
}
