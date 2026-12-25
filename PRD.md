# PRD — traffic-jam

**Status:** drafted from the Requirements interview, 2026-12-24. **Target:** live at
`https://traffic-jam.evanappel.me` by Sunday 2026-12-27.

## What it is

An animated explainer that asks: *why does traffic jam when nothing is in the way?* A reader
picks one of six scenarios (phantom jam, on-ramp, closed lane, crash, rubbernecking, red
light) and watches simulated cars on a road seen from above. Under the road, a scrolling
space-time diagram draws every car's trail for the last 90 seconds, so a jam shows up as a
red band rolling backward against the traffic. The reader can tap a car to make it brake,
move three sliders, and switch on the scenario's fix. A flow-density curve shows where the
road sits relative to its tipping point.

The page already exists as a claude.ai artifact ("How traffic jams start"), imported as
`legacy/index.html`: one 39 KB file with the simulation, rendering, copy and styling inline.
This project rebuilds it as a TypeScript codebase without changing what a reader sees.

## Goals

1. **Faithful port.** The rebuilt page matches the artifact's scenarios, copy, controls,
   sliders, numbers, flow curve, trails, dark mode, reduced motion, unit toggle, hash
   routing and mobile layout.
2. **Proof of faithfulness.** The legacy page is the oracle. Its `Sim` class already takes an
   injectable random source, so a harness drives it with a seeded generator and records every
   car's state, step by step. The TypeScript `Sim` must reproduce those recordings exactly.
   A second harness records the page's text and canvas drawing calls.
3. **Real unit tests.** Driver model, scenario rules and formatting live in pure TypeScript
   modules that can be tested without a browser.
4. **Shipped.** Served from Cloudflare Workers static assets at the subdomain, with HTTPS,
   strict security headers, social previews and cookieless analytics. A card on
   evanappel.me follows launch.

## Non-goals (v1)

- New scenarios, new copy, retuned drivers or a redesign. Bug fixes the port uncovers are
  allowed, and each one is logged in `DECISIONS.md` (D-005).
- Making the numbers more realistic. The footer's "How true to life is this?" note stands.
- Shareable state beyond the existing `#scenario` hash, accounts, or server-side code.

## Users

Curious general readers, mostly arriving from a shared link, on phones as often as desktops.
Everyone has sat in a jam that had no visible cause.

## Functional requirements

Carried over from the artifact unchanged:

