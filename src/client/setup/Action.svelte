<script module lang="ts">
  import { createContext } from "svelte";
  import { action, keys, type Command } from "../commands.ts";
  export const [getSetupAction, setSetupAction] =
    createContext<(command: Command | undefined) => void>();
</script>

<script lang="ts">
  /** A setup button with its key; `primary` fills it with the flyer, like a verdict key. */
  import type { Snippet } from "svelte";
  import Key from "../components/Key.svelte";

  let {
    children,
    advance = false,
    primary = false,
    type = "button",
    disabled = false,
    onclick,
  }: {
    children: Snippet;
    advance?: boolean;
    primary?: boolean;
    type?: "button" | "submit";
    disabled?: boolean;
    onclick?: () => void;
  } = $props();
  let button: HTMLButtonElement;
  const register = getSetupAction();
  $effect(() => {
    if (!advance) return;
    register(action(keys.setup, () => button.click(), !disabled));
    return () => register(undefined);
  });
</script>

<button
  bind:this={button}
  {type}
  class="button large"
  class:primary
  {disabled}
  aria-keyshortcuts={advance ? keys.setup.key : undefined}
  {onclick}
>
  {@render children()}
  {#if advance}<Key label={keys.setup.key} size="sm" aria-hidden="true" />{/if}
</button>

<style>
  button:disabled {
    cursor: not-allowed;
  }
</style>
