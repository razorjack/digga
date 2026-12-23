# Navigation and application state

## Routes and keyboard

| Scenario                                          | Priority | Expected behavior                                                                                           |
| ------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| [SHELL-01](../../../tests/e2e/specs/shell.e2e.ts) | P0       | A loaded library opens Triage with counts and a record.                                                     |
| [SHELL-02](../../../tests/e2e/specs/shell.e2e.ts) | P0       | Changing views updates the hash, current navigation link and document title. Comma opens Settings.          |
| [SHELL-03](../../../tests/e2e/specs/shell.e2e.ts) | P1       | Text fields and modifier chords suppress page keys. A clicked checkbox leaves them available.               |
| [SHELL-04](../../../tests/e2e/specs/shell.e2e.ts) | P1       | `?` opens help for this view. Suppress page commands until the dialog closes by Escape, button or backdrop. |
| [SHELL-06](../../../tests/e2e/specs/shell.e2e.ts) | P2       | On the web, the IP address shows a link to the same route on localhost.                                     |
| [SHELL-08](../../../tests/e2e/specs/shell.e2e.ts) | P2       | An unknown hash opens Triage.                                                                               |
| [SHELL-10](../../../tests/e2e/specs/shell.e2e.ts) | P2       | On the web, Back and Forward navigate both views and setup steps.                                           |
| [SHELL-13](../../../tests/e2e/specs/shell.e2e.ts) | P1       | Cancelling the view chooser and pressing retired shortcuts leave Triage unchanged.                          |
| [SHELL-14](../../../tests/e2e/specs/shell.e2e.ts) | P1       | A key pressed right after Esc closes the view chooser reaches Triage.                                       |

## Loading and layout

| Scenario                                          | Priority | Expected behavior                                                                                                          |
| ------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| [SHELL-07](../../../tests/e2e/specs/shell.e2e.ts) | P1       | With queue and statistics reads unavailable, show failures in Triage and the header. Enter recovers after service returns. |
| [SHELL-09](../../../tests/e2e/specs/shell.e2e.ts) | P1       | System follows the emulated scheme. Explicit light and dark choices persist across reload without restarting the queue.    |
| [SHELL-11](../../../tests/e2e/specs/shell.e2e.ts) | P2       | At narrow widths, Triage stacks its columns and wraps the toolbar while keeping controls reachable.                        |
| [SHELL-12](../../../tests/e2e/specs/shell.e2e.ts) | P2       | A failed settings read blocks the queue. Retry from Settings or Triage and load the expected view.                         |

## Completion contracts

Register a dialog close listener before dismissing help. Wait for the close
event as well as a hidden dialog before sending a page key. To check a key
that should do nothing, read the page’s hash after keydown processing. The
browser URL event can arrive later.

Count `POST /api/queue` requests only. Establish a positive baseline before
checking that an appearance save leaves it unchanged. After a settings failure,
check zero reads once the error appears and one after a successful retry.