| Area | Behavior |
|---|---|
| Scenarios | Six tabs; `#phantom`, `#ramp`, `#closure`, `#crash`, `#gawk`, `#light` select one; default phantom |
| Simulation | Intelligent Driver Model per car; lane changes, merges and let-ins; per-scenario rules (loop road, ramp meter, closed lane, crash at t0, rubbernecking zone, signal cycle) |
| Road | Canvas, top-down: scenery drawn once per scene/theme/size, cars colored by speed, brake lights, scenario props, "Braking" tags, night headlights |
| Trail | Canvas space-time diagram, one pixel row per time slice over 90 s, one tracked yellow car |
| Controls | Fix toggle, Make a car brake, Pause/Play, Start over, speed 1×/3×/8×, mph/km/h |
| Sliders | Traffic (scaled from the scene's base flow, or cars per lane on the loop), following gap, speed limit |
| Stats | Average speed, cars an hour leaving per lane, cars crawling or stopped; sampled every 0.3 s |
| Curve | SVG flow-density curve with tipping point and a trail of live dots |
| Copy | Watch, Why it jams, What helps for each scenario; tipping-point section; footer with sources |
| Persistence | Unit saved to `localStorage` under `jam-unit` |
| Accessibility | Reduced motion starts paused and pre-runs the window; focus rings; canvas `aria-label`s; 44 px targets |
| Layout | Breakpoints at 900 px and 520 px; light and dark via `light-dark()` and `data-theme` |

Changes from the artifact, all chosen in the interview:

- Drop the `window.claude.hot` hooks and the `claude:search` meta; boot directly (D-004).
- Self-host Overpass with `@fontsource` instead of Google Fonts (D-004).
- Add Open Graph and Twitter meta, an `og:image`, a favicon and a meta description (D-004).
- Cloudflare Web Analytics (D-004): on Workers the zone injects the beacon on the proxied custom
  domain, so the page carries no snippet; the CSP allows the beacon script and same-origin `/cdn-cgi/rum`.
- Move the map key's inline `style="background:…"` swatches into CSS classes, so the CSP
  needs no `'unsafe-inline'` (D-006). The SVG curve's presentation attributes and CSSOM
  writes such as `canvas.style.height` are allowed under a strict CSP and stay as they are.

## Technical approach

- **Stack:** Vite + vanilla TypeScript (strict), pnpm, Vitest (jsdom for DOM tests), Biome,
  `tsc --noEmit`, prek. No UI framework. Versions match federal-budget.
- **Layout:**
  - `legacy/index.html`: the artifact, frozen. It is the oracle and never edited.
  - `src/sim/`: constants, scene table, the `Sim` class and a seeded PRNG for tests. No DOM.
  - `src/content.ts`: the `TEXT` copy table, ported verbatim.
  - `src/ui/`: geometry, scenery, road and trail renderers, the curve, controls, boot.
  - `src/styles.css`: the artifact's CSS, ported verbatim apart from the swatch classes.
  - `test/golden/`: recordings taken from the legacy page.
- **Sim oracle.** The harness pulls the `<script id="sim">` block out of `legacy/index.html`,
  evaluates it in a `node:vm` context with `;({Sim, SCENES, A, B, GAP, CAR, CYCLE})` appended
  (top-level `const`/`class` are lexical, not context properties), and drives `Sim` with a
  seeded generator. Steps are chunked the way the page chunks them (`h = min(.07, s)`), so the
  float accumulation in `t` matches real use. Scenarios: each of the six scenes with the fix off
  and on, the fix toggled mid-run, slider changes mid-run (including the loop's car-count
  change), and pokes. Every step is checked; the stored golden keeps a snapshot every N steps
  plus a running hash of every step. A snapshot is an explicit projection, applied the same way
  to both sides: `id, lane, y, x, v, acc, len, k, hold, brake, steady, go, from` (missing keys
  normalized to `null`, `-0` kept distinct by encoding with `Object.is`), plus `t`, `stats()`
  and the counters. Records are JSON round-tripped before comparing, so cross-realm objects
  compare cleanly. The TS `Sim` must match exactly. That holds only if the port keeps the
  original order of floating-point operations, `rnd()` calls and iteration: `for…in` over
  integer-like lane keys runs in ascending order (0, 1, 2, 9), and the TS port must reproduce
  that, not insertion order.
- **Sim fixes vs. the oracle (D-008).** The TS `Sim` takes `{ legacyCompat: boolean }`. Golden
  runs set it `true`, which keeps every logged bug; the page sets it `false`. Each fix is a
  DECISIONS entry, a branch on `legacyCompat`, and a unit test of the fixed behavior.
- **Page oracle.** One jsdom harness boots both pages under the same stubs. Both run as
  classic scripts inside jsdom's own realm: the legacy page as it is, and the TS page bundled
  to a single IIFE and inlined in place of its module script, with its CSS inlined as well
  (federal-budget's boot contract). Every stub is installed in `beforeParse` on `dom.window`,
  before any script runs:
  - a seeded `window.Math.random`; manual `requestAnimationFrame`; fixed `performance.now`;
  - layout: `clientWidth`/`clientHeight` on `#road` and `#curve`, `innerWidth`, `innerHeight`,
    `devicePixelRatio`, and `getBoundingClientRect` for the tap-to-brake hit test. Two widths
    (≥ 520 and < 520), because `laneH`, `H` and `TH` branch on `W < 520` in script;
  - `ResizeObserver`, `MutationObserver` passthrough, and `matchMedia` (dark, reduced motion);
  - `getComputedStyle(root).colorScheme`, driven by `data-theme`, because jsdom doesn't compute it;
  - a recording 2D context on every canvas, including the offscreen one: method calls *and*
    property sets (`fillStyle`, `strokeStyle`, `globalAlpha`, `font`, `lineWidth`), a
    deterministic `measureText`, and `roundRect`;
  - a real `url` (`http://localhost/#<scene>`) so `localStorage` and the hash work.

  For each scenario and control sequence it records the visible text (watch, cause, cure,
  button labels and pressed states, slider outputs, stats), the SVG curve markup, and the canvas
  call traces for scenery, road and trail. The TS page must reproduce them.
- **Hosting:** a Cloudflare Worker that serves `dist/` as static assets, with no Worker script,
  connected to GitHub through Workers Builds. `main` deploys to production; PRs get preview URLs
  (`previews: {}`, as in fill-lake-mead D-009). `wrangler.jsonc` routes
  `traffic-jam.evanappel.me` as a custom domain. No API token is stored anywhere. `public/_headers`
  sets a strict CSP (`default-src 'none'`, self plus the analytics beacon), HSTS, nosniff, a
  referrer policy, COOP and `frame-ancestors 'none'`.
- **CSP guard.** A build-output test scans `dist/` for inline `<script>` or `<style>`, `style=`
  and `on*=` attributes, and `data:` URLs. Vite's `assetsInlineLimit` is `0`, so fonts and icons
  stay files that `'self'` allows.
- **Node:** pinned in `.node-version` and `engines`, so goldens recorded on one V8 run on the
  same V8 in CI and Workers Builds. `tsconfig` targets ES2022, so `**` is never downleveled.
- **og:image:** a hand-written SVG card rendered to PNG at build-prep time with `@resvg/resvg-js`.
- **CI:** a GitHub Actions workflow runs lint, typecheck, tests and build, and is a required
  status check on `main` (D-007).

## Data

No external data. The only figures are the driver-model constants and scene parameters already
in the artifact's code, plus the copy and source links. They are ported verbatim. The goldens
are the check.

## Definition of done

- [ ] Sim goldens green: the TS `Sim` reproduces every recorded scenario exactly.
- [ ] Page goldens green: text, curve and canvas traces match.
- [ ] Unit tests, Biome and `tsc` green; prek hooks installed; CI required on `main`.
- [ ] `https://traffic-jam.evanappel.me` serves the build over HTTPS (curl-verified: 200,
      title, security headers, font and assets served from self).
- [ ] Evan has looked at a PR preview URL on a phone and a desktop.
- [ ] `*.workers.dev` origin status recorded in `project.toml`.
- [ ] `project.toml`, README and the domain atlas updated; enki card PR opened.
