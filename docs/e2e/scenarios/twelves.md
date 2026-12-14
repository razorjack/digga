# Twelves [`small` or `small-account`, with given verdicts]

Read this when working on twelves coverage. Follow the [E2E rules](../../E2E_TESTING.md#rules-for-agents-writing-e2e-tests)
and [authoring guidance](../AUTHORING.md). [Scenario conventions and other families](README.md).

## TWL-01

Priority: **P1**.

Given: `small-account`.

Keys `1` to `9` pick the shelves; each option's name has the shelf's count, from the given verdicts,
a keep and a meh mark, and `dj`'s imported collection and wantlist; Everything leaves out no audio;
an empty shelf (Grail) shows its text

## TWL-02

Priority: **P1**.

`J`, `K`, `↓`, `↑` move `aria-current` and scroll the row into the window, below the sticky
column headers and above the shelf's footer: with every small record snoozed, `J` to the last row leaves its middle uncovered
(`document.elementFromPoint()`); on the Tracks shelf in a 480 px window, `J` to the fifth track does
the same

## TWL-03

Priority: **P1**.

Paging [`bulk`, 1,200 verdicts restored with `digga restore` before the server starts]: 160 rows a
page; `Page Down` and `Page Up` turn; `K` on page 2's first row goes back to page 1's last, and `J` crosses into
the next page; "Shelf pages" says "161–320 of 1,200 records"; the last page holds 80

## TWL-04

Priority: **P1**.

`S` advances the selection without sorting. After clicking Label, three records judged in the reverse of their labels' order go from newest
first to label order

## TWL-05

Priority: **P1**.

Filter by label, press Enter to keep the filter, select a row and replay it.
Esc restores the filter and selection. Esc outside or inside the field clears the filter.

## TWL-06

Priority: **P1**.

Enter and Tab save a record note. Esc cancels a changed draft. An empty note removes it.
Verify both records after a reload and in the decisions export.

## TWL-07

Priority: **P1**.

Given: `small-account` with a saved token.

Re-judging, each from its own given state: a want of a release on `dj`'s wantlist re-judged a grail
stays on it (the fake gets nothing); the same want re-judged a skip: the fake gets `DELETE`, the row
leaves the shelves, and the export says skip; a snooze re-judged a want: the fake gets `PUT`

## TWL-08

Priority: **P2**.

Given: `small-account`.

Wantlist and owned records refuse re-judging with a flash: `R` on `dj`'s want and `A` on the
collected release say "This record comes from your Discogs wantlist or collection. Change it on Discogs, or judge it
when Triage plays it.", the
stamps stay, and no `POST /api/verdicts` is sent

## TWL-09

Priority: **P1**.

Given: `small-account` with a saved token.

Wants and grails missing from the wantlist carry the marker and the banner count; `A` retries a want
and `G` a grail; `A` again on the want now on the wantlist reads "Already on your Discogs wantlist."
and sends no write; with two or more on the shelf, "Add all N" pushes each, in order, and the banner
says everything is on the wantlist

## TWL-10

Priority: **P1**.

Given: `small-account`.

Without a configured list, `M` explains how to enable Maybe. With list 9001 and a saved token,
**Check the list again** reads the list and clears the markers for maybes found on Discogs.

## TWL-11

Priority: **P1**.

Given: `small-account` with a saved token.

`Z` undoes the last change, a snooze re-judged a want: the snooze comes back with its date, and the
fake gets `DELETE` after the `PUT`

## TWL-12

Priority: **P1**.

Enter replays only the selected record on Everything and Snoozed. Shift+Enter replays from
that record through the end of the shelf. Esc returns to the previous shelf and selection.

## TWL-13

Priority: **P1**.

The Tracks shelf lists grail and keep marks, not meh ones, with release and verdict; `E` edits a
track note; verdict keys explain that marks change in Triage and send nothing

## TWL-14

Priority: **P1**.

Given: `labels: Echo Chamber`.

The No audio shelf: `Y` opens a YouTube search; `app.paste()` attaches a link and the record leaves
the shelf for the queue (`/api/queue`)

## TWL-15

Priority: **P2**.

`O` opens the selected release on discogs.com (`expectExternalOpen`)

## TWL-16

Priority: **P2**.

Given: a decisions backup restored before the server starts, with a snooze for `NOT_IN_ANY_DUMP`
(`r:9001`, `dj`'s second want, which no dump has).

A verdict for a release in no dump reads "Release not loaded (Discogs release …)", with the
verdict's own
key, and its row has no `data-release-id`; Enter on it says Triage cannot play it

## TWL-17

Priority: **P2**.

Given: `small-account` with a saved token, and a snooze.

`A` then `R` pressed at once end as a rejection, off the wantlist (decision 62): the page sends the
want's verdict and push, then the skip's verdict and the wantlist removal, in that order; the fake
gets the `DELETE` after the `PUT` has answered, the export says skip, and the flash says the record
was taken off the wantlist

## TWL-18

Retired: the shelf no longer has a sandbox mode to switch (decision 150 in `docs/DECISIONS.md`).

## Completion contracts

- Queued changes immediately show persistent activity text, with a count of changes waiting
  behind the active one. This text is progress, not completion. The final flash appears after
  the shelf reload. A saved local verdict can move selection while its Discogs update is pending.
- Twelves' actions end the same way (`pages/twelves.ts`). Its flash shows only after the work it
  reports: a re-judgement saves the verdict, then adds to or takes from the Discogs wantlist, then
  loads the shelf again and shows the flash. So a re-judgement ends once `POST /api/verdicts` and
  the `GET /api/twelves` after it have answered and the flash says where the record went; a
  change to the wantlist has reached the fake by then, since the server answers the page only
  after the fake has answered it. A record note ends once its `PUT /api/releases/:id/note` has
  answered and the flash reads "Note saved. Z undoes it." or "Note removed. Z undoes it.";
  a track note ends once `POST /api/track-verdicts` has answered and the flash reads
  "Note saved." or "Note removed."; `A`
  or `G` on a want already judged so (a retry) once `POST /api/discogs/wantlist/:id` and the reload
  after it have answered and the flash says it was added; "Add all" once the flash counts what
  was added, after the last push and the reload; **Check the list again** once its `POST /api/jobs/import/list` has
  answered and the flash says what the list holds, after the job has ended and the shelf has
  loaded; `Z` once the restored verdict and the reload have answered and the flash says "Undone";
  a paste once `POST /api/releases/:id/videos` and the reload have answered and the flash says the
  link is attached; `J`, `K`, the arrows and the page turns once another row has
  `aria-current="true"`; Enter on a snoozed record once Triage shows the record under the round's
  banner. A flash with no request behind it, such as a verdict key on the Tracks shelf, comes from
  the key press itself, so the check that nothing was sent can follow it at once. Changes pressed
  without a wait run one after the other (TWL-17), so the last one's requests and the flash after
  it end them all: for a want re-judged a skip, the wantlist removal and the `GET /api/twelves`
  after it.

## TWL-22

Priority: **P1**.

A keep mark on an accepted record stores an upload and second. Enter from Tracks opens that exact
upload at that second. Esc restores the previous digging queue, with the accepted verdict unchanged.

## TWL-23

Priority: **P1**.

A marked track belongs to the undecided release already on the triage desk. Open Tracks and replay
it: the player switches from the first track to the saved upload and second, without a verdict.

## TWL-24

Priority: **P2**.

Given: `small-account` with a saved token, and a want of the release `dj`'s wantlist holds.

An import that misses an item ends it (decision 137). The release is taken off the fake's wantlist,
as on discogs.com; Settings' Wantlist import ends done, its job counts one item removed
(`/api/jobs/:id`), and its row ends "1 gone from Discogs", as `digga import wantlist` says it. Twelves then shows the record on none of Everything, Want and Discogs wantlist,
so nothing offers to push it again; the export keeps the want, and the record stays out of the
queue. `tests/importers.test.ts` and `tests/twelves.test.ts` cover the marking and the shelf rules;
this row checks them together, from the job Settings starts to the shelves the server's
`removed_at` feeds

## TWL-25

Priority: **P1**.

Given: `small` with two snoozed records. Holding the reject key changes only the first record,
even after the shelf selects the next one. Repeated keydown events send no further verdicts;
the remaining record stays snoozed in the shelf and the API. Navigation keys may still repeat.

## TWL-26

Priority: **P1**.

Given: `small` with a snoozed record. Replay it, save a note in Triage, leave the round and edit
that note in Twelves. Replaying again shows the latest note, including in the note editor.

## TWL-27

Priority: **P1**.

Given: `small-account` with a saved token and three wants missing from Discogs. Search for the label
shared by two of them. The bulk action counts and adds only those two; the hidden want stays off
Discogs, as the fake's requests and the Twelves API confirm.

## TWL-28

Priority: **P1**.

Given: `small-account` with a saved token, an accepted main pressing and its shop repress on the
Discogs wantlist. Reject and undo, both from the shelf and during replay. The fake receives a
removal and restoration for the shop repress; the main pressing is never added. The API retains
the accepted verdict and the actual wanted release ID.

## TWL-29

Priority: **P1**.

Given: `small`. Focus the newest sort radio. Right selects label and Left selects newest again.
The page's record and page navigation must yield to native controls' arrow keys.

## TWL-30

Priority: **P1**.

Given: `small` with a snoozed record. Replay it, return to Twelves and reject it, then return to
Triage without starting another replay. Judge and undo. The record retains the rejection made in
Twelves, not the snooze cached when the replay began.

## TWL-31

Priority: **P1**.

Given: `small-account` with a saved token and three snoozed records. Re-judge the middle record
as a want while the fake holds the wantlist request. The saved record leaves the shelf, selection
moves to its neighbour, and navigation remains available. The status says the verdict was saved
and Discogs is still being updated; the API confirms a saved want without a wantlist membership.
Pressing undo shows one queued change. Releasing the held request lets undo restore the snooze
and remove the wantlist entry before the completion message appears.

## TWL-32

Priority: **P1**.

Given: `small` with a saved token. A retail release is wanted manually on Discogs, then imported.
A white label is added on Discogs after the import, with a note. Its white label, matching promo
and different-mix promo are absent from the dump.

Filter the Discogs wantlist shelf to the retail record and preview the filtered records' alternatives.
Matching pressings are selected and the different-mix promo requires review. Add the selection:
only the missing promo is written. While that write is held, the dialog's status and progress bar
count one of the two pressings. Twelves shows one record with three wanted pressings. Close
and undo: the added promo disappears, while both manual wants and their notes remain. The public
Twelves API confirms the remaining release IDs.

## TWL-33

Priority: **P1**.

With `small-account`, reject a Want whose Discogs removal fails. Select the same record on the
wantlist shelf and press R again. The retry removes it and undo restores the want.

## TWL-34

Priority: **P1**.

With `small-account`, change a Snooze to a Want whose first push fails. Retry with A. Undo
restores the Snooze and removes the pressing from Discogs.

## TWL-35

Priority: **P1**.

On the bulk shelf with 1,200 verdicts, sort by artist. The same record stays selected and visible.

## TWL-36

Priority: **P1**.

Open Twelves directly with a Want. The header asks for stats once. Triage waits to
read its session until replay starts and waits to read the queue until the round ends.

## TWL-37

Priority: **P1**.

With `small-account`, hold the first of two Add all pushes. Save a note and a Want on a third
record before releasing Discogs. Both changes persist immediately. Once the pushes finish,
undo restores the Snooze and leaves the note intact.
