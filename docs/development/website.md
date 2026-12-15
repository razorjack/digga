# The website

Astro builds digga.razorjack.net as a single static page. The site has a separate
package and lockfile in `website/` because the app’s `package.json` overrides Vite with Vite+.

```sh
cd website
npm ci
npm run dev        # http://localhost:4321
npm run check      # Astro's type check and Prettier
npm run build      # check screenshot freshness and build into website/dist
npm run preview    # serves the build
```

From the repository root, `npx vp check` formats and lints the site’s `.ts` files, and
`tests/website-depth.test.ts` tests the counts. Neither needs the site’s own install, so
`website/tsconfig.json` inlines Astro’s strictest preset and the root skips `astro.config.ts`.

## What it shares with the app

- **Colors.** Both import [tokens.css](../../src/client/tokens.css). The page follows the system’s color scheme.
- **Drawings.** The site imports the [light and dark PNGs](../assets/).
- **Counts.** “Explore styles by year” reads `src/server/style-census.json`.
  [Refresh the census](census.md) to update the counts, chart and date on the next build.
  The page loads counts for additional styles from `/styles.json` as the visitor
  scrolls toward the chart.
- **Screenshots.** The [capture tool](screenshots.md#website) saves both color schemes
  in `website/src/assets/screenshots/`. On a phone the page shows each scene’s close-up.
  Click any screenshot to open the full window in the same color scheme.

The **Light** and **Dark** controls below the first screenshot change only that picture.

After a change to shortcuts, setup or disk space, check the copy in `website/src/components/`.
The installer names and supported platforms are in `website/src/components/Download.astro`.
Update [site links](../../website/src/data/site.ts) if a user guide moves or a linked heading changes.
The download buttons always open the latest GitHub release. Publishing a new
version alone requires no site rebuild.

## Publishing

[The website workflow](../../.github/workflows/website.yml) builds the page and puts it on GitHub
Pages. It runs only from GitHub Actions, **Website → Run workflow**.

For a new deployment, configure Pages and DNS first.

1. In the repository's **Settings → Pages**, set the source to **GitHub Actions** and the custom
   domain to `digga.razorjack.net`.
2. At the DNS provider, add a `CNAME` record for `digga` that points to `razorjack.github.io`.
3. Turn on **Enforce HTTPS** when GitHub has the certificate.

Publish a release before the site. Until one exists, the download buttons open an empty releases
page.
