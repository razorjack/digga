# Test libraries and fake services

## Libraries

Choose a template with `test.use({ diggaOptions: { template: "small-account" } })`.
[Templates](../../tests/e2e/support/templates.ts) use the real CLI and are built
on demand for each run. Each builder needs a separate directory. Publish by
rename only after all CLI processes exit. If another worker wins, verify that
the target exists before discarding the duplicate. Copy a closed template for
each test.

| Template        | Initial state                                                         |
| --------------- | --------------------------------------------------------------------- |
| `empty`         | No database or config. First launch creates the defaults.             |
| `small`         | August dump, no account. Default for most tests.                      |
| `small-account` | August plus collection and wantlist imports for `dj`. No saved token. |
| `bulk`          | Generated catalogue for paging and queue order.                       |

[Fixture options](../../tests/e2e/support/test.ts) can override config sections
on loaded libraries. `labels` excludes other fixture labels. `dumpFiles`
prepares local files. `listedDump` selects the online listing before the first
request. Use `dumpsDirFromApp` to exercise the app’s folder selection.

Use `app.given` before `open()` for notes, verdicts, marks, listens and seller
imports. A local verdict alone does not establish a Discogs membership.
For bulk data, [build a decisions backup](../../tests/e2e/fixtures/decisions.ts)
and pass `decisionsBackup`. The host restores it before starting the server.
For token states see [the harness](HARNESS.md#secrets-and-the-discogs-token).

## The fixture catalogue

[Catalogue definitions](../../tests/e2e/fixtures/catalogue.ts) supply the dump
builder, fake services and expected values. Check label order and queue counts
when adding a release. Isolate a new label with `diggaOptions.labels` where possible.

- `POOLED_MAIN` borrows a video from `POOLED_REPRESS` at a different track
  position. `UNDATED_ON_WANTED_LABEL` qualifies on the account template through
  the label of `NOT_IN_ANY_DUMP`.
- `WHITE_LABEL_PRESSING`, `PROMO_PRESSING` and `REMIX_PROMO_PRESSING` are
  versions of `FIRST_RECORD` available through the fake API outside the dumps.
  They exercise matching and manual review.
- [The dump builder](../../tests/e2e/fixtures/dump.ts) uses July for older-file
  tests and August as the small baseline. September adds three releases,
  omits one and assigns a master to `PULSAR_REMIXES`. Use SET-17 and SET-21
  to check the update and the verdict move.

### Dump checkpoints

A transfer checkpoint controls bytes delivered. The worker may still be parsing
or committing. Wait for the corresponding visible count or statistics before
releasing more bytes. The browser clock cannot advance the loader.

```ts
const point = fakes.dumps.checkpoint("100-to-dig");
fakes.dumps.holdAt(point.name);
// Start setup and load the growing dump before waiting for this count.
await setup.waitForRecordsToDig(point.recordsToDig);
fakes.dumps.release("600-to-dig");
```

## The fake services

[The fake server](../../tools/dev/fake-services.ts) implements the requests
used by the suite. Add endpoints with the scenarios that need them. Treat
an unexpected request as a failure. Never forward a missing route externally.

- **Discogs** uses fixture accounts, lists, release details, master versions
  and seller inventories. Successful wantlist mutations affect later reads.
- **Catalogue downloads** serve a listing, checksums and a throttled file.
  A successful listing can stay cached for an hour. Configure it before
  navigation. Use `wrongChecksums` to exercise verification retries.
- **YouTube oEmbed** returns fixture titles for pasted links independently of
  playback. Unknown IDs can fail lookup.

### Fault injection

Use a service fault for the server’s outgoing request and `app.abortRequests()`
for a browser request to Digga. Scope the failure to the intended method,
path and occurrence.

```ts
fakes.fail("PUT /users/:user/wants/:id", { status: 500, times: 1 });
```

For ordering tests, install a hold before the action. Wait for `received`, act
while the request is pending and release in cleanup. Inspect the fake’s log
after [the app’s response and UI update](AUTHORING.md#synchronisation).

```ts
const key = await triage.currentKey();
const push = fakes.hold("PUT /users/:user/wants/:id");
try {
  await triage.judge("accepted");
  await push.received;
  await triage.undoVerdict(key);
} finally {
  push.release();
}
```

## The fake YouTube IFrame API

[The init script](../../tests/e2e/support/fake-youtube.ts) defines `window.YT`
before app code runs. It creates a focusable iframe so tests can detect a lost
`inert` attribute. Cueing retains the start offset. Loading simulates buffering
and playback. Muted decks can be ready without being audible. The browser guard
answers requests for video stills with a plain gray picture.

Use `app.youtube.players()`, `loads()` and `audible()` to check deck reuse and
sound. Use `end()` to advance, `fail(videoId, code)` to refuse a video and
`blockSound()` to simulate blocked autoplay. Check `hasActivation()` when
the difference between a user gesture and autoplay matters.

## Manual rehearsals

Prefer a headed Playwright run with the normal fixtures. For a custom file,
`node tools/dev/fake-services.ts <dump.xml.gz>` prints the three service URLs.
It supports `--port`, `--mbps`, `--checksum` and `--wrong-checksums`. A standalone
fake server does not isolate a client.

Use [the harness launch rules](HARNESS.md#launching-processes) with a fresh
working directory, fake home, library, downloads and config. Check the actual
child environment before starting Digga. Confirm `DIGGA_DUMPS_URL`,
`DIGGA_DISCOGS_API_URL` and `DIGGA_YOUTUBE_OEMBED_URL` all point at the fake,
the Node guard is loaded and `DIGGA_E2E_ALLOWED_PORT` matches. Use only a fake
token such as `e2e-token-dj`. For Electron keep the [profile and preload checks](ELECTRON.md#launch).
