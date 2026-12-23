# How Digga works

The browser and desktop app run the same Svelte client against the same local
Hono server. The server owns the library. YouTube supplies audio directly to the
player. Discogs supplies the catalogue, account data and marketplace listings.

```text
Browser tab or Electron window
  Svelte page → session or store → client/api.ts
                                      │ HTTP on loopback
                                      ▼
CLI serve or Electron main → createServer() → Hono routes
                                 │             ├─ queue reader → SQLite
                                 │             ├─ local writes → SQLite
                                 │             └─ jobs → importers or dump loader
                                 └─ scheduled backups
```

## Starting and stopping

[The CLI](../../src/cli/) and [Electron main](../../electron/main.ts) read
[launch settings](../../src/cli/environment.ts) and call
[createServer](../../src/server/server.ts). The CLI defaults to port 3456.
Electron requests a free port, opens the returned localhost URL and supplies a
[desktop adapter](desktop.md) for native dialogs, job updates and appearance.

The server takes `digga.lock` before opening the database. A second owner could
mark active jobs as interrupted or rotate the same backups. Mutating CLI
commands also take the lock. The `stats` and `backup` commands can run alongside
the server. [The lock implementation](../../src/server/library-lock.ts) handles
stale owners.

The server migrates the database, marks interrupted jobs failed and starts backup
checks. Shutdown stops the listener, stops jobs, closes the reader, waits for
backups and the final checkpoint, closes the owned database and releases the lock.
Tests can inject a database, in which case the caller retains ownership.

Vite builds the client into `dist/`. Hono serves those files alongside `/api`.
Development uses Vite’s proxy for the API. Keep hash routing, relative assets and
the [local request checks](../../src/server/local-only.ts) intact. Both hosts need
an HTTP origin for YouTube embeds. Only [api.ts](../../src/client/api.ts) calls
`fetch` in the client. Shared types, schemas and pure functions live in
[src/shared](../../src/shared/) and run in either environment.

## First run

[Setup](../../src/client/setup/flow.svelte.ts) coordinates the download, optional
imports, style selection and first load. The [setup endpoint](../../src/server/setup.ts)
reports the library state, available file, disk space and imported preferences.
The [style census](census.md) supplies estimates before any releases have loaded.
Saving picks sets `setup.picksConfirmed` so reopening setup can distinguish the
user’s selection from the defaults.

[Access rules](../../src/client/setup/access.ts) distinguish an empty library
from an interrupted load. Until a load finishes, opening the app with no load
running shows setup. Navigation becomes available during a load or once setup
has shown and records remain to dig. The **Start digging** button has a separate
threshold of 500 remaining records, or a finished load with a nonempty selection.

Setup can start loading the file that an active download is writing.
[The growing stream](../../src/server/dump/growing.ts) waits at the current end
of the partial file. [The job monitor](../../src/server/jobs/follow-download.ts)
distinguishes a pause from completion or failure. A failed transfer stops the load.
Committed batches survive, so a retry can scan from the beginning. **Change your
picks** discards unfinished additions but keeps releases with personal data as
stubs. In Settings,
**Update the catalogue** runs download and load sequentially in one job.

## From releases to a queue

1. [The loader](../../src/server/dump/load.ts) streams the [monthly file](integrations.md#monthly-catalogue).
   It keeps releases matching any selected style and the load years. Unknown years
   pass this stage. It commits batches before reporting progress, so a record that
   counts toward readiness is already readable. Regular loads are additive.
2. [Coverage](../../src/server/dump/coverage.ts) can include other styles from
   labels and release artists associated with owned or wanted records. It counts
   matches over the load window. A label or artist qualifies if at least a third
   match and at most 500 fall outside the selected styles. A limited scan cannot
   establish that share. [Coverage IDs](../../src/server/queue/coverage.ts)
   exclude catch-all credits such as Various and Not On Label.
3. [The queue query](../../src/server/queue/query.ts) applies the saved filters
   and optional scope to loaded releases. A scope restricts the candidates to one
   label, artist, seller or load. Artist scopes include track credits. A seller
   scope only offers pressings that seller stocks.
4. The query excludes decided records and those with a Discogs membership, even
   a former one. The legacy `seen` verdict can be included by disabling
   `skipHistory`. With `skipWithoutVideos`, a matching video from another pressing
   can qualify the release. A release filtered out here never gets an interactive
   video refresh in Triage.
5. The query selects one pressing per [record](data-model.md#identity). It ranks
   vinyl white labels and test pressings behind other candidates, then prefers
   the main release, more videos and finally the lower release ID. A promo alone
   carries no penalty. Queue order and batch size apply to the resulting records.

The [reader worker](../../src/server/queue/reader.ts) handles queue, statistics,
scope search, resume, Twelves and marked-track reads. It starts with the server
and scans the queue before the page asks. Injected and in-memory
databases use the inline reader. [Catalogue caching](../../src/server/db/catalogue-memo.ts)
tracks local writes with temporary triggers and other connections’ commits with
`PRAGMA data_version`. Apply decisions and memberships at read time. Include
coverage inputs in the key when they affect a cached result.

## Playback and persistence

[The Triage session](../../src/client/triage/session.svelte.ts) buffers queue
items and fetches release details ahead of playback. The header uses statistics
for the remaining count, so ordinary queue reads can skip it. During a load an
empty queue can fill again. The session checks for arrivals and checks again
when loading ends.

[The player](../../src/client/player/triage-player.svelte.ts) assigns one YouTube
deck to the current upload, one to the next release and one to the next track.
[A still](../../src/client/triage/Poster.svelte) from YouTube covers the visible
deck until a video that was not buffered plays.
[Playlist rules](../../src/shared/playlist.ts) decide what to skip.
[Listen logging](../../src/client/player/listen-log.ts) records playback after
four seconds and adds any remaining interval of at least a second on departure. Shorter plays can appear
in the log without making the tune count as heard.

- **Triage** advances optimistically and orders local writes so undo follows the
  verdict. The server derives the current record key from the release. Use the
  returned key for undo because a load can change a release’s master.
- **Twelves** filters and sorts the full shelf in the client, rendering up to
  160 rows at once. It opens on [the shelves it last held](../../src/client/twelves/shelf-cache.ts)
  and reads them again behind that. Changes wait for that read. Local writes establish undo order. Discogs work for one
  record need not block an unrelated record. An edit that depends on a pending
  membership change waits for it. A single record can be refreshed by key.
- **Shop** matches active wantlist entries by release ID. A copy’s [saved state](data-model.md#shopping)
  is independent of Triage. [The session](../../src/client/shopping/session.svelte.ts)
  waits for the save before advancing and ignores stale detail reads. Two listings
  of the same pressing can share playback.

Several browser tabs can share a server. An undo or rejudgment that depends on
a known verdict sends its expected status and decision time. If that state changed,
the server returns `409`. Reload the affected state or discard the stale undo.

## Background work

[The job runner](../../src/server/jobs/runner.ts) persists status and progress and
notifies the desktop adapter. Routes validate requests and start typed jobs.
CLI commands reuse the underlying operations. Network imports share a
[Discogs request queue](integrations.md#discogs-api) and support cancellation.

The server thread also runs Electron’s main process. Keep long SQLite scans,
dump parsing and decisions backup serialization off it. Workers open their own
connections. Pass serializable inputs and preserve error and cancellation paths.
See [database concurrency and recovery](data-model.md#transactions-and-migrations).
