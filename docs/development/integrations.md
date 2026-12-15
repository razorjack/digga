# Discogs and YouTube

The monthly catalogue supplies the search space. The Discogs API fills gaps for
one release, imports a user’s lists or a seller’s listings, and updates wants.
YouTube supplies playback. See [account behavior](../user/discogs.md) for what
the user can expect and [test fixtures](../e2e/FIXTURES.md) for local substitutes.

## Monthly catalogue

[The dump client](../../src/server/discogs/data-dumps.ts) parses year listings
from [Discogs data](https://data.discogs.com/). It looks for
`discogs_YYYYMMDD_releases.xml.gz`, the approximate size beside its link and
the corresponding entry in `discogs_YYYYMMDD_CHECKSUM.txt`. A new year’s
directory can exist before its first file.

[The downloader](../../src/server/jobs/dump-download.ts) reuses an existing file
by name. For a new transfer it checks free space with a 1 GiB margin, hashes
the stream and renames the partial file after the SHA-256 matches. A mismatch
gets one fresh download. A rejected file must release its original name before
retry. Windows can keep that name reserved while a [concurrent loader](architecture.md#first-run)
still has the file open, so the downloader moves it aside before deletion.
Interrupted downloads restart because the service has returned whole files
for range requests.

[The parser](../../src/server/dump/parse.ts) streams XML through saxes, with
gzip decompression when needed. CLI stdin expects plain XML. Use the
[sample releases](../../fixtures/releases-sample.xml) for parser tests.

- Match style names exactly. Parse a year from the leading digits of a release
  date. Missing dates and partial dates are common.
- Keep release and track artist credits distinct. Flatten subtracks and ignore
  extra artist credits. Optional fields such as the artist name variation,
  join text, master and release status can be absent.
- Treat a missing master or API master ID zero as a standalone release.
  Preserve the main-release flag for [pressing selection](architecture.md#from-releases-to-a-queue).
- Retain non-embeddable videos for display. Exclude them from the playlist.

## Discogs API

Use the [client](../../src/server/discogs/client.ts) and its shared
[transport](../../src/server/discogs/transport.ts). Each request waits its turn,
with a minimum 1.1 second interval. The transport observes remaining quota and
handles `429` responses. Interactive retries have a four-minute deadline inside
the client’s five-minute wait. Jobs can wait longer. Use `withSignal` and
`withRetries` so cancellation and retry policy preserve the shared queue.

| Operation                                                | Important behavior                                                                                                                                               |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity and profile                                     | Check a token against its owner before saving. Keep the existing token on a failed check.                                                                        |
| Collection and wantlist                                  | Read pages of basic release data. A stub lets a pressing outside the catalogue participate in account views.                                                     |
| [Maybe list](../../src/server/importers/list.ts)         | Resolve release and master entries, using the master’s main release. Ignore unrelated entry types. List changes happen on Discogs.                               |
| [Seller inventory](../../src/server/importers/seller.ts) | Keep For Sale listings, up to 100 pages of 100. Cancellation preserves the previous inventory. Compare read and reported totals before declaring a copy missing. |
| [Release refresh](../../src/server/enrich.ts)            | Fetch current videos, community figures and market data for the selected release. Prices use the configured currency.                                            |

### Wantlist updates

The server adds or removes a release at `/users/{username}/wants/{releaseId}`.
A delete can return `404` for a missing user as well as an absent want.
Check that the user exists before treating the operation as successful.
Update local membership after a successful write. [Note formatting and retry delays](../../src/shared/wantlist.ts)
are shared by the client and server.

[Alternative pressing discovery](../../src/server/alternative-pressings.ts)
reads master versions, then checks full releases. [Matching](../../src/shared/alternative-pressings.ts)
compares all credited tunes, retaining duplicate tracks and mix names but
ignoring side order. Generic titles need review. A test pressing requires its
own opt-in even if it is also a promo. Exclude unofficial releases.

[A batch](../../src/server/wantlist-expansions.ts) reads the live wantlist once.
The [operation receipt](data-model.md#account-and-catalogue) records additions,
existing wants and failures for retry and undo. A concurrent change on Discogs
after that read can be attributed to the batch.

## YouTube

[URL parsing](../../src/shared/youtube.ts) extracts video IDs from supported
links. The server looks up pasted titles through [oEmbed](../../src/server/youtube.ts).
[Video matching](../../src/shared/match-videos.ts) associates uploads with
tracks. A link can play without a match, but a track mark needs an identified
track. Videos from other pressings must match a tune on the selected release.

The [player](../../src/client/player/) uses the IFrame API over a localhost
origin. Keep decks inert and leave keyboard handling to Digga. Playback may
need a user gesture. A refused upload should allow another upload to play.
Test playback with the [fake API](../e2e/FIXTURES.md#the-fake-youtube-iframe-api).
