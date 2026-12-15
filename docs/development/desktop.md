# Desktop app and releases

[Electron main](../../electron/main.ts) starts Digga’s [local server](architecture.md#starting-and-stopping)
on a free port and opens one window. The renderer uses the same HTTP API as
the web client. Electron dependencies stay in `electron/`.

## Window lifecycle

The [desktop adapter](../../electron/desktop.ts) receives job updates directly
from the server, including when the page is elsewhere. The desktop server
also exposes [native dialogs](../../src/server/routes/desktop.ts). Keep
[window navigation](../../electron/window.ts), external links, permissions
and download handling in the main process.

On close or quit during a catalogue job, ask before stopping the work. Cancel
must leave the same window and job running. Repeated quit requests share the
same confirmation and shutdown. Wait for the server to stop before exiting.

The default library shares Electron’s `userData` location. Chromium files go
under `Chromium/`. The log and saved window bounds are also in the profile.
Moving the database alone does not isolate a test. Use the [Electron host](../e2e/ELECTRON.md)
for tests and the packaged health check for the release executable.

### Title bar on Windows and Linux

[Title bar selection](../../electron/title-bar.ts) uses the 52 px app toolbar
on Windows, macOS and Linux under KDE or GNOME. Other Linux desktops keep
their native decoration. Preserve the Window Controls Overlay CSS insets,
draggable empty space and non-draggable controls. Match caption contrast to
the selected color scheme. macOS draws its own traffic lights.

Keep the [menu](../../electron/menu.ts) installed for native accelerators and
text editing. Hide the menu bar permanently on Windows and Linux. Alt auto-hide
can shift the page. Test shortcuts while a field has focus. Restore bounds
within the available work area and preserve unchanged dimensions across
fractional scale rounding. Repeated launches at 150% scaling can otherwise
grow a Windows frame by a pixel at a time.

After a window change, run the desktop smoke tests and targeted scenarios.

```sh
npm run e2e:electron:smoke
npx playwright test --config tests/e2e/playwright.electron.config.ts --grep "@ELEC-(10|17|18|19)\b"
```

### Icon on Windows and Linux

Run `node scripts/make-icon.ts` with Playwright Chromium installed. It draws
[the mole](../assets/digga-mole-dark.png) at multiple sizes into `build/icon.ico`
and `build/icons/`. Use `--windows` for the ICO alone. On macOS a full run also
writes `build/icon.icns` for the package and `build/icon.png` for development.

## Packaging

Run on the target system after `npm ci`. Never launch a packaged app directly
as a test or install it in a personal Windows profile.

```sh
npm run electron:package
npx playwright test --config tests/e2e/playwright.packaged.config.ts
```

`npm run e2e:packaged` combines these steps. On headless Linux use the Xvfb
invocation in [the release workflow](../../.github/workflows/release.yml).
If Electron starts as Node from another desktop app’s terminal, check whether
`ELECTRON_RUN_AS_NODE` is set.

[The packager](../../scripts/package-electron.ts) ships the Vite bundle and
TypeScript sources in ASAR. Keep `npmRebuild: false`. Node and Electron use
the same SQLite Node-API binary. Check the target prebuild is present and
loads in workers too.

- `release/` contains the installer and release build. The release disables
  Node CLI inspection. [The health check](../../scripts/electron-health-check.ts)
  starts that build in isolation, checks `/api/health` and waits for shutdown.
- `release/inspectable/` contains a separate build that permits the inspector
  arguments Playwright needs. Run the full suite against this variant. Never
  distribute it.

| Target      | Installer | Constraints                                                                                                                                |
| ----------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| macOS ARM64 | DMG       | Ad-hoc signature, no notarization. Check first launch and Keychain prompts separately on a downloaded build.                               |
| Linux x64   | AppImage  | Match the desktop filename to the app ID. Keep default executable arguments empty so the desktop entry doesn’t disable Chromium’s sandbox. |
| Windows x64 | NSIS EXE  | Unsigned, per user, with resource editing enabled for the icon and version.                                                                |

### Windows

Keep [the application ID](../../electron/identity.ts) identical across upgrades,
the packaged process, installer and Start shortcut. The development process
uses a separate suffix. Install under the user’s Programs folder. Uninstall
preserves the library. Only the disposable hosted runner should test installation,
Start shortcut resolution, the installed executable and removal. Normal installation
launches Digga against the user’s profile.

## Releases

A manual run of [Release](../../.github/workflows/release.yml) rehearses the
build with `0.0.0-preview`. It runs CI, packages all three platforms, tests them
and saves installer artifacts without publishing. Package failures also upload
diagnostics, including Playwright results and builder output when available.

Publishing requires an explicitly authorized version tag push. Check the tag
locally with `node scripts/release-version.ts v0.1.0`. Short tags such as
`v0.1` expand to a three-part version. A suffix such as `-beta.1` marks a
prerelease. CI sets the package version in its own checkout. Commit the same
version to `package.json` before tagging so that runs from source report it too.
**Settings → General** shows the version from `GET /api/about`. Outside the
packaged app it adds “development build”.

Publication waits for CI and every package job. The workflow checks the three
installers, computes `SHA256SUMS`, uploads the files to a draft and only then
publishes. A rerun can replace draft assets. It refuses to overwrite a published
release. Check the [installation links](../user/README.md#install-the-desktop-app)
and publish the [website](website.md) separately when its content changes.
