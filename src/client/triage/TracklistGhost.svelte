<script lang="ts">
  import Ghost from "../components/Ghost.svelte";

  /** The tracklist's rows before the tracks are read, fading out since their number is unknown. */
  const TITLE_WIDTHS = ["34%", "22%", "41%", "27%", "36%", "19%"];
</script>

<div class="tracks ghosts" aria-hidden="true">
  {#each TITLE_WIDTHS as width, index (index)}
    <div class="row">
      <Ghost width="1.6em" />
      <Ghost {width} />
      <Ghost width="2.4em" size="var(--text-sm)" />
    </div>
  {/each}
</div>

<style>
  .tracks {
    align-self: start;
    border-top: 1px solid var(--rule);
    mask-image: linear-gradient(black, transparent);
  }
  /* The columns and the padding of a Tracklist row. */
  .row {
    display: grid;
    grid-template-columns: calc(5em - 12px) minmax(0, 1fr) auto;
    padding: 9px 10px 9px 12px;
    border-bottom: 1px solid var(--rule-soft);
    line-height: 1.35;
  }
</style>
