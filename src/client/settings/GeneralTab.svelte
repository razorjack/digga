<script lang="ts">
  import { onMount } from "svelte";
  import type { AboutResponse } from "../../shared/api.ts";
  import { COLOR_SCHEMES, type ColorScheme, type Config } from "../../shared/config.ts";
  import { api } from "../api.ts";
  import { errorMessage, settings } from "../stores.svelte.ts";

  interface Props {
    draft: Config;
    showFlash: (message: string) => void;
  }

  let { draft = $bindable(), showFlash }: Props = $props();
  const id = $props.id();

  const COLOR_SCHEME_LABEL: Record<ColorScheme, string> = {
    system: "System",
    light: "Light",
    dark: "Dark",
  };

  const RELEASES_URL = "https://github.com/razorjack/digga/releases";

  let colorScheme = $state<ColorScheme>(settings.value?.appearance.colorScheme ?? "system");
  /** Null until the server answers; About stays hidden if it cannot. */
  let about = $state<AboutResponse | null>(null);

  /** A run from the sources says so, so it is not mistaken for the release of the same version. */
  function aboutLine({ version, packaged }: AboutResponse): string {
    return packaged ? `Digga ${version}` : `Digga ${version} · development build`;
  }

  onMount(() => {
    api.getAbout().then(
      (answer) => (about = answer),
      () => {},
    );
  });

  /** Saved at once, outside the form, and without restarting the queue. */
  async function saveColorScheme(): Promise<void> {
    const chosen = colorScheme;
    try {
      await settings.saveColorScheme(chosen);
      draft.appearance.colorScheme = chosen;
    } catch (error) {
      // A later choice may still be saving; only a failure of the latest one resets the radios.
      if (colorScheme === chosen) colorScheme = settings.value?.appearance.colorScheme ?? "system";
      showFlash(`The color scheme did not change: ${errorMessage(error)}`);
    }
  }
</script>

<section>
  <h2 id="{id}-appearance">Appearance</h2>
  <div class="appearance">
    <fieldset
      class="inline"
      aria-labelledby="{id}-appearance"
      aria-describedby="{id}-appearance-hint"
    >
      {#each COLOR_SCHEMES as scheme (scheme)}
        <label class="check">
          <input
            type="radio"
            name="color-scheme"
            value={scheme}
            bind:group={colorScheme}
            onchange={() => void saveColorScheme()}
          />
          {COLOR_SCHEME_LABEL[scheme]}
        </label>
      {/each}
    </fieldset>
    <p class="hint" id="{id}-appearance-hint">
      Choose System to match your computer. Changes take effect immediately.
    </p>
  </div>
</section>

{#if about}
  <section aria-labelledby="{id}-about">
    <h2 id="{id}-about">About</h2>
    <p>
      {aboutLine(about)} ·
      <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">Releases</a>
    </p>
  </section>
{/if}

<style>
  .appearance {
    display: grid;
    gap: var(--space-hint);
  }
</style>
