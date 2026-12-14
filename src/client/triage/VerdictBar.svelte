<script lang="ts">
  import Key from "../components/Key.svelte";
  import { STATUS_COPY, STATUS_TONE, type TriageStatus, VERDICT_KEYS } from "../keymap.ts";

  let {
    disabled,
    hasMaybeList,
    pressedKey,
    onjudge,
    onpass,
    onhidelabel,
    onpickscope,
    onundo,
    onhelp,
  }: {
    disabled: boolean;
    hasMaybeList: boolean;
    /** The shortcut key pressed a moment ago, in lower case, whose button looks pressed. */
    pressedKey: string | null;
    onjudge: (status: TriageStatus) => void;
    onpass: () => void;
    onhidelabel: () => void;
    onpickscope: () => void;
    onundo: () => void;
    onhelp: () => void;
  } = $props();

  const judged = $derived(
    VERDICT_KEYS.filter(
      (verdict) => verdict.group === "judge" && (hasMaybeList || !verdict.needsMaybeList),
    ),
  );
  const deferred = VERDICT_KEYS.filter((verdict) => verdict.group === "defer");
  const isPressed = (key: string) => pressedKey === key.toLowerCase();
  // Buttons never keep focus, so Space always reaches the player instead of the last button clicked.
  const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

<div class="bar" role="group" aria-label="Verdicts">
  <div class="verdicts">
    {#each judged as verdict (verdict.status)}
      <button
        type="button"
        class="button verdict {STATUS_TONE[verdict.status]}"
        title={verdict.hint}
        class:pressed={isPressed(verdict.key)}
        tabindex="-1"
        {disabled}
        aria-keyshortcuts={verdict.key}
        onmousedown={keepFocus}
        onclick={() => onjudge(verdict.status)}
      >
        <Key label={verdict.key} primary size="lg" aria-hidden="true" />
        <span class="copy">{STATUS_COPY[verdict.status]}</span>
      </button>
    {/each}
  </div>
  <div class="aside">
    <button
      type="button"
      class:pressed={isPressed("N")}
      tabindex="-1"
      aria-keyshortcuts="N"
      onmousedown={keepFocus}
      onclick={onpass}
    >
      <Key label="N" aria-hidden="true" /> next
    </button>
    {#each deferred as verdict (verdict.status)}
      <button
        type="button"
        class:pressed={isPressed(verdict.key)}
        tabindex="-1"
        {disabled}
        aria-keyshortcuts={verdict.key}
        onmousedown={keepFocus}
        onclick={() => onjudge(verdict.status)}
      >
        <Key label={verdict.key} aria-hidden="true" />
        {STATUS_COPY[verdict.status]}
      </button>
    {/each}
    <button
      type="button"
      class:pressed={isPressed("X")}
      tabindex="-1"
      {disabled}
      aria-keyshortcuts="X"
      onmousedown={keepFocus}
      onclick={onhidelabel}
    >
      <Key label="X" aria-hidden="true" /> hide label
    </button>
    <button
      type="button"
      class:pressed={isPressed("F")}
      tabindex="-1"
      aria-keyshortcuts="F"
      onmousedown={keepFocus}
      onclick={onpickscope}
    >
      <Key label="F" aria-hidden="true" /> dig label, artist or seller
    </button>
    <button
      type="button"
      class:pressed={isPressed("Z")}
      tabindex="-1"
      aria-keyshortcuts="Z"
      onmousedown={keepFocus}
      onclick={onundo}
    >
      <Key label="Z" aria-hidden="true" /> undo
    </button>
    <button
      type="button"
      tabindex="-1"
      aria-keyshortcuts="?"
      onmousedown={keepFocus}
      onclick={onhelp}
    >
      <Key label="?" aria-hidden="true" /> keys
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
