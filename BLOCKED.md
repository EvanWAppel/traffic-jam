# BLOCKED — what I need from Evan

- [ ] 🔴 **Merge PRs #1–#7 in order (T-L02).** They're stacked: merge #1 into `main` first. GitHub then retargets #2 to `main`; merge it, then #3, and so on. Each one has had a fresh-context review, with fixes folded in; see each PR's commits. Before #2 merges I'll add the `check` CI requirement to `main` (it can't go on earlier, because docs-only #1 has no CI). Merging #7 doesn't deploy anything until the next step.
- [ ] 🔴 **Connect Workers Builds and attach the domain (T-L02, by Sat 2026-12-26).** Do this after #7 merges, because `wrangler.jsonc` must be on `main`.
  1. Cloudflare dashboard → Workers & Pages → Create → Import a repository → `EvanWAppel/traffic-jam`.
  2. Worker name `traffic-jam` (must match `wrangler.jsonc`). Build command `pnpm build`; deploy command `npx wrangler deploy`; production branch `main`; root `/`. Turn off non-production branch builds: preview URLs are off by design (D-012), and federal-budget's preview builds failed.
  3. Once the first deploy is green: Worker → Settings → Domains & Routes → Add → Custom domain → `traffic-jam.evanappel.me`.
  4. Tell me, and I'll curl-verify the live domain (T-L04).

  No secrets involved. Same flow as federal-budget.
- [ ] 🟡 **Confirm drafted ledger entries D-010 and D-011** in `DECISIONS.md` (#5 and #6). D-010: `#toString`-style hashes fall back to the default scene instead of crashing. D-011: analytics come from zone injection, with no snippet. Reply "confirmed" or pick other behavior. The code already does what they describe.
