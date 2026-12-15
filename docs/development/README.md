# Develop Digga

Use Node 24 ([CI version](../../.nvmrc)) and npm 11.16.0 or later in 11.x.
Run commands from the repository root. Vite+ is a project dependency, so
`npx vp` works without a global install.

```sh
npm ci
npx playwright install chromium
npm run verify
```

On Linux use `npx playwright install --with-deps chromium` to install browser
dependencies too. For a desktop check, run `npm run e2e:electron:smoke`.
Both test commands create disposable libraries and use fake services.

## Temporary library

**Every normal launch uses the real library by default**, including `npm run serve`,
`npm run digga` and `npm run electron:dev`. The app reads a local `.env` too.
For manual browser development, start in a clean checkout without a `.env` or
inherited Discogs credentials. Isolate all three paths in the terminal running
the server. In a POSIX shell, run the following.

```sh
export DIGGA_DATA_DIR="$(mktemp -d)"
export DIGGA_CONFIG_FILE="$DIGGA_DATA_DIR/digga.config.json"
export DIGGA_DUMPS_DIR="$DIGGA_DATA_DIR/dumps"
export DISCOGS_TOKEN=''
npm run serve
```

In a second terminal run `npm run dev` and open [localhost:5173](http://localhost:5173).
Vite forwards `/api` to the server on port 3456. For the built client run
`npm run build` and open [localhost:3456](http://localhost:3456). Use the hostname
because some YouTube videos refuse playback on an IP origin.

To try a small load, stop the server and run the following in its terminal.
The sample contains only a few releases. Your filters still apply.

```sh
npm run digga -- dump load fixtures/releases-sample.xml.gz
npm run digga -- stats
npm run serve
```

These settings isolate library files. The app can still contact external services.
For setup or account tests use the [fake services](../e2e/FIXTURES.md#manual-rehearsals).
For Electron use the [test host](../e2e/ELECTRON.md). Setting `DIGGA_DATA_DIR`
alone leaves Electron’s profile, log and window state in the usual location.

## Windows development

Install Git and Node 24 x64 from PowerShell in Windows Terminal.

```powershell
winget install --id Git.Git -e --source winget
winget install --id OpenJS.NodeJS.24 -e --source winget
```

If WinGet lacks that version, use the [Node 24 x64 MSI](https://nodejs.org/download/release/latest-v24.x/).
Reopen the terminal to refresh PATH. Skip the clone and directory change if you
are already in the checkout. The `.cmd` shims work when PowerShell blocks scripts.

```powershell
git clone https://github.com/razorjack/digga.git
cd digga
node --version
npm.cmd --version
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run e2e:electron:smoke
```

For manual development in a clean environment, use the following equivalents
of the [temporary library](#temporary-library) settings. They last for this terminal.

```powershell
$env:DIGGA_DATA_DIR = Join-Path $env:TEMP ("digga-dev-" + [guid]::NewGuid())
$env:DIGGA_CONFIG_FILE = Join-Path $env:DIGGA_DATA_DIR 'digga.config.json'
$env:DIGGA_DUMPS_DIR = Join-Path $env:DIGGA_DATA_DIR 'dumps'
Remove-Item Env:DISCOGS_TOKEN -ErrorAction SilentlyContinue
npm.cmd run serve
```

For `EBADDEVENGINES`, check the npm version. To install a compatible version,
run `npm.cmd install -g npm@11.16.0` outside the checkout. If `better-sqlite3`
tries to compile, check the npm version and that you’re in the package root.

## Keep the three platforms working

- Keep [package.json](../../package.json), its lockfile and the CI Node version
  compatible. A clean install must work without Python or a C++ compiler. Review
  both `allowScripts` entries on upgrades. The SQLite binary ships in the package
  and the pinned Windows installer hook must run. Avoid blanket script overrides.
- npm uses cmd.exe for Windows scripts. Put portable operations in Node.
  Use `node:path`, `fileURLToPath` and `pathToFileURL`. Test spaces in paths.
  Use native paths for live files and explicit `win32` or `posix` for simulations.
  Check file contents everywhere and Unix permissions only on POSIX.
- Close handles before rename or deletion. If two builders race, check that the
  expected target exists before accepting a failed rename. Give parallel builders
  separate working folders. On Windows, SIGTERM can end a process before cleanup.
  Request shutdown and wait for it.

## Where to make a change

| Topic                                   | Start here                                                                                    |
| --------------------------------------- | --------------------------------------------------------------------------------------------- |
| Runtime boundaries and startup          | [Architecture](architecture.md), [desktop](desktop.md)                                        |
| Queue, verdicts, backup format          | [Data model](data-model.md)                                                                   |
| Catalogue parsing, Discogs and playback | [Integrations](integrations.md), [style census](census.md)                                    |
| Keyboard, appearance and accessibility  | [Interface](interface.md), [user shortcuts](../user/shortcuts.md)                             |
| Regression tests                        | [E2E guide](../e2e/README.md), [unit tests](../../tests/)                                     |
| Distribution                            | [Release workflow](desktop.md#releases), [screenshots](screenshots.md), [website](website.md) |
| Numbered references in source comments  | [Design decisions](decisions.md)                                                              |

## Checks

`npm run verify` runs format, lint and type checks, Svelte formatting, unit tests,
the [portability check](../../scripts/check-portability.ts), Svelte diagnostics and
the browser smoke tests. For a quick iteration use `npx vp test` with a test path
or `npm run check:svelte`. See [the contributor rules](../../AGENTS.md#before-committing)
for additional desktop checks and local repeat runs.

For Twelves performance work, `node tools/dev/benchmark-library.ts` measures reads
and price formatting on a synthetic in-memory library. Compare the output digests
as well as timings. This excludes HTTP and browser rendering.
