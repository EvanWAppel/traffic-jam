// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SCENES } from "../src/sim/scenes";
import { Sim } from "../src/sim/sim";
import { mulberry32 } from "./helpers/rng";
import { loadLegacySim } from "./oracle/legacySim";
import { encode, play, projectSim, type SimCtor, type SimLike } from "./oracle/simDriver";
import { simScenarios } from "./oracle/simScenarios";

const legacy = loadLegacySim();
/** Golden runs keep every logged legacy bug (D-008). */
class CompatSim extends Sim {
  constructor(name: string, L: number, p: Record<string, unknown>, rnd: () => number) {
    super(name as keyof typeof SCENES, L, p, rnd, { legacyCompat: true });
  }
}
const TsSim = CompatSim as unknown as SimCtor;

describe("TS scene table", () => {
  it("is the legacy table, value for value", () => {
    expect(JSON.parse(JSON.stringify(SCENES))).toStrictEqual(
      JSON.parse(JSON.stringify(legacy.SCENES)),
    );
  });
});

describe("TS sim reproduces the legacy sim", () => {
  it.each(simScenarios.map((s) => [s.id, s] as const))("%s", async (_id, sc) => {
    // Lockstep: run legacy first, keep its per-step states, then compare the TS run step by step.
    const want: string[] = [];
    play(legacy.Sim, legacy.SCENES, sc, mulberry32(sc.seed), (s: SimLike) => {
      want.push(encode(projectSim(s)));
    });
    let first: string | null = null;
    const trace = play(TsSim, SCENES as never, sc, mulberry32(sc.seed), (s, step) => {
      if (first !== null) return;
      const got = encode(projectSim(s));
      if (got !== want[step - 1]) first = describeDiff(step, want[step - 1] ?? "", got);
    });
    expect(first).toBeNull();
    expect(trace.steps).toBe(want.length);
    // Read, never write: only the legacy golden test may record goldens.
    const golden = readFileSync(resolve(import.meta.dirname, `golden/sim/${sc.id}.json`), "utf8");
    expect(`${encode(trace)}\n`).toBe(golden);
  });
});

/** Name the first differing field, so a divergence points at the line of the port to fix. */
function describeDiff(step: number, want: string, got: string): string {
  const a = JSON.parse(want);
  const b = JSON.parse(got);
  for (const k of Object.keys(a)) {
    if (k === "cars") continue;
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k]))
      return `step ${step}: ${k} ${JSON.stringify(a[k])} vs ${JSON.stringify(b[k])}`;
  }
  if (a.cars.length !== b.cars.length)
    return `step ${step}: ${a.cars.length} cars vs ${b.cars.length}`;
  const fields = [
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
  ];
  for (let i = 0; i < a.cars.length; i++)
    for (let f = 0; f < fields.length; f++)
      if (a.cars[i][f] !== b.cars[i][f])
        return `step ${step}: car #${i} (id ${a.cars[i][0]}) ${fields[f]} ${a.cars[i][f]} vs ${b.cars[i][f]}`;
  return `step ${step}: differs`;
}
