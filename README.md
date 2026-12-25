# traffic-jam

How traffic jams start: six scenarios (phantom jam, on-ramp, closed lane, crash, rubbernecking,
red light) on a simulated road, with a scrolling space-time trail, sliders and a fix to switch
on for each. Live at <https://traffic-jam.evanappel.me> once deployed.

A TypeScript port of a claude.ai artifact, which lives frozen at `legacy/index.html`. The port is
proven faithful against that file. Think of tracing paper: the original stays underneath, and
every line drawn on top is checked against it.

## Develop

```sh
pnpm install
pnpm dev        # Vite dev server
pnpm check      # lint, typecheck, tests, build: what CI runs
```

## Layout

| Path | What |
|---|---|
| `src/sim/` | The Intelligent Driver Model `Sim`, ported in its original order of float operations |
| `src/ui/app.ts` | Road, trail, curve and controls; canvas calls in their original order |
| `src/content.ts`, `src/styles.css`, `index.html` | Copy, CSS and markup, extracted verbatim from legacy |
| `test/oracle/` | The harnesses: legacy `Sim` in `node:vm`, and both pages in jsdom with recording stubs |
| `test/golden/` | Recordings of legacy, quantized so they pass on any platform (D-009) |
| `public/` | `_headers` (strict CSP), favicon, `og.png` (from `scripts/og.ts`) |

## How faithfulness is checked

- **Sim:** legacy and TS run in lockstep under a seeded PRNG over 28 scenarios. After every
  step the test compares every car's state exactly and names the first differing field.
- **Page:** both pages boot in one jsdom harness with layout, theme, timing and a recording canvas
  stubbed. All 26 scenarios compare every canvas call exactly.
- **Goldens:** only `test/oracle/legacy.*.golden.test.ts` records them (`vitest -u`). The port
  tests only read them.

Deploys: Cloudflare Workers static assets via Workers Builds on push to `main` (D-003, D-012).
