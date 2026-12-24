// @vitest-environment node
import { describe, expect, it } from "vitest";
import { tsPageHtml } from "./helpers/tsPage";
import { playPage } from "./oracle/playPage";

describe("hash routing (D-010)", () => {
  it.each(["#toString", "#constructor", "#__proto__"])(
    "boots the default scene for %s",
    async (hash) => {
      const t = await playPage(await tsPageHtml(), {
        id: hash,
        options: { width: 1200, seed: 1, hash },
        steps: [],
      });
      expect(t.records[0]?.pressed.tabs?.[0]).toBe("Phantom jam:true");
    },
  );
});
