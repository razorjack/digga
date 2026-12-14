<script lang="ts">
  import type { Route } from "../routes.ts";
  import type { SettingsTab } from "../settings/tabs.ts";

  let { name }: { name: Route | SettingsTab | "search" } = $props();
</script>

<svg
  aria-hidden="true"
  width="16"
  height="16"
  viewBox="0 0 20 20"
  fill="none"
  stroke="currentColor"
  stroke-width="1.6"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  {#if name === "triage"}
    <circle cx="10" cy="10" r="8" />
    <path d="M8.5 6.8 13.5 10l-5 3.2z" fill="currentColor" stroke="none" />
  {:else if name === "twelves"}
    <path d="M3 3v14M7 3v14M11 3v14M14 4l3.5 12.5" />
  {:else if name === "shop"}
    <path d="M3.5 6.5h13l1 10a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1zM7 8V5a3 3 0 0 1 6 0v3" />
  {:else if name === "settings"}
    <path d="M2 5h4m4 0h8M2 15h8m4 0h4" />
    <circle cx="8" cy="5" r="2" />
    <circle cx="12" cy="15" r="2" />
  {:else if name === "digging"}
    <path d="M2 8v4m4-8v12m4-14v16m4-12v8m4-6v4" />
  {:else if name === "library"}
    <rect x="2" y="3" width="16" height="4" rx="1" />
    <path d="M3.5 7v9a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V7M8 10.5h4" />
  {:else if name === "discogs"}
    <circle cx="10" cy="10" r="8" />
    <circle cx="10" cy="10" r="2" />
    <path d="M5 10a5 5 0 0 1 5-5m5 5a5 5 0 0 1-5 5" />
  {:else if name === "backups"}
    <path d="M2 3v5h5M2.5 8A7.5 7.5 0 1 1 3 13m7-7v4l3 2" />
  {:else if name === "general"}
    <rect x="2" y="3" width="16" height="11" rx="1.5" />
    <path d="M10 14v3m-3 0h6" />
  {:else if name === "search"}
    <circle cx="8.5" cy="8.5" r="6" />
    <path d="m13 13 4.5 4.5" />
  {/if}
</svg>
