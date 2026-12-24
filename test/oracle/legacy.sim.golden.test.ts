// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { mulberry32 } from "../helpers/rng";
import { loadLegacySim } from "./legacySim";
import { CHUNK, encode, play, projectSim } from "./simDriver";
import { simScenarios } from "./simScenarios";

const legacy = loadLegacySim();

describe("legacy sim matches its goldens", () => {
  it.each(simScenarios.map((s) => [s.id, s] as const))("%s", async (_id, sc) => {
    const trace = play(legacy.Sim, legacy.SCENES, sc, mulberry32(sc.seed));
    expect(trace.steps).toBeGreaterThan(0);
    const file = resolve(import.meta.dirname, `../golden/sim/${sc.id}.json`);
    if (existsSync(file)) {
      // On a mismatch, print the states of the first differing chunk so a platform drift
      // can be diffed against a run on another machine.
      const want: string[] = JSON.parse(readFileSync(file, "utf8")).chunks ?? [];
      const at = trace.chunks.findIndex((c, i) => c !== want[i]);
      if (at >= 0 && want.length) {
        const states: string[] = [];
        play(legacy.Sim, legacy.SCENES, sc, mulberry32(sc.seed), (s, step) => {
          if (step > at * CHUNK && step <= (at + 1) * CHUNK)
            states.push(`${step} ${encode(projectSim(s))}`);
        });
        console.log(`DRIFT ${sc.id} chunk ${at}\n${states.join("\n")}`);
      }
    }
    await expect(`${encode(trace)}\n`).toMatchFileSnapshot(`../golden/sim/${sc.id}.json`);
  });
});
