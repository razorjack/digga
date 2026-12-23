<script lang="ts">
  import type { QueueItem } from "../../shared/api.ts";
  import Ghost from "../components/Ghost.svelte";

  let {
    next,
    loading,
    nextVideos,
    nextReady,
    inRound,
  }: {
    next: QueueItem | null;
    /** The queue has not answered, so whether a record follows is unknown. */
    loading: boolean;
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
        ready to play
      {:else}
        buffering…
      {/if}
    </p>
  {:else if loading}
    <p class="what ghosts" aria-hidden="true">
      <Ghost width="4.5em" />
      <Ghost width="13em" />
    </p>
  {:else}
    <p class="quiet">{inRound ? "Then back to the queue." : "Nothing after this one."}</p>
  {/if}
</div>

<style>
  .next {
    flex: none;
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-content: center;
    gap: 4px 12px;
    min-height: 64px;
    padding-top: 12px;
    border-top: 1px solid var(--rule);
  }
  .what.ghosts {
    display: flex;
    gap: 12px;
  }
  .what {
    grid-column: 1 / -1;
    grid-row: 2;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .quiet {
    grid-column: 2;
    grid-row: 1;
    color: var(--fg-faint);
    font-size: var(--text-sm);
  }
  .label {
    font-weight: 600;
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .catno {
    color: var(--fg-muted);
    margin-right: 0.6em;
  }
</style>
