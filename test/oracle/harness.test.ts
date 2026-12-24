// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legacyPath } from "../helpers/paths";
import { Page } from "./page";
import { pageScenarios } from "./pageScenarios";
import { playPage } from "./playPage";

const html = readFileSync(legacyPath, "utf8");
const scenario = (id: string) => {
  const sc = pageScenarios.find((s) => s.id === id);
  if (!sc) throw new Error(`no scenario ${id}`);
  return sc;
};

describe("page harness", () => {
  it("fails the run on an uncaught script error", async () => {
    const bad = "<!DOCTYPE html><html><body><script>throw new Error('boom')</script></body></html>";
    await expect(
      playPage(bad, { id: "bad", options: { width: 800, seed: 1 }, steps: [] }),
    ).rejects.toThrow(/boom/);
  });

  it("is deterministic for a seed, and the seed matters", async () => {
    const sc = scenario("boot-phantom");
    const a = await playPage(html, sc);
    const b = await playPage(html, sc);
    const c = await playPage(html, { ...sc, options: { ...sc.options, seed: 999 } });
    expect(b).toStrictEqual(a);
    expect(c.records.at(-1)?.canvases).not.toStrictEqual(a.records.at(-1)?.canvases);
  });

  it("hits a car when the road is tapped", async () => {
    const page = new Page({ html, width: 1200, seed: 27, hash: "#phantom" });
    try {
      await page.act({ frames: 10 });
      page.record("before");
      await page.act({ tap: [600, 86] });
      page.record("tap");
      const texts = (page.lastLogs.road ?? []).filter((c) => c[0] === "fillText").map((c) => c[1]);
      expect(texts).toContain("Braking");
    } finally {
      page.close();
    }
  });

  it("passes reduced motion, theme and layout through to the page", async () => {
    const still = await playPage(html, scenario("reduced-motion"));
    expect(still.records[0]?.text.play).toBe("Play");
    const phone = await playPage(html, scenario("phone-closure"));
    expect(phone.records[0]?.sizes.road).toStrictEqual([750, 336, "168px"]);
  });
});
