# DECISIONS — the Ledger

The durable *why*. One entry per decision with a **real trade-off** — what was chosen, what was rejected, and why. Append-only; newest at the bottom. The agent drafts the entry; the human confirms it.

## D-001 · 2026-12-24 · Rebuild in TypeScript, not ship the artifact as-is *(confirmed by Evan 2026-12-24)*
**Chose:** a faithful rewrite to Vite + vanilla strict TypeScript, with pnpm, Vitest, Biome, tsc and prek.
**Rejected:** shipping the single-file artifact with light hardening; a framework (the page is canvas and plain DOM).
**Why:** Evan asked for TypeScript, and a sim in pure modules can be unit-tested. This overrides the portfolio's uv/pytest/ruff/ty defaults for this project only.

## D-002 · 2026-12-24 · Golden master: seeded sim recordings plus page traces *(confirmed by Evan 2026-12-24)*
**Chose:** keep the artifact as `legacy/index.html`. Drive its `Sim` with a seeded generator and record every car's state, then record the page's text, curve and canvas calls under jsdom. The TS build must match both exactly.
**Rejected:** unit tests against hand-computed expectations only.
**Why:** a stochastic sim has no hand-computable answer, but `Sim` already takes an injectable `rnd`, so a seed makes it reproducible. Cost: the port has to keep the original order of floating-point operations, and jsdom needs a canvas stub.

## D-003 · 2026-12-24 · Cloudflare Workers static assets via Workers Builds *(confirmed by Evan 2026-12-24; domain placement and previews amended by D-012)*
**Chose:** a Worker serving `dist/` as static assets, Git-connected, with the custom domain in `wrangler.jsonc`. Same pattern as reactor-sim and fill-lake-mead.
**Rejected:** Cloudflare Pages (Cloudflare now routes new Git imports to Workers); Vercel (DNS is already on Cloudflare).
**Why:** no stored token, PR previews, one vendor. Trade-off: merging to `main` *is* deploying, so the merge is the approval gate, and CI must be a required check (D-007).

## D-004 · 2026-12-24 · v1 departures from the artifact *(confirmed by Evan 2026-12-24)*
**Chose:** drop `window.claude.hot` and the `claude:search` meta; self-host Overpass; add OG/Twitter meta, `og:image`, favicon and a meta description; add Cloudflare Web Analytics.
**Rejected:** a byte-faithful port.
**Why:** the hooks served only the artifact runtime. Self-hosting removes the only third-party request, so the CSP can stay self-only apart from the beacon.

## D-005 · 2026-12-24 · Bugs the port finds: fix, log, exclude from the oracle *(confirmed by Evan 2026-12-24)*
**Chose:** each fix gets a DECISIONS entry Evan confirms and its own unit test, and is excluded from the goldens. No other changes to behavior, copy or design.
**Rejected:** bug-for-bug faithfulness with fixes deferred.
**Why:** a crash or a visible glitch is not a behavior worth preserving. Same rule as federal-budget D-008.

## D-006 · 2026-12-24 · Strict CSP, no `'unsafe-inline'` *(confirmed by Evan 2026-12-24)*
**Chose:** move the map key's inline `style=` swatches into CSS classes; CSP allows self plus the analytics beacon.
**Rejected:** allowing inline styles to keep the markup closer to legacy.
**Why:** the swatches are the only inline style attributes. CSSOM writes (`canvas.style.height`) and SVG presentation attributes are allowed under CSP, so nothing else changes.

## D-007 · 2026-12-24 · Linear groups, CI as a required check *(confirmed by Evan 2026-12-24)*
**Chose:** one branch and PR per task group, a fresh-context review before each merge, and GitHub Actions (lint, typecheck, test, build) required on `main`.
**Rejected:** fanning out the UI group to worktree subagents.
**Why:** the sim → renderer → controls chain is mostly sequential and shares `src/ui/`, so parallel worktrees would mostly add merge work.

