# Digga

Digga is a local-first app for exhaustively digging Discogs vinyl by ear. **Digga is the app, your
twelves are what it finds.** _Digga_ is the tool and the triage flow; _Twelves_ is the view of
everything the user has accepted, wants, or owns.

The owner uses it for drum & bass (techstep, early neurofunk) released 1998–2002: listen to every
release in that set through the YouTube links Discogs attaches to releases, a few seconds per track,
keyboard-driven, to (1) identify a handful of tunes heard on rave radio around 2000–2002 and (2)
build a DJ wantlist. Other people will use it for other styles and years, so **nothing about DnB or
1998–2002 is hardcoded outside `digga.config.json`**. Year range and formats are query-time filters
that change without reloading data.

## Delivery shape

- **Now (v1):** a Node process bound to 127.0.0.1:3456 serving a Svelte app, opened in a browser at
  `http://localhost:3456` (YouTube refuses some embeds on IP-address origins).
- **Real writes:** every verdict, track mark, note, listen and wantlist push is saved from the
  first one; `Z` undoes a mistake and Twelves re-judges a record. Never test against the owner's
  library (or edit their config); use a throwaway data dir.
- **Library:** the database, backups, `digga.config.json` and the saved token live in the per-user
  app folder (`~/Library/Application Support/Digga` on macOS, `~/.config/Digga` on Linux, `%APPDATA%\Digga`
  on Windows). Dumps use the OS cache folder (`%LOCALAPPDATA%\Digga\Cache\dumps` on Windows,
  `~/Library/Caches/Digga/dumps` on macOS, `~/.cache/Digga/dumps` on Linux). Every `digga`
  command opens that real library unless
  `DIGGA_DATA_DIR` points elsewhere, so experiments set it to a throwaway folder. One process
  owns a library at a time (`digga.lock`): the server and the commands that change it; `stats`
  and `backup` run beside the server.
- **Electron:** `vp run electron:dev` runs `electron/main.ts`, which imports
  `createServer` from `src/server/server.ts`, starts it on a free localhost port and opens a
  `BrowserWindow` at it, on the same library. `vp run e2e:electron` runs the E2E suite on it.
  `vp run electron:package` packages the same sources with electron-builder into an ad-hoc signed
  macOS app, a Linux AppImage or a Windows NSIS installer. See `docs/ELECTRON_PLAN.md`.
  Never launch a packaged build directly during tests. It opens the owner's library.

## Keep Windows, Linux and macOS working

