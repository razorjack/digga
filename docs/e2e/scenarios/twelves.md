# Twelves

Start with [dated decisions](../FIXTURES.md#libraries) for stable shelf order.
Use `bulk` and a restored backup for paging. Use `small-account` and a fake
token for operations that depend on the imported account.

## Shelves and editing

| Scenario                                                   | Priority | Expected behavior                                                                                          |
| ---------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| [TWL-01](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | Keys 1 through 9 switch shelves and show counts. Everything excludes No audio.                             |
| [TWL-02](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | Arrow keys and `J` or `K` scroll the selected row into view, including above the footer in a short window. |
| [TWL-03](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | Page keys turn 160-row pages. Moving down from the last row reaches the next page.                         |
| [TWL-04](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | `S` advances without sorting. The sort control reorders the rows.                                          |
| [TWL-05](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | Filter by label with `/`. Enter leaves the filter applied and Escape clears it.                            |
| [TWL-06](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | Enter and Tab save a note. Escape cancels. Saving empty text removes the note.                             |
| [TWL-08](../../../tests/e2e/specs/twelves-discogs.e2e.ts)  | P2       | Imported wants and owned records without an editable verdict reject rejudgment with a message.             |
| [TWL-13](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | Tracks shows Keep and Grail marks with release and verdict details.                                        |
| [TWL-14](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | From No audio, search YouTube and paste a link. The record returns to Triage.                              |
| [TWL-15](../../../tests/e2e/specs/twelves.e2e.ts)          | P2       | `O` opens the correct release on Discogs.                                                                  |
| [TWL-16](../../../tests/e2e/specs/twelves.e2e.ts)          | P2       | A verdict on an absent release shows its ID and explains that the release hasn’t loaded.                   |
| [TWL-25](../../../tests/e2e/specs/twelves-keyboard.e2e.ts) | P1       | Holding a verdict key changes only the selected record.                                                    |
| [TWL-29](../../../tests/e2e/specs/twelves-controls.e2e.ts) | P1       | Arrow keys operate the focused sort control.                                                               |
| [TWL-35](../../../tests/e2e/specs/twelves.e2e.ts)          | P1       | Sort a shelf of 1,200 records by artist. The selection stays visible.                                      |

## Replay

| Scenario                                                    | Priority | Expected behavior                                                                                                      |
| ----------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| [TWL-12](../../../tests/e2e/specs/twelves.e2e.ts)           | P1       | Enter replays one record. Shift+Enter plays the filtered shelf from that row. The same ranges apply on Snoozed.        |
| [TWL-22](../../../tests/e2e/specs/twelves-replay.e2e.ts)    | P1       | Replay a mark at its saved second in the saved upload without changing the verdict.                                    |
| [TWL-23](../../../tests/e2e/specs/twelves-replay.e2e.ts)    | P1       | Seek to the saved track even when Triage already has that release open.                                                |
| [TWL-26](../../../tests/e2e/specs/twelves-notes.e2e.ts)     | P1       | Replay uses notes just edited in Twelves.                                                                              |
| [TWL-28](../../../tests/e2e/specs/twelves-pressings.e2e.ts) | P1       | Both replay and shelf changes remove and restore the actual wanted pressing.                                           |
| [TWL-30](../../../tests/e2e/specs/replay-verdict.e2e.ts)    | P1       | Replay a snooze, reject it in Twelves, then judge and undo in Triage. Restore the newer rejection.                     |
| [TWL-36](../../../tests/e2e/specs/twelves.e2e.ts)           | P1       | Direct entry reads statistics once. Defer the session read until replay starts and the normal queue until replay ends. |

## Account updates and undo

| Scenario                                                            | Priority | Expected behavior                                                                                                                                       |
| ------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [TWL-07](../../../tests/e2e/specs/twelves-discogs.e2e.ts)           | P1       | Turning a snooze into a want adds the pressing. Changing Want to Grail keeps it. Rejecting removes it.                                                  |
| [TWL-09](../../../tests/e2e/specs/twelves-discogs.e2e.ts)           | P1       | Count missing wants. Retry with `A`, `G` or Add all. Repeating a successful addition sends nothing.                                                     |
| [TWL-10](../../../tests/e2e/specs/twelves-discogs.e2e.ts)           | P1       | Count missing maybes and check the list again. Without a configured list, explain how to choose one and block `M`.                                      |
| [TWL-11](../../../tests/e2e/specs/twelves-discogs.e2e.ts)           | P1       | Undo restores both the local decision and the wantlist change.                                                                                          |
| [TWL-17](../../../tests/e2e/specs/twelves-discogs.e2e.ts)           | P2       | Press `A` and `R` in quick succession. The final state is rejected and off the wantlist.                                                                |
| [TWL-24](../../../tests/e2e/specs/twelves-discogs.e2e.ts)           | P2       | Remove a want on Discogs and reimport. The record leaves Everything, Want and Discogs wantlist.                                                         |
| [TWL-27](../../../tests/e2e/specs/twelves-filtered-wantlist.e2e.ts) | P1       | Add all respects the current shelf search.                                                                                                              |
| [TWL-31](../../../tests/e2e/specs/twelves-progress.e2e.ts)          | P1       | Hold a Discogs update. Local persistence can advance selection while undo waits visibly for the update.                                                 |
| [TWL-32](../../../tests/e2e/specs/alternative-pressings.e2e.ts)     | P1       | Expand an imported want, review uncertain matches and preserve a manual want on undo.                                                                   |
| [TWL-33](../../../tests/e2e/specs/twelves-discogs.e2e.ts)           | P1       | Fail a removal after rejection. Retry on the wantlist shelf with `R`. Undo restores the want.                                                           |
| [TWL-34](../../../tests/e2e/specs/twelves-discogs.e2e.ts)           | P1       | Fail a new want, retry with `A` and undo. Restore the snooze and remove the retried addition.                                                           |
| [TWL-37](../../../tests/e2e/specs/twelves-progress.e2e.ts)          | P1       | Hold the first Add all request. A note and a verdict on another record save immediately. After completion, undo restores its snooze and keeps the note. |

## Completion contracts

Wait for the selected row’s `aria-current` after navigation. For writes, distinguish
local persistence from a queued Discogs update. Wait for the relevant write,
shelf refresh and final message before checking the account. A progress count
or selection change alone is insufficient. Confirm a list refresh through the
completed import and the reloaded shelf. Record notes use the release note
endpoint and track notes use the track verdict endpoint.
