// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { legacyPath, root } from "./helpers/paths";

const legacy = readFileSync(legacyPath, "utf8");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("port parity with legacy", () => {
  it("keeps every legacy CSS rule verbatim, then only adds the swatch classes", () => {
    const css = legacy.match(/<style>\n?([\s\S]*?)<\/style>/)?.[1] ?? "";
    const ours = read("src/styles.css");
    expect(css.length).toBeGreaterThan(1000);
    expect(ours.startsWith(css)).toBe(true);
    expect(ours.slice(css.length)).toMatch(
      /^\s*\/\*[\s\S]*?\*\/\s*(#key \.sw-[a-z]+\{background:#[0-9a-f]{6}\})+\s*$/,
    );
  });

  it("keeps the body markup, with swatch classes in place of inline styles (D-006)", () => {
    const strip = (html: string) => {
      const d = new JSDOM(html).window.document;
      for (const s of d.querySelectorAll("script")) s.remove();
      return d.body.innerHTML.trim();
    };
    const want = strip(legacy)
      .replace('<i style="background:#98a4a8"></i>', '<i class="sw-moving"></i>')
      .replace('<i style="background:#ff8c3c"></i>', '<i class="sw-slow"></i>')
      .replace('<i style="background:#ff3b25"></i>', '<i class="sw-stopped"></i>')
      .replace('<i style="background:#ffd400"></i>', '<i class="sw-follow"></i>');
    expect(strip(read("index.html"))).toBe(want);
    expect(read("index.html")).not.toMatch(/style=/);
  });
});
