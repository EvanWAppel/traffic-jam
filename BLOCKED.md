# BLOCKED — what I need from Evan

- [ ] 🔴 **Merge PRs #1–#7 in order, carefully (T-L02).** They're stacked, and this repo does **not** auto-delete merged branches. GitHub retargets the next PR to `main` only when its base branch is deleted. Skip that and #2–#7 merge into each other instead of `main`, and the deploy fails.
  1. Merge #1 with **"Create a merge commit"** (not squash) and click **Delete branch**. Then tell me and wait: I add the required `check` CI status on `main` before #2 merges.
  2. For each of #2…#7: confirm the PR header reads **base: main**, merge with a merge commit, then click **Delete branch**.
  3. Or, before starting, turn on Settings → General → "Automatically delete head branches" (or tell me to run `gh api -X PATCH repos/EvanWAppel/traffic-jam -f delete_branch_on_merge=true`). Steps 1–2 then reduce to: merge commit, check base is `main`.
- [ ] 🔴 **Connect Workers Builds and attach the domain (T-L02, by Sat 2026-12-26).** Do this after #7 is on `main`, because `wrangler.jsonc` has to be there.
  1. Cloudflare dashboard → Workers & Pages → Create → Import a repository → `EvanWAppel/traffic-jam`.
  2. Worker name `traffic-jam` (must match `wrangler.jsonc`). Build command `pnpm build`; deploy command `npx wrangler deploy`; production branch `main`; root `/`.
  3. Under advanced settings, **uncheck "Builds for non-production branches"**. If the import screen doesn't show it, turn it off after the first deploy: Workers & Pages → `traffic-jam` → Settings → Build → Branch control → uncheck **Enable Preview Builds**. Preview URLs are off by design (D-012), and federal-budget's preview builds failed on every PR.
  4. Once the first deploy is green: Worker → Settings → Domains & Routes → Add → Custom domain → `traffic-jam.evanappel.me`. No DNS record exists yet, so there's no conflict.
  5. Tell me, and I'll curl-verify the live domain (T-L04).

  No secrets involved. Same flow as federal-budget.
- [ ] 🟡 **Confirm drafted ledger entries D-010 and D-011** in `DECISIONS.md` (#5, #6). D-010: `#toString`-style hashes fall back to the default scene instead of crashing. D-011: analytics come from zone injection, with no snippet. Reply "confirmed" or pick other behavior. The code already does what they describe.
- [ ] 🟡 **Pick a `deploy.host` value for Cloudflare in `_system`.** `_system/src/syskit/registry.py` allows only `railway | vercel | render | self | none`, so this repo uses `"self"` with a comment, as federal-budget does. reactor-sim (`cloudflare`) and fill-lake-mead (`cloudflare-workers`) fail the registry check today. To fix the fleet: add one Cloudflare value to that enum and to `docs/project-toml.md`, or tell me to keep `self`.
