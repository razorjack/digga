<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";

  /**
   * A key cap. `primary` keys (verdicts) are filled with the accent; the rest are a quiet face
   * with a lower edge, so a row of them does not outweigh the text it annotates.
   * Inside a control that declares `aria-keyshortcuts`, pass `aria-hidden` so the cap stays out
   * of the control's name.
   */
  let {
    label,
    primary = false,
    size = "md",
    ...attributes
  }: {
    label: string;
    primary?: boolean;
    size?: "sm" | "md" | "lg";
  } & Pick<HTMLAttributes<HTMLElement>, "aria-hidden"> = $props();
</script>

<kbd class="key {size}" class:primary {...attributes}>{label}</kbd>

<style>
  .key {
    display: inline-grid;
    place-items: center;
    min-width: 1.9em;
    height: 1.9em;
    padding: 0 0.4em;
    border: 1px solid transparent;
    border-radius: 4px;
    background: color-mix(in srgb, var(--fg) 9%, transparent);
    box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--fg) 12%, transparent);
    color: var(--fg-muted);
    font-family: var(--mono);
    font-size: var(--text-xs);
    font-stretch: 100%;
    font-style: normal;
    font-weight: 500;
    line-height: 1;
    white-space: nowrap;
  }
  .sm {
    font-size: var(--text-2xs);
  }
  .lg {
    font-size: var(--text-md);
    min-width: 2em;
    height: 2em;
  }
  .primary {
    font-weight: 600;
    border-color: var(--accent);
    background: var(--accent);
    box-shadow: none;
    color: var(--on-accent);
  }
</style>
