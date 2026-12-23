<script lang="ts">
  import type { ScopeMatch } from "../../shared/api.ts";
  import { formatCount, formatCounted } from "../../shared/display.ts";
  import { type QueueScope, scopeKey } from "../../shared/scope.ts";
  import { api } from "../api.ts";
  import Key from "../components/Key.svelte";
  import { ScopeSearch } from "./scope-search.svelte.ts";

  let {
    open,
    label,
    onhide,
    recordScopes,
    newRecords,
    onpick,
    onclose,
  }: {
    open: boolean;
    label: string | null;
    onhide: () => void;
    /** The labels and artists of the record on screen, offered until something is typed. */
    recordScopes: QueueScope[];
    /** The records the last dump load added that are still to dig, offered after the record's. */
    newRecords: ScopeMatch | null;
    onpick: (scope: QueueScope) => void;
    onclose: () => void;
  } = $props();

  const id = $props.id();
  const search = new ScopeSearch(api);
  let confirming = $state<string | null>(null);
  let dialog = $state<HTMLDialogElement>();

  /** The options in the order the arrows move through them. */
  const options: (QueueScope | ScopeMatch)[] = $derived.by(() => {
    if (search.active) return search.matches;
    // Last, so / then Enter still digs the first label of the record on screen.
    return newRecords ? [...recordScopes, newRecords] : recordScopes;
  });
  const listed: (QueueScope | ScopeMatch)[] = $derived(
    search.active ? search.matches : recordScopes,
  );
  /** The option moved to with the arrows or a click; the first one until then. */
  let chosenKey = $state<string | null>(null);
  const checked = $derived(
    options.find((option) => scopeKey(option) === chosenKey) ?? options[0] ?? null,
  );

  const status = $derived.by(() => {
    if (search.error) return `The search failed: ${search.error}`;
    if (!search.active) return recordScopes.length === 0 ? "Type at least two characters." : "";
    if (search.searching) return "Searching…";
    if (options.length === 0)
      return `Nothing matches “${search.text.trim()}”. To filter by seller, load their shop in Settings › Discogs first.`;
    return `${formatCounted(options.length, "match", "matches")}, most records first.`;
  });

  /** "label" for a label on the record, "label, 303 records" for a match, "12 to dig" for new records. */
  function optionNote(option: QueueScope | ScopeMatch): string {
    if (!("records" in option)) return option.kind;
    if (option.kind === "load") return `${formatCount(option.records)} to dig`;
    return `${option.kind}, ${formatCounted(option.records, "record")}`;
  }

  /** The native modal traps focus, closes on Esc and returns focus to where it was. */
  function syncOpen(element: HTMLDialogElement): void {
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }

  /**
   * Chromium fires the close event with the next frame, which a window behind others may not draw
   * for a while. The picker's own ways out tell the page at once, so a slash pressed before the event
   * opens the picker again.
   */
  function closePicker(element: HTMLDialogElement): void {
    element.close();
    reset(element);
  }

  /** The close event, which also follows a dig; it is stale once the picker has opened again. */
  function onDialogClose(event: Event & { currentTarget: HTMLDialogElement }): void {
    if (event.currentTarget.open) return;
    reset(event.currentTarget);
  }

  /** Opened from a shortcut, nothing had focus before, so focus would stay in the closed dialog. */
  function reset(element: HTMLDialogElement): void {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && element.contains(focused)) focused.blur();
    confirming = null;
    search.clear();
    chosenKey = null;
    onclose();
  }

  function pick(event: SubmitEvent): void {
    // Enter takes the best match for the text, which the list may not have yet.
    if (!confirming && search.searching && !chosenKey) {
      event.preventDefault();
      search.submit((match) => {
        if (!dialog?.open || confirming) return;
        onpick(match);
        dialog.close();
      });
      return;
    }
    if (confirming || !checked) {
      event.preventDefault();
      return;
    }
    onpick(checked);
  }

  /** Enter on a radio button does not submit its form in every browser. */
  function submitOnEnter(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  /** ↓ in the search field moves on to the options, where the arrows choose between them. */
  function focusOptions(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
    if (event.key !== "ArrowDown") return;
    const option = event.currentTarget.form?.querySelector<HTMLInputElement>("input:checked");
    if (!option) return;
    event.preventDefault();
    option.focus();
  }

  /**
   * Esc cancels at once. Left to the browser, a search field with text takes the first Esc to
   * clear itself in Chromium, and the dialog closes only on the second.
   */
  function closeOnEscape(event: KeyboardEvent & { currentTarget: HTMLDialogElement }): void {
    if (event.key !== "Escape" || event.isComposing) return;
    event.preventDefault();
    closePicker(event.currentTarget);
  }

  /** For browsers without `closedby`: a click on the backdrop targets the dialog itself. */
  function closeOnBackdrop(event: MouseEvent & { currentTarget: HTMLDialogElement }): void {
    if (event.target === event.currentTarget) closePicker(event.currentTarget);
  }

  function focusCancel(button: HTMLButtonElement): void {
    button.focus();
  }

  function cancel(): void {
    if (dialog) closePicker(dialog);
  }
</script>

<!-- Keys pressed here belong to the picker; the page and app shortcuts listen on the window. -->
<dialog
  bind:this={dialog}
  aria-labelledby="{id}-title"
  closedby="any"
  {@attach syncOpen}
  onclose={onDialogClose}
  onclick={closeOnBackdrop}
  onkeydown={(event) => {
    event.stopPropagation();
    closeOnEscape(event);
  }}
>
  <form method="dialog" class="panel" onsubmit={pick}>
    <h2 id="{id}-title">Dig one label, artist or seller</h2>
    {#if confirming}
      <p>
        Hide <b>{confirming}</b> from this queue and future queues? This saves a filter for every record
        on the label.
      </p>
      <div class="actions">
        <button type="button" class="button" {@attach focusCancel} onclick={cancel}>Cancel</button>
        <button
          type="button"
          class="button primary"
          disabled={label !== confirming}
          onclick={() => {
            cancel();
            onhide();
          }}>Confirm hide label</button
        >
      </div>
    {:else}
      <label class="search">
        <span class="visually-hidden">Label, artist or seller</span>
        <input
          type="search"
          autocomplete="off"
          spellcheck="false"
          placeholder="Label, artist or seller"
          aria-describedby="{id}-status"
          value={search.text}
          oninput={(event) => {
            chosenKey = null;
            search.update(event.currentTarget.value);
          }}
          onkeydown={focusOptions}
        />
      </label>

      {#snippet choice(option: QueueScope | ScopeMatch)}
        <label class="option">
          <input
            type="radio"
            name="scope"
            value={scopeKey(option)}
            checked={option === checked}
            onchange={() => (chosenKey = scopeKey(option))}
            onkeydown={submitOnEnter}
          />
          <span class="name">{option.name}</span>
          <span class="note">{optionNote(option)}</span>
        </label>
      {/snippet}

      <fieldset class="options" hidden={listed.length === 0}>
        <legend>{search.active ? "Matches" : "On this record"}</legend>
        {#each listed as option (scopeKey(option))}
          {@render choice(option)}
        {/each}
      </fieldset>
      {#if newRecords && !search.active}
        <fieldset class="options">
          <legend>New in the last load</legend>
          {@render choice(newRecords)}
        </fieldset>
      {/if}

      <p class="status" id="{id}-status" role="status">{status}</p>

      <div class="actions">
        <button
          type="submit"
          class="button primary"
          disabled={!checked && !search.searching}
          aria-keyshortcuts="Enter"
        >
          <Key label="Enter" aria-hidden="true" /> Dig
        </button>
        {#if label && !search.active}
          <button type="button" class="button" onclick={() => (confirming = label)}
            >Hide label…</button
          >
        {/if}
        <button type="button" class="button" aria-keyshortcuts="Escape" onclick={cancel}>
          <Key label="Esc" aria-hidden="true" /> Cancel
        </button>
      </div>
    {/if}
  </form>
</dialog>

<style>
  dialog {
    width: min(560px, calc(100% - 48px));
    max-width: none;
    max-height: calc(100% - 48px);
    padding: 0;
    border: 1px solid var(--rule);
    background: var(--surface);
    color: inherit;
  }
  .panel {
    display: grid;
    gap: 16px;
    padding: 28px 32px 28px;
  }
  h2 {
    font-size: var(--text-xl);
  }
  .search input {
    width: 100%;
    font-size: var(--text-lg);
  }
  .options {
    display: grid;
    gap: 6px;
    max-height: 22em;
    overflow-y: auto;
  }
  legend {
    margin-bottom: 4px;
    color: var(--fg-muted);
    font-size: var(--text-sm);
    font-weight: 600;
  }
  .option {
    display: flex;
    align-items: baseline;
    gap: 10px;
    min-width: 0;
  }
  .option input {
    accent-color: var(--accent-mark);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .note {
    flex: none;
    color: var(--fg-faint);
    font-size: var(--text-sm);
  }
  .status {
    min-height: 1.4em;
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .actions {
    display: flex;
    gap: 10px;
  }
</style>
