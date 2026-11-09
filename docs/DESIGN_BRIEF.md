# Design brief

This is a brief for the design session, not a design system. Every concrete choice (type, palette,
layout, motion, iconography) belongs to that session. The constraints below are the ones that must
survive it.

## What the screen is for

A person sits with Digga for hours, listening to a few seconds of every track on thousands of
records, deciding with one key per record. The screen must let them read the facts of a release in
one glance, keep the player always present, and never make them reach for the mouse. Two goals
compete for attention: finding a handful of tunes remembered from pirate radio (the ID hunt, where
`candidate` marks a maybe-match) and building a DJ wantlist (accept = want). Both must feel
fast and safe: every action is undoable with `Z`.

## Hard constraints

- Dark and light schemes, following the system unless Settings picks one. Never pure black or
  pure white: the dark scheme has off-black surfaces and off-white text, the light one warm
  paper and ink. Low glare, no
  flashing, no autoplaying motion. Respect `prefers-reduced-motion`.
- Built for very long sessions: comfortable sizes for the facts read at a glance, clear hierarchy
  between the one thing being judged and everything else.
- Keyboard-first: every action shows its key. The mouse is optional. See `docs/KEYMAP.md`.
- The player is always present. It plays a YouTube embed (IFrame API) starting mid-track; the
  design must accept that the embed is a black rectangle we do not control. A hidden second player
  preloads the next release.
- Release facts readable in one glance: artist, title, label + catalogue number, year, country,
  format, styles, lowest price + number for sale, have/want counts, and the tracklist showing which
  tracks have a video and which are already heard (greyed).
- A visible session counter ("4,312 dug"), remaining count and ETA.
- States that need a treatment: normal, `no_audio` (no videos, offer the YouTube search fallback),
  video failed to embed, loading the next release, undo confirmation, end of queue.
- Must work unchanged inside an Electron window: no reliance on browser chrome, room for a custom
  title bar, no hover-only affordances.

## Aesthetic direction

Minimal but dirty, in a techstep way. Raw form that fits jungle, techstep and neurofunk: white
labels and test pressings, stamped and hand-written catalogue numbers, deadwax etchings,
photocopied flyers, grain and distortion used sparingly, industrial or monospace type, one harsh
accent colour. Slightly courageous and whimsical: the app should have a personality and one or two
signature elements that make it distinct and fun. The whimsy lives in copy and micro-details
(verdict copy: skip, want, maybe, grail, snooze), not in motion that costs attention.

Avoid: generic SaaS cards, gradients, glassmorphism, rounded pastel, neon-cyberpunk clichés, anything
that reads as a music streaming app. Ergonomics win every tie.

## Pages

- **Triage** (`#/triage`): the release under judgement, the player, the tracklist, the verdict keys,
  the counter. Everything else recedes.
- **Twelves** (`#/twelves`): what has been accepted, wanted, owned, plus maybes and candidates; a
  list that reads like a record box, sortable, with notes.
- **Settings** (`#/settings/<tab>`): five tabs. Digging holds the filters, the order and the
  player defaults; Library the counts, the universe (styles, load years) and the dump jobs;
  Discogs the account, the imports and the seller shop; Backups the backups and exports; General
  the appearance. Each tab lists its own recent jobs with progress.

## The design as built (session 2)

Tokens live in `src/client/styles.css`; the reasons are in `docs/DECISIONS.md` (30 to 38).

- **Palette** (dark; the token for each role in brackets): ground `#161618` (`--bg`), sleeve `#222226`
  (`--surface`, the chrome), groove `#3a3a42` (`--rule`), dust `#959084` (`--fg-faint`, hints, heard
  tunes, what is inactive), faded `#bdb7a8` (`--fg-muted`, labels and secondary facts), paper
  `#ebe5d4` (`--fg`, what is read), flyer `#ffd21a` (`--accent`, used as a fill) on flyer-ink
  `#17150d` (`--on-accent`). The three text tiers are each about 1.6 times the contrast of the
  next (decision 206). The flyer also draws bars, underlines, outlines and progress
  (`--accent-mark`) and sets accented text (`--fg-accent`). It marks what is current in the
  content (the selected row, shelf or settings tab, the playing track, progress) and a want or a
  grail, and nothing else (decision 208); the chosen segment of a segmented control is filled
  with groove instead (decision 212). A note is the user's own words in italic paper, and a message
  is plain paper. Text fields are set into the ground (`--field`, `#111113`) inside an outline that
  reaches 3:1 (`--rule-strong`, `#6a6a72`). Failures, and nothing else, are set in `--fg-error`
  (`#ff7a66`). A static photocopy grain covers the page at low opacity.
- **Light palette:** paper `#eee9dc` ground, a darker sleeve `#dfd8c7`, rules `#c2baa6`, ink
  `#1c1a15` text with `#423e37` for secondary and `#5e5a51` for faint text. The flyer stays the
  fill under flyer-ink; marks and accented text turn dark amber `#7d4b00`, since yellow is 1.2:1
  on paper. Text fields are a lighter paper (`#f6f2e8`) inside a `#857f70` outline, and failures
  are `#a3261a`. The grain darkens paper where it lightens the dark ground.
- **Type:** Michroma for artist names, page and dialog titles, counters, verdict copy and stamps;
  IBM Plex Sans for the interface: text, controls and section headings (decision 197); Martian
  Mono (87.5% width) for identifiers and figures: key caps, paths, catalogue numbers, track
  positions, durations, counts and prices, which the `figures` class marks. Sizes run 11 / 12 /
  13 / 14 / 17 / 22 / 30 / 40 / 64 px. Column headers and controls are in sentence case; the
  readout separates its counts with thin rules.
