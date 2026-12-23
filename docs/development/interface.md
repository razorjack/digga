# Interface conventions

Triage is designed for short listening decisions. Keep the artist, release,
current track and available actions visible together. A record can have many
pressings, a track can have multiple uploads and a seller can have multiple copies.
Name the object an action changes, especially when the same key has a different
effect in another view. See [the shortcuts](../user/shortcuts.md).

## Commands and focus

- Define shortcuts in [commands.ts](../../src/client/commands.ts). Verdict and
  track metadata and key normalization live in [keymap.ts](../../src/client/keymap.ts).
  The active page provides command groups to [App.svelte](../../src/client/App.svelte).
  Keep help, key caps, `aria-keyshortcuts`, [desktop menus](../../electron/menu.ts),
  page objects and the user guide in sync.
- Respect native editing and dialog shortcuts. Verify Ctrl on Windows and Linux
  and Command on macOS, including with a text field focused. Allow repeats for
  navigation and seeking only where intended. Holding a verdict key must never
  decide several records.
- Keep player embeds `inert` so they cannot take focus. Preserve a visible focus
  indicator. Only omit a duplicate action from the tab order if it has an equivalent
  shortcut. Restore focus after dialogs and keep each route’s document title current.

## Components and accessibility

Use native elements for their built-in keyboard, focus and form behavior.
Use modal `dialog.showModal()`, popovers for nonmodal overlays, radio groups for
exclusive choices, range inputs for sliders, `progress` for progress and tables
for tabular data. When no native control fits, document why and implement the
full ARIA pattern, including focus and keyboard interaction.

Associate visible labels with fields, group related controls with a legend and
use `aria-describedby` for hints and errors. Submit through a form. Combine native
constraints with `setCustomValidity` for shared validation errors. Expose invalid
fields with `aria-invalid`.

Style from states such as `aria-current`, `aria-pressed` and `aria-expanded`.
Hide decorative glyphs from assistive technology. Mount empty live regions before
changing their text. Use `role="status"` for routine updates and `role="alert"`
for urgent errors. Fix Svelte accessibility warnings or explain a false positive
at the suppression. See [accessibility tests](../e2e/AUTHORING.md#accessibility-scans).

Keep templates and event handlers small. Derive presentation values without side
effects. Give each effect one synchronization task and its cleanup. Keep writes,
undo and polling in the relevant session or store. Test slow responses, failures
and navigation away from the page.

## Color and layout

[The shared tokens](../../src/client/tokens.css) define the paper and dark
schemes for the app and website. The app can override the system preference in
**Settings → General**. Use `--accent` with `--on-accent` for fills, `--accent-mark`
for indicators and `--fg-accent` for text. Yellow text loses contrast on paper.
Use IBM Plex Sans for controls, Martian Mono for figures and Michroma for artist
names and inked stamps.

While a page loads, draw [placeholders](../../src/client/components/Ghost.svelte)
in the layout of what is coming, so nothing moves when it arrives. They fade in
after a short delay, so an answer that comes at once shows none. Keep a visually
hidden text for screen readers.

Before the script runs, [index.html](../../index.html) preloads the fonts of the
first screen, the style sheet paints the toolbar’s band and the server puts the
saved scheme on the page. Keep the band the height of the toolbar.

Prefer CSS for presentation, including `:focus-visible`, container queries and
reduced motion. Check both schemes and the smallest desktop window. Preserve
[the toolbar insets](desktop.md#title-bar-on-windows-and-linux) and provide
fallbacks for features missing in current Firefox or Safari. After visible
changes, check the [screenshots](screenshots.md).
