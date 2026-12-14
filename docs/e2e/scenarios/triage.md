# Triage [`small`]

Read this when working on triage coverage. Follow the [E2E rules](../../E2E_TESTING.md#rules-for-agents-writing-e2e-tests)
and [authoring guidance](../AUTHORING.md). [Scenario conventions and other families](README.md).

`small` has no Discogs account, so an `A` or `G` there pushes at once and the server
answers `400` ("Set your Discogs username in Settings first"). Tests on `small` judge without
them; scenarios with pushes use `small-account` with a saved token.

## TRI-01

Priority: **P1**.

The first record in label-sweep order shows its facts (catalogue number, label, artist heading,
title, year and country, format, styles), a tracklist with each track's video state, and "Up next".
While the player waits for Space, the first track is current (`aria-current`) and its hidden text
says "cued", without the ▶ glyph; once Space plays it, it reads "▶" and "playing"

## TRI-02

Priority: **P0**.

Before a key press the player shows the Space key cap and "start listening" (status "waiting for
Space"); Space plays with sound at `startAtFraction` of the video (the cued `startSeconds`); the
now-playing line and "playing" follow

## TRI-03

Priority: **P1**.

Space pauses and resumes; `←` and `→` seek by the saved seek step; `0` to `9` jump, and a jump
while paused moves the position and stays paused; the position slider follows

## TRI-04

Priority: **P1**.

`↓` and `↑` change track, with `J` and `K` as aliases; `J` skips heard tunes and refused videos and falls back to heard ones; `K`
skips refused videos but not heard ones; a video's end advances; `J` on the last track says "That
was the last track. Your verdict?"; after the last video ends, "end of the tracks"

## TRI-05

Priority: **P1**.

The next release's first video and the track `J` moves to are loaded muted on the hidden decks;
after a verdict the next release plays without a new load (fake `loads()`); "Up next" reads
"ready to play"

## TRI-06

Priority: **P1**.

After `runFor(4500)` of playback a listen is posted (awaited); once `J` moves on, the track reads
"played"; 2 s of the next track are posted as not heard when a verdict leaves it, and that tune
stays unheard; the same tune on another release reads "heard". The posted listen preserves the
playing tune, playback ID and sampled video offsets.

## TRI-07

Priority: **P0**.

Given: `small-account` with a saved token.

`R`, `A`, `G`, `L` and `U`, each judged and settled: the slip's stamp (`STATUS_COPY`), the record
leaves, dug and "this session" count up; the pushes for `A` and `G` end "Added to your Discogs
wantlist."; after a reload `/api/export/decisions.json` holds all five; `A`, `G`, `L` and `U` are on
their shelves; `R` is on none

## TRI-08

Priority: **P1**.

`M` without a Maybe list shows the flash that points to Settings and writes nothing; with a list,
`M` saves `maybe`, and the verdict bar offers it

## TRI-09

Priority: **P1**.

Pressing `S` stamps the record "skipped once" and keeps it in the queue. After one pass, the end screen
says "You passed on 1 record." and offers "Revisit 1 passed record".

## TRI-10

Priority: **P0**.

`Z` walks back a verdict, `S` and **Hide label…** one step per press and returns to each record; slip "undone";
after the `DELETE` answers, the export no longer holds the verdict

## TRI-11

Priority: **P1**.

A held verdict key (`keyboard.down` twice, then `up`) judges one record

## TRI-12

Priority: **P0**.

Given: `small-account` with a saved token.

`E` gives the record a note, then `A` with the push held at the fake: the slip reads "Adding to your
Discogs wantlist…", then, released, "Added to your Discogs wantlist."; the fake got `PUT
/users/dj/wants/{id}` with the note. A plain `A` sends no body

## TRI-13

Priority: **P0**.

Given: `small-account` with a saved token.

With the clock paused, `A` ends with "Added to your Discogs wantlist.", since no timer stands
between the saved verdict and the push; `Z` then sends `DELETE /api/discogs/wantlist/:id`. The fake
got one `PUT` and one `DELETE`

## TRI-14

Priority: **P1**.

Given: `small-account` with a saved token.

`G` pushes like `A`; the note sent lists the grail and keep tracks and the record's note (decision 70)

## TRI-15

Priority: **P1**.

Given: `small-account` with a saved token, the clock paused.

The fake fails four `PUT`s (`500`, the page's `502` declared): the slip reads "Trying again in 5
s.", "in 30 s." and "in 2 min." as each wait runs out, then "Saved in Digga, but not on your
Discogs wantlist.", and the message names the record; Twelves marks it

## TRI-16

Priority: **P2**.

Given: `small` with the username `dj`, which holds no Discogs data, and the clock paused before
the verdict.

Saving `e2e-token-other` says "Token saved.", keeps the username `dj`, and Settings' token status
shows the mismatch as a problem ("The token belongs to other, not dj."); a push then fails at once:
the fake answers the one `PUT` `403`, the page gets Discogs' `403` (declared), and the message says
Discogs refused the token (`403`) and to check it. With the clock run past every retry delay, the page
sent no second push and the fake received no second `PUT`. On `small-account`, which holds `dj`'s
Discogs data, the server refuses another account's token instead (decision 138, SET-22)

## TRI-17

Priority: **P1**.

`E`: the note field takes focus with the saved text; Enter keeps it; Esc cancels; the note survives
`S` and `Z`; the note remains with the saved record (Twelves shows it)

## TRI-18

Priority: **P1**.

`Shift+A`, `Shift+R`, `Shift+G` mark the playing track (its mark stamp, then the `POST
/api/track-verdicts` awaited, since the stamp shows first), with the playing video and its second;
the same key again clears it; with nothing playing a flash explains; keep and grail marks reach the
Tracks shelf, meh does not

## TRI-19

Priority: **P1**.

Cancelling **Hide label…** saves nothing. Confirming it hides the record's first label: once the settings save has answered, its records are out of
the queue without a reload, Settings lists the label, the slip says so; `Z` brings the label back
and the queue is read again

## TRI-20

Priority: **P1**.

`/`: the dialog lists the record's labels and artists, track artists included, and "Added by the
last dump load"; Enter digs the first label; the banner counts what is left; only that label's
records come; Esc returns to the whole queue

## TRI-21

Priority: **P1**.

`/` search: two letters list matches with record counts; `↓` moves to the options; a seller read in
Settings comes first; no match says so; one Esc closes the picker while the search field holds text,
and it opens again empty

## TRI-22

Priority: **P2**.

Given: `labels: Rollers Archive, Tempest Audio`.

A scope dug to the end with one of its records passed: "Nothing is left to dig from the label …"
and "Revisit 1 passed record", which brings the record back under the scope's banner; Esc returns
to the whole queue, which starts from that record again, since a pass belongs to the queue it was
made in

## TRI-23

Priority: **P1**.

`P`: "asking Discogs…" with `aria-busy`, then price, for sale, want and have, the rating,
"checked just now"; the fake got `GET /releases/{id}?curr_abbr=EUR`. Its answer also lists the
video Discogs has for the first record's track C since the dump (`laterVideos`): C's row reads "has
a video", while the player stays on track A, waiting for Space, with nothing audible; Space then
plays A. A second test digs Echo Chamber to `ONLY_VIDEO_REFUSED`, whose only video YouTube
refuses, so the player reads "no audio"; `P` brings its later video, which plays at once with `P`
as the gesture, and track A is current. `tests/session.test.ts` covers which parts of the loaded
record the answer replaces, and `tests/triage-player.test.ts` when a new video plays; this row
checks that the videos reach the tracklist and the player

## TRI-24

Priority: **P2**.

`P` for a release Discogs no longer has (fake `404`): the page gets `502` (declared) and the flash
says "The price did not load: Discogs did not return the release"; the line keeps no market data,
and the tracklist and the release's videos stay as the dump had them, where a `P` that succeeds
adds the video Discogs has since the dump (TRI-23)

## TRI-25

Priority: **P1**.

`O` opens `discogs.com/release/{id}` and `Y` a YouTube search for artist and title
(`expectExternalOpen`)

## TRI-26

Priority: **P1**.

`app.paste()` of a YouTube link: the server stores it, oEmbed's title matches a track, which plays;
an unmatched link plays under "Other videos" (`data-video-id`); a link that is not YouTube's says
"That is not a YouTube link."; other text and a paste inside the note field attach nothing; a
track mark key while the unmatched link plays says "The playing video is not matched to a track,
so it cannot be marked."

## TRI-27

Priority: **P1**.

A release without videos: "No videos on this release." with `Y`, `⌘V` and `U`; verdict keys still
work

## TRI-28

Priority: **P1**.

Refused videos: the playing video, refused with `app.youtube.fail(id, 150)`, is skipped with the
notice "… won't play here: the uploader allows it only on YouTube. Skipped." (the hidden decks find a refused
catalogue video first, silently; see [The fake YouTube IFrame
API](../FIXTURES.md#the-fake-youtube-iframe-api)); a release whose only video is refused shows "This
release's only video won't play here.", and one whose several videos all are "None of this
release's N videos will play here."; `embed="false"` videos show "won't play" and are never loaded

## TRI-29

Priority: **P2**.

Given: `labels: Echo Chamber`.

`U`, then a link pasted on Twelves' No audio shelf deletes the verdict (export), the record
leaves the shelf, and Triage, shown again with `V` then `1`, offers it without a reload (the header still
counts the session's verdict), after the record on screen when it sorts earlier (TRI-44)

## TRI-30

Priority: **P1**.

The end of the queue: "all dug"; "hear the N snoozed again" starts a round with its banner; a
verdict replaces a snooze, `S` leaves it, Esc returns

## TRI-31

Priority: **P2**.

No releases loaded: a fresh library (`newLibrary("empty")`), where `digga dump load` of a dump
without releases finishes having kept nothing, then `relaunch({ library })`: "No records loaded
yet." and the Settings button (`,`), which opens Settings on the Library tab

## TRI-32

Priority: **P1**.

Filters that match nothing: "Your filters match no records." with the loaded count

## TRI-33

Priority: **P1**.

The release detail request fails once (`route` abort): "The tracklist did not load"; Enter retries

## TRI-34

Priority: **P1**.

`queue.limit: 5`: digging past the batch loads the next one without a gap

## TRI-35

Priority: **P2**.

Given: `labels: Rollers Archive, Tempest Audio`.

In the label's `/` scope, a settings save that changes the queue (the batch, on the Digging tab,
through the save bar) restarts it: its `POST /api/queue` carries the scope, and Triage shows the
scope's record under its banner. A save of the seek step reads "Saved." and restarts nothing, nor
does an Appearance radio on the General tab, which saves at once without the save bar: the record
on screen stays, and the only queue read after each is `V` then `1`'s

## TRI-36

Priority: **P1**.

Leaving Triage pauses the sound (fake `audible()` is null); a listen past 4 s with at least 1 s more
is posted on leaving, a shorter remainder is not; returning keeps the record and the undo history

## TRI-37

Priority: **P2**.

Given: `labels: Transit Audio`, releases without videos skipped.

Pooled videos (decision 72): the main release, which has no video, passes the filter on its
repress's video and plays that video on its own track, A, where the repress has it at A1; a keep
mark goes on the main release's track with that video

## TRI-38

Priority: **P2**.

Given: `labels: White Label`, the label of dj's want that no dump has.

Undated records on a wanted label reach the queue under the default filters (decision 91): on
`small-account` Triage shows the undated record ("year unknown"), and its verdict ends the queue;
on `small`, which wants nothing, the label has nothing to dig ("Your filters match no records.").
The catalogue puts the record in a default style, since `small` is loaded before the account's
wants are imported

## TRI-39

Priority: **P1**.

Given: `small-account` with a saved token.

A push held at the fake, and `Z` while it is in flight: once the fake has received the `PUT`, `Z`;
after the undo has settled, the push is released; the fake then gets the `DELETE`, and the release
ends off the wantlist

## TRI-40

Priority: **P1**.

A seller's shop [`small-account` with a saved token, `shopkeeper` read]: `/` digs the seller; the
record shows the seller's copy, priced and graded, with its comment; `A` on the record puts the
seller's pressing on the wantlist (the fake's `PUT` names that release id, not the main release's)

## TRI-41

Priority: **P2**.

Given: the clock paused.

Held `→` (`keyboard.down` three times) seeks three steps, once per repeat, while a held verdict key
still judges once

## TRI-42

Priority: **P1**.

Given: `small-account` with a saved token.

Digging ten records sends no request to the fake Discogs; the first comes with `P`

## TRI-43

Priority: **P2**.

Given: the clock paused before `K`.

A video the app loads to play while the page has activation stays unstarted
(`app.youtube.blockSound()` after Space and `J`, then `K`): the player reads "cueing up" after
`runFor(3000)` and "waiting for Space" after 750 ms more

## TRI-44

Priority: **P1**.

Given: `labels: Echo Chamber`.

A record judged `U` in Triage, then given a link on Twelves' No audio shelf; `V` then `1`: the record on
screen stays, "Up next" names the record, and the next verdict shows it, with the pasted video on
its track. With the `U` given before the app opens on Twelves, the first queue request waits
until `V` then `1` and includes the record with its newly attached video.

## TRI-45

Priority: **P1**.

Given: `small-account` with a saved token, the clock paused.

The fake fails one `PUT`: the slip reads "Not on your Discogs wantlist yet; trying again in 5 s.";
after `runFor(5000)` the second `PUT` lands, the slip reads "Added to your Discogs wantlist." and no
message shows

## Completion contracts

- A want, with time flowing: after the verdict, wait for "Added to your Discogs wantlist.", which
  shows only after `POST /api/discogs/wantlist/:id` has answered, then read the fake's log. The
  app's request answers only after the server's call to the fake has completed, however long the
  server's 1.1 s throttle held it.

- `Z` while a push is on its way (TRI-39): hold `PUT /users/:user/wants/:id` at the fake before
  `A`, await the hold's `received`, press `Z` and wait until the undo has settled, then release
  the hold and wait for the answer to `DELETE /api/discogs/wantlist/:id`, which the session sends
  once the push has answered. A pending slip is read the same way (TRI-12).

- A failed push is tried again on a browser timer (TRI-15, TRI-45). With the clock paused before
  the verdict, the slip reads "trying again in 5 s." once the session has armed the wait, so the
  test waits for that text and then runs the clock by the wait, one try at a time. Running the
  clock in fixed steps instead overshoots the last try and fires the timer that clears the
  message the test reads.

- A track mark's stamp shows before its `POST /api/track-verdicts`, and a listen is a
  `POST /api/listen-log` with nothing on screen until the track is left ("played"). The page
  object's `markTrack()`, `listenFor()` and `listenLoggedBy()` wait for those requests and return
  the body the page sent.

- Triage's other actions end the same way. A push with time flowing ends once
  `POST /api/discogs/wantlist/:id` has answered, which happens after the server's call to the
  fake, and the slip shows how it ended. `P` ends once `POST /api/releases/:id/enrich` has
  answered and the market line is no longer `aria-busy`. **Hide label…** and `Z` on a label end once
  `PUT /api/settings` and the `POST /api/queue` after it have answered. `/`'s search ends once the
  `GET /api/scopes` for the typed text has answered and the status no longer reads "Searching…";
  Enter in the picker ends once the `POST /api/queue` with that `scope` has answered, and Esc on a
  scope once the one without it has. A tracklist's retry ends with its `GET /api/releases/:id`.
  `V` then `1` from another page ends once the `POST /api/queue` that Triage sends when it is shown has
  answered (`showAgain()`).

## TRI-46

Priority: **P1**.

`E`, a note and Enter save it without a verdict. After the saved status and a reload, the note
is visible on the same record and the release API still has no verdict.

### TRI-47: Playback and history controls (P1)

A library without `seen` verdicts has no "Records from your browser history" control in Settings' Skip group,
once the header's counter shows that the stats have loaded; "Tunes heard before" is there. The
browser history import that wrote `seen` verdicts is gone (decision 171), so only a library from
before it shows the control.

Seed a history verdict and a heard tune. Disable both skip controls in Settings and save. Triage
includes the record and starts on the heard first track. Judge and undo it; the saved verdict is
`seen` again.

## TRI-48

Priority: **P1**.

Given: `small`, digging only the main pressing's label, with a note on the shop pressing.
Triage shows that note and its catalogue number when the main pressing has no note. Editing starts
empty; saving a note on the main pressing replaces the fallback without changing the other note.

## TRI-49

Priority: **P1**.

Given: `labels: Not On Label (Dillinja Self-released), Rollers Archive`, every record snoozed, the
self-release first.

In the round of snoozed records, **Hide label…** on the self-release hides its label: the round goes on under
its banner with the records on other labels ("N of M left." counts them), with no queue reload.
`Z` brings back the self-release and the round's other records on its label (decision 188)

## TRI-50

Priority: **P1**.

Given: `small`. Type a note and click Snooze without pressing Enter. Undo returns to the same
record with the note saved independently. Editing it and pressing Escape leaves the saved note
unchanged after reload. Leaving the note field saves; explicit cancellation discards the edit.

## TRI-51

Priority: **P1**.

Given: `small` with a saved token and a matching white label wanted manually on Discogs but not
imported. Settings initially leaves automatic alternatives off. Enable white labels and promos
and save. Want the first record in Triage: its retail release and matching promo are added;
its different-mix promo is not. Undo removes the retail and new promo entries while preserving
the manual white label and its note.

## TRI-52

Priority **P1**. With the batch size set to one, rejecting a record shows the next record in order.

## TRI-53

Priority: **P1**.

With the clock paused after a match, replace the search with text that has no matches and
press Enter. The picker stays open. Enter on a new match opens that scope immediately.

## TRI-54

Priority: **P1**.

Pause the first track, click the seek bar and press Down. The next track plays.
