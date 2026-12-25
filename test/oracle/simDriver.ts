import { createHash } from "node:crypto";

/** What the driver needs from a sim car. Legacy cars gain `steady`, `go` and `from` lazily. */
export interface CarLike {
  id: number;
  lane: number;
  y: number;
  x: number;
  v: number;
  acc: number;
  len: number;
  k: number;
  hold: number;
  brake: number;
  steady?: number;
  go?: number;
  from?: number;
}

/** What the driver needs from a sim: the legacy class and the TS port both satisfy it. */
export interface SimLike {
  name: string;
  L: number;
  t: number;
  id: number;
  cars: CarLike[];
  out: number[];
  next: number[];
  meter?: number;
  fix: boolean;
  loop?: number;
  show: number;
  flow: number;
  T: number;
  v0: number;
  step(h: number): void;
  setCount(): void;
  poke(c: CarLike): void;
  stats(): { v: number; n: number; slow: number; flow: number };
}

export type SimCtor = new (
  name: string,
  L: number,
  p: Record<string, unknown>,
  rnd: () => number,
) => SimLike;

export type Op =
  | { run: number }
  | { fix: boolean }
  | { tune: "flow" | "T" | "v0"; value: number }
  | { poke: "button" };

export interface SimScenario {
  id: string;
  scene: string;
  L: number;
  seed: number;
  params?: Record<string, unknown>;
  /** Seconds to pre-run before the ops, as the page does with `sim.pre`. Omitted: scene's own. */
  pre?: number;
  ops: Op[];
}

const FIELDS = [
  "id",
  "lane",
  "y",
  "x",
  "v",
  "acc",
  "len",
  "k",
  "hold",
  "brake",
  "steady",
  "go",
  "from",
] as const;

/** Explicit projection of one car: missing keys become null so legacy and TS shapes compare. */
export function projectCar(c: CarLike): (number | null)[] {
  return FIELDS.map((f) => (c[f] === undefined ? null : (c[f] as number)));
}

/** JSON that keeps -0 distinct from 0 (Object.is), since the lockstep compares floats exactly. */
export function encode(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (typeof v === "number" && Object.is(v, -0) ? "-0" : v));
}

/**
 * Committed goldens round every number to 9 significant digits (D-009): V8's `**` differs by an
 * ulp between arm64 and x64, so exact hashes can't pass on both. The lockstep stays exact.
 */
export function quantize(value: unknown): string {
  return JSON.stringify(value, (_k, v) => {
    if (typeof v !== "number") return v;
    if (Object.is(v, -0)) return "-0";
    return Number.isFinite(v) ? Number(v.toPrecision(9)) : `#${v}`;
  });
}

export function projectSim(sim: SimLike) {
  return {
    t: sim.t,
    id: sim.id,
    next: [...sim.next],
    meter: sim.meter ?? null,
    out: sim.out.length,
    fix: sim.fix,
    flow: sim.flow,
    T: sim.T,
    v0: sim.v0,
    stats: sim.stats(),
    cars: sim.cars.map(projectCar),
  };
}

export interface SimTrace {
  id: string;
  steps: number;
  hash: string;
  /** Hash of each CHUNK-step run of states, so a mismatch points at where it starts. */
  chunks: string[];
  snapshots: { step: number; after: string; state: ReturnType<typeof projectSim> }[];
}

/** Advance like the page: chunks of at most 0.07 s, `s -= h` so t accumulates identically. */
function advance(sim: SimLike, seconds: number, onStep: () => void): void {
  let s = seconds;
  while (s > 0) {
    const h = Math.min(0.07, s);
    sim.step(h);
    s -= h;
    onStep();
  }
}

/** The page's "Make a car brake" button: fastest car in the shown lane, 30–95 % along. */
function pokeButton(sim: SimLike): void {
  const c = sim.cars
    .filter((c) => c.lane === sim.show && c.x > sim.L * 0.3 && c.x < sim.L * 0.95)
    .sort((a, b) => b.v - a.v)[0];
  if (c) sim.poke(c);
}

export const CHUNK = 25;

export function opLabel(op: Op): string {
  if ("run" in op) return `run ${op.run}s`;
  if ("fix" in op) return `fix ${op.fix}`;
  if ("tune" in op) return `tune ${op.tune}=${op.value}`;
  return "poke";
}

/**
 * Play a scenario. `onStep` sees the sim after every step (for lockstep comparisons); the
 * returned trace hashes every step and keeps a snapshot after each op.
 */
export function play(
  Sim: SimCtor,
  scenes: Record<string, Record<string, number>>,
  sc: SimScenario,
  rnd: () => number,
  onStep?: (sim: SimLike, step: number) => void,
): SimTrace {
  const sim = new Sim(sc.scene, sc.L, { ...(sc.params ?? {}) }, rnd);
  const hash = createHash("sha256");
  const chunks: string[] = [];
  let chunk = createHash("sha256");
  let steps = 0;
  const tick = () => {
    steps++;
    const state = quantize(projectSim(sim));
    hash.update(state);
    chunk.update(state);
    if (steps % CHUNK === 0) {
      chunks.push(chunk.digest("hex").slice(0, 12));
      chunk = createHash("sha256");
    }
    onStep?.(sim, steps);
  };
  const snapshots: SimTrace["snapshots"] = [];
  const snap = (after: string) =>
    snapshots.push({ step: steps, after, state: JSON.parse(quantize(projectSim(sim))) });
  snap("construct");
  advance(sim, sc.pre ?? (scenes[sc.scene]?.pre as number), tick);
  snap("pre");
  for (const op of sc.ops) {
    if ("run" in op) advance(sim, op.run, tick);
    else if ("fix" in op) sim.fix = op.fix;
    else if ("tune" in op) {
      const base = scenes[sc.scene] as Record<string, number>;
      // The flow slider is a ratio of the scene's base flow; the others are absolute.
      sim[op.tune] = op.tune === "flow" ? (base.flow as number) * op.value : op.value;
      if (op.tune === "flow" && sim.loop) sim.setCount();
    } else pokeButton(sim);
    snap(opLabel(op));
  }
  chunks.push(chunk.digest("hex").slice(0, 12));
  return { id: sc.id, steps, hash: hash.digest("hex"), chunks, snapshots };
}
