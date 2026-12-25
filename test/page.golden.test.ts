// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { legacyPath } from "./helpers/paths";
import { tsPageHtml } from "./helpers/tsPage";
import type { Page } from "./oracle/page";
import { pageScenarios } from "./oracle/pageScenarios";
import { playPage } from "./oracle/playPage";

const legacy = readFileSync(legacyPath, "utf8");
/** Exact, with -0, NaN and ±Infinity kept distinct: the lockstep compares raw floats (D-009). */
const exact = (v: unknown) =>
  JSON.stringify(v, (_k, x) =>
    typeof x === "number" && (Object.is(x, -0) || !Number.isFinite(x))
      ? `#${Object.is(x, -0) ? "-0" : x}`
      : x,
  );

describe("TS page reproduces the legacy page", () => {
  it.each(pageScenarios.map((s) => [s.id, s] as const))("%s", async (_id, sc) => {
    const html = await tsPageHtml();
    // Lockstep: keep legacy's full canvas logs per record so a mismatch names the first call.
    const want: Page["lastLogs"][] = [];
    await playPage(legacy, sc, (p) => want.push(p.lastLogs));
    let i = 0;
    let first: string | null = null;
    const trace = await playPage(html, sc, (p, rec) => {
      const w = want[i++] ?? {};
      for (const name of new Set([...Object.keys(w), ...Object.keys(p.lastLogs)])) {
        if (first) break;
        const a = w[name] ?? [];
        const b = p.lastLogs[name] ?? [];
        const n = Math.max(a.length, b.length);
        for (let j = 0; j < n && !first; j++)
          if (exact(a[j]) !== exact(b[j]))
            first = `${rec.label} ${name}[${j}]: ${exact(a[j])} vs ${exact(b[j])}`;
      }
    });
    expect(first).toBeNull();
    expect(i).toBe(want.length);
    // Read, never write: only the legacy golden test may record goldens.
    const golden = readFileSync(resolve(import.meta.dirname, `golden/page/${sc.id}.json`), "utf8");
    expect(`${JSON.stringify(trace, null, 1)}\n`).toBe(golden);
  });
});
