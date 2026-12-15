# Scenario index

Each scenario ID links to its Playwright spec. Use the ID to find the test’s
setup, actions and assertions. A single ID can cover several variants, and
one test can exercise more than one ID.

| Area                              | Look here for                                                     |
| --------------------------------- | ----------------------------------------------------------------- |
| [Navigation](shell.md)            | Routing, help, focus, layout and startup errors                   |
| [First run](setup.md)             | Downloads, imports, styles, loading and interrupted setup         |
| [Triage](triage.md)               | Playback, decisions, notes, queue filters and wantlist writes     |
| [Twelves](twelves.md)             | Shelves, editing, replay and ordered undo                         |
| [Shop](shopping.md)               | Seller matching, shortlist, refresh and failed saves              |
| [Settings](settings.md)           | Drafts, jobs, accounts, backups and exports                       |
| [Persistence](persistence.md)     | Restart, resume, restore, locking and competing edits             |
| [Accessibility](accessibility.md) | axe, focus, titles, live regions and shortcut declarations        |
| [Electron](electron.md)           | Window integration, menus, native dialogs, shutdown and packaging |
| [Isolation](guard.md)             | Refusal of unintended network and filesystem access               |

## Find a test

```sh
npx playwright test --config tests/e2e/playwright.config.ts --list
npx playwright test --config tests/e2e/playwright.electron.config.ts --list
```

P0 is the smoke set. Full runs include P1 and P2. Tests run on both hosts
unless tagged `@web` or `@electron`. See [commands and CI](../README.md#running).

## Change coverage

Keep IDs stable and never recycle gaps. For a new case add the next ID in
its family, give it a priority and link to its spec. Explain any host restriction
in the test. Record preconditions, expected behavior and the event that makes
the assertion reliable. Follow the [authoring guide](../AUTHORING.md).

For a confirmed mismatch with agreed behavior, document the gap here, cover
current behavior with a normal test and assert the intended behavior in a
separate `test.fail`. Convert it to a passing test when the fix lands. A
suspected failure needs reproduction first.

The suite uses fakes. It cannot verify current behavior of the live YouTube
player, Discogs account API or catalogue listing. There is no live-service
test command. Keep those services out of automated runs.
