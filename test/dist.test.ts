// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { root } from "./helpers/paths";

/** What `pnpm build` ships, built once into a temp dir. */
let out = "";
let doc: Document;
const files = (dir = out): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
const text = (ext: RegExp) =>
  files()
    .filter((f) => ext.test(f))
    .map((f) => [f, readFileSync(f, "utf8")] as const);

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), "tj-dist-"));
  const env = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    await build({
      root,
      mode: "production",
      logLevel: "silent",
      build: { outDir: out, emptyOutDir: true },
    });
  } finally {
    process.env.NODE_ENV = env;
  }
  doc = new JSDOM(readFileSync(join(out, "index.html"), "utf8")).window.document;
}, 30_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe("CSP guard: the build needs nothing a strict CSP blocks (T-P05)", () => {
  it("has no inline scripts or style blocks", () => {
    for (const s of doc.querySelectorAll("script"))
      expect(s.getAttribute("src"), s.outerHTML).toBeTruthy();
    expect(doc.querySelectorAll("style")).toHaveLength(0);
  });

  it("has no style= or on*= attributes", () => {
    for (const el of doc.querySelectorAll("*"))
      for (const a of el.getAttributeNames()) {
        expect(a, el.outerHTML.slice(0, 80)).not.toBe("style");
        expect(a, el.outerHTML.slice(0, 80)).not.toMatch(/^on/);
      }
  });

  it("builds no inline styles or handlers at runtime either", () => {
    // The page writes markup with innerHTML (curve SVG, buttons); a CSP would block these there.
    for (const [f, t] of text(/\.js$/)) {
      expect(t, f).not.toMatch(/style=/);
      expect(t, f).not.toMatch(/\son[a-z]+=/);
      expect(t, f).not.toMatch(/setAttribute\(\s*["']style/);
    }
  });

  it("inlines no data: URLs and loads nothing third-party", () => {
    for (const [f, t] of text(/\.(html|css|js)$/)) {
      expect(t, f).not.toMatch(/data:/);
      expect(t, f).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    }
  });
});

describe("launch polish", () => {
  it("self-hosts Overpass in the four weights the page uses (T-P01)", () => {
    const fonts = files().filter((f) => f.endsWith(".woff2"));
    for (const w of [400, 600, 700, 900])
      expect(
        fonts.some((f) => f.includes(`latin-${w}-normal`)),
        `weight ${w}`,
      ).toBe(true);
    const css = text(/\.css$/)
      .map(([, t]) => t)
      .join("");
    expect(css).toMatch(/font-family:\s*['"]?Overpass/);
    // The page's own rule uses it, not just the @font-face declarations.
    expect(css).toMatch(/body\{[^}]*font:[^;}]*Overpass,"Highway Gothic"/);
  });

  it("carries a description, social meta and a favicon (T-P02)", () => {
    const meta = (k: string) =>
      doc.querySelector(`meta[name="${k}"], meta[property="${k}"]`)?.getAttribute("content");
    expect(meta("description")).toMatch(/traffic jam/i);
    expect(meta("og:title")).toBe("How traffic jams start");
    expect(meta("og:url")).toBe("https://traffic-jam.evanappel.me/");
    expect(meta("og:image")).toBe("https://traffic-jam.evanappel.me/og.png");
    expect(meta("twitter:card")).toBe("summary_large_image");
    expect(doc.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe("/favicon.svg");
    expect(existsSync(join(out, "favicon.svg"))).toBe(true);
  });

  it("ships a 1200×630 og.png", () => {
    const png = readFileSync(join(out, "og.png"));
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toStrictEqual([1200, 630]);
  });

  it("ships strict security headers (T-P03)", () => {
    const headers = readFileSync(join(out, "_headers"), "utf8");
    // Parse into rules: a header only counts if it sits indented under the /* path line.
    const rules = new Map<string, string[]>();
    let path = "";
    for (const line of headers.split("\n")) {
      if (!line.trim() || line.startsWith("#")) continue;
      if (/^\s/.test(line)) rules.get(path)?.push(line.trim());
      else {
        path = line.trim();
        rules.set(path, []);
      }
    }
    const all = rules.get("/*") ?? [];
    const csp = all.find((h) => h.startsWith("Content-Security-Policy: "))?.slice(25) ?? "";
    expect(csp).not.toMatch(/unsafe-/);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'self' https://static.cloudflareinsights.com;");
    // The zone-injected beacon reports to same-origin /cdn-cgi/rum.
    expect(csp).toContain("connect-src 'self';");
    for (const d of [
      "style-src 'self'",
      "font-src 'self'",
      "img-src 'self'",
      "frame-ancestors 'none'",
    ])
      expect(csp).toContain(d);
    expect([...rules.values()].flat().join("\n")).not.toMatch(/no-transform/);
    expect(rules.get("/assets/*")).toStrictEqual([
      "Cache-Control: public, max-age=31536000, immutable",
    ]);
    for (const h of [
      "Strict-Transport-Security: max-age=31536000; includeSubDomains",
      "Cross-Origin-Opener-Policy: same-origin",
      "X-Content-Type-Options: nosniff",
      "Referrer-Policy: strict-origin-when-cross-origin",
    ])
      expect(all).toContain(h);
  });
});
