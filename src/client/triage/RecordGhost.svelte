<script lang="ts">
  import Ghost from "../components/Ghost.svelte";
  import TracklistGhost from "./TracklistGhost.svelte";

  let { label = "Loading the queue…" }: { label?: string } = $props();
</script>

<!-- A record before its queue or shop answers: a blank stamp and the lines ReleaseFacts sets. -->
<p class="visually-hidden">{label}</p>
<div class="facts ghosts" aria-hidden="true">
  <div class="label-line">
    <span class="stamp"></span>
    <Ghost width="11em" />
  </div>
  <div class="artist"><Ghost width="min(9.5em, 90%)" size="inherit" /></div>
  <div class="title"><Ghost width="min(12em, 70%)" size="inherit" /></div>
  <div class="meta">
    <Ghost width="6.5em" />
    <Ghost width="8em" />
    <Ghost width="10em" />
  </div>
  <div class="market"><Ghost width="14em" size="var(--text-sm)" /></div>
</div>
<TracklistGhost />

<style>
  .facts {
    display: grid;
    min-width: 0;
  }
  .label-line {
    display: flex;
    align-items: center;
    gap: 18px;
    margin-bottom: 16px;
  }
  /* The size and tilt of a large catalogue number stamp, before any ink. */
  .stamp {
    width: 116px;
    height: 32px;
    border: 2px dashed var(--ghost);
    border-radius: 4px;
    transform: rotate(-2deg);
  }
  .artist {
    margin-bottom: 14px;
    font-size: clamp(26px, 2.6vw, var(--text-3xl));
    line-height: 1.15;
  }
  .title {
    font-size: clamp(18px, 1.6vw, var(--text-xl));
    line-height: 1.3;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 28px;
    margin-top: var(--space-heading);
  }
  .market {
    margin-top: 6px;
  }
</style>
