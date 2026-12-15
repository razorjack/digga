# Persistence and concurrency

Use [the host lifecycle methods](../HARNESS.md#the-app-host) to distinguish a
page reload, process restart, crash and fresh library. Wait for the startup
database copy to finish before invoking a manual backup that writes the same file.

## Storage and restart

| Scenario                                              | Priority | Expected behavior                                                                                                                             |
| ----------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| [PER-01](../../../tests/e2e/specs/persistence.e2e.ts) | P0       | Snooze a record with a note and Keep mark. Both a page reload and a relaunch preserve all three.                                              |
| [PER-02](../../../tests/e2e/specs/persistence.e2e.ts) | P2       | Change a note and verdict in Twelves. Back up, restore the decisions into a fresh library and verify the shelves after relaunch.              |
| [PER-03](../../../tests/e2e/specs/persistence.e2e.ts) | P2       | Hold an import page. A crash leaves the job interrupted on restart. A graceful stop cancels it without waiting for the response.              |
| [PER-04](../../../tests/e2e/specs/persistence.e2e.ts) | P0       | Abort a local verdict before the server receives it. Restore the record, send nothing to Discogs and let the next attempt succeed.            |
| [PER-05](../../../tests/e2e/specs/persistence.e2e.ts) | P1       | On the web, restart the server on the same port. The open page keeps its session and saves the next verdict.                                  |
| [PER-11](../../../tests/e2e/specs/persistence.e2e.ts) | P2       | Refuse a second writer while allowing stats and backup. A crashed owner’s lock must not prevent restart.                                      |
| [PER-12](../../../tests/e2e/specs/persistence.e2e.ts) | P2       | Restore a SQLite backup into another library. Check the preserved previous database and schema report, then verify the snooze, note and mark. |

## Resume and competing tabs

| Scenario                                                  | Priority | Expected behavior                                                                                                                             |
| --------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| [PER-09](../../../tests/e2e/specs/resume-session.e2e.ts)  | P1       | Resume restores passes, upload and playback position. Audio remains paused.                                                                   |
| [PER-10](../../../tests/e2e/specs/persistence.e2e.ts)     | P2       | In two tabs, edit a stale snooze or undo it after the other tab changed it. Refuse both stale operations with 409 and keep the newer verdict. |
| [PER-13](../../../tests/e2e/specs/resume-settings.e2e.ts) | P1       | Hide a label between checkpoints. Resume keeps it hidden, clears the confirmation and leaves playback paused.                                 |
| [PER-14](../../../tests/e2e/specs/persistence.e2e.ts)     | P1       | Show an undecided record in two tabs. Snooze it in one. Rejecting in the other returns 409 and the export retains the snooze.                 |
| [PER-15](../../../tests/e2e/specs/resume-session.e2e.ts)  | P1       | Fail session lookup, explain paused position saving and retry with `C`. After a checkpoint and reload, `N` starts a new session ID.           |

## Completion contracts

For a failed local write, wait for visible recovery before checking the request
history. Compare both the page’s Discogs requests and the fake’s log against the
baseline taken after initialization. For competing edits, wait for the first
save before attempting the stale operation and read back the final persisted
state. Use `newLibrary` and `relaunch({ library })` for fresh restore checks.
