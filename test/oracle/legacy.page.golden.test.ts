// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legacyPath } from "../helpers/paths";
import { pageScenarios } from "./pageScenarios";
import { playPage } from "./playPage";

const html = readFileSync(legacyPath, "utf8");

describe("legacy page matches its goldens", () => {
  it.each(pageScenarios.map((s) => [s.id, s] as const))(
    "%s",
    async (_id, sc) => {
      const trace = await playPage(html, sc);
      await expect(`${JSON.stringify(trace, null, 1)}\n`).toMatchFileSnapshot(
        `../golden/page/${sc.id}.json`,
      );
    },
    60_000,
  );
});
