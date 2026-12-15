# Keyboard shortcuts

Use `Space` to start listening, `↑` and `↓` to change tracks and `←` and `→` to seek.
Press `S` to skip once without deciding. Press `R` to reject the record and take it out of the
queue. `Z` undoes the last decision in the current view.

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
`Cmd+/` for Keys. Use `Ctrl` in place of `Cmd` outside macOS. On Windows and Linux the menu bar
stays hidden. These shortcuts work in text fields, where `Ctrl+Z` undoes a text edit.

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

When Triage offers a saved session, `C` resumes it and `N` starts fresh at the current position.
If the lookup failed, `C` retries it. Until you choose, Digga saves verdicts but pauses position saving.

Triage advances after a decision. A skip leaves the record in the queue. At the end,
`S` revisits passed records and `Enter` starts a round of snoozed records when offered.
During a round, `S` preserves the saved verdict. `Esc` ends the round.

Want and Grail add the pressing to the Discogs wantlist. Changing either to another verdict
or undoing the addition can remove it. Switching between Want and Grail keeps it there.
If a push fails, Digga retries after 5 seconds, 30 seconds and 2 minutes, except on a token
error. The verdict stays in Digga. Press `A` on the want or `G` on the grail in Twelves to
retry. If it is already on Discogs, that key leaves it alone.

Choose a Discogs Maybe list in Settings to enable `M`. Digga saves the verdict locally.
Add the record to the list on Discogs, then choose **Check the list again** in Twelves.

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

After a pointer seek, `←` and `→` adjust the position by one second. `↑` and `↓` still change tracks.
Tab to the slider to adjust its value with all four arrows.

In Triage, hold Shift to highlight the track controls. `Shift+A` marks **Keep**, `Shift+R`
marks **Meh** and `Shift+G` marks **Grail**. Press the same shortcut again to clear the mark.
A mark saves the playing upload and time without advancing or changing the record verdict.
Only videos matched to a track can be marked. The Tracks shelf lists Keep and Grail marks.

In Triage and Twelves, `E` edits the record note, or the track note on Tracks.
`Enter` or leaving the field saves. `Esc` cancels. Outside a field, `Cmd+V` attaches a
YouTube link to a record. In Triage it plays the video. On No audio in Twelves it sends the
record back to the queue.

