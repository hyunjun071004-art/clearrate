# ClearRate

Free English-language freelance fee & rate calculator. Static site (HTML/CSS/JS), no build step.

## Where it is served

- **Canonical: https://clearrate.netlify.app** — Netlify, free plan (classic static site, zip deploy).
- https://hyunjun071004-art.github.io/clearrate/ — GitHub Pages mirror of the same files.

`canonical`, `og:url`, JSON-LD, `sitemap.xml` and `robots.txt` point at
`https://clearrate.netlify.app`. Paths in `404.html` are root-absolute (`/styles.css`,
`/guides/`) because the canonical domain serves the site from the root; the GitHub
Pages mirror under `/clearrate/` would need those prefixes put back for its error page.

## Redeploying

The build+deploy scripts live outside this repository in `work/clearrate-netlify/`
(`build.py` rewrites the host in every page, `deploy.py` zips and uploads,

```sh
sh work/clearrate-netlify/deploy.sh
```

It reads the Netlify token from the vault item `NETLIFY_DEPLOY_TOKEN` (expires
2027-03-11); mint a new one under User settings → Applications → Personal access
tokens and store it under the same name).

To point the site at a different root domain, replace `clearrate.netlify.app` with
the new host across `*.html`, `sitemap.xml`, `robots.txt` and `app.js`, then redeploy.

## Free-plan badge

Netlify's free tier injects a small "Powered by Netlify" badge into public pages
(`/.netlify/scripts/hud`). Turning it off is an upgrade-only setting; hiding it with
CSS would break Netlify's terms. Moving to Cloudflare Pages (also free, no badge)
would mean a `*.pages.dev` address instead.
