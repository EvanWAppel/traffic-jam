# BLOCKED — what I need from Evan

- [ ] 🔴 **Merge PR #1 (G0 Requirements).** Review the PRD, TASKS and DECISIONS D-001…D-008 at https://github.com/EvanWAppel/traffic-jam/pull/1 and merge it. Each later group lands as its own PR for you to merge (decided 2026-12-24).
- [ ] 🔴 **Connect the repo in Workers Builds (T-L02, needed by Sat 2026-12-26).** Cloudflare dashboard → Workers & Pages → Create → Import a repository → `EvanWAppel/traffic-jam`. Worker name `traffic-jam` (must match `wrangler.jsonc`), build command `pnpm build`, deploy command `npx wrangler deploy`, production branch `main`, root `/`. Same steps as reactor-sim. Do it after G6's `wrangler.jsonc` PR merges, or the first build fails for lack of config. No secrets involved.
