// @vitest-environment node
import { describe, expect, it } from "vitest";
import { mulberry32 } from "../helpers/rng";
import { loadLegacySim } from "./legacySim";
import { encode, play } from "./simDriver";
import { simScenarios } from "./simScenarios";

const legacy = loadLegacySim();

describe("legacy sim matches its goldens", () => {
  it.each(simScenarios.map((s) => [s.id, s] as const))("%s", async (_id, sc) => {
    const trace = play(legacy.Sim, legacy.SCENES, sc, mulberry32(sc.seed));
    expect(trace.steps).toBeGreaterThan(0);
    await expect(`${encode(trace)}\n`).toMatchFileSnapshot(`../golden/sim/${sc.id}.json`);
  });
});
