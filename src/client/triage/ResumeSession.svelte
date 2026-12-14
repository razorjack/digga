<script lang="ts">
  import { formatDay, formatTime } from "../../shared/display.ts";
  import { keys } from "../commands.ts";
  import Key from "../components/Key.svelte";
  import type { SessionCheckpoint } from "./checkpoint.svelte.ts";

  let { checkpoint }: { checkpoint: SessionCheckpoint } = $props();
  const primary = $derived(checkpoint.readFailed ? keys.retrySession : keys.resume);
  const savedAt = $derived.by(() => {
    const updatedAt = checkpoint.pending?.updatedAt;
    return updatedAt ? `${formatDay(updatedAt)}, ${formatTime(updatedAt)}` : "";
  });
</script>

{#if checkpoint.pending || checkpoint.readFailed}
  <section class="resume" aria-label="Resume digging session" aria-busy={checkpoint.restoring}>
    <div class="copy">
      <p class="title">
        {#if checkpoint.pending}
          Continue your session from <time datetime={checkpoint.pending.updatedAt}>{savedAt}</time>?
        {:else}
          Couldn’t check your last session.
        {/if}
      </p>
      <p class="detail">Position saving is paused until you choose. Verdicts are still saved.</p>
    </div>
    <div class="actions">
      <button
        type="button"
        class="button primary"
        disabled={checkpoint.restoring}
        aria-keyshortcuts={primary.key}
        onclick={() => void checkpoint.continueSession()}
      >
        <span aria-hidden="true"><Key label={primary.key} /></span>
        {primary.label}
      </button>
      <button
        type="button"
        class="button"
        disabled={checkpoint.restoring}
        aria-keyshortcuts={keys.fresh.key}
        onclick={() => checkpoint.startFresh()}
      >
        <span aria-hidden="true"><Key label={keys.fresh.key} /></span>
        {keys.fresh.label}
      </button>
    </div>
  </section>
{/if}
<p class="checkpoint" role="status" aria-label="Session checkpoint">{checkpoint.message}</p>

<style>
  .resume {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px 32px;
    padding: 18px 40px;
    border-bottom: 1px solid var(--rule);
    background: var(--surface);
    box-shadow: inset 3px 0 0 var(--accent-mark);
  }
  .title {
    color: var(--fg);
    font-size: var(--text-md);
    font-weight: 600;
  }
  .detail {
    margin-top: 4px;
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .actions {
    display: flex;
    flex: none;
    gap: 12px;
  }
  .checkpoint:not(:empty) {
    padding: 10px 40px;
    background: var(--surface);
    border-bottom: 1px solid var(--rule);
    box-shadow: inset 3px 0 0 var(--accent-mark);
    font-size: var(--text-sm);
  }
</style>
