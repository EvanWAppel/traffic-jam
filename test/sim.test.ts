import { describe, expect, it } from "vitest";
import { CAR, CYCLE } from "../src/sim/constants";
import { SCENE_NAMES } from "../src/sim/scenes";
import { Sim } from "../src/sim/sim";
import { mulberry32 } from "./helpers/rng";

const run = (sim: Sim, seconds: number) => {
  for (let s = seconds; s > 0; s -= 0.07) sim.step(Math.min(0.07, s));
};

describe("steady-state helpers", () => {
  it("speedAt inverts gapAt below the speed limit", () => {
    const sim = new Sim("ramp", 333, {}, mulberry32(1));
    for (const v of [0, 3, 10, 20, 26]) expect(sim.speedAt(sim.gapAt(v))).toBeCloseTo(v, 4);
  });

  it("caps speedAt at the speed limit for huge gaps", () => {
    const sim = new Sim("ramp", 333, {}, mulberry32(1));
    expect(sim.speedAt(1e6)).toBeLessThanOrEqual(sim.v0);
    expect(sim.speedAt(1e6)).toBeGreaterThan(sim.v0 * 0.99);
  });
});

describe("invariants", () => {
  it.each(SCENE_NAMES)("%s: no two cars in a lane overlap", (name) => {
    const sim = new Sim(name, 333, {}, mulberry32(7));
    for (let i = 0; i < 6; i++) {
      run(sim, 10);
      const lanes = new Map<number, number[]>();
      for (const c of sim.cars) lanes.set(c.lane, [...(lanes.get(c.lane) ?? []), c.x]);
      for (const [lane, xs] of lanes) {
        if (sim.loop) continue; // the ring wraps, so sorted neighbours straddle x = 0
        xs.sort((a, b) => b - a);
        for (let j = 1; j < xs.length; j++)
          expect((xs[j - 1] as number) - (xs[j] as number), `lane ${lane}`).toBeGreaterThanOrEqual(
            CAR,
          );
      }
    }
  });

  it("keeps the loop's car count at flow × length", () => {
    const sim = new Sim("phantom", 333, {}, mulberry32(3));
    const n = Math.round((sim.flow * sim.L) / 1000) * sim.lanes;
    expect(sim.cars).toHaveLength(n);
    run(sim, 30);
    expect(sim.cars).toHaveLength(n);
    sim.flow = 117;
    sim.setCount();
    expect(sim.cars).toHaveLength(Math.round((117 * sim.L) / 1000) * sim.lanes);
  });

  it("never lets speed go negative", () => {
    const sim = new Sim("crash", 333, {}, mulberry32(5));
    run(sim, 60);
    for (const c of sim.cars) expect(c.v).toBeGreaterThanOrEqual(0);
  });
});

describe("scenario rules", () => {
  it("runs the signal green 42 % of each cycle, 68 % with the fix", () => {
    const share = (fix: boolean) => {
      const sim = new Sim("light", 333, { fix }, mulberry32(1));
      let green = 0;
      for (let i = 0; i < 3600; i++) {
        sim.t = (i / 3600) * CYCLE;
        if (sim.green) green++;
      }
      return green / 3600;
    };
    expect(share(false)).toBeCloseTo(0.42, 2);
    expect(share(true)).toBeCloseTo(0.68, 2);
  });

  it("blocks the crash lane only after t0 and only without the fix", () => {
    const sim = new Sim("crash", 333, {}, mulberry32(1));
    expect(sim.dead(2)).toBe(false);
    sim.t = 36;
    expect(sim.dead(2)).toBe(true);
    sim.fix = true;
    expect(sim.dead(2)).toBe(false);
  });

  it("makes a poked car brake hard", () => {
    const sim = new Sim("ramp", 333, {}, mulberry32(2));
    run(sim, 20);
    const c = sim.cars.find((c) => c.v > 10 && c.lane === 0);
    if (!c) throw new Error("no fast car to poke");
    sim.poke(c);
    sim.step(0.07);
    expect(c.acc).toBeLessThanOrEqual(-5);
  });

  it("thins traffic by detouring in the closure fix", () => {
    const stats = (fix: boolean) => {
      const sim = new Sim("closure", 333, { fix }, mulberry32(9));
      run(sim, 150);
      return sim.stats();
    };
    expect(stats(true).slow).toBeLessThan(stats(false).slow);
  });
});
