# TASKS — traffic-jam

`[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.

All groups run **linear** (D-007). There is one branch and one PR per group, and a fresh-context
review before each merge to `main`. Deadline: live by Sunday 2026-12-27.

## G0 · Requirements
- [x] T-R01 Interview; PRD, TASKS and DECISIONS drafted 2026-12-24
- [x] T-R02 Import the artifact as `legacy/index.html` (frozen oracle)
- [x] T-R03 Switch `CLAUDE.md`/`AGENTS.md` toolchain rules from Python to TypeScript
- [x] T-R04 Fold in the PR #1 review: harness boot contract, layout stubs, projection, `legacyCompat` (D-008), CSP guard, Node pin

## G1 · Scaffold
- [x] T-S01 pnpm + Vite + strict TS + Vitest (jsdom) + Biome; scripts `dev build test lint typecheck check`
- [x] T-S02 prek hooks: Biome, tsc, Vitest
- [~] T-S03 GitHub Actions CI (lint, typecheck, test, build); make it a required check on `main` (CI green on PR #2; the requirement goes on once #1 merges, since a docs-only PR has no CI to satisfy it)
- [x] T-S04 `project.toml` `[commands]` to pnpm; Python ignores out, Node ignores in
- [x] T-S05 Pin Node (`.node-version`, `engines`) and pnpm (`packageManager` only); Vite `assetsInlineLimit: 0`

## G2 · Oracle
- [x] T-O01 Sim harness: extract `<script id="sim">`, evaluate in `node:vm` with the export shim, seeded PRNG, page-style step chunking
- [x] T-O02 Snapshot projection (explicit field list, missing → `null`, `-0` encoded), JSON round-trip, per-step running hash
- [x] T-O03 Sim scenarios: 6 scenes × fix off/on; fix toggled mid-run; mid-run slider changes (flow incl. loop `setCount`, T, v0); pokes
- [x] T-O04 Page harness + boot contract shared by legacy and TS: classic scripts in jsdom's realm (TS bundled to an inlined IIFE, CSS inlined); all stubs in `beforeParse` (seeded `window.Math.random`, RAF, `performance.now`, layout sizes at ≥520 and <520, `getBoundingClientRect`, `ResizeObserver`, `matchMedia`, `colorScheme`, recording 2D context incl. offscreen canvas, property sets, `measureText`, `roundRect`); real URL
- [x] T-O05 Page scenarios: boot each hash; `hashchange` after boot; fix toggle; poke button and road tap; unit toggle and its `localStorage`; sliders; rate; pause; start over; resize restart (>12 % `roadLen`); narrow width; reduced motion; dark via `matchMedia` and via `data-theme`
- [x] T-O06 Record goldens; harness tests assert legacy matches its own goldens
- [x] T-O07 Fold in the PR #3 review: platform drift → quantized golden files, exact lockstep (D-009); chunk hashes + drift dump; script text out of `staticText`; a11y in the static check; frame timing, green light, ramp meter, params through restarts, edge controls; canvas width/height writes and the offscreen size logged; sorted canvas keys

## G3 · Sim (test-first, against goldens)
- [x] T-M01 `src/sim/constants.ts`, `scenes.ts` (the seeded PRNG lives in `test/helpers/rng.ts`; the page uses `Math.random`)
- [x] T-M02 `src/sim/sim.ts`: the `Sim` class, typed; operation, `rnd()` and iteration order preserved (ascending lane keys); `legacyCompat` option (D-008)
- [x] T-M03 Sim golden test: TS matches every recorded scenario exactly
- [x] T-M04 Unit tests: `gapAt`/`speedAt` inverse, no bumper overlap, loop car count, signal cycle

## G4 · UI (test-first, against goldens)
- [x] T-U01 `src/styles.css` ported verbatim plus swatch classes (D-006); `index.html` shell
- [x] T-U02 `src/content.ts` (TEXT) and `src/ui/color.ts` (units, color ramp)
- [x] T-U03 Scenery, road and trail renderers; geometry
- [x] T-U04 Flow curve SVG and stats sampling
- [x] T-U05 Controls, sliders, hash routing, resize, theme observers, frame loop, boot
- [x] T-U06 Page golden test: TS page reproduces text, curve and canvas traces

## G5 · Launch polish
- [x] T-P01 Self-host Overpass (`@fontsource/overpass`, weights 400/600/700/900)
- [x] T-P02 Meta description, OG/Twitter meta, favicon; `og:image` from a hand-written SVG via `@resvg/resvg-js`
- [x] T-P03 `public/_headers`: strict CSP (`default-src 'none'`; self + `static.cloudflareinsights.com` script; the zone-injected beacon reports to same-origin `/cdn-cgi/rum`, so `connect-src 'self'`), HSTS, nosniff, referrer, permissions, COOP; immutable `/assets/*` (header set proven live on federal-budget)
- [x] T-P04 Web Analytics: no token or snippet needed. On Workers the zone's automatic setup injects the beacon on the proxied custom domain (proven on federal-budget, its D-010); verified in T-L04
- [x] T-P05 CSP guard test over `dist/`: no inline script/style, no `style=`/`on*=`, no `data:` URLs

## G6 · Deploy
- [x] T-L01 `wrangler.jsonc`: assets `./dist`, no script, workers.dev and preview URLs off (D-012); wrangler pinned; `test/deploy.test.ts`; `wrangler dev` curl check of every header on `/`, `/assets/*`, `og.png` and the 404
- [x] T-L02 Evan merges #1–#7 in order, connects the repo in Workers Builds and attaches `traffic-jam.evanappel.me` in the dashboard (BLOCKED.md)
- [ ] T-L03 Evan checks the live domain by eye on a phone and a desktop
- [x] T-L04 curl smoke test of the live domain, done 2026-12-26: `/` 200 with the full `_headers` set; hashed JS `immutable`; CSS, woff2, og.png and favicon served from self with the right types; `/nope` 404 with the CSP; `/index.html` 307 → `/`; HTTP 301 → HTTPS; the only injected script is the Web Analytics beacon; `traffic-jam.appelew.workers.dev` 404. The first Workers Build failed because the build command was empty; fixed in the dashboard to `pnpm build`
- [ ] T-L05 Update `project.toml` (`origin_urls_closed`, `verified`) and README; refresh the domain atlas
- [ ] T-L06 Draft the evanappel.me card PR in enki; Evan merges