- **Buttons:** three kinds, defined once in `styles.css` (decision 207). `button` has a face
  lighter than what it sits on; `primary` fills it with the flyer, for a view's one main action;
  `quiet` shows its face only under the pointer. Every control answers the pointer within
  100 ms: a lighter face or text under it, a darker face and a 1 px drop while pressed. Rows and
  tabs do the same with their background. A bare `<button>` is for rows and key legends.
- **Toolbar:** one bar on sleeve across the top of every page, which is also the window's title
  bar in the desktop app (the traffic lights sit in its left end, and its empty space drags the
  window). Triage, Twelves and Shop form a segmented control with their keys, the current page's
  segment filled with groove; the counts (dug / to go /
  ETA / session) sit in a recessed readout in the middle; a running dump job shows a label and a
  small meter, and Settings has its own button at the right end. There is no wordmark: the app
  icon and the stamps carry the name. Chrome (toolbar, sidebars, bars pinned to the bottom) is on
  sleeve, content on the ground.
- **Drawings:** the drawings in `docs/assets` (the mole, crate, press, safe), each in a dark and a
  light version, mark the app's empty and waiting states: the mole heads the setup's sidebar,
  the crate an empty Twelves shelf, the press Triage while nothing is loaded yet or the queue has
  caught up with a load, and the safe the Backups tab. They are decorative (`Art.svelte`) and
  never stand in for text.
- **Dialogs:** a sleeve panel over the dimmed page, with the one shadow in the app (`--shadow`),
  since a dialog is the only thing that floats above the page besides a shelf message. The Keys
  dialog sets its groups in up to three balanced columns, three of them at the smallest window
  too, and each group's labels start just after that group's widest keys.
- **Triage layout:** the toolbar; left column with the catalogue-number stamp, label, artist, title, facts,
  market line (each fact starting at the same place on every record), other versions and the
  scrolling tracklist, and at its foot the slip with the last verdict, just above the keys that
  gave it; right column with the player, the now-playing line and progress bar (the start point
  is marked), player keys and "up next"; a verdict bar pinned to the bottom with filled key caps
  for R / A / M / C and quiet ones for N / D / Z / ?. A key press draws its button pressed for a
  moment. The layout holds at the desktop app's smallest window, 1080 by 680: the player gives
  up height first, and the bar's secondary keys wrap beside the verdicts (decision 209). Below
  980 px the columns stack.
- **Tracklist rows:** position, a glyph (▶ playing, ● has a video or is cued, × won't embed,
  blank for no video), `artist – title` for compilation credits, notes (heard, played, no embed,
  no video), the track mark as a small stamp, and the duration. Heard tunes are set in dust; the
  current row, playing or cued, gets the flyer bar.
- **States:** loading, "Space: start listening" before the first gesture, no videos / none will
  play (with `S` and `D`), a notice for a skipped embed, pending, retried and done wantlist pushes on
  the slip, undo ("undone" stamp), queue failed (`Enter` retries), no records loaded, filters
  that match nothing, and the end of the queue: a large ALL DUG stamp with a way to hear the
  records passed with `N` again, or the snoozed records. A round of snoozed records shows
  a strip above the desk (sleeve, with the flyer bar) counting what is left, with `Esc` back.
- **Twelves** is a split view. A sidebar on sleeve lists the shelves with their keys and counts,
  the selected one marked like a selected row, and under them a quiet link into Shop; beside it
  the filter, the order (a segmented control) and the buttons for alternative pressings sit above
  the shelf, and the keys below it, so only the shelf scrolls. The shelf reads like a record
  box: one row per record with catalogue number, artist and title, note, label and year,
  market (empty until Discogs was asked), a verdict stamp and the day it was decided, under
  column headers that stay in sight and mark the column the order sorts. In the box a stamp is
  flat, without ink or tilt, and its finish tells the verdicts apart at a glance: grail filled
  with the flyer, want outlined in it, owned filled with paper, wantlist outlined, maybe and
  snooze dashed (decision 210). Wants missing from the Discogs wantlist and maybes missing
  from the Maybe list carry a small marker, with a notice above the shelf. Messages float over
  the shelf's lower corner, so the keys never move for them, and an empty shelf centres its
  drawing and its line.
- **Shop** is a split view too: a sidebar on sleeve names the page and holds the saved shop, its
  three lists (to review, shortlist, skipped) with the copies of the one shown, and the
  shortlist's total at its foot; beside it a toolbar reads a seller's shop and refreshes the shop
  and the wantlist, the copy under review sits above the keys that decide it, and the record is
  set as in Triage. Before a shop is chosen the pane centres the crate and the saved shops.
- **Settings** is a split view like Twelves: its tabs in a sidebar on sleeve, marked like a
  selected shelf, and the tab's sections beside them, which scroll on their own. Digging, Library
  and Discogs each render the part of the settings form they hold. A save bar appears below the
  sections only with a problem, a message or unsaved changes, and saves all of them from any
  tab; a tab with unsaved fields carries a small flyer dot. A field's name is faded, a choice
  beside a checkbox is paper, and a hint is dust in lines no longer than a paragraph's (70ch). A
  tab's main action, such as "Update the catalogue", is its one primary button. Esc goes back to
  the page Settings was opened from.
- **The setup** is a split view too: the mole and the four steps in a sidebar, numbered as
  tracks (A1 and A2 on side A, B1 and B2 on side B), the current one marked like a selected shelf;
  the step fills the pane, with its actions in a bar at the pane's foot (docs/FIRST_RUN.md).

## What exists already

The API contracts in `src/shared/api.ts` show the data available to the UI. `src/client/api.ts`
is the only way pages talk to the server.
