# Library data model

[The SQL migrations](../../src/server/db/migrations/) define the schema. The key
choice for a change is what the user acted on. For example, two pressings of a
single have one verdict, can have different notes and may each have several
listings at the same shop.

## Identity

| Object                     | Identity                                                          | Stored in                                        |
| -------------------------- | ----------------------------------------------------------------- | ------------------------------------------------ |
| Release or pressing        | Discogs release ID                                                | `releases`, `release_notes`                      |
| Record                     | `m:<master_id>` or, without a master, `r:<release_id>`            | `releases.triage_key`, `verdicts.key`            |
| Tune heard across releases | Normalized credit and title, with a fallback for ambiguous tracks | `tracks.heard_key`, `heard_tracks`, `listen_log` |
| Track mark                 | Release ID and heard key                                          | `track_verdicts`                                 |
| Discogs membership         | Kind and release ID                                               | `memberships`                                    |
| Copy for sale              | Seller ID and listing ID                                          | `shopping_decisions`                             |

### Records and pressings

[triageKeyFor](../../src/shared/triage-key.ts) computes the stored key. A verdict
also retains the release on which it was made. When a load changes master IDs,
[verdict relocation](../../src/server/db/verdict-keys.ts) computes all moves before
applying them. Otherwise a swap could merge two decisions that should stay separate.

If multiple verdicts land on one key, [precedence](../../src/shared/verdict-rank.ts)
is Grail (`candidate`), Want (`accepted`), other Digga decisions, then legacy
`seen`. The newer decision wins within a rank. The change log retains displaced
decisions. A record note stays with its release across a master change.

### Tunes and videos

[heardKeyFor](../../src/shared/normalize.ts) uses canonical artist names, including
Discogs disambiguation suffixes, and the normalized title. For anonymous credits
or a generic title such as “Untitled”, it uses the record key and track position.
This limits accidental matches across unrelated records. A position alone can
be empty, duplicated or changed by a later load.

Track marks can retain artist, title, video ID and playback time for replay.
`listen_log` records plays. `heard_tracks` supports quick lookups and can be
rebuilt from listens. When changing identity or matching rules, review the
[tune key upgrade](../../src/server/db/tune-keys.ts), [video rematch](../../src/server/db/video-matches.ts)
and restore paths together.

`videos` holds catalogue and refreshed links. Pasted links live in `user_videos`
and survive a missing release. [Release detail](../../src/server/queue/detail.ts)
can borrow videos matched to a shared tune on another pressing.
`no_audio_videos` records which videos were available when the user chose
Unplayable. [Requeueing](../../src/server/queue/no-audio.ts) requires a new
playable ID. Retrying the same broken links would keep returning the record.

## Account and catalogue

A Discogs import can create a stub release outside the loaded catalogue.
`in_universe` determines whether a release can enter the normal queue.
`release_credits` indexes label and artist IDs, including track credits.
`scope_names` supports name search. `dump_loads` identifies each scan and
`added_by_load` identifies its additions. The next finished load adopts
additions from interrupted loads. A complete scan counts missing releases
without deleting them. `style_census` describes the whole file.

A library tracks one account. Collection, wantlist and Maybe list imports
update [memberships](../../src/server/db/memberships.ts) independently of
verdicts. A missing entry gets a removal time on reconciliation. Active entries
populate the account shelves. Former entries still count as records previously
considered. Changing accounts requires explicitly removing imported data. Removing it also increments the account version, so
an import still in flight cannot write the previous account’s data back.

[Alternative pressing receipts](../../src/server/db/wantlist-expansions.ts)
store the operation ID, account version, input and result. A retry can recover
the outcome and undo can distinguish new additions from pre-existing wants.

## Shopping

A seller import replaces inventory in `seller_releases` and `seller_listings`.
[Shop](../../src/server/queue/shopping.ts) joins current wantlist memberships
to exact release IDs. A shopping decision stores its own listing snapshot
and time, so refresh can show changed prices and missing copies. An incomplete
inventory cannot establish that an absent listing sold.

Undo can save `pending` to prevent an older backup from reviving a decision.
[Restore](../../src/server/db/shopping-backup.ts) keeps the newer row and
creates missing sellers with unread inventories. A snapshot alone cannot
confirm current availability.

## Transactions and migrations

[openDb](../../src/server/db/db.ts) uses WAL, foreign keys and
`synchronous = NORMAL`. A power loss can lose recent commits. Keep migrations
append-only, named `NNNN_description.sql`. Digga checks `meta.schema_version`,
refuses newer schemas and backs up an existing library before migration.
Each migration and its version update commit together.

Use `writeTransaction` for transactions that write. It starts with
`BEGIN IMMEDIATE` so a concurrent worker cannot commit between a read and
the attempt to acquire a write lock. Use `db.transaction` for a consistent
read snapshot. Keep network waits outside transactions.

`jobs` records progress, outcomes and interruptions. `digging_sessions` holds
resumable positions and settings. Digga keeps the newest 20 sessions plus
any updated in the last 90 days. A session is a cursor into a changing queue.
[Resume](../../src/server/queue/resume.ts) checks current eligibility.

## Backups and recovery

See [recovery instructions and retention](../user/library.md). SQLite copies
support rollback. [Database restore](../../src/server/db/restore-copy.ts)
checks a staged copy, takes a snapshot of the current database including committed
WAL data, removes old sidecars, replaces the database and applies missing migrations.

[Portable backups](../../src/server/decisions-backup.ts) read personal data
in one transaction. Version 3 is gzipped JSON Lines. The header holds settings,
format version, backup time and a hash of the ordered record lines. The daily
check compares this hash to skip unchanged data. The reader also supports
versions 1 and 2. Keep [schemas](../../src/shared/decisions-backup.ts), record
serialization and restore tests in sync when adding personal data.

[Merge restore](../../src/server/db/user-data.ts) runs in one write transaction
with change logging suppressed. For verdicts and marks, `decided_at` dates the
decision and `updated_at` dates the last change. The verdict and track mark
logs preserve deletions, so newer edits and removals survive a merge. Restore
resolves record and tune keys against the current catalogue. It can add attached
videos before their releases load. The CLI validates and replaces settings only
when requested with `--config`.
