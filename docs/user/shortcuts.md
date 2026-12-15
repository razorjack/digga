# Keyboard shortcuts

Use `Space` to start listening, `↑` and `↓` to change tracks and `←` and `→` to seek.
Press `S` to skip once without deciding. Press `R` to reject the record and take it out of the
queue. `Z` undoes the last decision in the current view.

Use `Ctrl` in place of `Cmd` on Windows and Linux throughout this guide.

## Navigation

| Keys                      | Action                                                                          |
| ------------------------- | ------------------------------------------------------------------------------- |
| `V`, then `1`, `2` or `3` | Choose Triage, Twelves or Shop. The chooser waits until you choose or cancel.   |
| `,`                       | Open Settings.                                                                  |
| `?`                       | Show or hide the keys available here.                                           |
| `Esc`                     | Cancel a dialog or editor, leave a filter or replay, or return from Settings.   |
| `/`                       | Filter the Triage queue, search a Twelves shelf or focus the Shop seller field. |

Text fields, menus and dialogs take their own keys. Tab to a control to use its native keys.
In Twelves and Shop, press `Esc` to leave a focused radio group and use the arrows on the page.
Holding a key repeats seeks and shelf navigation. Decisions and track marks fire once per press.

The desktop app also has `Cmd+1`, `Cmd+2` and `Cmd+3` for views, `Cmd+,` for Settings and
`Cmd+/` for Keys. On Windows and Linux the menu bar stays hidden.
These shortcuts work in text fields, where `Cmd+Z` undoes a text edit.

## Record decisions

| Key | Triage                               | Twelves                                    | Shop                                          |
| --- | ------------------------------------ | ------------------------------------------ | --------------------------------------------- |
| `A` | Add to wants                         | Change to Want                             | Shortlist a copy or keep it there             |
| `S` | Skip once                            | Move down one row                          | Next copy without deciding                    |
| `R` | Reject                               | Reject and remove from the verdict shelves | Reject a copy or remove it from the shortlist |
| `G` | Grail and add to wants               | Change to Grail                            |                                               |
| `M` | Maybe                                | Change to Maybe                            |                                               |
| `L` | Listen later                         | Move to Snoozed                            |                                               |
| `U` | Unplayable                           | Move to No audio                           |                                               |
| `Z` | Undo a verdict, skip or hidden label | Undo the last shelf change                 | Undo the last shopping decision               |

Triage advances after a decision. A skip leaves the record in the queue. At the end,
`S` revisits passed records and `Enter` starts a round of snoozed records when offered.
During a round, `S` preserves the saved verdict. `Esc` ends the round.

With a token, Want and Grail also update your [Discogs wantlist](discogs.md#what-changes-on-discogs).
Choose a Maybe list in Settings to enable `M`.

## Resume a session

When Triage offers a saved session, press `C` to restore your digging filters,
player settings, active filter, passes and position. Press `Space` to play.
Account settings stay as they are. Records you’ve since decided or filtered out
stay out of the normal queue. A replay can still include decided records.

Press `N` to start fresh with the current queue. If the lookup failed, `C`
retries it. Until you choose, Digga saves verdicts but pauses position saving.

## Listening in Triage and Shop

| Keys                   | Action                                                                           |
| ---------------------- | -------------------------------------------------------------------------------- |
| `Space`                | Start, pause or resume playback.                                                 |
| `↑` / `↓` or `K` / `J` | Previous or next playable track on this release.                                 |
| `←` / `→`              | Seek by the configured step, 10 seconds by default.                              |
| `0`, `1` through `9`   | Jump to the start, or 10% through 90% of the video. A paused video stays paused. |
| `O`                    | Open the release on Discogs, or the listing in Shop.                             |
| `Y`                    | Search YouTube for the artist and title.                                         |
| `P`                    | Check price, statistics and videos in Triage or refresh audio links in Shop.     |
| `Enter`                | Retry a failed load when offered.                                                |

After you click the seek bar, `←` and `→` adjust the position by one second. `↑` and `↓` still change tracks.
Tab to the slider to adjust its value with all four arrows.

In Triage, hold Shift to highlight the track controls. `Shift+A` marks **Keep**, `Shift+R`
marks **Meh** and `Shift+G` marks **Grail**. Press the same shortcut again to clear the mark.
A mark saves the playing upload and time without advancing or changing the record verdict.
Only videos matched to a track can be marked. The Tracks shelf lists Keep and Grail marks.

In Triage and Twelves, `E` edits the record note, or the track note on Tracks.
`Enter` or leaving the field saves. `Esc` cancels. Outside a field, `Cmd+V` attaches a
YouTube link to a record. In Triage it plays the video. On No audio in Twelves it sends the
record back to the queue.

Digga counts a tune as heard after four seconds. In Triage, moving forward
favors unheard tunes by default, even across different releases. Press `K` to
go back to a heard tune or change this preference in **Settings → Digging**.
Shop includes previously heard tunes.

## Filtering Triage

Press `/` to choose a label or artist from the current record, see additions from
the last load, or search for a different label, artist or imported seller. Press
`↓` to enter the results, then `Enter` to choose. `Esc` cancels the picker or leaves
an active filter. Your saved digging filters still apply.

An artist search includes track credits. In a seller’s queue, `A` adds the pressing
that seller stocks. To hide a label from future queues, choose **Hide label…** and
confirm. Press `Z` to undo, or remove it from **Hidden labels** in Settings.
Hiding Not On Label covers its self-release variants.

## Twelves

| Keys                    | Action                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------- |
| `1` through `9`         | Everything, Want, Discogs wantlist, Owned, Maybe, Grail, Snoozed, Tracks, No audio. |
| `↑` / `↓` or `K` / `J`  | Move between rows, including across page boundaries.                                |
| `Page Up` / `Page Down` | Previous or next page of up to 160 records.                                         |
| `/`                     | Focus the filter. `Enter` leaves the filter applied and `Esc` clears it.            |
| `Enter`                 | Replay only this record, including on Snoozed. On Tracks, replay the saved moment.  |
| `Shift+Enter`           | Replay from this record to the end of the filtered shelf. Unavailable on Tracks.    |
| `Esc` during replay     | Return to the shelf, sort, filter, selection and scroll position.                   |
| `O` / `Y`               | Open the release on Discogs or search YouTube. Tracks supports `O`.                 |

Use the Sort controls to change the order. You can change a verdict you made in Digga.
An imported collection or wantlist entry alone has no verdict to edit. Change track
marks while listening in Triage. At the end of a replay, the original Triage queue resumes.

## Shop

Press `/` to find a seller. `Page Up` and `Page Down` browse copies without deciding.
Tab to the view controls and use the arrows to switch between **To review**,
**Shortlist** and **Skipped**. See [shopping shortcuts and totals](shopping.md).

## Setup and Settings

`Enter` takes the enabled primary setup action. In style search it adds the first available
match. Once the load starts or a stopped load leaves records to dig, the view chooser is available.

In Settings, `Cmd+S` saves even while editing a field. `Esc` outside a field returns to the
previous view. If there are unsaved changes, choose Save, Discard or Keep editing.
