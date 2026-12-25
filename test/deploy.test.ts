// @vitest-environment node
// The Worker serves exactly what Vite builds (D-003), on the custom domain only (D-012).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { type ParseError, parse } from "jsonc-parser";
import { describe, expect, it } from "vitest";
import { root } from "./helpers/paths";

const jsonc = (path: string) => {
  const errors: ParseError[] = [];
  const out = parse(readFileSync(resolve(root, path), "utf8"), errors);
  if (errors.length) throw new Error(`${path}: invalid JSONC at offset ${errors[0]?.offset}`);
  return out;
};

describe("Worker config", () => {
  const cfg = jsonc("wrangler.jsonc");

  it("targets the traffic-jam Worker", () => {
    expect(cfg.name).toBe("traffic-jam");
  });

  it("serves Vite's output directory as static assets, with no Worker script", () => {
    // No script means public/_headers applies to every response.
    expect(cfg.assets?.directory).toBe("./dist");
    expect(cfg.main).toBeUndefined();
    expect(cfg.assets?.run_worker_first).toBeUndefined();
  });

  it("uses a compatibility date no later than the bundled workerd", () => {
    // workerd is wrangler's dependency, not hoisted, so resolve it from wrangler's location.
    const req = createRequire(resolve(root, "package.json"));
    const fromWrangler = createRequire(req.resolve("wrangler/package.json"));
    const v = JSON.parse(
      readFileSync(fromWrangler.resolve("workerd/package.json"), "utf8"),
    ).version;
    const m = v.match(/^1\.(\d{4})(\d{2})(\d{2})\./);
    expect(m).not.toBeNull();
    expect(cfg.compatibility_date <= `${m[1]}-${m[2]}-${m[3]}`).toBe(true);
  });

  it("answers only on the custom domain, attached in the dashboard (D-012)", () => {
    expect(cfg.workers_dev).toBe(false);
    expect(cfg.preview_urls).toBe(false);
    expect(cfg.routes).toBeUndefined();
  });
});
