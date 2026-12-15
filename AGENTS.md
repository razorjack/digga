# Working on Digga

Digga runs locally. Triage plays records from the Discogs catalogue, Twelves
organizes saved records and tracks, and Shop compares a seller’s listings with
the Discogs wantlist. Keep the app keyboard-first and independent of genre.
Style and year defaults belong in [the schema](src/shared/config.ts) and
[example config](digga.config.example.json) only.

## Protect the library

- Every verdict, listen, mark and note is real. Wantlist writes can reach Discogs.
  Never test against the owner’s library, edit their config or use a real token.
- The CLI, server and Electron share the per-user library by default. For experiments
  use a [temporary library](docs/development/README.md#temporary-library). Isolate
  the config, downloads and environment too. Never commit personal files.
- For desktop tests use the [Playwright host](docs/e2e/ELECTRON.md) with its
  disposable profile and fake services. Never launch a packaged app directly.
  Leave Windows installation and removal to a disposable hosted runner.
- Leave commits and pushes to the user unless requested. Use short descriptive
  commit titles. No AI attribution. Each push runs CI, so push finished work together.

## Read for the change

| Task                                                  | Reference                                                                                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Setup, local commands, Windows paths and dependencies | [Development](docs/development/README.md)                                                                                    |
| Requests, queue, playback, setup or jobs              | [Architecture](docs/development/architecture.md)                                                                             |
| Schema, identity, migrations or recovery              | [Data model](docs/development/data-model.md)                                                                                 |
| Discogs, dumps or YouTube                             | [Integrations](docs/development/integrations.md)                                                                             |
| Client UI or keyboard changes                         | [Interface conventions](docs/development/interface.md) and [shortcuts](docs/user/shortcuts.md)                               |
| Electron, window behavior or releases                 | [Desktop](docs/development/desktop.md)                                                                                       |
| Writing or debugging Playwright tests                 | [E2E rules and task guides](docs/e2e/README.md)                                                                              |
| Maintenance                                           | [Census](docs/development/census.md), [screenshots](docs/development/screenshots.md), [website](docs/development/website.md) |

## Implementation rules

- A **release** is one pressing. A **record** groups pressings by master
  (`m:<id>`) or stands alone (`r:<id>`). Verdicts judge records. Notes belong
  to releases. A shopping choice concerns a seller’s individual listing.
- Use strict TypeScript, no `any`, erasable syntax and explicit `.ts` imports.
  Node runs the server, CLI and Electron sources directly.
- Keep orchestration readable in execution order. Name domain operations, use
  guard clauses and separate parsing, pure logic and I/O. Validate external data
  at the boundary. Keep types through helpers. Comment only non-obvious constraints.
  Follow [the lint limits](vite.config.ts) and review Svelte markup too.
- Use `src/client/api.ts` for client HTTP, `src/server/db/db.ts` for SQLite,
  `src/server/paths.ts` for paths and `src/server/secrets.ts` for tokens.
  Keep environment and working-directory access in the CLI apart from paths
  and secrets. Keep Node out of client and shared code, Electron inside
  `electron/`, and the HTTP listener on loopback.
- Add a numbered [migration](src/server/db/migrations/) for schema changes.
  Never edit applied migrations. Use `writeTransaction` for transactions that
  write. A deferred transaction can lose its read snapshot to a concurrent
  commit and fail to upgrade. Use `db.transaction` for read-only work.
- Serialize dependent writes, ignore stale async results and clean up resources
  on failure or cancellation. Publish state after persistence succeeds or
  provide explicit recovery for optimistic changes. Keep heavy work off the
  server thread, which also runs the desktop window.
- Add fixture-driven tests for pure logic and SQL. Exercise failure and ordering
  at the affected boundary. Update the [user guides](docs/user/README.md),
  tests and relevant technical docs with any behavior change.
- For a version bump, run `npm version <x.y.z> --no-git-tag-version --ignore-scripts`
  to update `package.json` and `package-lock.json`. Also update the example
  version in [the Windows install steps](docs/user/README.md#windows-x64).

## Before committing

Use Node 24 and npm 11.16.0 or later in 11.x. Install with `npm ci` and
`npx playwright install chromium`. On Windows use `npm.cmd` and `npx.cmd` if needed.

- Run `npm run verify`. For fixes use `npx vp check --fix` and
  `npm run format:svelte`. Review the diff, including unrelated formatting.
- After dependency changes, verify a clean `npm ci` with the lockfile.
- For startup, native dependencies, paths, keyboard or test host changes, also run
  `npm run e2e:electron:smoke`. For window changes run ELEC-10 and ELEC-17 through
  ELEC-19. For packaging changes run `npm run electron:package` and the
  [packaged tests](docs/development/desktop.md#packaging).
- Run new or changed E2E specs with `--repeat-each=10` locally on each applicable
  host. Keep burn-ins out of CI. Report systems tested and those still needing CI.
