<script lang="ts">
  import type { QueueItem } from "../../shared/api.ts";

  let {
    next,
    nextVideos,
    nextReady,
    inRound,
  }: {
    next: QueueItem | null;
    /** Videos the next record plays, other pressings' included; null until its details load. */
    nextVideos: number | null;
    nextReady: boolean;
    /** The record on screen is the last of a snoozed round, so the queue comes next. */
    inRound: boolean;
  } = $props();

  const id = $props.id();

  const name = (i: QueueItem) => `${i.artistDisplay} – ${i.title}`;
</script>

<!-- A group, not a section: a named section would add a landmark to every record. -->
<div class="next" role="group" aria-labelledby="{id}-label">
  <p class="label" id="{id}-label">Up next</p>
  {#if next}
    <p class="what">
      <span class="catno figures">{next.catno ?? ""}</span>
      {name(next)}
    </p>
    <p class="quiet">
      {#if (nextVideos ?? next.videoCount) === 0}
        no videos
      {:else if nextReady}
        buffered, starts at once
      {:else}
        buffering…
      {/if}
    </p>
  {:else}
    <p class="quiet">{inRound ? "Then back to the queue." : "Nothing after this one."}</p>
  {/if}
</div>

<style>
  .next {
    flex: none;
    min-width: 0;
    padding-top: 12px;
    border-top: 1px dashed var(--rule);
  }
  .what {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .quiet {
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .label {
    color: var(--fg-faint);
    font-size: var(--text-sm);
  }
  .catno {
    color: var(--fg-muted);
    margin-right: 0.6em;
  }
</style>
