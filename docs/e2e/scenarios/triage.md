# Triage

Use `small` for local decisions and `small-account` with a saved fake token for
wantlist writes unless testing a different account state. See the [fixture catalogue](../FIXTURES.md#the-fixture-catalogue)
and [playback shortcuts](../../user/shortcuts.md#listening-in-triage-and-shop).

## Playback

| Scenario                                                   | Priority | Expected behavior                                                                                                                                  |
| ---------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [TRI-01](../../../tests/e2e/specs/triage.e2e.ts)           | P1       | The first label-sweep record shows release facts, track availability and the next record. The current track changes from cued to playing on Space. |
| [TRI-02](../../../tests/e2e/specs/triage.e2e.ts)           | P0       | Before a gesture the player waits. Space starts audible playback at the configured fraction.                                                       |
| [TRI-03](../../../tests/e2e/specs/triage-player.e2e.ts)    | P1       | Pause, seek and jump by tenths. The slider follows and a jump while paused preserves the pause.                                                    |
| [TRI-04](../../../tests/e2e/specs/triage-player.e2e.ts)    | P1       | `J` skips heard tunes where possible. `K` can revisit them. Both skip refused videos. Ending a video advances until the last track.                |
| [TRI-05](../../../tests/e2e/specs/triage-player.e2e.ts)    | P1       | The next release and next track wait muted on separate decks. Advancing uses the prepared deck without another load.                               |
| [TRI-06](../../../tests/e2e/specs/triage-player.e2e.ts)    | P1       | Four seconds of playback mark a tune heard on other releases. A shorter play is logged without marking it heard.                                   |
| [TRI-36](../../../tests/e2e/specs/triage-player.e2e.ts)    | P1       | Leaving Triage pauses audio and logs the remaining time. Returning preserves the record and undo history.                                          |
| [TRI-37](../../../tests/e2e/specs/triage-player.e2e.ts)    | P2       | A main release can play a repress’s video. The mark belongs to the main release’s track even when its position differs.                            |
| [TRI-41](../../../tests/e2e/specs/triage-player.e2e.ts)    | P2       | Holding an arrow repeats seeks. Holding a verdict key makes one decision.                                                                          |
| [TRI-43](../../../tests/e2e/specs/triage-player.e2e.ts)    | P2       | Block sound after a play request. After 3.5 seconds the player asks for Space.                                                                     |
| [TRI-47](../../../tests/e2e/specs/digging-controls.e2e.ts) | P1       | The legacy history control appears only with `seen` records. Turning it and heard-tune skipping off restores those records and plays heard tunes.  |
| [TRI-54](../../../tests/e2e/specs/triage-player.e2e.ts)    | P1       | Click the seek bar while paused. Down starts the next track.                                                                                       |

## Decisions and notes

| Scenario                                                        | Priority | Expected behavior                                                                                                                    |
| --------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [TRI-07](../../../tests/e2e/specs/triage.e2e.ts)                | P0       | Each verdict key persists the correct status. Want and Grail also update the fake wantlist.                                          |
| [TRI-08](../../../tests/e2e/specs/triage.e2e.ts)                | P1       | With a Maybe list, `M` saves a Maybe. Without one it points to Settings and writes nothing.                                          |
| [TRI-09](../../../tests/e2e/specs/triage-queue.e2e.ts)          | P1       | `S` passes once. At the end of the queue, revisit the passed records.                                                                |
| [TRI-10](../../../tests/e2e/specs/triage.e2e.ts)                | P0       | Undo a verdict, pass and hidden label in reverse order, one per key press.                                                           |
| [TRI-11](../../../tests/e2e/specs/triage.e2e.ts)                | P1       | A repeated keydown cannot decide the next record.                                                                                    |
| [TRI-17](../../../tests/e2e/specs/triage.e2e.ts)                | P1       | Enter saves a note and Escape cancels. Passing, undoing and deciding keep the saved text.                                            |
| [TRI-18](../../../tests/e2e/specs/triage-player.e2e.ts)         | P1       | `Shift+A`, `Shift+R` and `Shift+G` toggle marks on the playing track. Tracks lists Keep and Grail only.                              |
| [TRI-30](../../../tests/e2e/specs/triage-queue.e2e.ts)          | P1       | A snoozed round starts from the end of the queue. A new verdict replaces the snooze, passing preserves it and Escape ends the round. |
| [TRI-46](../../../tests/e2e/specs/triage-notes.e2e.ts)          | P1       | A note saved without a verdict survives reload.                                                                                      |
| [TRI-48](../../../tests/e2e/specs/triage-pressing-notes.e2e.ts) | P1       | Show another pressing’s note only until this pressing gets its own.                                                                  |
| [TRI-50](../../../tests/e2e/specs/note-verdict.e2e.ts)          | P1       | Clicking a verdict with an open editor saves the note against the original release.                                                  |

## Discogs writes

| Scenario                                                        | Priority | Expected behavior                                                                                                                          |
| --------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [TRI-12](../../../tests/e2e/specs/triage.e2e.ts)                | P0       | Send the record note with a want. A want without notes or marks has no request body.                                                       |
| [TRI-13](../../../tests/e2e/specs/triage.e2e.ts)                | P0       | A want reaches Discogs without a timer. Undo removes the pressing.                                                                         |
| [TRI-14](../../../tests/e2e/specs/triage-discogs.e2e.ts)        | P1       | Grail sends the marked Grail and Keep positions in track order within each group, then the record note.                                    |
| [TRI-15](../../../tests/e2e/specs/triage-discogs.e2e.ts)        | P1       | Fail the initial push and all three retries. Keep the verdict locally and flag the missing want in Twelves.                                |
| [TRI-16](../../../tests/e2e/specs/triage-discogs.e2e.ts)        | P2       | With a username and a mismatched token, show the account problem. A refused write has no automatic retry.                                  |
| [TRI-39](../../../tests/e2e/specs/triage-discogs.e2e.ts)        | P1       | Hold the addition, undo locally and release it. Discogs receives the removal only after the addition finishes.                             |
| [TRI-45](../../../tests/e2e/specs/triage-discogs.e2e.ts)        | P1       | Fail one addition. After the five-second wait the retry succeeds and clears the error.                                                     |
| [TRI-51](../../../tests/e2e/specs/alternative-pressings.e2e.ts) | P1       | Enable alternatives. Add the retail version and matching promo, exclude the different mix and preserve a pre-existing white label on undo. |

## Filters and queue changes

| Scenario                                               | Priority | Expected behavior                                                                                                                      |
| ------------------------------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [TRI-19](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | Confirm hiding the first label, check Settings and undo. Its records return.                                                           |
| [TRI-20](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | The picker offers current labels, track artists and new arrivals. Enter selects the first label and Escape returns to the full queue.  |
| [TRI-21](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | Search lists sellers before labels and artists. Show no matches for unknown text. Escape closes the picker even with a nonempty field. |
| [TRI-22](../../../tests/e2e/specs/triage-queue.e2e.ts) | P2       | Exhaust a scope and revisit its passed records. Escape restores the full queue.                                                        |
| [TRI-31](../../../tests/e2e/specs/triage-queue.e2e.ts) | P2       | A completed load that kept nothing offers Settings.                                                                                    |
| [TRI-32](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | Filters matching nothing show the loaded record count to distinguish an empty queue from an empty library.                             |
| [TRI-34](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | Continue in order across a batch boundary.                                                                                             |
| [TRI-35](../../../tests/e2e/specs/triage-queue.e2e.ts) | P2       | A queue-changing save restarts the same scope. Seek length and color changes preserve the current record.                              |
| [TRI-38](../../../tests/e2e/specs/triage-queue.e2e.ts) | P2       | Compare `small` with `small-account`. An undated release on a wanted label qualifies only in the latter.                               |
| [TRI-40](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | The seller scope presents a stocked pressing. Want adds that release ID.                                                               |
| [TRI-49](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | Hide a self-release label during a snoozed round. Continue without its records, then undo and restore them.                            |
| [TRI-52](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | Rejecting the only item in a batch of one loads the next record in order.                                                              |
| [TRI-53](../../../tests/e2e/specs/triage-queue.e2e.ts) | P1       | With the clock paused, replace a matching query. Enter uses the latest text, even before the debounce expires.                         |

## Audio and lookup failures

| Scenario                                                 | Priority | Expected behavior                                                                                                                                         |
| -------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [TRI-23](../../../tests/e2e/specs/triage-discogs.e2e.ts) | P1       | `P` shows progress, market data and new links. If nothing played before, start the new video.                                                             |
| [TRI-24](../../../tests/e2e/specs/triage-discogs.e2e.ts) | P2       | A missing Discogs release produces an error without replacing existing market data or tracks.                                                             |
| [TRI-25](../../../tests/e2e/specs/triage-discogs.e2e.ts) | P1       | `O` opens the release and `Y` searches YouTube for the artist and title.                                                                                  |
| [TRI-26](../../../tests/e2e/specs/triage-player.e2e.ts)  | P1       | Pasting a YouTube link attaches it and starts playback on a matched track or under Other videos.                                                          |
| [TRI-27](../../../tests/e2e/specs/triage-player.e2e.ts)  | P1       | A release without videos offers search, paste and Unplayable. Other verdicts still work.                                                                  |
| [TRI-28](../../../tests/e2e/specs/triage-player.e2e.ts)  | P1       | Skip a refused video with a notice. Explain when all fail. Never load a video marked non-embeddable.                                                      |
| [TRI-29](../../../tests/e2e/specs/triage-queue.e2e.ts)   | P2       | Paste on No audio to clear the verdict and make the record eligible again without reloading.                                                              |
| [TRI-33](../../../tests/e2e/specs/triage-queue.e2e.ts)   | P1       | After a tracklist read fails, Enter retries and displays the tracks.                                                                                      |
| [TRI-42](../../../tests/e2e/specs/triage-discogs.e2e.ts) | P1       | Decide ten records without a Discogs lookup. The first manual price check requests release data.                                                          |
| [TRI-44](../../../tests/e2e/specs/triage-queue.e2e.ts)   | P1       | After attaching audio in Twelves, an active queue keeps its current record and updates the next one. A deferred queue picks up the change on first entry. |

## Completion contracts

- Wait for local verdict and undo responses and the last action’s busy state.
  A Discogs write ends separately, after the wantlist response and final message.
  For TRI-39 arm the removal listener before releasing the held addition.
- Pause the clock before the initial push for TRI-15 and TRI-45. Advance one
  announced delay at a time. Wait for mark and listen posts before inspecting
  their bodies or leaving the page.
- A price refresh ends after the enrichment response and the market line clears
  its busy state. A label change requires the settings write and subsequent queue
  read. Match scope searches to the current text and queue reads to the selected
  scope, including the unscoped read on exit.
