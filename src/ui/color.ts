/** Pure display helpers: speed units and the speed-to-color ramp. */
export type Unit = "mph" | "km/h";
export type RGB = readonly [number, number, number];

/** m/s in the reader's unit. */
export const spd = (v: number, unit: Unit): number => (unit === "mph" ? v * 2.237 : v * 3.6);

export const mix = (a: RGB, b: RGB, t: number): string =>
  `rgb(${a.map((c, i) => (c + ((b[i] as number) - c) * t) | 0)})`;

/** Red when stopped, orange when slow, `free` when moving; "slow" is relative to min(v0, 9). */
export const heat = (v: number, free: RGB, v0: number): string => {
  const r = Math.min(1, v / Math.min(v0, 9));
  return r < 0.3
    ? mix([255, 52, 32], [255, 140, 60], r / 0.3)
    : mix([255, 140, 60], free, Math.min(1, (r - 0.3) / 0.35));
};

/** Car body color on the road, and trail color on the space-time diagram. */
export const LANE: RGB = [242, 245, 244];
export const TRAIL: RGB = [128, 141, 146];

export const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
