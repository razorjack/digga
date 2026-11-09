<script lang="ts">
  /** A setup button with its key; `primary` fills it with the flyer, like a verdict key. */
  import type { Snippet } from "svelte";
  import Key from "../components/Key.svelte";

  let {
    children,
    keys = null,
    shortcuts = null,
    primary = false,
    type = "button",
    disabled = false,
    onclick,
  }: {
    children: Snippet;
    /** The key cap shown, and declared with aria-keyshortcuts. */
    keys?: string | null;
    /** aria-keyshortcuts when the control answers more keys than its cap shows, such as "T Enter". */
    shortcuts?: string | null;
    primary?: boolean;
    type?: "button" | "submit";
    disabled?: boolean;
    onclick?: () => void;
  } = $props();
</script>

<button
  {type}
  class="button large"
  class:primary
  {disabled}
  aria-keyshortcuts={shortcuts ?? keys ?? undefined}
  {onclick}
>
  {@render children()}
  {#if keys}<Key label={keys} size="sm" aria-hidden="true" />{/if}
</button>

<style>
  button:disabled {
    cursor: not-allowed;
  }
</style>
