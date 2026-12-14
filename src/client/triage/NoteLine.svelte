<script lang="ts">
  import type { PressingNote } from "../../shared/api.ts";
  import { keys } from "../commands.ts";
  import Key from "../components/Key.svelte";

  let {
    note,
    pressingNote,
    problem,
    editing,
    draft = $bindable(),
    onsave,
    oncancel,
  }: {
    note: string | null;
    /** A note written on another pressing, shown with its catalogue number when this one has none. */
    pressingNote: PressingNote | null;
    /** Why the last note written on this record was not saved. */
    problem: string | null;
    editing: boolean;
    draft: string;
    onsave: (text: string) => void;
    oncancel: () => void;
  } = $props();
  const id = $props.id();

  /** The input appears when E is pressed, so it takes focus as it mounts. */
  function startEditing(input: HTMLInputElement): void {
    input.focus();
  }

  function onkeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
    if (event.isComposing || event.repeat) return;
    event.stopPropagation();
    if (event.key === "Enter") onsave(event.currentTarget.value);
    if (event.key === "Escape") oncancel();
  }
</script>

<div class="note-line">
  {#if editing}
    <input
      {@attach startEditing}
      bind:value={draft}
      maxlength="4000"
      aria-label="Note on this record"
      aria-describedby="{id}-hint"
      placeholder="what you heard, where, when"
      {onkeydown}
      onblur={() => onsave(draft)}
    />
    <span class="hint" id="{id}-hint"><Key label="Enter" size="sm" /> save note</span>
  {:else if note}
    <p class="note"><Key label={keys.note.key} size="sm" /> <span>{note}</span></p>
  {:else if pressingNote}
    <p class="note pressing">
      <span>{pressingNote.notes}</span>
      <span class="on">on {pressingNote.catno ?? "another pressing"}</span>
    </p>
  {/if}
  {#if problem && !editing}<p class="problem">{problem}</p>{/if}
</div>

<style>
  .note-line {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }
  input {
    flex: 1;
    min-width: 0;
    border-color: var(--accent-mark);
  }
  .hint {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .note {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    font-style: italic;
  }
  .note span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pressing {
    color: var(--fg-muted);
  }
  .problem {
    color: var(--fg-error);
    font-size: var(--text-sm);
  }
  .note .on {
    flex: none;
    color: var(--fg-faint);
    font-size: var(--text-sm);
  }
</style>
