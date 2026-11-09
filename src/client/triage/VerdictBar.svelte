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
        class="verdict {STATUS_TONE[verdict.status]}"
        class:pressed={isPressed(verdict.key)}
        tabindex="-1"
        {disabled}
        aria-keyshortcuts={verdict.key}
        onmousedown={keepFocus}
        onclick={() => onjudge(verdict.status)}
      >
        <Key label={verdict.key} primary size="lg" aria-hidden="true" />
        <span class="copy">{STATUS_COPY[verdict.status]}</span>
        <span class="hint">{verdict.hint}</span>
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
    padding: 14px 40px 16px;
    border-top: 1px solid var(--rule);
    background: var(--surface);
  }
  .verdicts {
    flex: none;
    display: flex;
    gap: 10px;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 0;
    background: none;
    color: var(--fg-muted);
    padding: 6px 4px;
    transition:
      background-color var(--ease),
      border-color var(--ease),
      color var(--ease),
      transform 60ms;
  }
  button:disabled {
    opacity: 0.4;
  }
  .verdict {
    display: grid;
    grid-template-columns: auto auto;
    grid-template-rows: auto auto;
    column-gap: 12px;
    align-items: center;
    padding: 8px 18px 8px 8px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--bg);
    color: var(--fg);
    text-align: left;
  }
  .verdict :global(.key) {
    grid-row: 1 / span 2;
  }
  .verdict:not(:disabled):hover {
    border-color: var(--fg-muted);
  }
  /* A press, by the pointer or by the button's key, which Triage reports for a moment. */
  .verdict:not(:disabled):is(:active, .pressed) {
    border-color: var(--fg-muted);
    background: var(--control-active);
    transform: translateY(1px);
  }
  .copy {
    font-family: var(--display);
    font-size: var(--text-lg);
    line-height: 1.1;
  }
  .accent .copy {
    color: var(--fg-accent);
  }
  .hint {
    color: var(--fg-faint);
    font-size: var(--text-xs);
  }
  /* In a narrow window these wrap beside the verdicts, so the bar keeps its height. */
  .aside {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0 14px;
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
  @media (max-width: 1180px) {
    .hint {
      display: none;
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
