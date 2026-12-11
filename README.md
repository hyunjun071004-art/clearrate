# ClearRate

Free English-language freelance fee & rate calculator. Static site (HTML/CSS/JS), no build step.

## Where it is served

- **Canonical: https://clearrate.netlify.app** — Netlify (free plan), uploaded from this repository.
- https://hyunjun071004-art.github.io/clearrate/ — GitHub Pages mirror of the same files.

`canonical`, `og:url`, JSON-LD, `sitemap.xml` and `robots.txt` all point at
`https://clearrate.netlify.app`. Paths in `404.html` are root-absolute (`/styles.css`,
`/guides/`) because the canonical domain serves the site from the root; on the
GitHub Pages mirror under `/clearrate/` that error page would need its prefixes
put back.

To point the site at a different root domain, replace
`clearrate.netlify.app` with the new host across `*.html`, `sitemap.xml`,
`robots.txt` and `app.js`, then redeploy.
