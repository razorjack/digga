# Refresh the style census

Setup uses a census to suggest related styles, draw the year chart and estimate
library size before loading a catalogue. The website uses the same
[shipped file](../../src/server/style-census.json). Its `dumpDate` identifies the
source month.

[The tally](../../src/server/dump/census.ts) counts every release in the file
before library filters apply. A complete load replaces the library’s
`style_census` row. Dry runs and loads stopped at a limit leave it alone.
`GET /api/styles` prefers this row and falls back to the shipped file.

[The format](../../src/shared/style-census.ts) stores yearly totals and vinyl
counts starting at each style’s `firstYear`, plus separate undated counts,
the most frequent genre and the eight most common co-occurring styles.
Each release counts once per distinct style. Adding two styles’ totals can
double-count a release, so setup estimates overlap.

## Update the shipped file

Use a complete releases dump. A download needs over 10 GB of free space.
Use a [temporary library](README.md#temporary-library) and stop its server.
If you have the file already, skip the download.

```sh
npm run digga -- dump download
npm run digga -- dump census "/path/to/discogs_YYYYMMDD_releases.xml.gz"
git diff --stat -- src/server/style-census.json
npm run verify
```

Replace the example path with the downloaded file. The census command writes
directly to the repository by default. Use `--out FILE` for a trial run.
Check the logged total, date, style count and a few representative styles.
The formatter excludes this file to keep each style on one line.

The next [website build](website.md) will include the new chart and date.
Publishing is a separate manual action.