Windows x64 is a supported development and release target. Check these assumptions even when
working on another OS. [Windows setup](docs/GUIDE.md#windows-development) has the PowerShell steps.

- **Dependencies.** Keep a fresh `npm ci` working without Python or a C++ compiler. Node 24 and
  npm 11.16.0 or later in 11.x work together. Keep the range in `devEngines` and the CI version in
  `.nvmrc` in sync. After dependency changes, test a clean install with the committed lockfile.
  `allowScripts` skips the redundant `better-sqlite3` build and permits the pinned Windows
  installer hook. Review both when upgrading. Keep `npmRebuild: false` and check that each
  package includes its own SQLite prebuild. Avoid blanket `--ignore-scripts` or `--force`.
- **Commands and paths.** npm scripts run under cmd.exe on Windows. Use Node for file operations
  and environment setup that would need Unix shell syntax. Use `node:path` for files,
  `fileURLToPath` for module URLs and `pathToFileURL` for imports from disk. Test paths with
  spaces. Use native paths for live files and `path.win32` or `path.posix` for simulated systems.
  Windows uses ACLs. Keep Unix mode assertions on POSIX and test the saved contents everywhere.
- **Files and processes.** Close handles before moving or deleting files. Give parallel builders
  separate working folders. Treat a failed rename as a race only after checking that the
  expected target exists. On Windows, SIGTERM can end a process before cleanup. Use the CLI's
  shutdown message or close the Electron window and wait for the server to stop.
- **Shortcuts.** Keep the menu, keymap and help in sync. Exercise Ctrl on Windows and Linux
  as well as Command on macOS. Cover shortcuts in the window, including when a text field has focus.
- **Desktop tests.** Use the Playwright host with its fake services and temporary library.
  Create the profile before the preload reads `userData`. Keep the host and preload isolation
  checks intact. `electron:dev` alone opens the user's library.
- **Windows shell.** Keep Electron's caption controls over the 52 px toolbar and leave the
  menu installed but hidden (no Alt auto-hide). Preserve the overlay's CSS insets, native
  accelerators and fractional-scale window restoration. Run ELEC-10 and ELEC-17 through
  ELEC-19 after window changes. See [the window design](docs/ELECTRON_PLAN.md#title-bar-on-windows-and-linux).
- **Windows releases.** Keep the [app ID, icon and per-user installer](docs/ELECTRON_PLAN.md#windows)
  in sync. Windows releases are unsigned and retain executable resource editing. A normal
  install starts Digga and changes the real profile. Leave install/uninstall tests to the
  disposable hosted runner. A manual run of the Release workflow rehearses this without
  publishing. Locally use the isolated package health check and Playwright.

For changes to startup, native dependencies, paths, keyboard handling or the test host, run
`npm run e2e:electron:smoke` in addition to `npm run verify`. On Windows use `npm.cmd` and
`npx.cmd` if PowerShell blocks the script shims. For packaging changes also run
`npm run electron:package` and the packaged tests in [the release workflow](.github/workflows/release.yml).
Report which systems you actually tested and which still need CI.

## Commands

```sh
npm ci                           # Node 24, npm ^11.16.0 (see .nvmrc for the CI version)
vp dev                           # Vite dev server on :5173, proxies /api to :3456
npm run digga -- serve           # Hono server on 127.0.0.1:3456, open http://localhost:3456 (serves dist/ after vp build)
npm run digga -- serve --port 0  # pick a free port
vp run electron:dev              # vp build, then the Electron app on the same library (macOS, Linux, Windows)
vp run electron:package          # vp build, the release build (dmg, AppImage or NSIS) and inspectable variant in release/, health check
vp build                         # build the client into dist/
vp check                         # format + lint + type check (oxfmt, oxlint, tsgolint)
vp test                          # vitest, tests/**/*.test.ts
vp run check:portability         # Electron-ready rules, see below
vp run check:svelte              # svelte-check for .svelte files
vp run check:format-svelte       # Prettier's check of the .svelte files, which oxfmt skips
vp run format:svelte             # format the .svelte files with Prettier
vp run verify                    # vp check, the checks and vp test above, then vp run e2e:smoke (about 20 s)
```

`vp` is the Vite+ CLI. The global `vp` delegates to the project-local `vite-plus`; without it use
`npx vp <cmd>` or the `npm run` scripts. Every command above must be green before a commit.
`verify` runs the end-to-end smoke set, so it needs Playwright's Chromium (below).

### End-to-end tests

Playwright drives the built app in Chromium against fake Discogs and YouTube services
([docs/E2E_TESTING.md](docs/E2E_TESTING.md)). When writing or debugging E2E tests, read its
binding rules and follow the task router to the relevant documents. Load the implementation
plan only when continuing E2E project work, and history only when investigating earlier findings.
Install the browser once with `npx playwright install chromium`.

```sh
vp run e2e                       # vp build, then every scenario in tests/e2e/specs/
vp run e2e:smoke                 # vp build, then the P0 scenarios (part of vp run verify)
vp run e2e:electron:smoke        # build, then the P0 tests in Electron on a disposable library
vp run e2e:electron              # vp build, then the shared suite and the ELEC scenarios on Electron
vp run e2e:packaged              # vp run electron:package, then the same on the packaged inspectable app
npx playwright test --config tests/e2e/playwright.config.ts --grep "@TRI-12\b"   # one scenario, after vp build
npx playwright test --config tests/e2e/playwright.config.ts --repeat-each=10     # a new or changed spec, before its commit
npx playwright test --config tests/e2e/playwright.electron.config.ts --workers 4 --grep "@TRI-12\b"  # on Electron
```

`vp run e2e:electron:smoke`, `vp run e2e:electron`, `vp run e2e:packaged` and commands naming
`playwright.electron.config.ts` or `playwright.packaged.config.ts` start Electron;
`e2e`, `e2e:smoke` and `verify` run the web project. Branch CI runs unit tests and Electron P0 on
Windows and ELEC-01 on macOS and Linux. Version tags run the packaged Electron suite on macOS ARM64,
Linux x64 and Windows x64 before publication (docs/ELECTRON_PLAN.md#github-releases).
A spec that also runs on Electron passes its burn-in on both.

The tests start every Digga process through `spawnDigga()` with a throwaway library in a temp
folder; they never touch the real library, and they use only fake `e2e-token-*` tokens.

### Screenshots and the website

```sh
vp run screenshots                                   # macOS: retake docs/assets/screenshots/*.webp (about 2 min)
vp run screenshots --only shop,twelves --out /tmp/shots --keep
vp run screenshots --target website                  # macOS: the website's pictures, light and dark (about 3 min)
vp run screenshots:check                             # which website pictures the app has outgrown
cd website && npm ci && npm run dev                  # the website, a package of its own (docs/WEBSITE.md)
```

The command builds the client and fresh libraries in a temp folder, runs the Electron app against
the fake services and captures the window; it never touches the real library or `dist/`. Do not
type while it runs. See [docs/SCREENSHOTS.md](docs/SCREENSHOTS.md).

### Loading a real dump and seeding

```sh
# 1. The newest discogs_YYYYMMDD_releases.xml.gz from https://data.discogs.com/, into the dumps folder
npm run digga -- dump download                                                    # >10 GB, checksum verified
npm run digga -- dump update                                                      # download unless there, then load
npm run digga -- dump load ~/Library/Caches/Digga/dumps/discogs_20250901_releases.xml.gz   # ~10 GB gz, streams
npm run digga -- dump load path/to/discogs_20250901_releases.xml.gz --limit 500 --dry-run
gzip -dc path/to/discogs_20250901_releases.xml.gz | npm run digga -- dump load -  # from stdin
# 2. Seeds (needs discogs.username in digga.config.json, created on first run, and a Discogs token,
#    saved in Settings or set as DISCOGS_TOKEN in the environment or .env)
npm run digga -- import collection
npm run digga -- import wantlist
npm run digga -- import list                           # releases on your Discogs Maybe list (discogs.maybeListId)
npm run digga -- import seller <username>              # what a seller has for sale, for F in Triage
npm run digga -- stats
npm run digga -- backup                                # copy the database and write the decisions backup now
npm run digga -- restore decisions-2026-09-30.json.gz  # bring decisions back into a library rebuilt from a dump
npm run digga -- dump census path/to/discogs_YYYYMMDD_releases.xml.gz  # refresh the shipped style census, see docs/STYLE_CENSUS.md
```

## Layout

```
digga.config.example.json  the schema defaults a new digga.config.json starts with
.env.example           DIGGA_DATA_DIR, DIGGA_DUMPS_DIR, DIGGA_CONFIG_FILE, DISCOGS_TOKEN (copy to .env, gitignored)
docs/                  ARCHITECTURE DATA_MODEL DISCOGS_NOTES DESIGN_BRIEF KEYMAP ROADMAP DECISIONS ELECTRON_PLAN
                       FIRST_RUN (the setup's design) STYLE_CENSUS (what it is, how to refresh the shipped one)
                       SCREENSHOTS (retaking the README's and the website's screenshots), WEBSITE
                       E2E_TESTING (commands, rules and task routes), e2e/ (task-specific references and scenarios)
scripts/               check-portability.ts, package-electron.ts (electron-builder, see docs/ELECTRON_PLAN.md),
                       electron-health-check.ts (the fused build starts, answers /api/health and stops),
                       make-icon.ts (draws build/icon.ico, build/icons/ and on macOS icon.icns and icon.png)
build/                 the app icon: icon.icns for the macOS package, icon.png for an unpackaged run's Dock,
                       icons/ (16 to 512 px) for Linux, icon.ico (16 to 256 px) for Windows
src/shared/            types, config schema, API contracts, pure logic (normalize, match-videos, discogs-urls,
                       triage-key, youtube, formats, playlist, rate, display, integer, videos, notes), typed jobs,
                       the decisions backup format (decisions-backup), the style census format (style-census).
                       Imports nothing from Node.
src/server/            server.ts (createServer), http.ts (listener), app.ts (route registration), routes/,
                       context.ts, paths.ts, secrets.ts, logger.ts, stats.ts, static.ts, export.ts,
                       attach-video.ts, youtube.ts (oEmbed titles), enrich.ts (one release, for Triage),
                       dump-files.ts, decisions-backup.ts, decisions-backup-worker.ts and daily-backups.ts (the
                       daily backups),
                       setup.ts (what the first run needs), style-census.ts + style-census.json (shipped),
                       desktop.ts (what the Digga app adds: it hears every job change)
                       db/ (db.ts wrapper, migrations/*.sql, releases.ts, verdicts.ts, jobs.ts, backup.ts,
                       export.ts, no-audio.ts, sellers.ts, dump-loads.ts, user-data.ts, seed-tally.ts,
                       style-census.ts, catalogue-memo.ts)
                       discogs/ (client, transport, types, lists, data-dumps), importers/ (collection, wantlist,
                       list, seller, seeds)
                       jobs/ (start, dump-download, dump-load, runner, worker, dump-load-worker, index),
                       queue/ (query, scopes, detail, twelves, coverage, reader + reader-worker: the
                       queue and stats off the server's thread)
                       dump/ (the streaming loader: parse, convert, load, growing, coverage; census),
                       worker-compatible
src/cli/               digga.ts (dispatch), args.ts + options.ts (parsing), commands.ts, runtime.ts, report.ts, help.ts,
                       environment.ts (what the environment and a .env set, for the CLI and Electron)
electron/              the Electron main process: main.ts (server, quit), window.ts (window, links, downloads,
                       permissions), desktop.ts (the server's desktop), dump-jobs.ts (what the running
                       downloads and loads mean for the app), title-bar.ts (each system's title bar),
                       links.ts, menu.ts, user-agent.ts
src/client/            Svelte 5 app: api.ts (the transport seam), router.svelte.ts
                       (hash router) + routes.ts (the pages and their keys),
                       stores.svelte.ts, keymap.ts, load-status.svelte.ts (the running dump job), tokens.css
                       (colors and type, shared with the website), styles.css, components/ (Key, Stamp, Flash, HelpOverlay, LoadIndicator, Art), assets/ (the
                       drawings Art shows), setup/ (the first run), player/ (YouTube decks, status copy),
                       triage/ (session + components), twelves/ (shelf + pure model),
                       settings/ (one component per tab, preview, jobs, Discogs state), pages/
tools/dev/             fake-services.ts: the fake Discogs API, oEmbed and data.discogs.com, which the E2E harness
                       imports and `node tools/dev/fake-services.ts <dump>` serves to rehearse the setup
tools/screenshots/     `vp run screenshots`: the README's and the website's screenshots, taken in the Electron
                       app on fixture libraries (capture.ts the command, records.ts the real records on
                       screen, website*.ts the website's run, manifest.ts what its pictures were taken from)
website/               digga.razorjack.net, an Astro page with its own package.json (docs/WEBSITE.md)
tests/ fixtures/       vitest unit tests + fixtures/releases-sample.xml(.gz)
tests/e2e/             Playwright end-to-end suite (docs/E2E_TESTING.md): playwright.config.ts (web),
                       playwright.electron.config.ts (Electron, docs/e2e/ELECTRON.md), playwright.packaged.config.ts
                       (the packaged inspectable app);
                       specs/*.e2e.ts (scenarios, tagged with their IDs and priority); pages/ (page objects:
                       triage, header, twelves, settings, setup, dialogs); fixtures/ (catalogue.ts, the one source of releases,
                       videos and accounts, the generated bulk records included, dump.ts, which writes them
                       as dumps with gzip checkpoints, and decisions.ts, decisions backups for `digga restore`);
                       support/ (test.ts fixtures, app.ts the host interface,
                       hosts/web.ts, hosts/electron.ts and electron-preload.cjs (the Electron host and the
                       preload that guards and holds the app), spawn.ts, templates.ts, fake-youtube.ts,
                       guard.ts and browser-guard.ts, browser-log.ts, fault-routes.ts, listener.ts,
                       live-regions.ts, global-setup.ts); the fake services are
                       tools/dev/fake-services.ts
data/                  gitignored, for DIGGA_DATA_DIR=./data; the library is in the app folder by default
release/               gitignored, the packaged app and dmg or AppImage, and inspectable/, from `vp run electron:package`
```

## Conventions

- Strict TypeScript, no `any`. Node runs the `.ts` sources directly (type stripping), so use only
  erasable syntax (no enums, namespaces, parameter properties) and import with `.ts` extensions.
- Tests for all pure logic and for the SQL builders (`tests/`, fixture-driven). Run `vp test`.
- Schema changes only via a new numbered file in `src/server/db/migrations/`; never edit an applied one.
- A transaction that writes runs through `writeTransaction` (`db/db.ts`), which begins with
  `BEGIN IMMEDIATE`; a deferred one fails with "database is locked" when the dump-load worker or
  the server commits between its read and its write (decision 205). Read-only transactions use
  `db.transaction`.
- DnB defaults live only in `digga.config.example.json` and the matching schema defaults in
  `src/shared/config.ts` (a test keeps them equal). `digga.config.json` is per-user and lives in
  the library folder: it holds the Discogs username and whatever `PUT /api/settings` writes. Never
  commit one.
- Comments explain constraints, not what the code says. No em dashes; en dash with spaces in prose.
- Formatting and lint are owned by `vp check --fix`, and for `.svelte` files by
  `vp run format:svelte` (Prettier with `prettier-plugin-svelte`, configured in `.prettierrc.json`).
  oxfmt reads a `.prettierignore` too, so the Svelte scope stays in the script's glob.
- Prefer short, descriptive commit titles that explain the change without a commit body.
- Push only when the owner asks, and never after each commit. Every push runs the whole suite on
  GitHub Actions (about five minutes), which GitHub provides free for open-source projects, so
  commit locally and push finished work together. Burn-ins (`--repeat-each`) run locally, never
  in CI ([CI](docs/E2E_TESTING.md#ci)).

## Code quality (binding)

Code should be simple enough to read once and understand. High-level functions tell the reader
what happens, in order; lower-level functions implement one named responsibility. Formatting and
passing tests are necessary, but neither makes a difficult function acceptable. Apply these rules
to TypeScript, Svelte scripts and templates, and tests when writing or changing them.

### Names

- Prefer short, unambiguous names: `release`, `verdict`, `track`, `options`, `response`, `row`.
  Use the same domain terms as the types and UI. Do not shorten them to `r`, `v`, `t`, `opts`,
  `res` or `rt` in a function that the reader has to follow.
- One-letter names are acceptable only in tiny, obvious callbacks, such as
  `ids.map(x => String(x))`. Use domain names in callbacks with branching, several statements or
  nested callbacks. Name loop indices `index`, `videoIndex` or `trackIndex`; caught errors are
  `error`, keyboard events are `event`.
- The domain terms mean one thing each. A **release** is one Discogs release (`ReleaseRecord`). A
  **record** is what a verdict judges: a master with all its pressings, or a release without a
  master, named by its **triage key** (`m:{master_id}` or `r:{id}`). A **pressing** is one
  release of a record. An **item** is a record as a list holds it (`QueueItem` in Triage,
  `TwelvesItem` in Twelves); a **detail** is a release with its tracks, videos, verdict and notes
  (`ReleaseDetail`, from `GET /api/releases/:id`). Hono route handlers name their `Context` `c`.
- Keep established terms such as `db`, `api`, `id`, `url` and SQL aliases. Use a qualifier when
  values compete: `releaseId` and `videoId`, `savedVerdict` and `nextVerdict`. Include units when
  they matter: `elapsedSeconds`, `delayMs`.
- Function names state the operation and its subject: `parseImportOptions`, `saveVerdict`,
  `matchVideos`. Avoid vague names such as `handleThing`, `processData`, `runStep` or `doWork`.
  Generic names such as `value` or `result` are fine for generic code; use a domain name when one
  exists. Do not hide an effect behind a name that sounds like a pure calculation.

### Function bodies

- Keep one level of abstraction per function. A command coordinates parsing, execution and
  reporting through named operations. A route validates the request, calls the operation and
  constructs the response. Neither implements SQL, matching rules or presentation details inline.
  Use blank lines to separate phases so the sequence is visible at a glance.
- Make the normal path readable from top to bottom. Use guard clauses for invalid input, missing
  values and completed work. Prefer ordinary `if` statements and named intermediate values over
  nested ternaries, conditional object spreads or expressions combining branching, formatting
  and I/O. A simple ternary or nullish default is fine when both outcomes are obvious.
- Keep callbacks to one expression or a few straightforward statements. Use a loop when building
  a collection needs branching or mutation. Do not put state changes inside `filter` predicates
  or rely on parallel arrays retaining the same indices through filtering and sorting.
- Extract by responsibility, not line count. A helper must name an operation the reader would
  recognize. Do not add forwarding layers, generic workflow engines, classes or configuration
  tables merely to make a function shorter. Keep helpers in the same file until reuse or a real
  module boundary warrants moving them. Put the workflow before its implementation helpers.
- Separate pure transformations from HTTP, SQLite, filesystem and player I/O. Keep SQL and row
  conversion in the database/query modules, HTTP parsing in routes, and transport in `api.ts`.
- Parse and validate at the boundary, then pass valid domain values inward. A type assertion is
  not validation. Preserve known types through helpers: a generic job runner should retain its
  result type instead of returning `unknown` and making every caller cast it back. Use a
  discriminated union when a job or message kind determines its payload.
- Use an options object beyond four parameters, or earlier when positional booleans or numbers
  would make a call ambiguous. Pass the dependencies an operation needs; do not introduce a
  service locator to avoid arguments.
- Production functions normally stay within 50 nonblank, noncomment lines, cyclomatic complexity
  15 and three levels of control-flow nesting. These are review limits, not extraction targets.
  A cohesive parser dispatch, a declarative mapping or a factory grouping short closures may
  exceed the line limit when that keeps related code understandable. Keep the exception local
  and explain the constraint. A factory containing several workflows does not qualify merely
  because they share a closure. `vite.config.ts` enforces these limits, at most four parameters
  and three nested callbacks, no nested ternaries, and no `else` after a returning branch.
  It also caps a module at 400 nonblank, noncomment lines; the files over it are listed there
  with the reason, and a new one needs a reason of its own.
  Tests are exempt from file length, function length and complexity limits; the other rules
  still apply.
  Svelte templates also require review because lint checks their scripts, not all markup expressions.

### State and Svelte

- Components own presentation, bindings and short event handlers. Move independent sorting,
  filtering and formatting into pure helpers. A page that also implements persistence, undo
  and job polling needs focused state/workflow code, as Triage has in its session and player.
  Split components by a visible responsibility, not by a file-length quota.
- Keep `$derived` calculations pure and `$effect` bodies focused on one synchronization task.
  Templates should display prepared values and call named actions; avoid nested decisions and
  substantial data manipulation inside markup.
- Make asynchronous ownership explicit. Reject stale completions after a session ends or is
  replaced, and keep related writes in their required order.
  Extract helpers without moving these checks away from the operations they protect.
- Make success, failure and cleanup paths visible. Publish saved state after persistence succeeds;
  optimistic updates need an explicit recovery path. Close owned resources in `finally`, and keep
  timer/listener cleanup with their lifecycle. Preserve transaction boundaries and cancellation
  when simplifying code.

### Canonical orchestration shape

The Maybe-list import in `src/server/importers/list.ts` follows this shape. `applyListEntries`
owns the transaction that inserts stubs and applies seed verdicts.

```ts
export async function importList(
  deps: ListImportDeps,
  options: ListImportOptions,
  onProgress?: (progress: ImportProgress) => void,
): Promise<ListImportResult> {
  const list = await deps.discogs.getList(options.listId);
  const entries = await resolveListEntries(deps, list.items, options);

  const progress = applyListEntries(deps.db, entries);
  onProgress?.({ ...progress });

  deps.logger.info(
    `list "${list.name}": ${progress.processed} items, ${progress.verdictsWritten} verdicts written`,
  );
  return { kind: "list", listName: list.name, ...progress };
}
```

The workflow is visible: fetch the list, resolve its entries, apply them, report the outcome.
Each called operation has a specific responsibility. The transaction and seed precedence can be
reviewed in the helper that applies entries without obscuring this sequence.

Low-level code should be just as direct. The nullable comparison in `src/client/twelves/model.ts`
has one job and spells out its cases without a nested ternary:

```ts
function compareNullable(left: number | null, right: number | null, direction: 1 | -1): number {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return (left - right) * direction;
}
```

### Changing existing code

Unreadable code here usually comes from edits, not new files: each change is the smallest one
that works, and the structure around it is left as it was. When a change touches a file:

- Put additions where they belong. Merge imports into the import block in its order. Put fields,
  interface members and object keys next to related ones, with a doc comment when the name does
  not say what they hold; never between another member and its doc comment.
- Change a function's shape when its job changes. Change the signature and update the callers
  instead of widening a parameter to a union or adding an optional positional one. Give a new
  phase or rule a named step or table entry instead of another `||` clause or a `let` overridden
  by an `if`.
- Name what you are about to write a second time: an object literal, a condition, a pair of
  statements.
- Follow the idiom the neighbouring code uses: named route handlers, named SQL parameters
  (`@release_id`) for more than a few values, options objects, helpers next to their callers.
- Update the comments, docs and types the change makes untrue. Complete a test's input instead
  of loosening a production type for it.

### Before finishing a change

Read every changed function from top to bottom. Its names and control flow must explain the
operation without mentally expanding dense expressions or opening every helper. Check that each
helper has one responsibility, effects occur in the right order, and failures leave coherent state.
Keep comments for constraints and reasons; replace comments that narrate a block with clearer code.
Test behavior at the affected boundary, including failure/order cases for asynchronous changes.
Passing lint does not waive these rules. Improve the functions the task touches without turning an
unrelated change into a repository-wide rewrite.

## Web platform and accessibility (binding)

Use what the browser already provides before writing an equivalent. Native elements and APIs come
with keyboard behavior, focus handling, accessibility semantics and form integration that
hand-rolled code has to reproduce and often gets partly wrong. Apply these rules to Svelte markup,
client TypeScript and CSS.

### Native first

- Use the native element when one fits: `<dialog>` opened with `showModal()` for modal content,
  the `popover` attribute for non-modal overlays, `<details>`/`<summary>` for disclosure,
  `<input type="range">` for sliders, `<progress>` and `<meter>` for progress and gauges,
  `<output>` for computed values, radio inputs for one-of-many choices, `<fieldset>`/`<legend>`
  for groups of controls, `<table>` for tabular data, `<time>` for dates and `<kbd>` for keys.
- Use `<form>` submission, `<label>` association and constraint validation (`min`, `max`,
  `required`, `setCustomValidity`, `:user-invalid`) before custom form plumbing. Shared validation
  such as `validateConfig` still decides; the platform reports the result on the field.
- Prefer platform APIs to helpers: `inert` to take content out of focus, pointer input and the
  accessibility tree; the `hidden` attribute to hide content; `Intl` for formatting;
  `AbortController` for cancellation; `Promise.withResolvers()`; `structuredClone()`.
- Prefer CSS to script for presentation and state styling: `:focus-visible`, `:user-invalid`,
  `:has()`, `accent-color`, container and media queries, `prefers-reduced-motion`.
- Features that are Baseline newly available or better need no polyfill or library. A feature
  missing from current Firefox or Safari needs a fallback that keeps the behavior correct.
- A custom widget is the exception. When no native element fits, implement the WAI-ARIA Authoring
  Practices pattern completely (roles, states, keyboard interaction, focus) and state in a comment
  why the native element did not fit. A role without its keyboard behavior is worse than no role.

### Accessibility

- Every control has an accessible name, from visible text where possible: `<label>` first, then
  `aria-labelledby`, then `aria-label`. A label holds the name only; help text and errors are
  attached with `aria-describedby`, and invalid fields carry `aria-invalid`.
- Expose state with ARIA attributes, not classes alone: `aria-current`, `aria-selected`,
  `aria-pressed`, `aria-expanded`, `aria-busy`. Style from those attributes so the visible state
  and the announced state cannot disagree.
- A control that has a shortcut declares it with `aria-keyshortcuts`, using the keys in
  `src/client/keymap.ts`.
- Live regions are in the DOM before their text changes; a region inserted together with its
  text is usually not announced. Routine messages use `role="status"`; `role="alert"` is for
  errors that must interrupt.
- Decorative glyphs are `aria-hidden`; a glyph that carries meaning has a text alternative.
- The app stays keyboard-first. A button that duplicates a shortcut may leave the tab order
  (`tabindex="-1"`), but nothing focusable may take the page keys away: embeds are `inert`.
- Each route sets the document title.
- Fix Svelte's `a11y_*` warnings instead of suppressing them. A `svelte-ignore` needs a comment
  explaining why the warning does not apply.

## Electron-ready rules (enforced by `vp run check:portability`)

1. **Server is a function.** `createServer({ config, paths, secrets, logger })` returns
   `{ app, start(port, host), stop() }`. The CLI is one caller, `electron/main.ts` another, which
   also passes a `desktop` (`src/server/desktop.ts`): the server reports every job change to it,
   and the page reaches its native dialogs through `/api/desktop` routes. Nothing in `src/`
   imports Electron (decisions 165, 168). 127.0.0.1 only.
2. **One transport seam.** `src/client/api.ts` is the only file in `src/client` that may call `fetch`.
3. **One place for paths.** `src/server/paths.ts` resolves data dir, db file, config, dumps, dist,
   by default in the per-user app folder Electron's `userData` names, and reads the dumps folder
   chosen in the app from the library (decision 169). The CLI and the Electron app
   pass `DIGGA_DATA_DIR`, `DIGGA_DUMPS_DIR` and `DIGGA_CONFIG_FILE` from the environment or a
   `.env` in the cwd, read by `src/cli/environment.ts`. No `process.cwd()` outside `src/cli/`.
4. **One place for secrets.** `src/server/secrets.ts` (`secrets.env` in the library, encrypted with
   `safeStorage` in the Electron app, or `DISCOGS_TOKEN`).
   No other `process.env` reads outside `paths.ts`, `secrets.ts`, `src/cli/`.
5. **Jobs are library functions** in `src/server/jobs/` taking `{ db, discogs, logger }`, options and
   `onProgress`; status goes to the `jobs` table through `jobs/runner.ts`.
6. **Heavy work never blocks the server thread.** `POST /api/jobs/dump-load` runs the loader in a
   `worker_threads` Worker with its own DB connection and serialisable arguments; the queue and
   the stats are read by another (`queue/reader.ts`), since in the Electron app the server's
   thread is the window's; the network-bound jobs are async and cancellable through `AbortSignal`.
7. **Frontend is environment-agnostic.** `src/shared` imports nothing from Node; `src/client` reads no
   env, filesystem, or `window.location` beyond the hash router. Vite `base: './'`, hash routing only.
   The YouTube IFrame API needs an http(s) origin, which the localhost server provides.
8. **Native modules stay isolated.** Only `db/db.ts` imports `better-sqlite3`.
9. **Logging goes through `src/server/logger.ts`.**
10. **Enforce it.** `scripts/check-portability.ts` fails the build on violations of 2, 3, 4, 7, 8,
    scans `electron/` with the server's rules, and refuses an `electron` import outside it.

## Where to go next

- `docs/CODE_QUALITY_AUDIT.md` for the completed readability audit, fixes and verification.
- `docs/ROADMAP.md` for the session plan (design + triage UI next).
- `docs/DESIGN_BRIEF.md` and `docs/KEYMAP.md` for the UI session.
- `docs/FIRST_RUN.md` for the first run (the setup) being built, and `docs/STYLE_CENSUS.md` for
  refreshing the style census it ships.
- `docs/ELECTRON_PLAN.md` for packaging, and its title bar and icon sections before Windows or
  Linux work on the window or the package.
- [docs/E2E_TESTING.md](docs/E2E_TESTING.md) for E2E commands, binding rules and task-specific
  document routes; [docs/e2e/PLAN.md](docs/e2e/PLAN.md) when continuing the E2E implementation.
- [docs/SCREENSHOTS.md](docs/SCREENSHOTS.md) before retaking or changing screenshots, and
  [docs/WEBSITE.md](docs/WEBSITE.md) before changing the website.
- `docs/DECISIONS.md` for why things are the way they are.
