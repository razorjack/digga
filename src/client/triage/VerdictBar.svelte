<script lang="ts">
  import Key from "../components/Key.svelte";
  import { type Command, type VerdictCommand } from "../commands.ts";
  import { STATUS_TONE } from "../keymap.ts";

  let {
    decisions,
    skip,
    scope,
    undo,
    pressedKey,
  }: {
    decisions: VerdictCommand[];
    skip: Command;
    scope: Command;
    undo: Command;
    pressedKey: string | null;
  } = $props();

  const primary = $derived(decisions.filter((command) => command.verdict.group === "judge"));
  const secondary = $derived(decisions.filter((command) => command.verdict.group === "defer"));
  const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

{#snippet control(command: Command, large: boolean, verdict?: VerdictCommand["verdict"])}
  <button
    type="button"
    class={large ? "button verdict" : ""}
    class:accent={verdict && STATUS_TONE[verdict.status] === "accent"}
    class:pressed={pressedKey === command.key}
    title={command.reason ?? command.label}
    disabled={!command.available || Boolean(command.reason)}
    aria-keyshortcuts={command.key}
    onmousedown={keepFocus}
    onclick={() => command.run()}
  >
    <Key label={command.key} primary={large} size={large ? "lg" : "md"} aria-hidden="true" />
    <span class="copy">{verdict?.label ?? command.label}</span>
  </button>
{/snippet}

<div class="bar" role="group" aria-label="Verdicts">
  <div class="verdicts">
    {#each primary as command (command.key)}
      {@render control(command, true, command.verdict)}
      {#if command.verdict.status === "accepted"}{@render control(skip, true)}{/if}
    {/each}
  </div>
  <div class="aside">
    {#each secondary as command (command.key)}
      {@render control(command, false, command.verdict)}
    {/each}
    <button
      type="button"
      class:pressed={pressedKey === scope.key}
      aria-keyshortcuts={scope.key}
      onmousedown={keepFocus}
      onclick={() => scope.run()}
      title={scope.label}
    >
      <Key label={scope.key} aria-hidden="true" /> Filter
    </button>
    <button
      type="button"
      class:pressed={pressedKey === undo.key}
      aria-keyshortcuts={undo.key}
      disabled={!undo.available}
      title={undo.label}
      aria-label={undo.label}
      onmousedown={keepFocus}
      onclick={() => undo.run()}
    >
      <Key label={undo.key} aria-hidden="true" /> Undo
    </button>
  </div>
</div>

<style>
  .bar {
    position: sticky;
    bottom: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    padding: 10px 40px;
    border-top: 1px solid var(--rule);
    background: var(--surface);
  }
  .verdicts {
    flex: none;
    display: flex;
    gap: 8px;
  }
  .verdict {
    min-width: 100px;
    justify-content: flex-start;
    padding: 7px 14px 7px 8px;
    font-weight: 600;
  }
  .accent .copy {
    color: var(--fg-accent);
  }
  .verdict:not(:disabled).pressed {
    background: var(--control-active);
    transform: translateY(1px);
  }
  .aside button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 0;
    background: none;
    color: var(--fg-muted);
    padding: 6px 4px;
    transition:
      color var(--ease),
      transform 60ms;
  }
  .aside button:disabled {
    opacity: 0.4;
  }
  /* In a narrow window the secondary keys wrap beside the verdicts. */
  .aside {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0 10px;
    min-width: 0;
    font-size: var(--text-sm);
  }
  .aside button:not(:disabled):hover {
    color: var(--fg);
  }
  .aside button:not(:disabled):is(:active, .pressed) {
    color: var(--fg);
    transform: translateY(1px);
  }
  @media (max-width: 1240px) {
    .bar {
      gap: 12px;
      padding-inline: 24px;
    }
    .aside {
      column-gap: 6px;
    }
    .aside button {
      gap: 6px;
      padding-inline: 2px;
    }
    .verdict {
      min-width: 0;
      padding-right: 10px;
    }
  }
  @media (max-width: 980px) {
    .bar {
      flex-wrap: wrap;
      padding: 10px 20px;
    }
    .verdicts {
      flex: 0 1 auto;
      flex-wrap: wrap;
    }
  }
</style>
