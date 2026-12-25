// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { root } from "./helpers/paths";

const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("CI workflow", () => {
  it("pins pnpm exactly once, in packageManager, matching the lockfile", () => {
    // Workers Builds and pnpm/action-setup both read packageManager; a second pin lets them disagree.
    const pkg = JSON.parse(read("package.json"));
    const lock = read("pnpm-lock.yaml").match(/'@pnpm\/exe':\s+specifier: \S+\s+version: (\S+)/);
    expect(pkg.packageManager).toBe(`pnpm@${lock?.[1]}`);
    expect(pkg.devEngines).toBeUndefined();
    expect(read(".github/workflows/ci.yml")).not.toMatch(/^\s+version:/m);
  });

  it("pins Node once, the same in .node-version and engines", () => {
    // Goldens compare floats exactly, so CI and Workers Builds must run the V8 that recorded them.
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.engines.node).toBe(read(".node-version").trim());
  });

  it("runs on the pinned Node, so goldens are never recorded on another V8", () => {
    expect(process.versions.node).toBe(read(".node-version").trim());
  });

  it("lets setup-node read only .node-version", () => {
    // A node-version: key would override node-version-file and slip past the pin.
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toMatch(/node-version-file: \.node-version/);
    expect(ci).not.toMatch(/node-version:/);
  });

  it("pins every action to a full commit SHA", () => {
    const uses = [...read(".github/workflows/ci.yml").matchAll(/uses: (\S+)/g)].map((m) => m[1]);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
  });
});
