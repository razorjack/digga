# Data model

Every timestamp Digga stores is ISO 8601 in UTC with `Z` (`2026-09-22T21:48:52.000Z`), so SQL
orders them as text; only `memberships.date_added` keeps the text Discogs sent.

SQLite, WAL mode, one file: `digga.sqlite` in the library folder (`paths.dbFile`). With
`synchronous = NORMAL`, an OS crash or power cut can roll back the last writes but never corrupts
the database. Migrations are numbered `.sql` files in
`src/server/db/migrations/` applied at startup; `meta.schema_version` records the last one applied.
A library whose schema version is newer than the newest migration this Digga has is refused before
anything is written, since a newer Digga migrated it.
JSON columns hold arrays of small objects and are filtered with `json_each`; the universe is tens
of thousands of rows, so no junction tables are needed.

## releases

One row per Discogs release in the universe, plus stub rows for seed releases outside it.

| column                                                                                                                          | notes                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `id`                                                                                                                            | Discogs release id (PK)                                                       |
| `master_id`                                                                                                                     | nullable                                                                      |
| `is_main_release`                                                                                                               | 0/1, from `<master_id is_main_release>`                                       |
| `title`                                                                                                                         |                                                                               |
| `artists_json`                                                                                                                  | `ArtistRef[]`: `{ id, name, anv, join }`                                      |
| `artist_display`                                                                                                                | "Ed Rush & Optical Feat. Ryme Tyme", anv preferred, `(n)` suffixes stripped   |
| `labels_json`                                                                                                                   | `LabelRef[]`: `{ id, name, catno }`                                           |
| `label_name`, `catno`                                                                                                           | first label, denormalised for the label sweep order and index                 |
| `year`                                                                                                                          | nullable int parsed from `released`                                           |
| `released_raw`                                                                                                                  | `YYYY`, `YYYY-MM-DD`, `YYYY-00-00` or null                                    |
| `country`                                                                                                                       | nullable                                                                      |
| `formats_json`                                                                                                                  | `FormatRef[]`: `{ name, qty, text, descriptions[] }`                          |
| `is_vinyl`                                                                                                                      | derived: any format named `Vinyl`                                             |
| `genres_json`, `styles_json`                                                                                                    | string arrays                                                                 |
| `in_universe`                                                                                                                   | 1 when loaded from the dump, 0 for stubs created from seeds                   |
| `triage_key`                                                                                                                    | `m:{master_id}` or `r:{id}`, computed by `triageKeyFor()` in application code |
| `lowest_price`, `num_for_sale`, `currency`, `community_have`, `community_want`, `rating_average`, `rating_count`, `enriched_at` | API snapshot, fetched when `P` in Triage asks for it                          |
| `updated_at`                                                                                                                    | ISO timestamp of the last dump/stub write                                     |
| `added_by_load`                                                                                                                 | `dump_loads.id` of the load that brought it into the universe; null for stubs |
| `written_by_load`                                                                                                               | `dump_loads.id` of the newest load that wrote it; null for stubs              |

Indexes: `triage_key`, `master_id`, `(label_name, catno)` NOCASE, `year`, `country`, `in_universe`,
`added_by_load`.

A dump reload replaces the release columns, tracks and videos and keeps the snapshot columns. A stub
insert never overwrites an existing row. When a reload changes a release's `triage_key`, because
Discogs gave it a master, moved it to another or took it off one, the verdicts given on that
release move to the new key in the same transaction (see `verdicts`).

## tracks

| column                           | notes                                                   |
| -------------------------------- | ------------------------------------------------------- |
| `release_id`, `seq`              | PK; `seq` is the tracklist index (sub-tracks flattened) |
| `position`                       | `A1`, `B`, `1`, or empty for headings                   |
| `title`                          |                                                         |
| `artists_json`, `artist_display` | track credits, falling back to the release artist       |
| `duration_seconds`               | nullable                                                |
| `heard_key`                      | the tune key, see below                                 |

The tune key (`heardKeyFor()` in `src/shared/normalize.ts`) is the normalized `artist - title`
built from the canonical Discogs artist names, `(n)` suffix included, so a credit under another
name (ANV) is the same tune and two same-named artists are not. Normalization keeps the letters
and digits of every script. A tune whose artists are all Discogs placeholders (Various, Unknown
Artist, No Artist) or whose title names no tune ("Untitled", "Track 3", "Side B", "Dub") is keyed
by its record and position instead, as `m:501 A1`. `meta.tune_key_version` records the rules the
tracks follow; a library keyed by older rules is rekeyed as it opens.

## videos

