# TASKS — traffic-jam

`[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.

All groups run **linear** (D-007). There is one branch and one PR per group, and a fresh-context
review before each merge to `main`. Deadline: live by Sunday 2026-12-27.

## G0 · Requirements
- [x] T-R01 Interview; PRD, TASKS and DECISIONS drafted 2026-12-24
- [x] T-R02 Import the artifact as `legacy/index.html` (frozen oracle)
- [x] T-R03 Switch `CLAUDE.md`/`AGENTS.md` toolchain rules from Python to TypeScript

## G1 · Scaffold
- [ ] T-S01 pnpm + Vite + strict TS + Vitest (jsdom) + Biome; scripts `dev build test lint typecheck check`
- [ ] T-S02 prek hooks: Biome, tsc, Vitest
- [ ] T-S03 GitHub Actions CI (lint, typecheck, test, build); make it a required check on `main`
- [ ] T-S04 `project.toml` `[commands]` to pnpm; Python ignores out, Node ignores in

## G2 · Oracle
- [ ] T-O01 Sim harness: extract `<script id="sim">` from legacy, evaluate in `node:vm`, seeded PRNG
- [ ] T-O02 Sim scenarios: 6 scenes × fix off/on; mid-run slider changes (flow incl. loop `setCount`, T, v0); pokes; fix toggled mid-run; record cars + `stats()` at fixed steps
- [ ] T-O03 Page harness: jsdom loads legacy with seeded `Math.random`, manual RAF, fixed `performance.now`, recording 2D-context stub, `ResizeObserver` stub, `matchMedia` stub (light/dark, reduced motion)
- [ ] T-O04 Page scenarios: boot each hash, fix toggle, poke, unit toggle, sliders, rate, pause, start over, reduced motion, dark mode; record text, curve SVG and canvas traces
- [ ] T-O05 Record goldens; harness tests assert legacy matches its own goldens

## G3 · Sim (test-first, against goldens)
- [ ] T-M01 `src/sim/constants.ts`, `scenes.ts`, `rng.ts`
- [ ] T-M02 `src/sim/sim.ts`: the `Sim` class, typed, operation order preserved
- [ ] T-M03 Sim golden test: TS matches every recorded scenario exactly
- [ ] T-M04 Unit tests: `gapAt`/`speedAt` inverse, no bumper overlap, loop car count, signal cycle

## G4 · UI (test-first, against goldens)
- [ ] T-U01 `src/styles.css` ported verbatim plus swatch classes (D-006); `index.html` shell
- [ ] T-U02 `src/content.ts` (TEXT) and `src/ui/format.ts` (units)
- [ ] T-U03 Scenery, road and trail renderers; geometry
- [ ] T-U04 Flow curve SVG and stats sampling
- [ ] T-U05 Controls, sliders, hash routing, resize, theme observers, frame loop, boot
- [ ] T-U06 Page golden test: TS page reproduces text, curve and canvas traces

## G5 · Launch polish
- [ ] T-P01 Self-host Overpass (`@fontsource/overpass`, weights 400/600/700/900)
- [ ] T-P02 Meta description, OG/Twitter meta, `og:image`, favicon
- [ ] T-P03 `public/_headers`: strict CSP (self + `static.cloudflareinsights.com` script, `cloudflareinsights.com` connect), HSTS, nosniff, referrer, frame-ancestors
- [ ] T-P04 Web Analytics beacon with the site token (needs Evan, see BLOCKED.md once G5 starts)

## G6 · Deploy
- [ ] T-L01 `wrangler.jsonc`: assets `./dist`, custom-domain route, `previews: {}`; `wrangler dev` header check
- [ ] T-L02 Evan connects the repo in Workers Builds (build `pnpm build`, deploy `npx wrangler deploy`)
- [ ] T-L03 curl smoke test of the live domain; record `*.workers.dev` status
- [ ] T-L04 Update `project.toml` and README; refresh the domain atlas
- [ ] T-L05 Draft the evanappel.me card PR in enki; Evan merges
