<script lang="ts">
  /**
   * The shape of a text that is on its way: a bar as tall as the text's x-height in the line box the
   * text will take, so nothing moves when it arrives. Put it inside a `.ghosts` group (styles.css),
   * which times the fade and hides the shapes from assistive technology.
   */
  let { width, size = "var(--text-md)" }: { width: string; size?: string } = $props();
</script>

<span class="ghost" style:width style:font-size={size}></span>

<style>
  .ghost {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    height: 1lh;
    vertical-align: top;
  }
  .ghost::before {
    content: "";
    width: 100%;
    height: 0.62em;
    border-radius: 3px;
    background: var(--ghost);
  }
</style>
