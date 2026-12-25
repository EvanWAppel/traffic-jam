// Renders public/og.png (1200×630) from a hand-written SVG. Run: node scripts/og.ts
import { writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

// Cars bunch up from left to right: grey and free, then orange, then a red jam.
const cars = Array.from({ length: 16 }, (_, i) => {
  const t = i / 15;
  const x = 60 + 1080 * (1 - (1 - t) ** 1.8);
  const color = t < 0.45 ? "#98a4a8" : t < 0.7 ? "#ff8c3c" : "#ff3b25";
  return `<rect x="${x.toFixed(1)}" y="${i % 2 ? 489 : 529}" width="46" height="26" rx="7" fill="${color}"/>`;
}).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ffcb05"/>
  <text x="72" y="190" font-family="Helvetica Neue, Arial, sans-serif" font-weight="900" font-size="104" fill="#16181a">How traffic</text>
  <text x="72" y="300" font-family="Helvetica Neue, Arial, sans-serif" font-weight="900" font-size="104" fill="#16181a">jams start</text>
  <text x="76" y="374" font-family="Helvetica Neue, Arial, sans-serif" font-weight="600" font-size="34" fill="#16181a">Six scenarios on one simulated road. Tap a car to make it brake.</text>
  <rect y="460" width="1200" height="110" fill="#25282a"/>
  <rect y="458" width="1200" height="3" fill="#f3f4f2"/><rect y="569" width="1200" height="3" fill="#f3f4f2"/>
  ${Array.from({ length: 30 }, (_, i) => `<rect x="${i * 42}" y="514" width="18" height="3" fill="#f3f4f2"/>`).join("")}
  ${cars}
</svg>`;
const png = new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng();
writeFileSync(new URL("../public/og.png", import.meta.url), png);
console.debug(`og.png: ${png.length} bytes`);
