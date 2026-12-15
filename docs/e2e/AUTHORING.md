# Writing and debugging Playwright tests

Follow the [test rules](README.md#test-rules) and the relevant
[scenario expectations](scenarios/README.md). Import the project’s
[test fixture](../../tests/e2e/support/test.ts). Choose the smallest
[template](FIXTURES.md#libraries) that expresses the starting state.

## Locators and page objects

Use the first locator that identifies the intended control reliably.

1. Role and accessible name, such as `getByRole("dialog", { name: "Keys" })`.
2. Associated label, such as `getByLabel("Token")`.
3. `aria-keyshortcuts` with the app’s binding.
4. Domain identity, such as `data-triage-key`, release ID or track position.
5. Text scoped to a named region for a message or other readable content.

Avoid classes, DOM position and generated IDs. If a control lacks an accessible
name or state, fix that first. Prefer domain identity over a test-only attribute.
Explain any unavoidable `data-testid` in a comment.

Keep locators and actions in [page objects](../../tests/e2e/pages/). Read
`app.page` on each use because relaunch replaces it. An action waits for what
it promises. The spec checks the outcome. For example, [TriagePage](../../tests/e2e/pages/triage.ts)
waits for a visible record before judging. A test then checks which verdict
persisted. Match exact playback status because “Nothing playing” also contains
“playing”.

Use the [commands](../../src/client/commands.ts), [keymap](../../src/client/keymap.ts),
[routes](../../src/client/routes.ts), [player status](../../src/client/player/status.ts)
and [shelf metadata](../../src/client/twelves/model.ts) for shared keys and copy.
Pin a literal phrase only when the text itself is under test.

## Synchronisation

A visible change can precede the request it describes. A verdict can appear
pending before the browser posts it. Undo can look complete while the delete
is still in flight.

1. Wait for the action’s precondition. Arm the response listener **before**
   pressing a key, clicking or advancing the clock.
2. Match method and decoded path. A record key such as `m:501` travels as
   `m%3A501`. For ordered responses, record a match inside the predicate.
   Chaining a second listener after a promise resolves can miss a fast response.
3. Check the expected status and await `response.finished()`. Response headers
   alone do not prove the page read the body.
4. Wait for the state set after processing, such as `aria-busy="false"`, a
   refreshed row or a final job state. If the operation starts a second request,
   wait for that too. See the family’s completion notes.

For an in-flight action use a [hold](FIXTURES.md#fault-injection). For a negative
assertion, record the starting log position, wait for the preceding action to
settle, advance any relevant timer, then check both `app.apiRequests()` and the
fake log. A saved token may have triggered an identity request before the page opened.

## Time

Request `test.use({ diggaOptions: { clock: true } })` before launch. The host
installs the clock before app code, including on relaunch. It runs until paused.
Call `await app.clock.pause()` **before** the action that starts a deadline.
Pausing moves time forward slightly and also holds animation frames.

Use `await app.clock.runFor(4500)` to run every playback tick. A single time
jump can skip ticks and miss the four-second listen threshold. For retries,
wait until the failure message shows the next delay, then advance by that delay
only. A larger jump can clear the message you need to inspect.

The clock affects the page. Server throttling, fake responses, workers and
backup scheduling still use real time. Wait on committed state for those.
The displayed age of a server timestamp changes as browser time advances.

## Determinism

Use [fixture records](FIXTURES.md#the-fixture-catalogue) and explicit dates
for order-sensitive assertions. Do not rely on the current day’s shuffle order,
machine disk space, a particular number of polling requests or worker speed.
The web host fixes locale, time zone, viewport, motion and color scheme.
Check [Electron differences](ELECTRON.md) before asserting native behavior.
Declare intended console, network and page errors narrowly with `expectProblems`.

## Accessibility scans

Wait for the page to settle. [The axe helper](../../tests/e2e/support/axe.ts)
runs the full scan in dark mode and checks contrast in light mode. A state using
already covered components can opt out of the second scan. Serious and critical
violations fail, as do `landmark-unique` and `page-has-heading-one` at any impact.
Inspect the attached results for other findings. Assert region names directly
because axe can report a missing label reference as incomplete.

## Markup audit

Use [LiveRegionWatch](../../tests/e2e/support/live-regions.ts) before navigation
to detect a region mounted with its message already present. Wait for the
message, then check that it was absent from the insertion log. Also verify
keyboard reachability, focus after clicks and dialogs, shortcut declarations,
route titles and current selection. See [accessibility scenarios](scenarios/accessibility.md).

## Failure artifacts

Start with the failing assertion and `error-context.md` under `test-results/e2e/`.
Compare `aria-snapshot.yml` to the expected view. Trace the browser request in
`page-api-requests.txt`, the server’s response in `server.log` and any external
call in `fake-services.json`. Check `harness-fetch-failures.txt` when present.
An early startup failure may have no page snapshot.

Open a retained trace with `npx playwright show-trace <path-to-trace.zip>`.
Electron records traces by launch. Reproduce with a [single ID](README.md#running)
before running the affected specs repeatedly.
