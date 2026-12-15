# Electron test host

## Running

Use [the desktop scripts](README.md#running) or the
[unpackaged configuration](../../tests/e2e/playwright.electron.config.ts)
after building. On Windows use two workers for smoke tests. ELEC-19 focuses
the window and sends native keyboard events. On Linux the host uses XWayland
in Wayland sessions because covered windows can stop rendering. Headless runs
need Xvfb. See [packaging](../development/desktop.md#packaging) for release tests.

## Launch

[The host](../../tests/e2e/support/hosts/electron.ts) uses the same
[isolated environment](HARNESS.md#launching-processes) as the CLI. Keep
the library, working directory, downloads and `--user-data-dir` inside the test
root. **Create the profile before launching** because the preload can read it
before Chromium creates it on Windows. The host checks paths before launch.
[The preload](../../tests/e2e/support/electron-preload.cjs) checks real paths
again and exits with code 78 on a mismatch. GUARD-03 exercises this refusal.

Use the mock keychain and basic password store switches. Expect plaintext when
encryption is unavailable. These tests do not establish that a real macOS
Keychain prompt works. Keep real credentials out of the suite.

## Startup order

1. Load the main-process preload with `-r` or use the [packaged hold](#the-packaged-app).
   The preload installs the network guard for the main process and workers.
   It holds `app.whenReady()` and the first `BrowserWindow.loadURL()` separately.
2. Before a window exists, install the browser context guard, fake YouTube,
   optional clock, problem collection and tracing. Installing routes when a
   window is already waiting for navigation can hang.
3. Call `start()` to let the app create the server and window. Wait for
   `heldUrl` to learn the origin. Allow it in the guard, verify the library
   path in `digga.log`, then apply given state and any `beforeRelease` hook.
4. Release navigation to `about:blank` and obtain the first window. The host
   sets the viewport and reduced motion. The test can install listeners before
   `open()` navigates to the app, just as on the web host.

Keep these interception points aligned with [main](../../electron/main.ts)
and [window creation](../../electron/window.ts). ELEC-13 checks the ordering.

## The packaged app

[The packaged configuration](../../tests/e2e/playwright.packaged.config.ts)
requires `release/inspectable/`. A packaged executable ignores `-r`. The host
sets `DIGGA_E2E_HOLD=1` in the process environment. Main sets the Chromium data
path and waits before normal startup. It uses a promise because top-level
`await` would prevent Chromium from starting the inspection endpoint.

The host loads the same preload through the inspector and releases the initial
hold. The two startup holds above still apply. Chromium can have created files
in the temporary profile by this point. Static imports have already run, so
keep them free of network and library access.

## Native controls

- Use `expectExternalOpen()` to inspect the recorded external URL and
  `expectDownload()` to await the completed file in the test’s downloads folder.
- Use `expectMessageBox()` and `answerOpenDialog()` for native dialogs. Use the
  Playwright dialog event for page confirmations.
- The preload records window progress, title bar updates and power-save
  requests. Notification support is stubbed so tests never prompt the desktop.
  Inspect the app log for notification intent. Use `setFocused()` for focus
  dependent behavior.
- The shared suite excludes `@web` tests. The desktop app has one window and
  its server lives in the main process. It cannot open a second tab or restart
  only the server. [The axe helper](../../tests/e2e/support/axe.ts) uses legacy
  mode because Electron cannot create axe’s auxiliary browser tab.

## Quitting

Relaunch replaces the whole app and preserves the profile. It does not repeat
given state. The host collects each launch’s log and stderr. It gives the
server 15 seconds to stop. After a clean stop, it allows another 10 seconds
for Electron to exit before terminating a lingering process and reporting it.
Distinguish a missing server stop from a slow Electron exit.

ELEC-14 requests quit while navigation and an import are held. Cancellation
must interrupt the import without waiting for the fake to answer. Release
the fake in cleanup and check the exit, shutdown log and absence of a startup
error dialog.

## Product integration requirements

Keep inspector support confined to the inspectable build. The distributed
executable runs through [the isolated health check](../../scripts/electron-health-check.ts).
Keep the app, workers and CLI on the same SQLite prebuild. Never launch either
package manually to diagnose a test.
