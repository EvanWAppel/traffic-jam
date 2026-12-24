// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import { root } from "./helpers/paths";

describe("vite build", () => {
  it("emits index.html with the page title and a bundled module script", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "tj-build-"));
    await build({ root, logLevel: "silent", build: { outDir, emptyOutDir: true } });
    try {
      const doc = new JSDOM(readFileSync(join(outDir, "index.html"), "utf8")).window.document;
      expect(doc.title).toBe("How traffic jams start");
      const script = doc.querySelector('script[type="module"]');
      expect(script?.getAttribute("src")).toMatch(/^\/assets\/[^/]+\.js$/);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 30_000);
});
