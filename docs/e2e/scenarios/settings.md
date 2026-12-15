# Settings

Use the [Settings page object](../../../tests/e2e/pages/settings.ts). Choose
`small-account` for imported membership and configure token state separately.

## Drafts, filters and playback

| Scenario                                                        | Priority | Expected behavior                                                                                            |
| --------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| [SET-01](../../../tests/e2e/specs/settings.e2e.ts)              | P1       | Load saved values. Discard restores them. Save by button or shortcut persists across reload.                 |
| [SET-02](../../../tests/e2e/specs/settings.e2e.ts)              | P1       | Preview the queue count before committing a filter.                                                          |
| [SET-03](../../../tests/e2e/specs/settings.e2e.ts)              | P1       | Invalid batch size or seek step disables saving and attaches the error to the field.                         |
| [SET-04](../../../tests/e2e/specs/settings.e2e.ts)              | P1       | Enter hidden labels by line. Saving excludes them. Labels hidden in Triage retain their IDs.                 |
| [SET-05](../../../tests/e2e/specs/settings.e2e.ts)              | P2       | Check one loaded style to restrict the queue to it.                                                          |
| [SET-06](../../../tests/e2e/specs/settings.e2e.ts)              | P2       | Changing strategy changes the first record. A shuffle stays stable over reload.                              |
| [SET-07](../../../tests/e2e/specs/settings.e2e.ts)              | P1       | Starting fraction and seek length affect playback.                                                           |
| [SET-24](../../../tests/e2e/specs/settings.e2e.ts)              | P2       | Escape outside a text field returns to the previous view.                                                    |
| [SET-25](../../../tests/e2e/specs/settings-years.e2e.ts)        | P1       | Clear the load years and set them again.                                                                     |
| [SET-26](../../../tests/e2e/specs/settings-styles.e2e.ts)       | P1       | Deselecting every style matches zero records.                                                                |
| [SET-27](../../../tests/e2e/specs/settings.e2e.ts)              | P1       | Leave with a dirty draft. Keep editing preserves it, Discard drops it and Save applies it before navigation. |
| [SET-28](../../../tests/e2e/specs/settings-jobs-unsaved.e2e.ts) | P1       | Jobs require a saved or discarded draft.                                                                     |

## Discogs

| Scenario                                                   | Priority | Expected behavior                                                                                                   |
| ---------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------- |
| [SET-08](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P1       | Accept and remove a valid token. A refused replacement cannot become the saved token.                               |
| [SET-09](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P1       | An environment token disables editing and causes the server to reject a replacement.                                |
| [SET-10](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P1       | Check account status with and without credentials. Opening with an account reads identity and lists once each.      |
| [SET-11](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P1       | List selection includes public and private lists. The saved Maybe list enables `M` and survives reopening.          |
| [SET-12](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P2       | A price check requests the selected currency and displays its symbol.                                               |
| [SET-13](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P1       | Collection and wantlist imports finish with counts and populate Twelves.                                            |
| [SET-14](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P1       | Cancel an import during a held request. It stops before the fake responds.                                          |
| [SET-15](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P2       | Require a saved Maybe list before import. Loading a shop adds the seller to the Triage picker.                      |
| [SET-22](../../../tests/e2e/specs/settings-discogs.e2e.ts) | P2       | Refuse an account switch with existing imports. Confirm removal of imported data, then connect a different account. |

## Catalogue and recovery

| Scenario                                           | Priority | Expected behavior                                                                                                                                      |
| -------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [SET-16](../../../tests/e2e/specs/settings.e2e.ts) | P1       | List file sizes and usage. Confirm before deleting. Disable conflicting actions during dump jobs.                                                      |
| [SET-17](../../../tests/e2e/specs/settings.e2e.ts) | P1       | Update from August to September in one job. Show progress, three additions and one missing release.                                                    |
| [SET-18](../../../tests/e2e/specs/settings.e2e.ts) | P2       | Load from the suggested filenames with a limit and dry run. Verify no catalogue changes persist.                                                       |
| [SET-19](../../../tests/e2e/specs/settings.e2e.ts) | P2       | Relaunch with decisions and check that Settings lists the daily backup.                                                                                |
| [SET-20](../../../tests/e2e/specs/settings.e2e.ts) | P1       | Download JSON and both CSV exports and inspect saved verdicts and marks.                                                                               |
| [SET-21](../../../tests/e2e/specs/settings.e2e.ts) | P1       | When a release acquires a master in September, the verdict follows the record.                                                                         |
| [SET-23](../../../tests/e2e/specs/settings.e2e.ts) | P2       | Make the backup directory read-only on a supported host. Display the scheduled failure until a manual backup succeeds. Restore permissions in cleanup. |

## Completion contracts

For a save, wait for the settings response and saved state. Expect a queue read
only when the change and active session require one. Check appearance on the
root element. For a token write, wait until the button is available again.
A job ID proves only that the job started. Wait for the final row and refreshed
data. Register a confirmation listener before deleting a dump or removing
imports, then check both the response and the updated list.
