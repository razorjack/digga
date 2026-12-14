# Shell and navigation

Read this when working on shell and navigation coverage. Follow the [E2E rules](../../E2E_TESTING.md#rules-for-agents-writing-e2e-tests)
and [authoring guidance](../AUTHORING.md). [Scenario conventions and other families](README.md).

## SHELL-01

Priority: **P0**.

A loaded library opens on Triage: title "Triage – Digga", header counts dug and to go, the first
record

## SHELL-02

Priority: **P0**.

`V` opens the view chooser. The numbered buttons and `,` switch pages; `aria-current="page"`, the hash and the title follow

## SHELL-03

Priority: **P1**.

Page keys are ignored in a text field (Settings' username), and with Cmd, Ctrl or Alt; they work
with a clicked checkbox focused (decision 60)

## SHELL-04

Priority: **P1**.

`?` opens the Keys dialog with the current page's groups (Triage's and Twelves'); Esc, the close
button, the backdrop and `?` again close it; page and verdict keys stay quiet while it is open;
after each close the body has focus

## SHELL-05

Retired: the header's sandbox stamp and `#/settings/sandbox` were removed with sandbox mode
(decision 150 in `docs/DECISIONS.md`).

## SHELL-06

Priority: **P2**.

Opened on `127.0.0.1`, the page shows the warning with the `localhost` link (**web**: the
Electron app always opens `localhost`, and its window has no address bar)

## SHELL-07

Priority: **P1**.

Settings load normally; `route` aborts `/api/queue*` and `/api/stats*` until lifted: the header
reads "Can't reach Digga" (it does only while stats have never loaded) and Triage "The queue did
not load"; once requests pass, Enter loads the queue, and a page change brings the header's counts

## SHELL-08

Priority: **P2**.

An unknown hash opens Triage

## SHELL-09

Priority: **P1**.

Appearance: System follows the emulated scheme; Light and Dark apply at once (`data-color-scheme`,
computed `color-scheme`), survive a reload, and do not restart the Triage queue

## SHELL-10

Priority: **P2**.

Browser Back and Forward move between pages and setup steps (**web**: the Electron window keeps
history, but neither its menus nor its keys offer Back or Forward)

## SHELL-11

Priority: **P2**.

At 840 px wide the Triage columns are stacked (980 px and below): the player's column starts below
the record's. The header may wrap (860 px and below): with a session count,
each of its items is whole inside the window and none overlaps another, on one row or two. Every
control stays reachable: the verdict bar's buttons are whole in the window, uncovered and keyed,
and Tab brings each control in the tab order into the window. Fonts differ by platform, so the
test compares boxes with each other, never with pixel values; at 840 px the header's default
items fit on one row on macOS, and with the count they may take two

## SHELL-12

Priority: **P2**.

`/api/settings` fails while the app opens (aborted until lifted): Triage says "The settings did not
load." with the reason and "try again" (`Enter`), and asks for no queue; once the server answers,
Enter reads the settings and the queue starts. Settings says "Settings did not load: …" with "Try
again", which shows the form

## SHELL-13

Priority: **P1**.

The view chooser consumes verdict letters. Esc cancels it. Retired shortcuts leave Triage on
the same record without writing verdicts, marks or settings. The next skip still works.

## Completion contracts

- Queue counts observe browser `POST /api/queue` requests. SHELL-09 establishes a positive
  count after loading and passing a record, then checks it after completed appearance saves
  and applied styles. SHELL-12 checks zero after the settings failure is visible, then one
  after the retry has completed both settings and queue responses and shown a record.

- The Keys dialog's actions (`pages/dialogs.ts`): `?` ends once the dialog is visible. A close,
  by `?` again, Esc, the close button or a click on the backdrop, ends once the dialog's `close`
  event has reached a listener the page object added before the action, and the dialog is
  hidden. The browser hides the dialog before it fires `close`, and the app learns of the close
  only from that event, so a page key pressed between the two would still find the help open;
  the app's listener was added first, so it has run by then. The listener goes in through
  `evaluateHandle()`, which returns at once: a first version started `locator.evaluate()`
  without awaiting it, the key press won the race, and the hidden dialog no longer matched the
  locator, so the wait hung.

- A key that should do nothing is checked in the page: a page key sets the hash inside its
  keydown handler, and the handler has run when `keyboard.press()` returns, so `location.hash`
  read with `evaluate()` straight after is exact (SHELL-03, SHELL-04). `page.url()` follows a hash
  change through a separate event. Against a build without the guards the hash had changed by
  then in every run.
