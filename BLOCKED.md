# BLOCKED — what I need from Evan

- [ ] 🟡 **Look at the live page by eye (T-L03).** Open https://traffic-jam.evanappel.me on a phone and on a desktop. Try a few tabs, tap a car, toggle dark mode. Tell me anything that looks off.
- [ ] 🟡 **Confirm drafted ledger entries D-010 and D-011** in `DECISIONS.md`. D-010: `#toString`-style hashes fall back to the default scene instead of crashing. D-011: analytics come from zone injection, with no snippet (verified live 2026-12-26). Reply "confirmed" or pick other behavior.
- [ ] 🟡 **Pick a `deploy.host` value for Cloudflare in `_system`.** `_system/src/syskit/registry.py` allows only `railway | vercel | render | self | none`, so this repo uses `"self"`, as federal-budget does. reactor-sim (`cloudflare`) and fill-lake-mead (`cloudflare-workers`) fail the registry check. Either add one Cloudflare value to that enum and to `docs/project-toml.md`, or tell me to keep `self`.
