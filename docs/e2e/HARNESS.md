# Playwright harness

## Runner and configuration

[The web configuration](../../tests/e2e/playwright.config.ts) runs specs fully
parallel, with a 30-second default timeout. CI uses two workers because each
test has its own server and browser context. CI allows one diagnostic retry
and fails flaky tests. Local runs default to zero retries.
[Electron](ELECTRON.md) replaces the project list and adds its own launch logic.

## The app host

[DiggaApp](../../tests/e2e/support/app.ts) exposes the current page, public API,
library, clock, fake player and given-state helpers. [The test fixture](../../tests/e2e/support/test.ts)
selects the host. A shared spec should use this interface.

- `open(hash?)` navigates the prepared blank page. Register listeners before it.
- `relaunch()` replaces the page and server, keeping the library unless a new
  one is specified. It does not reapply given state. Use `crash: true` only for
  crash recovery. Use the `newLibrary` fixture for restore tests.
- `openPage()` opens another tab on the same server. `restartServer()` keeps the
  page and restarts the server on the same port. Both require `@web`.
- `cli()` runs an isolated command. `paste()` dispatches a paste without touching
  the system clipboard. `expectExternalOpen()` captures a destination without
  visiting it. `expectDownload()` returns a completed download.
- `abortRequests()` simulates failures between the page and Digga.
  [Service faults](FIXTURES.md#fault-injection) affect calls made by the server.

## Launching processes

Use [spawnDigga](../../tests/e2e/support/spawn.ts) for all CLI launches,
including template builds. It uses the running Node executable, a working
directory with no `.env` and an allowlist of system and display variables.
The fake home includes Windows profile folders and Linux XDG paths.

Check absolute library, config, dump and command paths against the temporary
root **before** spawning. A command with a repository output by default, such
as `dump census`, needs an explicit temporary `--out`. Comparing the server’s
`library:` line with the requested path is a second check. Electron also checks
its [profile before launch and in the preload](ELECTRON.md#launch).

## Startup order

1. Start the fake services, prepare a [template copy](FIXTURES.md#libraries)
   and supply all three service URLs.
2. The [web host](../../tests/e2e/support/hosts/web.ts) starts `serve --port 0`
   with IPC and the Node guard. Read the serving URL from stdout and wait for
   `/api/health`. Use localhost for browser navigation.
3. Apply given state through the API. Install context routes, block service
   workers, inject fake YouTube, start problem logging and install the optional
   clock before navigation.
4. Return a blank page. The test calls `open()` when its own listeners are ready.
   [Electron startup](ELECTRON.md#startup-order) requires two additional holds.

## Secrets and the Discogs token

Use only fixture tokens such as `e2e-token-dj`. Set `diggaOptions.savedToken`
for a token saved through the app API, `environmentToken` for the process override,
or enter it through the UI when testing the form. Templates contain no token.
Never inherit a developer token or read a personal configuration.

## The network and filesystem guard

The [Node guard](../../tests/e2e/support/guard.ts) runs before the CLI and
in its workers. Only the fake service port is allowed. The Electron preload
installs the same guard for its main process and workers. A fake service URL
alone does not enforce isolation.

[Browser routes](../../tests/e2e/support/browser-guard.ts) allow the exact
app origin and the same port on 127.0.0.1. The harness fetches requests without
following redirects, closes WebSockets and restricts host resolution. Additional
routes must call `route.fallback()` for requests they don’t handle. Guard tests
use a second listener they own. Never probe a developer’s server.

## Disk space

The app reads actual free space. Assert the shape of the displayed value and
use an oversized fake catalogue to exercise insufficient space. Keep permission
tests inside the temporary library. Restore permissions in `finally`. SET-23
skips where POSIX permissions cannot reproduce the failure.

## Stopping processes

Use the shutdown message and wait for exit. SIGTERM can terminate a Windows
process without cleanup. Treat a shutdown timeout as a failure. Close handles
before replacing or deleting files. Preserve [failure artifacts](AUTHORING.md#failure-artifacts)
before teardown removes temporary state.
