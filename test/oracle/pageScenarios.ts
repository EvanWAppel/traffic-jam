import type { Action, PageOptions } from "./page";

export interface PageScenario {
  id: string;
  options: Omit<PageOptions, "html">;
  /** Recorded after boot, then after each step. */
  steps: Action[];
}

const DESK = { width: 1200, dpr: 2 } as const;
const PHONE = { width: 375, height: 760, dpr: 2 } as const;
const run = (frames = 20): Action => ({ frames });

export const pageScenarios: PageScenario[] = [
  ...(["phantom", "ramp", "closure", "crash", "gawk", "light"] as const).map(
    (scene, i): PageScenario => ({
      id: `boot-${scene}`,
      options: { ...DESK, seed: 11 + i, hash: `#${scene}` },
      steps: [run(), run(), { click: "#fix" }, run()],
    }),
  ),
  {
    id: "default-scene",
    options: { ...DESK, seed: 21 },
    steps: [run(10)],
  },
  {
    id: "controls",
    options: { ...DESK, seed: 22, hash: "#phantom" },
    steps: [
      run(10),
      { click: "#poke" },
      run(10),
      { click: "#play" },
      run(10),
      { click: "#play" },
      { click: '#rate button[data-k="8"]' },
      run(10),
      { click: '#unit button[data-k="km/h"]' },
      run(7),
      { click: "#again" },
      run(10),
    ],
  },
  {
    id: "sliders-ramp",
    options: { ...DESK, seed: 23, hash: "#ramp" },
    steps: [
      { input: "#flow", value: "1.5" },
      run(15),
      { input: "#T", value: "0.8" },
      run(15),
      { input: "#v0", value: "34" },
      run(15),
    ],
  },
  {
    id: "sliders-loop",
    options: { ...DESK, seed: 24, hash: "#phantom" },
    steps: [{ input: "#flow", value: "1.2" }, run(15), { input: "#flow", value: "0.5" }, run(15)],
  },
  {
    id: "paused-edits",
    options: { ...DESK, seed: 25, hash: "#crash" },
    steps: [
      { click: "#play" },
      { input: "#T", value: "2" },
      { click: "#fix" },
      { click: "#poke" },
      run(5),
    ],
  },
  {
    id: "tabs-and-hash",
    options: { ...DESK, seed: 26, hash: "#phantom" },
    steps: [
      run(5),
      { click: '#tabs button[data-k="light"]' },
      run(15),
      { hash: "#crash" },
      run(15),
      { hash: "#nope" },
      run(5),
    ],
  },
  {
    id: "tap-car",
    options: { ...DESK, seed: 27, hash: "#phantom" },
    steps: [run(10), { tap: [600, 86] }, run(10), { tap: [300, 113] }, run(10)],
  },
  {
    id: "phone-closure",
    options: { ...PHONE, seed: 28, hash: "#closure" },
    steps: [run(), { click: "#fix" }, run()],
  },
  {
    id: "phone-ramp-dpr3",
    options: { ...PHONE, dpr: 3, seed: 29, hash: "#ramp" },
    steps: [run(), run()],
  },
  {
    id: "resize",
    options: { ...DESK, seed: 30, hash: "#gawk" },
    steps: [run(10), { resize: 1150 }, run(10), { resize: 900 }, run(10), { resize: 480 }, run(10)],
  },
  {
    id: "reduced-motion",
    options: { ...DESK, seed: 31, hash: "#light", reduced: true },
    steps: [run(10), { click: "#play" }, run(10), { click: "#again" }, run(5)],
  },
  {
    id: "dark-media",
    options: { ...DESK, seed: 32, hash: "#gawk", dark: true },
    steps: [run(10), { scheme: "light" }, run(5), { scheme: "dark" }, run(5)],
  },
  {
    id: "dark-theme-attr",
    options: { ...DESK, seed: 33, hash: "#crash", dark: true, theme: "light" },
    steps: [
      run(10),
      { theme: "dark" },
      run(5),
      { theme: null },
      run(5),
      { theme: "light" },
      run(5),
    ],
  },
  {
    id: "stored-unit",
    options: { ...DESK, seed: 34, hash: "#ramp", storage: { "jam-unit": "km/h" } },
    steps: [run(10), { click: '#unit button[data-k="mph"]' }, run(7)],
  },
  {
    // Real frame timing: 60 Hz frames, then a long stall that the page clamps to 50 ms.
    id: "frame-timing",
    options: { ...DESK, seed: 36, hash: "#crash" },
    steps: [
      { frames: 30, ms: 16.7 },
      { frames: 1, ms: 400 },
      { frames: 12, ms: 16.7 },
    ],
  },
  {
    // Run the light through green, and the ramp meter through a release.
    id: "light-cycle",
    options: { ...DESK, seed: 37, hash: "#light" },
    steps: [{ click: '#rate button[data-k="8"]' }, run(60), run(60), { click: "#fix" }, run(60)],
  },
  {
    id: "ramp-meter",
    options: { ...DESK, seed: 38, hash: "#ramp" },
    steps: [{ click: "#fix" }, { click: '#rate button[data-k="8"]' }, run(40), run(40), run(40)],
  },
  {
    // Start over and a restarting resize both keep the tuned params and the fix.
    id: "params-survive-restart",
    options: { ...DESK, seed: 39, hash: "#closure" },
    steps: [
      { input: "#flow", value: "1.3" },
      { click: "#fix" },
      run(5),
      { click: "#again" },
      run(5),
      { input: "#T", value: "2" },
      { resize: 900 },
      run(5),
    ],
  },
  {
    id: "edge-controls",
    options: { width: 600, dpr: 2, seed: 40, hash: "#gawk" },
    steps: [
      { click: '#rate button[data-k="1"]' },
      run(10),
      // 600 → 500 px keeps the 200 m road (no restart) but crosses the 520 px trail height.
      { resize: 500 },
      run(5),
      { resize: 500 },
      { hash: "#gawk" },
      { tap: [5, 5] },
      run(5),
    ],
  },
  {
    id: "narrow-dpr1",
    options: { width: 700, dpr: 1, seed: 35, hash: "#light" },
    steps: [run(30)],
  },
];
