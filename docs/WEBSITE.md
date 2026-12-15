# The website

`website/` holds digga.razorjack.net, one static page built with Astro. It is a package of its own
with its own lockfile, because the app's `package.json` overrides Vite with Vite+.

```sh
cd website
npm ci
npm run dev        # http://localhost:4321
npm run check      # Astro's type check and Prettier
npm run build      # into website/dist; warns when a screenshot may be out of date
npm run preview    # serves the build
```

Root commands cover the rest: `vp check` formats and lints the site's `.ts` files, and
`tests/website-depth.test.ts` tests the counts.

## What it shares with the app

- **Colors:** `src/client/tokens.css`, imported by both. The page follows the system's scheme.
- **Drawings:** the light and dark PNGs in `docs/assets/`.
- **Counts:** "Explore styles by year" reads `src/server/style-census.json`
  ([STYLE_CENSUS.md](STYLE_CENSUS.md)). Refreshing the census updates the number, the chart and
  the date under it on the next build. The page loads the other styles' counts from
  `/styles.json` once a visitor comes near the section.
- **Screenshots:** `website/src/assets/screenshots/`, taken by the harness in both color schemes
  ([SCREENSHOTS.md](SCREENSHOTS.md#website)). On a phone the page shows each scene’s close-up.
  Click any screenshot to open the full window in the same colour scheme.

Light and Dark under the first screenshot change that picture only.

After a change to shortcuts, setup or disk space, check the copy in `website/src/components/`.
The installer names and supported platforms are in `website/src/components/Download.astro`.
Links are in `website/src/data/site.ts`. The download buttons open the latest GitHub release,
so a new release needs no new build of the site.

## Publishing

[The website workflow](../.github/workflows/website.yml) builds the page and puts it on GitHub
Pages. It runs only from GitHub Actions, **Website → Run workflow**.

Once, before the first run:

1. In the repository's **Settings → Pages**, set the source to **GitHub Actions** and the custom
   domain to `digga.razorjack.net`.
2. At the DNS provider, add a `CNAME` record for `digga` that points to `razorjack.github.io`.
3. Turn on **Enforce HTTPS** when GitHub has the certificate.

Publish a release before the site. Until one exists, the download buttons open an empty releases
page.