| column                                    | notes                                                            |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `release_id`, `video_id`                  | PK; `video_id` is the 11-char YouTube id parsed from `src`       |
| `src`                                     | original URL                                                     |
| `title`, `duration_seconds`, `embeddable` | from the dump or the API                                         |
| `matched_position`                        | track position guessed by `src/shared/match-videos.ts`, nullable |

Non-YouTube videos are dropped at load time. `meta.video_match_version` records the matching rules
`matched_position` follows, here and in `user_videos`; a library matched by older rules is
rematched as it opens, which changes no verdict, mark or listen.

## user_videos

YouTube videos the user attached by pasting a link: `(release_id, video_id)` PK, `src`, `title`
(from YouTube's oEmbed, empty when it gave none), `matched_position`, `added_at`. Dump loads and
enrich replace `videos` per release and never touch this table; release details add these videos
after the ones from Discogs. The table has no foreign key to `releases` (migration 16): an
attached video stays when its release row goes or is not loaded, and applies again when a load
brings the release back.

## no_audio_videos

`key` PK, `video_ids_json`: the embeddable video ids the player had for the release (its own,
attached and pooled from other pressings) when the record was marked `no_audio`. Migration 2
fills it for earlier `no_audio` verdicts, and a verdict without a row counts its current videos
as known. After a dump load, an enrich or an attached
link, a `no_audio` record with a playable video outside this list loses its verdict and is back
in the queue (`requeueNoAudio()` in `src/server/db/no-audio.ts`).

## verdicts

What was decided about a record: in Digga, or `seen` from the browser history import of earlier
versions, which libraries keep (decision 171); nothing writes `seen` now. What the Discogs account
holds is not a verdict (see `memberships`).

| column       | notes                                                                       |
| ------------ | --------------------------------------------------------------------------- |
| `key`        | PK, triage key                                                              |
| `status`     | `seen`, `rejected`, `accepted`, `maybe`, `candidate`, `no_audio`, `snoozed` |
| `source`     | `seed:history`, `triage`, `manual`                                          |
| `release_id` | the release that was on screen, nullable for master-only history hits       |
| `decided_at` | ISO in UTC; a history hit uses the last browser visit                       |
| `updated_at` | when the row last changed, which an undo or a restore can make later        |

Precedence (`verdictRank()` in `src/shared/verdict-rank.ts`) decides only which verdict a record
keeps when two meet on one key: `candidate` (grail) > `accepted` (want) > any other decision >
`seen`. A history hit never replaced a decision. `maybe` means the release
belongs on the Discogs Maybe list; Twelves says when the list does not hold it yet. `snoozed` is
"hear it again later": a round of snoozed records in Triage replaces it with the new verdict, and
undo there restores the snooze with its original `decided_at` (`POST /api/verdicts` accepts
`decidedAt` for that). The "dug" count is every verdict with source `triage` or `manual`, and
the rate reads their `decided_at`. Migration 17 moved the collection, wantlist and Maybe-list
seeds that verdicts used to hold into `memberships`, put back the decision made in Digga that a
seed had replaced (from `verdict_log`), and dropped `notes` and `dug_at`.

A verdict follows the release it was given on (`release_id`, indexed): a dump load that changes the
release's key moves the verdict, and the videos of a no-audio record, to the new key
(`moveVerdictsToReleaseKeys()` in `src/server/db/verdict-keys.ts`). When the new key has a verdict,
the higher rank stays, then the newer decision (`preferredVerdict()`), and the log keeps the
others. A load's moves are worked out together before any is made, so verdicts
whose releases swap masters swap keys instead of merging. A dump stages changed master identities
in a temporary SQLite table and applies them with verdict moves after the complete scan, across all
batches. Limited or interrupted loads retain existing identities until a complete retry. `POST /api/verdicts` and `digga restore`
put a verdict with a `releaseId` on the key its release has now, whatever key the page or the
backup had. A verdict without a `release_id`, such as a browser-history hit on a master, stays on
its key, and stops applying if Discogs retires that master.

## track_verdicts

`(release_id, heard_key)` PK: a mark belongs to a tune of a release. `position` only says where
the tune was when it was last marked, and may be empty or shared by several tracks. `mark` in
`keep | meh | candidate`, `notes`, `decided_at`. A write without `notes` keeps the saved note, and
`decided_at` changes only when the mark does, while `updated_at` records every change, a note
included. `GET /api/track-marks` lists them for the Twelves
Tracks shelf, each with the track that has its tune, at its position when the tune is listed twice.

`artist_display` and `title` are the tune as it was first marked, kept when a later dump no longer
lists it. `video_id` and `at_seconds` are the video playing in Triage when the mark was set and the
second it had reached; a write without them (a note from Twelves) keeps the saved ones.

## verdict_log and track_mark_log

Every change to `verdicts` and to `track_verdicts`, written by triggers (migration 8), so a
decision an import, a re-judgement, an undo or a dump load replaced or deleted stays known. Each
row has `id`, `at` (when the change happened), `change` and the columns of the row after the
change, or of the deleted row for a delete. `change` is `existing` for the rows the log started
from, then `insert`, `update` or `delete`; an update that writes the values the row has is not
logged. Since migration 19 both logs hold every column of their rows, `updated_at` included. `verdict_log` also has `previous_key`, the key an update moved the verdict from. The decisions backup includes both logs and the listen log. Each event has a stable `event_id`,
so restoring overlapping backups merges their histories without duplicating events. Restore writes
do not generate new decision events. Restore merges: a verdict or track mark keeps whichever side
changed it last, by `updated_at`, and a delete the log records after the backup's change keeps it
deleted. A history hit never replaces a decision made in Digga, nor the other way round, and
backed-up verdicts that meet on one record take the precedence above. Going back to an earlier
state is a database copy's job (`digga restore` with a `.sqlite` file). The backup also contains configuration; `digga restore --config`
restores it explicitly and keeps the previous configuration beside it. Saved tokens are not exported.

## heard_tracks

`heard_key` PK, `first_release_id`, `seconds_listened` (accumulated), `first_heard_at`,
`last_heard_at`. Updated by `POST /api/listen-log` when the position maps to a track. It can be
derived from `listen_log`: after a rekey, a dump load or a restore, each listen and mark takes the
key of the track now at its position when that track has the title it saved
(`remapTuneKeys()`), and `heard_tracks` is rebuilt from the listens.

## listen_log

Append-only proof of coverage: `id`, `release_id`, `position` (nullable), `video_id`, `seconds`, `at`.
Each new row also keeps the heard key, artist and title snapshot, upload title, playback ID,
optional session ID, client start time, sampled video offsets and the heard flag. Older rows have
null context. Seeking starts a new sampled segment; the threshold and remainder of a continuous
play share a playback ID. Catalogue changes never rewrite this evidence.
It has every play, also one shorter than the 4 s after which a tune turns heard; such a play
(`heard: false` in `POST /api/listen-log`) leaves `heard_tracks` alone. A play of 4 s or more is
logged at 4 s and again with the rest when the listener leaves it, so one play can be two rows.
An index on `heard_key` (migration 23) keeps rebuilding `heard_tracks` linear in the number of
listens. A heard tune restored from a backup before version 3, which held tunes without their
listens, gets one listen standing in for it (no position, an empty `video_id`, its seconds, at its
first hearing), so the rebuild keeps it.

## memberships

What the Discogs account holds: `(kind, release_id)` PK with `kind` in `collection | wantlist |
list` (the Maybe list), `master_id` (null without a master, where Discogs sends 0), `date_added`,
`rating` and `notes` as Discogs sent them (the
list item's comment for `list`), `added_at` (first seen by Digga), `imported_at` (the last import
or push that found it) and `removed_at` (null while Discogs holds it). The imports write it; a
want Digga pushes to the Discogs wantlist is recorded here too, and deleted when Digga takes it
off, so Twelves can say which wants reached Discogs before the next wantlist import. An import
that reads every page (a cancelled one does not; for the Maybe list, one where every entry
resolved to a release) sets `removed_at` on the items of its kind it did not find, unless Digga
pushed them after the import started; finding an item again clears it. A record the account holds
any release of, also one that left the account outside Digga, is out of the queue
(`undecidedClause()`); Twelves shows it on the Discogs wantlist, Owned and Maybe shelves beside
the decisions made in Digga, which the imports never change.

## sellers, seller_releases and seller_listings

Shops read by `import seller`, for the seller scope in Triage. `sellers`: `id` (the seller's
Discogs user id, PK), `username`, `listings` (For Sale listings the shop had), `listings_read`
(fewer when the API stopped paging at 10,000), `read_at`. `seller_releases`: `(seller_id,
release_id)` PK, the releases for sale at the last read, loaded or not. `seller_listings`: one
row per copy for sale, `id` (the Discogs listing id, PK), `seller_id`, `release_id`,
`media_condition` and `sleeve_condition` (Discogs's text, such as `Near Mint (NM or M-)`),
`price` and `currency` (the seller's), `comments` (empty when none), `posted_at`. A new read
replaces the seller's rows in both and reports how many releases are gone and new since the
previous one; a cancelled read leaves them. Shops read before migration 22 have releases and
no listings until their next read.

## dump_loads

One row per dump load that wrote to the database (dry runs record nothing): `id`, `file`,
`dump_date`, `started_at`, `finished_at` (null while it runs and for a load that failed or was
cancelled), `added` (releases it brought into the universe), `coverage` (releases in other styles
it kept for their label or artist) and `missing` (universe releases whose `written_by_load` is
another load's; null when a limit stopped it). A finished load takes over
the releases of earlier unfinished loads and deletes their rows. The scope `load:<id>` digs the
releases with that `added_by_load`.

## jobs

`id` (uuid), `type` (`dump_download`, `dump_load`, `dump_update`, `import_collection`, `import_wantlist`,
`import_list`, `import_seller`; migration 5 deleted the rows of the removed `enrich` and
`enrich_twelves`; rows of the removed `import_history` stay and are not listed, decision 171),
`status` (`queued`, `running`, `done`, `failed`, `cancelled`), `progress_json`, `error`, `created_at`,
`started_at`, `finished_at`. Jobs still `running` when the server starts are marked `failed`
with error `interrupted`.

## style_census

One row (`id` 1): `dump_date`, `counted_at` and `census_json`, the `StyleCensus` of the newest
load that read its dump to the end (`src/shared/style-census.ts`, `docs/STYLE_CENSUS.md`). A dry
run or a load stopped by a limit leaves it. Before the first load, `GET /api/styles` reads the
census shipped with Digga instead.

## scope_names

The labels and artists Triage's `/` filter finds (migration 24): `(kind, id)` PK with `kind` in `label |
artist`, `name`, `search_name` (the name folded by `normalizeText()`, so "bjork" finds Björk) and
`records`, the triage keys in the universe that carry the credit, track credits included and
Discogs' "Various" left out. Indexed by `records` so a search stops at its limit. A load clears
`meta.scope_names_fresh` before it writes and rebuilds the table as it ends; while the key is
missing, a search reads the releases instead, and opening the library rebuilds the table.

## release_credits

The labels and artists each release credits (migration 26): `(kind, credit_id, release_id)` PK
with `kind` in `label | artist`, a credit without a Discogs id left out. The artists include
those on the release's tracks, which is how a compilation credits them. A label or artist scope
in Triage reads its releases here instead of every release's `labels_json` and `artists_json`.
`upsertRelease()` and `insertStubRelease()` write a release's rows with the release; deleting the
release deletes them.

## meta

Key/value: `schema_version`, `dump_date` (from the dump file name), `dump_file`, `dump_loaded_at`,
`discogs_account` (whose collection, wantlist and lists `memberships` holds; another account is
refused until Settings forgets them), `scope_names_fresh` (while `scope_names` matches the
universe).

## Backup schedule

The server writes daily database copies (two retained) and daily portable decisions backups
(thirty retained). Every fifteen minutes and at clean shutdown it also writes a checkpoint of
changed personal data and settings (forty-eight retained). Settings offers **Back up now**.
Opening an existing database with pending migrations first writes a consistent
`backups/before-migration-<version>.sqlite` copy, including committed WAL data. These copies do
not participate in daily retention. Checkpoints restore through the same CLI as daily backups.
`digga restore` with a database copy replaces `digga.sqlite` and removes its `-wal` and `-shm`
files; it first keeps the database it replaces as `backups/before-restore-YYYY-MM-DD-HHMMSS.sqlite`,
also outside daily retention.

## release_notes

Notes belong to releases: `release_id` PK, nullable `notes` and `updated_at`. `E` in Triage and
Twelves writes the note of the release shown. A cleared note keeps a null row so an older backup
cannot bring it back. Verdicts have no note, so undoing or merging a verdict never touches one.
Release details and Twelves expose the release's own `note` and `pressingNotes`, the notes
written on the record's other pressings, which the page labels with their catalogue number. The
want Digga pushes to Discogs carries the pushed release's note. Portable backups include these
rows.

A track mark follows its tune when a catalogue refresh renames the position. When the refresh puts
another tune at the position, the old mark stays with its own tune, which Twelves flags as no
longer on the tracklist with the saved name, and the new tune takes a mark of its own.

`digging_sessions` stores lightweight session checkpoints: current release, passes, scope, random
queue seed, replay round and underlying queue, and upload/second. The creation context includes
configuration, dump date, and schema version; later checkpoints update the configuration, cursor
and timestamp so resuming retains labels hidden and player settings changed during the session.
These rows are included in portable backups, and restore keeps a newer checkpoint already present.
A session this version cannot parse (its settings from an older or newer Digga) is left out of a
restore and not offered for resuming; it never blocks restoring the decisions. Sessions are
cursors, not history: saving or restoring one deletes those beyond the newest 20 that nobody
touched in 90 days.
The client saves changed positions every five seconds and when leaving Triage or changing tab
visibility. This is best-effort persistence, with no durable client
write queue; the undo stack does not survive a reload.
