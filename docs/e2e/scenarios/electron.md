# Electron only

Read this when working on electron only coverage. Follow the [E2E rules](../../E2E_TESTING.md#rules-for-agents-writing-e2e-tests)
and [authoring guidance](../AUTHORING.md). [Scenario conventions and other families](README.md).

`tests/e2e/specs/electron.e2e.ts` implements every ELEC scenario but ELEC-03, tagged `@electron`,
through the [Electron host](../ELECTRON.md), on the unpackaged app and on the packaged app's
inspectable variant. ELEC-03 waits for a keychain runner; [PLAN](../PLAN.md#electron) says which.

## ELEC-01

Priority: **P0**.

The app starts its server on a free port bound to `127.0.0.1` and opens the window at `localhost`:
the URL the window asks for is `http://localhost:<port>`, the log says "listening on
http://127.0.0.1:<port>", the port is not the config's 3456, a connection to the port on another of
the machine's addresses is refused, and the app's page then opens on that origin

## ELEC-02

Priority: **P1**.

The library is the one the environment names, and userData, which holds the log, Chromium's files
(`Chromium`, decision 155) and `Crashpad`, the one `--user-data-dir` names; the log names the library.
The token file is the library's `secrets.env` (decision 152), which holds the saved token encrypted
and not its text; on Linux, where the host's basic password store leaves `safeStorage` without
encryption, it holds the token as text. The library holds Digga's files only. The preload's
refusal (GUARD-03) keeps userData itself in the test's folder. Windows checks the running app's
`USERPROFILE`, `APPDATA` and `LOCALAPPDATA` against the temporary home. On macOS and Linux,
`lsof` checks for files held open for writing under the real home outside the test's folder.
It cannot see a file written and closed earlier.

## ELEC-03

Priority: **P1**.

The token saved in Settings is stored with `safeStorage` (the file holds no plain token) and
survives a relaunch; runs only on an `executablePath` build launched without the mock-keychain
switches, on a runner with an unlocked keychain

## ELEC-04

Priority: **P1**.

`O` and `S` in Triage, `Y` and the release's discogs.com link in Twelves call `shell.openExternal`
with the release's page or the YouTube search, in that order, and the app logs "opening … in the
browser" for each; the app still has one window, on Twelves

## ELEC-05

Priority: **P1**.

An export link saves through `will-download`: the file is in the folder the preload set, holds the
export, its download ends `completed`, no dialog opened, and the app's own handler logs "download of
… completed: …"

## ELEC-06

Priority: **P2**.

The Library menu's items open the Settings tab that starts each job (decision 157): Update the
Catalogue… the Library tab, Import from Discogs… the Discogs tab and Back Up… the Backups tab, each
`aria-current`; a wantlist import started on the tab the menu opened ends done with its count, and
Back up now there says "Backup saved."; Settings… in the application menu on macOS, and in File
elsewhere, opens Settings

## ELEC-07

Priority: **P1**.

Quitting during the download asks first (stubbed `dialog.showMessageBox`): "Quit while Digga
downloads the catalogue?", where the download stopped at the fake's checkpoint and that Discogs does
not resume it, with Quit and Cancel. Cancel keeps the download running, and the setup goes on to
start the load. Quitting then, as the host's relaunch does, asks "Quit while Digga downloads and
loads the catalogue?", answered Quit: the server cancels both jobs and stops, the relaunched app
lists them cancelled, and the crate says "The catalogue stopped loading." with "Load again". With no
job running, quitting asks nothing

## ELEC-08

Priority: **P2**.

The progress reaches `BrowserWindow.setProgressBar`, and `powerSaveBlocker` runs only while a
download or load runs: before the download no blocker has started; with the download held at a
checkpoint the bar shows the part that has arrived and one `prevent-app-suspension` blocker runs;
with the window unfocused (`setFocused(false)`), once the download and the load have finished the
bar is cleared (-1), that blocker has stopped and the log has the notification "The catalogue is
in: N releases kept.", N as the load's job counts them. With the window focused, a download that
fails at the checkpoint fails the load reading it: the bar is cleared, the blocker stopped, and
nothing is announced. The preload answers `Notification.isSupported()` with false, so the app logs
the notification and creates none ([ELECTRON](../ELECTRON.md#the-harness-preload))

## ELEC-09

Priority: **P2**.

"Use a catalogue file I have" in step 1 loads a dump the user keeps outside the dumps folder: the
bulk dump is written to a folder in the test's folder. With no answer the preload cancels the
open dialog, and step 1 stays as it was, with Download enabled. Answered with the file, the setup
moves on to step 2; back on step 1 it names the file and no longer offers the button. With the
file moved away, a reload stays on step 1, which says "Digga can't find …, the file you chose.
Connect its disk, or choose another file." with Continue disabled and "Choose another file"
enabled; with the file back, "Check again" clears it. Continue, Skip, a style and Fill the crate
load it: the open dialogs recorded are "Use a catalogue file you have" for
one file filtered to `xml.gz`, cancelled and then answered; the settings hold the file in
`setup.dumpFile`; the fake dumps service sent no transfer, and the only job is the finished load.
The crate says Digga read the catalogue from the file and leaves it where it is, with no "Delete
it"; the file is still there, and the dumps folder has no dump

## ELEC-10

Priority: **P2**.

`nativeTheme.themeSource` follows the saved scheme before the first paint: with Light or Dark saved,
it is that scheme while the window's first navigation is held, and once the host's emulated scheme
is cleared the page's `prefers-color-scheme` matches it. The other scheme, chosen in Settings >
Appearance, reaches `nativeTheme.themeSource` at once, and where the window draws its buttons over
the toolbar (Windows, Linux under KDE Plasma or GNOME) it gives them that scheme's colours.

## ELEC-11

Priority: **P1**.

The window's user agent does not name Electron (YouTube embeds reject it): it ends in Chrome's
tokens, names neither Electron nor Digga, and is the one the page's requests send

## ELEC-12

Retired: the browser history import and its Full Disk Access dialog were removed (decision 171 in
`docs/DECISIONS.md`).

## ELEC-13

Priority: **P1**.

Before the held navigation is released, the window has not loaded the app (no page, an empty URL)
and the fakes logged no request, while the server answers `/api/health`; the main process and a
worker it starts cannot connect to a loopback port other than the fakes'; after release the page
loads with the routes and fake YouTube in place: the player is the fake, and a page request to the
other port is refused (declared) and never reaches it

## ELEC-14

Priority: **P1**.

A quit during the start shows no startup error, and the app exits (the regression of `61a280c`,
which the health check found): with a wantlist import held at the fake, the app is asked to quit
while its window's first navigation is held. Navigation is released to the app's page, which
fails with `ERR_FAILED` as the server stops. Shutdown cancels the import through its abort
signal; the fake's response stays held until after exit. The server logs that it cancelled the
job and "stopped", the app exits with 0, and no message box was shown. The fake is released in
`finally`, without making shutdown depend on its response.

## ELEC-15

Priority: **P2**.

A disk short of space offers another dumps folder, which the app keeps. Without
`DIGGA_DUMPS_DIR` (`diggaOptions.dumpsDirFromApp`) and with a listing larger than any disk, step 1
names `dumps` in the library's data folder and says "Free some space, or choose a folder on
another disk.", without `DIGGA_DUMPS_DIR`. "Choose a folder…" with no answer cancels the folder
dialog and the folder stays; answered with a folder in the test's folder, the message names it,
Download stays disabled, the dialogs recorded are "Choose a folder for the catalogue" for a folder
that may be created, and `dumps-folder.json` in the library holds it. With the listing at the
dump's own size, a relaunch logs the chosen folder as its dumps folder and step 1 names it. With
the folder then moved away, as a disk is ejected, Download reads the setup again and starts
nothing:
step 1 says "Digga can't find …, the folder you chose for the catalogue. Connect its disk, or
choose another folder.", Download is disabled, "Choose a folder…" is offered, no job ran and the
folder was not created. With the folder back, "Check again" clears it, and Download fetches the
dump into it; the default folder stays without a dump. SETUP-05 checks that
the app offers no folder while `DIGGA_DUMPS_DIR` names one.

## ELEC-16

Priority: **P2**.

A quit that stopped the download before any load began is step 1's news. With the download held
at the fake's checkpoint on step 2, a relaunch answers the quit question with Quit; the relaunched
app lists the download cancelled, and `#/setup` opens step 1, which says "The download stopped at
… KB of … KB when Digga quit. Discogs downloads can't be resumed, so the next download starts
from the beginning." Download starts a new download. Cancelling that one
(`POST /api/jobs/:id/cancel`, as Settings' Cancel does) and reloading opens step 1 with Download
and without the quit's message

## ELEC-17

Priority: **P2**.

On Windows, macOS (decision 173) and Linux under KDE Plasma or GNOME (decision 196, from the
`XDG_CURRENT_DESKTOP` the host passes on) the toolbar is the title bar: the Window Controls Overlay
is visible, the toolbar starts at the window's top edge and is as tall as the overlay's area, its
first page link starts after any buttons on its left, and its Settings link ends before any on its
right. Elsewhere the system's title bar stays and the overlay is not visible. A window moved and
resized to 1200 x 760 is saved in `userData/window-state.json` at its actual bounds, including
fractional scaling on Windows. The minimum size is 1080 x 680, capped to the work area on Windows. The host sizes each
window it launches, so `tests/electron-window.test.ts` checks how the saved bounds are restored

## ELEC-18

Priority: **P2**.

The View menu's Twelves and Triage items show those pages (`aria-current` on the toolbar's link),
and Keys opens the Keys dialog and closes it again. Reload and the developer tools are in the View
menu of an unpackaged run only. On Windows and Linux the menu bar is hidden, with auto-hide off
so Alt cannot bring it back. macOS keeps its system menu.

## ELEC-19

Priority: **P0**, Windows only.

Type `2` in the Discogs Username field and undo with Ctrl+Z. Ctrl+2 from the focused field
opens Twelves. Ctrl+/ opens Keys, which blocks Ctrl+3 until Ctrl+/ closes it again. Ctrl+3,
Ctrl+1 and Ctrl+, then show Shop, Triage and Settings. Use Electron's `sendInputEvent` on the
focused window so the hidden menu gets each chord.
