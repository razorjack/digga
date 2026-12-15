# Capture screenshots

Run from the root on **macOS**. Give the terminal Screen Recording permission
in System Settings → Privacy & Security. Leave room for a 1670 × 1044 point
window for the README, or 1400 × 875 for the website. **Don’t type during
capture.** The app briefly takes focus to draw the window controls in color.

```sh
npm run screenshots
npm run screenshots -- --only shop,twelves --out /tmp/shots --keep
npm run screenshots -- --target website
npm run screenshots:check
```

[The capture tool](../../tools/screenshots/capture.ts) builds a temporary copy
of the app with disposable libraries and a separate Electron profile. It leaves
the normal library and `dist/` alone. Discogs, catalogue downloads and YouTube
oEmbed use fake services. Unlike the E2E suite, playback uses **real, muted
YouTube videos** and needs network access.

## README

The default run writes [six WebP images](../assets/screenshots/) after all
requested scenes succeed. [Records](../../tools/screenshots/records.ts) supplies
real release details and video links. The accounts, listings, market data and
generated catalogue are examples. Keep that distinction in the README and
update alt text when visible counts change.

- [Catalogue](../../tools/screenshots/catalogue.ts) and [libraries](../../tools/screenshots/libraries.ts)
  build the fixture dump and import the example accounts.
- [Digging scenes](../../tools/screenshots/digging-scenes.ts) prepare Triage,
  Shop, Twelves and Settings. A partial capture supplies the missing Triage
  decision when needed to keep the shelf counts consistent.
- [Setup scenes](../../tools/screenshots/setup-scenes.ts) start with an empty
  library and hold the download at named checkpoints for the style and crate views.
- [Window capture](../../tools/screenshots/app.ts) uses `screencapture` for
  the native frame and shadow. Chromium scales and encodes the result.

## Website

The [website run](../../tools/screenshots/website.ts) creates separate libraries
for light and dark mode. Each scene produces a full window, a smaller version
and a phone detail in [the site assets](../../website/src/assets/screenshots/).
A full run also produces the review sheet at `test-results/website-screenshots.png`
and a social preview. Inspect the sheet, especially the content of video frames.

Edit release details in [the website catalogue](../../tools/screenshots/website-catalogue.json)
and account and seller data in [the fixture builder](../../tools/screenshots/website-catalogue.ts).
For a new scene, update [scene actions](../../tools/screenshots/website-scenes.ts),
[the source manifest](../../tools/screenshots/manifest.ts) and [the site’s scene list](../../website/src/data/shots.ts).

`npm run screenshots:check` fails for missing pictures and warns if a source
hash differs from `screenshots.json`. A hash change can include comments or
formatting. Check the actual diff before deciding whether to recapture.

## Troubleshooting

- If `screencapture` writes nothing, check permission for the terminal. If the
  window comes out smaller than requested, use a larger display or change scaling.
- Use `--keep` to retain the temporary libraries, fixture file and, when available,
  `failure.png`. Read the app output printed on failure.
- If playback times out, check the video in the relevant fixture. Captures start
  near the beginning because some embeds fail on long initial seeks. The
  screenshot library’s start position differs from the app default.
