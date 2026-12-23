<script lang="ts">
  import { eventShortcut, keys } from "../commands.ts";
  import { readAheadFor } from "../preload.ts";
  import { navigate } from "../router.svelte.ts";
  import { PAGES, type Destination } from "../routes.ts";
  import Key from "./Key.svelte";
  import Icon from "./Icon.svelte";

  let dialog: HTMLDialogElement;
  const id = $props.id();

  export function open(): void {
    dialog.showModal();
    for (const { route } of PAGES) readAheadFor(route);
  }

  function close(): void {
    dialog.close();
    releaseFocus();
  }

  /**
   * Opened from a shortcut, nothing had focus before, so focus would stay in the closed dialog,
   * which keeps its keys from the page, until the next frame. A covered window can draw that late.
   */
  function releaseFocus(): void {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && dialog.contains(focused)) focused.blur();
  }

  function choose(destination: Destination): void {
    close();
    navigate(destination.route);
  }

  function onkeydown(event: KeyboardEvent): void {
    event.stopPropagation();
    if (event.key === keys.back.key && !event.isComposing) {
      event.preventDefault();
      close();
      return;
    }
    const key = eventShortcut(event);
    const destination = PAGES.find((page) => page.key === key);
    if (!destination) return;
    event.preventDefault();
    if (!event.repeat) choose(destination);
  }
</script>

<button
  type="button"
  class="opener"
  aria-label="Choose view"
  aria-haspopup="dialog"
  aria-keyshortcuts={keys.views.key}
  title={keys.views.label}
  onmousedown={(event) => event.preventDefault()}
  onclick={open}
>
  <Key label={keys.views.key} size="sm" aria-hidden="true" />
</button>
<dialog bind:this={dialog} aria-labelledby={id} closedby="any" {onkeydown} onclose={releaseFocus}>
  <h2 {id}>Choose view</h2>
  {#each PAGES as destination (destination.route)}
    <button
      class="button"
      type="button"
      aria-keyshortcuts={destination.key}
      onclick={() => choose(destination)}
    >
      <Key label={destination.key} aria-hidden="true" />
      <Icon name={destination.route} />
      {destination.label}
    </button>
  {/each}
  <form method="dialog">
    <button class="button quiet" aria-keyshortcuts={keys.back.key}
      ><Key label="Esc" aria-hidden="true" /> Cancel</button
    >
  </form>
</dialog>

<style>
  .opener {
    padding: 4px;
    background: transparent;
    border: 0;
    color: var(--fg-muted);
  }
  .opener:hover {
    color: var(--fg);
  }
  dialog {
    width: min(360px, calc(100% - 48px));
    padding: 24px;
    background: var(--surface);
    color: var(--fg);
    border: 1px solid var(--rule);
    -webkit-app-region: no-drag;
  }
  h2 {
    font-size: var(--text-lg);
    margin-bottom: 16px;
  }
  .button {
    width: 100%;
    margin-top: 6px;
    justify-content: flex-start;
    gap: 12px;
  }
</style>
