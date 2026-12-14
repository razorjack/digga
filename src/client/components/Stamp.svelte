<script lang="ts">
  /**
   * A rubber stamp: bordered caps, rough ink (the #ink SVG filter in App.svelte) and a tilt that
   * stays the same for the same seed. `slam` animates it in once, for stamps the user just applied.
   * `flat` leaves out the ink and the tilt, for a column of stamps that is scanned, not read.
   */
  import { stampTilt } from "../../shared/display.ts";
  import type { StampFinish, StampTone } from "../keymap.ts";

  let {
    text,
    tone = "plain",
    seed = 0,
    size = "md",
    finish = "outline",
    flat = false,
    slam = false,
  }: {
    text: string;
    tone?: StampTone;
    seed?: number;
    size?: "sm" | "md" | "lg" | "xl";
    finish?: StampFinish;
    flat?: boolean;
    slam?: boolean;
  } = $props();

  const tilt = $derived(stampTilt(seed));
</script>

<span class="stamp {tone} {size} {finish}" class:flat class:slam style:--tilt="{tilt}deg"
  >{text}</span
>

<style>
  .stamp {
    display: inline-block;
    padding: 0.28em 0.5em 0.22em;
    border: 0.14em solid currentColor;
    border-radius: 0.18em;
    font-family: var(--display);
    font-size: var(--text-sm);
    line-height: 1.1;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    white-space: nowrap;
    transform: rotate(var(--tilt));
    filter: url(#ink);
  }
  .sm {
    font-size: var(--text-2xs);
    border-width: 1.5px;
    filter: url(#ink-fine);
  }
  .lg {
    font-size: var(--text-lg);
  }
  .xl {
    font-size: var(--text-4xl);
    border-width: 6px;
    padding: 0.12em 0.4em 0.06em;
  }
  .plain {
    color: var(--fg);
  }
  .accent {
    color: var(--fg-accent);
  }
  .muted {
    color: var(--fg-muted);
  }
  .dashed {
    border-style: dashed;
  }
  .filled.plain {
    border-color: var(--fg);
    background: var(--fg);
    color: var(--bg);
  }
  .filled.accent {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .filled.muted {
    border-color: var(--rule);
    background: var(--rule);
    color: var(--fg);
  }
  .flat {
    font-family: var(--sans);
    font-weight: 600;
    border-width: 1px;
    border-radius: 4px;
    padding: 0.3em 0.55em;
    transform: none;
    filter: none;
  }
  .slam {
    animation: slam 150ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
  }
  @keyframes slam {
    from {
      opacity: 0;
      transform: rotate(var(--tilt)) scale(1.15);
    }
    to {
      opacity: 1;
      transform: rotate(var(--tilt)) scale(1);
    }
  }
</style>
