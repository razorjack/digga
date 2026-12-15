# End-to-end tests

Playwright runs the built app against fake Discogs, catalogue and YouTube services.
Each test gets its own library and server. The shared tests run in a Chromium tab
and an Electron window. Electron also runs against a packaged, inspectable build.

| Task                                             | Read                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------ |
| Add a regression test or change a page object    | [Authoring](AUTHORING.md) and the [scenario family](scenarios/README.md) |
| Investigate a failure                            | [Failure artifacts](AUTHORING.md#failure-artifacts)                      |
| Change startup, isolation or shutdown            | [Harness](HARNESS.md) and [Electron](ELECTRON.md)                        |
| Change data, simulate failures or rehearse setup | [Fixtures](FIXTURES.md)                                                  |
| Build or test installers                         | [Desktop packaging](../development/desktop.md#packaging)                 |

## Running

Install dependencies and Chromium as described in [development setup](../development/README.md).
Run from the root. Each npm test script builds the client first.

| Command                      | Coverage                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------- |
| `npm run verify`             | Repository checks, unit tests and web smoke tests                                |
| `npm run e2e:smoke`          | Web P0                                                                           |
| `npm run e2e`                | All web scenarios                                                                |
| `npm run e2e:electron:smoke` | Unpackaged Electron P0 with two workers                                          |
| `npm run e2e:electron`       | Full unpackaged Electron suite                                                   |
| `npm run e2e:packaged`       | Package, check the release build and run the full suite on the inspectable build |

Direct Playwright commands reuse the build. The word boundary in the filter
keeps similarly numbered scenarios out of the run.

```sh
npm run build
npx playwright test --config tests/e2e/playwright.config.ts --grep "@TRI-12\b"
npx playwright test --config tests/e2e/playwright.config.ts triage.e2e.ts --repeat-each=10
npx playwright test --config tests/e2e/playwright.electron.config.ts triage.e2e.ts --repeat-each=10 --workers 4
```

## Test rules

1. Use Vitest for pure logic, SQL combinations and isolated failures. Add an E2E
   regression with a stable [scenario ID](scenarios/README.md) for a bug that
   crosses components, processes or persistence boundaries.
2. Start from a named template and explicit given state. Use the host fixtures
   and `spawnDigga()` for CLI processes. Never use real credentials, the developer’s
   library, an inherited environment or a live service.
3. Act through keys and visible controls. Assert the UI first, then the public
   API or the fake’s log. Never open SQLite from a spec.
4. Use accessible names and shared bindings. Follow the [locator order](AUTHORING.md#locators-and-page-objects).
5. Wait for preconditions, completed requests and the resulting UI state. Never
   sleep. Pause the browser clock before a time-sensitive action. Establish when
   a request could no longer occur before asserting its absence.
6. Before committing, run each new or changed spec with `--repeat-each=10`
   locally on both applicable hosts and pass the [repository checks](../../AGENTS.md#before-committing).
   Investigate intermittent failures. Retries cannot make a flaky run pass.

## CI

[Branch CI](../../.github/workflows/ci.yml) runs `verify` on Ubuntu, then
`--grep-invert @P0` against the same build. Windows runs unit tests and Electron
P0. macOS ARM64 and Linux x64 run ELEC-01. The [release workflow](../../.github/workflows/release.yml)
also runs packaged tests on all three platforms. Keep repeat runs local.

For a CI failure, read the failed step and annotations, then download the
Playwright report and results artifact. [The attachments](AUTHORING.md#failure-artifacts)
show which request or visible transition failed. Keep reports out of Git.
