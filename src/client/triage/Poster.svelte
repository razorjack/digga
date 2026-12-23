<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { fade } from "svelte/transition";
  import { youtubeStillUrl } from "../../shared/youtube.ts";

  let { videoId }: { videoId: string } = $props();

  /** YouTube answers for a removed video with a grey picture of this width. */
  const MISSING_WIDTH = 120;

  let shown = $state(false);
</script>

<img
  class:shown
  src={youtubeStillUrl(videoId)}
  alt=""
  onload={(event) =>
    (shown = (event.currentTarget as HTMLImageElement).naturalWidth > MISSING_WIDTH)}
  out:fade={{ duration: prefersReducedMotion.current ? 0 : 180 }}
/>

<style>
  /* Fills the 16:9 frame, which crops the bars a 4:3 still has above and below a wide video. */
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity 120ms;
  }
  .shown {
    opacity: 1;
  }
</style>
