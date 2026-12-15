# First run

Use the `empty` template and set the online listing before opening the app.
[Dump checkpoints](../FIXTURES.md#dump-checkpoints) hold the loader at a known
point while the test checks state. See [setup access](../../development/architecture.md#first-run)
for the difference between navigation and the **Start digging** button.

## Catalogue and connection

| Scenario                                                  | Priority | Expected behavior                                                                                                                     |
| --------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| [SETUP-01](../../../tests/e2e/specs/setup.e2e.ts)         | P0       | Complete setup from defaults and save a verdict. During loading, `V` then `1` uses the records already counted.                       |
| [SETUP-02](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | An empty library opens step one with no page navigation.                                                                              |
| [SETUP-03](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | Show the date, estimated size, destination and free space before downloading.                                                         |
| [SETUP-04](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | Fail the listing request. Explain the problem and recover on Try again.                                                               |
| [SETUP-05](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | A listing larger than free space disables download and explains how to free space. A fixed dumps directory prevents folder selection. |
| [SETUP-06](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | Reuse a complete local file without requesting another transfer.                                                                      |
| [SETUP-07](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | The download continues behind steps two and three. Reload and back navigation preserve the step.                                      |
| [SETUP-08](../../../tests/e2e/specs/setup-discogs.e2e.ts) | P1       | A valid token shows the owner, collection and wantlist sizes and currency.                                                            |
| [SETUP-09](../../../tests/e2e/specs/setup-discogs.e2e.ts) | P1       | A refused token stays unsaved. Its field error persists until editing resumes.                                                        |
| [SETUP-10](../../../tests/e2e/specs/setup-discogs.e2e.ts) | P2       | With only a username, a want stays local. The push fails once and Twelves shows the missing want.                                     |
| [SETUP-11](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | Skip the connection. The style step has no account suggestions.                                                                       |
| [SETUP-13](../../../tests/e2e/specs/setup-discogs.e2e.ts) | P1       | Continue starts both imports and opens the style picker while they run.                                                               |
| [SETUP-34](../../../tests/e2e/specs/setup-discogs.e2e.ts) | P1       | A nonexistent username produces a field error and stays unsaved.                                                                      |

## Selection and loading

| Scenario                                                  | Priority | Expected behavior                                                                                               |
| --------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------- |
| [SETUP-14](../../../tests/e2e/specs/setup-discogs.e2e.ts) | P1       | Completed imports suggest the account’s styles, year range and estimate.                                        |
| [SETUP-15](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | Search, add and remove styles. Check related suggestions, vinyl counts and the wider load range.                |
| [SETUP-16](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | Missing styles and reversed years prevent loading. Associate the problem with the invalid field.                |
| [SETUP-17](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | Save styles, years, formats and load years before starting a load. Read the choices back through settings.      |
| [SETUP-18](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | Hold at `100-to-dig`. Show both progress values, committed counts, latest release and header progress.          |
| [SETUP-19](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | With the transfer still held, statistics agree with the checkpoint. Both jobs run and no completed dump exists. |
| [SETUP-20](../../../tests/e2e/specs/setup-discogs.e2e.ts) | P2       | Hold the wantlist import. The load waits unless the user chooses Start loading now.                             |
| [SETUP-21](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | Below 500 records, keep Start digging disabled during loading. Page navigation still works.                     |
| [SETUP-23](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | A finished load updates the heading and announces completion once. Offer deletion of the downloaded file.       |
| [SETUP-24](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | Change your picks stops the load and preserves decisions. Reopen the picker with the saved choices.             |
| [SETUP-29](../../../tests/e2e/specs/setup.e2e.ts)         | P2       | When no records match, offer to change the selection.                                                           |
| [SETUP-30](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P1       | A library with a finished load opens Triage even at the setup URL.                                              |
| [SETUP-31](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | Exhaust the available batch during loading. Show the next record when more arrive.                              |
| [SETUP-33](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | A completed selection with fewer than 500 records enables Start digging.                                        |

## Failure and resume

| Scenario                                                  | Priority | Expected behavior                                                                                                                                          |
| --------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [SETUP-25](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | Interrupt the transfer before and during loading. Show where it stopped, keep committed work and restart the download.                                     |
| [SETUP-26](../../../tests/e2e/specs/setup.e2e.ts)         | P2       | Return a bad checksum while a load holds the partial file. Retry once automatically and reread the replacement. After two mismatches require a user retry. |
| [SETUP-27](../../../tests/e2e/specs/setup.e2e.ts)         | P1       | Quit during loading. Load again starts at the beginning.                                                                                                   |
| [SETUP-28](../../../tests/e2e/specs/setup-discogs.e2e.ts) | P1       | Reopen at the first unfinished step with the saved account and picks. A held import must not block opening.                                                |
| [SETUP-32](../../../tests/e2e/specs/setup-steps.e2e.ts)   | P2       | If the download itself detects insufficient space, fail before writing bytes and explain why.                                                              |

## Completion contracts

Check the hash, current step and heading together. Connect completes after the
token and profile responses and the enabled control. Wait for each requested
import to start. Commit a year field by leaving it. A successful submission
requires the settings response and the appropriate load state. On retry, check
the replacement job IDs and the removal of the error. Wait for the completed
crate heading before checking final counts or file actions.
