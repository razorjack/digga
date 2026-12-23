<script lang="ts">
  import type { QueueItem } from "../../shared/api.ts";
  import { formatWait } from "../../shared/display.ts";
  import { keys } from "../commands.ts";
  import Key from "../components/Key.svelte";
  import Stamp from "../components/Stamp.svelte";
  import { STATUS_COPY, STATUS_TONE, wantlistRetry, type TriageStatus } from "../keymap.ts";
  import type { Slip } from "./session.svelte.ts";

  let {
    slip,
    busy,
    resumeNotice,
    canListen,
  }: {
    slip: Slip | null;
    /** The slip's write has not been answered yet; it can still come back as not saved. */
    busy: boolean;
    resumeNotice: string | null;
    canListen: boolean;
  } = $props();

  const name = (i: QueueItem) => `${i.artistDisplay} – ${i.title}`;

  const PASS_TEXT: Record<Extract<Slip, { kind: "pass" }>["stays"], string> = {
    queue: "Still in the queue.",
    snoozed: "Stays snoozed.",
    saved: "Verdict unchanged.",
  };

  function undoneText(undone: TriageStatus | "pass" | "label"): string {
    if (undone === "label") return "The label's records are back in the queue.";
    if (undone === "pass") return "Undone. The record is back.";
    return `Undid “${STATUS_COPY[undone]}”.`;
  }
</script>

<!-- A group, not a section: a named section would add a landmark to every verdict. -->
<div class="slip" role="group" aria-label="Last action" aria-live="polite" aria-busy={busy}>
  {#if slip === null && resumeNotice}
    <p class="resumed">
      <strong>{resumeNotice}</strong>
      {#if canListen}
        <span>Press <Key label={keys.play.key} primary /> to listen.</span>
      {/if}
    </p>
  {:else if slip === null}
    <p class="quiet">
      Press <Key label={keys.undo.key} /> to undo your last action.
    </p>
  {:else}
    {#key slip.id}
      <div class="stamp">
        {#if slip.kind === "verdict"}
          <Stamp
            text={STATUS_COPY[slip.status]}
            tone={STATUS_TONE[slip.status]}
            seed={slip.item.id}
            slam
          />
        {:else if slip.kind === "pass"}
          <Stamp text="skipped once" tone="muted" seed={slip.item.id} slam />
        {:else if slip.kind === "label"}
          <Stamp text="label hidden" tone="muted" seed={slip.item.id} slam />
        {:else}
          <Stamp text="undone" tone="muted" seed={slip.item.id} slam />
        {/if}
      </div>
    {/key}
    <div class="text">
      <p class="what">{name(slip.item)}</p>
      <p class="quiet">
        {#if slip.kind === "verdict" && slip.push === "pending"}
          Adding to your Discogs wantlist…
        {:else if slip.kind === "verdict" && slip.push === "retrying"}
          Not on your Discogs wantlist yet. Trying again in {formatWait(slip.retryInMs ?? 0)}.
        {:else if slip.kind === "verdict" && slip.push === "done"}
          Added to your Discogs wantlist.
        {:else if slip.kind === "verdict" && slip.push === "failed"}
          Saved in Digga, but not on your Discogs wantlist. {wantlistRetry(slip.status)}
        {:else if slip.kind === "verdict" && slip.status === "maybe"}
          Saved in Twelves. Add it to your Maybe list on Discogs manually.
        {:else if slip.kind === "verdict" && slip.status === "snoozed"}
          Moved to Snoozed in Twelves.
        {:else if slip.kind === "pass"}
          {PASS_TEXT[slip.stays]}
        {:else if slip.kind === "label"}
          Records on {slip.label} are hidden from the queue. Settings › Digging lists hidden labels.
        {:else if slip.kind === "undo"}
          {undoneText(slip.undone)}
        {:else}
          Saved.
        {/if}
      </p>
    </div>
    {#if slip.kind !== "undo"}<span class="undo"><Key label={keys.undo.key} /> undo</span>{/if}
  {/if}
</div>

<style>
  /* The last verdict sits at the foot of the record, just above the keys that gave it. */
  .slip {
    flex: none;
    display: flex;
    align-items: center;
    gap: 18px;
    min-width: 0;
    min-height: 64px;
    padding-top: 12px;
    border-top: 1px solid var(--rule);
  }
  .resumed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    font-size: var(--text-sm);
    color: var(--fg-muted);
  }
  .resumed strong {
    font-weight: 600;
    color: var(--fg);
  }
  .stamp {
    flex: none;
    min-width: 112px;
    display: grid;
    place-items: center;
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .what {
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .quiet {
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .undo {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
</style>