## D-008 · 2026-12-24 · Sim fixes live behind `legacyCompat` *(confirmed by Evan 2026-12-24)*
**Chose:** the TS `Sim` takes `{ legacyCompat: boolean }`. Golden runs pass `true` and keep each logged bug; the page passes `false`. Each fix is a DECISIONS entry, a branch on the flag, and a unit test of the fixed behavior. This refines D-005 for the sim.
**Rejected:** a patched copy of legacy as a second oracle (two oracles to keep in sync); dropping scenarios a fix touches (loses coverage).
**Why:** review of PR #1 found that any sim fix shifts every later step, so one fix would turn a scenario's exact-match golden red for good. The flag keeps full coverage. Cost: legacy branches stay in production code, one per fix.

## D-009 · 2026-12-24 · Exact lockstep, quantized golden files *(confirmed by Evan 2026-12-24)*
**Chose:** the proof of faithfulness is the lockstep run: TS against legacy on the same machine, compared exactly after every sim step and every canvas call. The committed golden files hash numbers rounded to 9 significant digits. They serve as the alarm for harness changes and pass on any platform.
**Rejected:** exact goldens recorded only on CI (no re-recording on a Mac); dropping committed sim goldens (loses the alarm).
**Why:** review of PR #3 found CI red on 25 of 26 sim goldens. The chunk hashes localized it to one car's `acc` at step 5 of `ramp-on`, 1 ulp apart (`0.1362348330220434` on macOS arm64 against `0.13623483302204328` on ubuntu x64, same Node 26.15.0). The likely cause is V8's `**`; multiply, divide and `sqrt` are exactly rounded. Exact hashes can't be portable. Trade-off: a drift that crosses a rounding boundary could still flip one golden; the lockstep stays exact either way.

## D-010 · 2026-12-24 · Hash routing accepts only real scene names *(drafted — awaiting Evan's confirmation)*
**Chose:** `isScene` checks `Object.hasOwn(TEXT, k)`, so `#toString`, `#constructor` or `#__proto__` fall back to the default scene like any unknown hash.
**Rejected:** copying legacy, whose `TEXT[h] ? h : ''` accepts inherited keys, then calls `new Sim("toString")` and throws during boot, leaving a blank page.
**Why:** review of PR #5 found it. Only a hand-typed URL reaches it, and a crash is no behavior worth keeping (D-005). It is outside every golden scenario, so the oracle is unaffected; a unit test pins the fix.

## D-011 · 2026-12-25 · Web Analytics by zone injection, no snippet *(drafted — awaiting Evan's confirmation)*
**Chose:** no beacon snippet in the page. On Workers, the zone's automatic Web Analytics injects the beacon on the proxied custom domain, and it reports to same-origin `/cdn-cgi/rum`. The CSP allows `static.cloudflareinsights.com` for the script and only `'self'` for connect. This refines D-004.
**Rejected:** a manual snippet with a site token, which would need `connect-src https://cloudflareinsights.com` and an Evan-only token step.
**Why:** it is already proven live on federal-budget (its D-010), and review of PR #6 checked the injected tag there: an external module script with its config in `data-cf-beacon`, no inline code. Trade-off: analytics exist only on the proxied custom domain and depend on a zone setting. A `no-transform` cache header would silently switch them off, and the dist test forbids it.

## D-012 · 2026-12-25 · One public address, domain attached in the dashboard *(confirmed by Evan 2026-12-24)*
**Chose:** `workers_dev: false` and `preview_urls: false`, so `traffic-jam.evanappel.me` is the only public address. Evan attaches the custom domain in the Worker's dashboard rather than through `routes` in `wrangler.jsonc`.
**Rejected:** keeping workers.dev and per-PR preview URLs, which would allow an eyeball check before the deploy merge; declaring the domain in config, which makes production deploys depend on the Workers Builds token having zone DNS rights.
**Why:** matches federal-budget (its D-011; reactor-sim stays open by its own decision), and analytics (D-011) see all traffic. Cost: PRs get no preview link, so Evan's visual check (T-L03) happens on the live domain right after the deploy merge. Required CI and the goldens stay the merge gate. This replaces the `previews: {}` plan in the PRD.
