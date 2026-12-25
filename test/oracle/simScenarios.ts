import type { SimScenario } from "./simDriver";

const SCENES = ["phantom", "ramp", "closure", "crash", "gawk", "light"] as const;
/** roadLen() at a 1200 px desktop (333 m) and a 375 px phone (clamped to 200 m). */
const WIDE = 333;
const NARROW = 200;

export const simScenarios: SimScenario[] = [
  ...SCENES.flatMap((scene, i): SimScenario[] => [
    { id: `${scene}-off`, scene, L: WIDE, seed: 101 + i, ops: [{ run: 60 }] },
    { id: `${scene}-on`, scene, L: WIDE, seed: 201 + i, params: { fix: true }, ops: [{ run: 60 }] },
    {
      id: `${scene}-toggle`,
      scene,
      L: WIDE,
      seed: 301 + i,
      ops: [{ run: 20 }, { fix: true }, { run: 30 }, { fix: false }, { run: 20 }],
    },
  ]),
  {
    id: "phantom-tune",
    scene: "phantom",
    L: WIDE,
    seed: 401,
    ops: [
      { run: 10 },
      { tune: "flow", value: 1.5 },
      { run: 15 },
      { tune: "flow", value: 0.4 },
      { run: 15 },
      { tune: "T", value: 2.4 },
      { run: 15 },
      { tune: "v0", value: 8 },
      { run: 15 },
    ],
  },
  {
    id: "ramp-tune",
    scene: "ramp",
    L: WIDE,
    seed: 402,
    ops: [
      { tune: "flow", value: 1.5 },
      { run: 20 },
      { tune: "T", value: 0.8 },
      { run: 20 },
      { tune: "v0", value: 34 },
      { run: 20 },
    ],
  },
  {
    id: "light-tune",
    scene: "light",
    L: WIDE,
    seed: 403,
    ops: [{ tune: "flow", value: 1.5 }, { run: 40 }, { fix: true }, { run: 40 }],
  },
  {
    id: "phantom-poke",
    scene: "phantom",
    L: WIDE,
    seed: 501,
    pre: 2,
    ops: [{ run: 5 }, { poke: "button" }, { run: 10 }, { poke: "button" }, { run: 30 }],
  },
  {
    id: "crash-poke",
    scene: "crash",
    L: WIDE,
    seed: 502,
    ops: [{ poke: "button" }, { run: 30 }, { poke: "button" }, { run: 30 }],
  },
  { id: "closure-narrow", scene: "closure", L: NARROW, seed: 601, ops: [{ run: 60 }] },
  {
    id: "ramp-narrow-on",
    scene: "ramp",
    L: NARROW,
    seed: 602,
    params: { fix: true },
    ops: [{ run: 60 }],
  },
  {
    // Start over and resize restarts build a Sim from tuned params, not just {fix}.
    id: "ramp-params",
    scene: "ramp",
    L: WIDE,
    seed: 702,
    params: { flow: 1950, T: 2, v0: 20, fix: true },
    ops: [{ run: 40 }],
  },
  {
    id: "phantom-params",
    scene: "phantom",
    L: WIDE,
    seed: 703,
    params: { flow: 100, T: 1.6 },
    ops: [{ run: 40 }],
  },
  { id: "phantom-restart", scene: "phantom", L: WIDE, seed: 701, pre: 2, ops: [{ run: 30 }] },
];