`P` asks Discogs once for the record on screen and shows the answer with its age ("checked 3
days ago"); pressing it again refreshes it. Digga asks for nothing ahead, so the records you skip
cost Discogs no requests. Videos Discogs has since the dump join the tracklist, and the player
goes on as it was, playing or waiting for Space; only on a record with nothing playable does the
first of them play at once, as a pasted link does.

## Filtering Triage

`/` opens a picker with the labels and artists of the record on screen, the artists of its tracks
included, then the records the last dump load added that are still to dig, and a search field for
any label or artist that has loaded records, and for any seller whose shop was read (Settings, Discogs,
"A seller's shop", or `digga import seller <username>`). `↓` moves from the field to the options, the
arrows choose, Enter digs and Esc cancels, also while the field holds text. The queue then holds
only the records on that label (on any of their labels), by that artist (on the release or on one of
its tracks) or in that seller's shop, still under the filters and in the chosen order, and a banner
counts what is left. Among matching pressings, Digga prefers vinyl without the White Label or Test Pressing format
descriptions, then the Discogs main release, then the pressing with most videos. Promos remain
eligible. This preference never excludes a record by itself. In a shop the record shown is the pressing the seller has, so `A` puts that
pressing on the wantlist, and Discogs' "Shop my wants" finds it there. Esc goes back to the whole
queue. Records passed with `S` return to whichever queue comes next.

To exclude a label from future queues, open `/`, choose **Hide label…** and confirm the
named label. `Z` restores it. Digga saves the first label’s Discogs ID in `filters.excludeLabels`.
Hiding Not On Label also covers self-release variants with their own IDs.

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

Use the Sort controls to change the order. Rejudge only records with an editable Digga verdict.
Imported collection and wantlist entries keep their existing protections. Change track marks
while listening in Triage. At the end of a replay, the original Triage queue resumes.

## Shop

Open **Shop** and enter a seller with `/` or select a saved shop. `Page Up` and `Page Down`
browse copies without saving a decision. Tab to the view controls and use arrows to switch
between **To review**, **Shortlist** and **Skipped**. A decision advances after the save succeeds.

Shopping decisions save immediately without changing wants or verdicts. The subtotal uses
available copies with known prices, separated by currency, before shipping and taxes. Refresh
shop checks the imported inventory again and flags price changes and missing copies. A partial
inventory read reports missing copies as unknown. The shortlist stays in Digga; add chosen copies
to the cart and complete the purchase on Discogs. See [Shopping](SHOPPING.md).

## Setup and Settings

`Enter` takes the enabled primary setup action. In style search it adds the first available
match. Once the load starts or a stopped load leaves records to dig, the view chooser is available.

In Settings, `Cmd+S` saves even while editing a field. `Esc` outside a field returns to the
previous view. If there are unsaved changes, choose Save, Discard or Keep editing.

On reopening Digga, Resume session restores the saved digging filters, player settings, scope,
passes, and position. Playback waits for Space. Start fresh keeps the current queue instead.
Records decided or filtered out since the checkpoint stay out of the resumed normal queue. Replay
rounds can still include decided records. Account settings are not restored by Resume.

## Player behaviours

- Each video starts at `player.startAtFraction` (default 0.5) of `videos.duration_seconds`, or
  of the player's reported duration when the dump has none, and at least 5 s before the end.
- A hidden second player loads the next release's first video muted and pauses at its start
  offset, so a verdict or `S` starts the next release at once. A third one does the same for the
  track `J` moves to, so `J` and auto-advance start the next track at once.
- A release opens on its first video whose tune was not heard before (on any release). `J` and
  auto-advance at the end of a video skip heard tunes, videos that failed, and second uploads of a
  track already played; `J` falls back to heard tunes when nothing else is left. `K` never skips
  heard tunes.
- `POST /api/listen-log` is sent after 4 s of playback and again, with the remaining seconds,
  when the listener leaves the track. The track then counts as heard everywhere it appears. A
  shorter play is sent when the listener leaves it, as not heard: the log keeps it, and the tune
  stays unheard.
- Videos with `embeddable = 0` are left out of the playlist, and the tracklist marks their track
  "won't play". Videos YouTube refuses (error 100, 101, 150) are skipped with a notice. When
  nothing on a release plays, the player shows the `no_audio` state. `Y`
  searches YouTube, `⌘V` with a copied video link attaches it and plays it, `U` records
  `no_audio`, and the verdict keys still work. A pasted link works on any release, not only in
  that state. YouTube Music links work too; a pasted link to another site says "That is not a
  YouTube link." and attaches nothing, and one to a video the release has says "Already attached
  to this release."
- Browsers hold back sound until the page has had a key press or click. Until then the player
  shows "Space: start listening".
- The embed never takes focus or clicks (`inert` hosts, `controls: 0`, `disablekb: 1`), so keys
  always reach Digga.

Settings has independent controls for skipping records imported from browser history and skipping
previously heard tunes during playback. Both are on by default. Digga no longer reads browser
history (decision 171), so the history control shows only for a library that kept `seen` records
from an earlier version. Turning it off returns them to the queue; undo restores that original
history verdict. The heard label
remains visible when automatic skipping is off.

## Implementation

`src/client/commands.ts` defines bindings and builds commands with labels, handlers, availability
and repeat rules. `src/client/keymap.ts` holds verdict and track metadata and keyboard normalization.
The active page supplies command groups to `App.svelte` for dispatch, paste and help. Buttons,
key caps, accessibility attributes and test page objects use the same bindings. There is one layout.
