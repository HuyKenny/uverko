# uverko.cz

Static Astro site for [uverko.cz](https://uverko.cz) (loans and personal finance, Czech), deployed to Cloudflare Pages.
Migrated from WordPress in December 2026: every URL, title, description, canonical, robots tag and JSON-LD block
is kept 1:1 (enforced by `scripts/check-dist.mjs`), the design is new.

- `src/data/pages/*.json` — page content (WordPress-rendered HTML, cleaned), one file per URL
- `src/data/poskytovatele.json` — provider data (RPSN, amounts, verification dates): single source of truth
- `src/data/affiliate-links.json` — `/slug` → partner redirects (307), generated into `_redirects`
- `scripts/build-redirects.mjs` — `_redirects` + `_headers`; `scripts/check-dist.mjs` — URL/SEO parity guard

```sh
npm ci
npm run build      # redirects → astro build → pagefind → parity check
npm run preview    # serve dist/ with the real _headers
```

Quick fix deploy (CSS/JS/text): Actions → build-deploy → Run workflow with "Rychlá oprava".
