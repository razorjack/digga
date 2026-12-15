# Screenshots

One harness takes the pictures in the README and on the [website](#website). Without `--target`,
`vp run screenshots` retakes the six pictures in `docs/assets/screenshots/` that the README
shows: `triage`, `shop`, `twelves`, `settings`, `setup-sound` and `setup-crate`. It runs the
Electron app on throwaway libraries built from fixture data, drives the real UI with Playwright
and captures the window as macOS draws it. A full run takes about two minutes.

```sh
vp run screenshots                                  # all six, into docs/assets/screenshots/
vp run screenshots --only shop,twelves              # some of them
vp run screenshots --out /tmp/shots --keep          # elsewhere, and keep the run's temp folder
vp run screenshots --target website                 # the website's ten scenes, light and dark
vp run screenshots:check                            # which website pictures may be out of date
```

The pictures are written only after every scene asked for has been captured, so a failed run
leaves the existing files unchanged. A scene failure prints the app's output. With `--keep`, the
command also saves the failed page as `failure.png` when possible and keeps the libraries,
fixture dump and app data in the temp folder.

## Requirements

- **macOS.** `screencapture` draws the window with its frame and shadow. The terminal that runs
  the command needs Screen Recording permission (System Settings › Privacy & Security). Without
  it, the run stops with "screencapture wrote nothing".
- **A display with room for a 1670 × 1044 point window**, or 1400 × 875 for the website, which
  fits a 14-inch MacBook Pro's own display. macOS keeps a window inside its
  display, and the run stops if the window comes out smaller.
- **Network access to YouTube.** Triage and Shop play real videos, muted. Discogs, its oEmbed
  endpoint and data.discogs.com are the fake services in `tools/dev/fake-services.ts`. The E2E
  preload refuses the main process's connections to anything else, so nothing is written to
  Discogs.
- **No typing while it runs.** The app stays hidden except for about a second at each capture,
  when it comes to the front so its traffic lights show in colour. Unexpected keyboard input interrupts
  the capture. Run it again without typing.
- Nothing from Homebrew. Chromium in the app encodes the WebP files.

The run never touches the real library, `digga.config.json`, a saved token or `dist/`. It copies
`electron/`, `src/`, `build/` and `package.json` into a temp folder, builds the client into that
copy, and points every library variable at the temp folder. Tests can keep using `dist/`
during a run.

## What a run does

1. **Fixture dump** (`catalogue.ts`). The real records from `records.ts` and about 43,000
   generated releases make one releases dump. The generated releases are Drum n Bass on vinyl,
   year by year as the shipped style census counts them, with the years shuffled across ids as
   Discogs numbers releases. The dump has checkpoints where the setup's download stops.
2. **Fake services** with the account `digga_demo` (collection, wantlist and Maybe list) and
   the seller `nightbus_vinyl` (a GBP inventory).
3. **Digging library** (`libraries.ts`). The CLI loads the dump, imports the collection,
   wantlist and seller, and restores a decisions backup of 1,342 earlier rejections. The config
   digs 1998–2002 on vinyl in the dark theme. Before the window opens, this week's verdicts, a
   note, a listened tune and the market figures are written through the app's API
   (`giveDecisions` in `digging-scenes.ts`).
4. **Digging scenes** (`digging-scenes.ts`). Triage digs the label Moving Shadow, keeps E-Z
   Rollers as a maybe with `M` and plays Industry. Shop picks the seller, rejects one copy and
   shortlists three for £56, then plays Voodoo Doll. Twelves switches to the light theme.
   Settings types two hidden labels and leaves them unsaved.
5. **Setup scenes** (`setup-scenes.ts`) on an empty library in the light theme. The fake
   data.discogs.com lists the dump and holds the download. The setup connects by username,
   picks the sound and is captured with the download stopped at the `sound` checkpoint. The
   crate step switches to the dark theme and is captured at the `crate` checkpoint, with the
   last real record as "Just pulled".
6. **Capture** (`app.ts`). The window comes to the front and `screencapture` takes it. The page
   then scales the picture to points and centres the window on a 1800 × 1174 canvas at
   (65, 44), the README's frame, and encodes it as WebP at quality 0.92.

Each step waits for something the app shows or answers: roles and names on the page, the API
responses a key press causes, the player's status and position, the fake services' transfer.
There are three fixed pauses. The setup pauses for the pages' polling to show a stopped
download and for the server's once-a-second progress report. The capture pauses for the window
to come to the front.

## Website

`--target website` writes `website/src/assets/screenshots/` ([WEBSITE.md](WEBSITE.md)) in about
three minutes. `--only`, `--out` and `--keep` work as above. The scenes are `triage`,
`label-picker`, `seller-triage`, `seller-shop`, `twelves`, `twelves-tracks`, `setup-catalogue`,
`setup-discogs`, `setup-sound` and `setup-crate` (`website-scenes.ts`).

- **Two runs.** Each color scheme gets its own libraries and its own run of the app, started in
  that scheme.
- **Three files a scene and scheme** (`website-picture.ts`): the window at 2560 pixels wide, the
  same at 1280 (`-small`), and a close-up for phones at 960 (`-detail`). The scene names the part
  of the page for the close-up. The pictures have no shadow, because the page draws one.
- **Records.** `website-catalogue.json` adds 108 real records to the README's: Moving Shadow's
  catalogue and the releases for Twelves and the seller. Edit a record there, and what the
  account holds or the seller asks in `website-catalogue.ts`.
- **Review sheet.** A full run draws all the pictures into `test-results/website-screenshots.png`
  and the link preview `social.png` from `social.html`. Look at the sheet before committing:
  the harness checks that the app reached each state, not what YouTube showed.

`screenshots.json` beside the pictures keeps a hash of the client sources that draw each scene
(`manifest.ts`). `vp run screenshots:check`, which the site's build also runs, warns when those
sources have changed since the capture and fails when a picture is missing. A change that does not
show in the pictures also warns; the next capture clears it. A new scene needs its
sources in `manifest.ts`, a function in `website-scenes.ts` and its name in
`website/src/data/shots.ts`.

## Fixture data

`records.ts` holds the records on screen: titles, artists, labels, catalogue numbers, years,
formats, tracklists and durations as Discogs lists them, and YouTube videos, mostly the labels'
official uploads. Their release ids are local, and their market figures, the seller's prices and
conditions, the accounts and the generated catalogue are examples. The README says so under the
first picture. Keep it true when changing a record.

Verdicts and imports are dated relative to the start of the run, so the dates in Twelves follow
the day the pictures are taken. If you skip Triage with `--only`, the fixture adds its Maybe verdict so that
the counts and Twelves rows match a full run. When a count shown in a picture changes, update the README's alt text.

The fake services take the screenshots' catalogue through their `catalogue` option. The E2E
catalogue and its dumps are unchanged by it ([FIXTURES.md](e2e/FIXTURES.md)).

## Limitations

- macOS only: the capture relies on `screencapture -l`, which draws the window with its frame
  and shadow.
- The pictures depend on YouTube. If a video becomes unavailable, its scene fails after waiting
  45 seconds for the player. Replace the video in `records.ts`.
- What YouTube shows over a video is part of the picture: Thunder opens on a credits card with a
  "[Music]" caption.

YouTube's embedded player behaved this way in December 2026, and the scenes are built around it:

- A video loaded to start minutes in (`loadVideoById` or `cueVideoById` with `startSeconds`
  around 120) failed at once with error 5, while 10 seconds worked. The library therefore sets
  `player.startAtFraction` to 0, and the pictures show each track's first seconds. The app's
  default of starting halfway may hit the same error.
- An embed stopped with error 5 about 45 seconds after it began streaming, so each scene
  captures within seconds of playback starting. Seeking forward with `→` also stalled playback.
- In Electron, the key presses before a record count as the user's gesture, so the record plays
  without waiting for Space.

Reloading the page before the window's first load has finished aborts the start and quits the
app, so `launchApp` waits for that load. Reloading Triage once a session has started asks to
resume the session, so the digging library starts in the dark theme and switches only after
Triage and Shop are captured.
