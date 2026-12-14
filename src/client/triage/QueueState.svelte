<script lang="ts">
  import { formatCount, nounFor } from "../../shared/display.ts";
  import { SCOPE_NOUN } from "../../shared/scope.ts";
  import Art from "../components/Art.svelte";
  import { keys } from "../commands.ts";
  import Key from "../components/Key.svelte";
  import Stamp from "../components/Stamp.svelte";
  import { navigate } from "../router.svelte.ts";
  import { endOfQueueHeadline } from "./end-of-queue.ts";
  import type { TriageScreen } from "./screen.ts";

  interface Props {
    screen: Exclude<TriageScreen, { kind: "record" }>;
    settingsError: string | null;
    retryingSettings: boolean;
    queueError: string | null;
    /** Records passed with S, which a round can go through again. */
    passed: number;
    snoozed: number;
    loadingSnoozed: boolean;
    skipsWithoutVideos: boolean;
    onretrysettings: () => void;
    ongoround: () => void;
    onleavescope: () => void;
    onhearsnoozed: () => void;
  }

  let {
    screen,
    settingsError,
    retryingSettings,
    queueError,
    passed,
    snoozed,
    loadingSnoozed,
    skipsWithoutVideos,
    onretrysettings,
    ongoround,
    onleavescope,
    onhearsnoozed,
  }: Props = $props();
</script>

{#if screen.kind === "settings-failed"}
  <div class="state">
    <h1 class="headline">The settings did not load.</h1>
    <p class="quiet">{settingsError}</p>
    <p class="quiet">
      Digga needs your settings to build the queue. Try again, and restart Digga if this keeps
      happening.
    </p>
    <p class="actions">
      <button
        type="button"
        class="button"
        aria-keyshortcuts={keys.retry.key}
        aria-busy={retryingSettings}
        onclick={onretrysettings}
      >
        <Key label={keys.retry.key} primary aria-hidden="true" /> Try again
      </button>
    </p>
  </div>
{:else if screen.kind === "queue-failed"}
  <div class="state">
    <h1 class="headline">The queue did not load.</h1>
    <p class="quiet">{queueError}</p>
    <p class="quiet">
      Press <Key label={keys.retry.key} /> to try again. If this keeps happening, restart Digga.
    </p>
  </div>
{:else if screen.kind === "waiting-for-load"}
  <div class="state">
    <Art name="press" size={160} />
    <h1 class="headline">You’re caught up.</h1>
    <p class="quiet">
      {screen.percent === null
        ? "The catalogue is loading"
        : `${screen.percent}% of the catalogue is loaded`}. New records will appear here as they
      load.
    </p>
  </div>
{:else if screen.kind === "no-releases"}
  <div class="state">
    <Art name="press" size={160} />
    <h1 class="headline">No records loaded yet.</h1>
    <p class="quiet">
      Choose styles and years in Settings › Library, then select “Update the catalogue”. The
      download is over 10 GB.
    </p>
    <p class="actions">
      <button
        type="button"
        class="button"
        aria-keyshortcuts={keys.settings.key}
        onclick={() => navigate("settings", "library")}
      >
        <Key label={keys.settings.key} aria-hidden="true" /> Settings
      </button>
    </p>
  </div>
{:else if screen.kind === "nothing-matches"}
  <div class="state">
    <h1 class="headline">Your filters match no records.</h1>
    <p class="quiet">
      {formatCount(screen.loadedRecords)}
      {nounFor(screen.loadedRecords, "record is", "records are")} loaded. Widen the years, formats or
      countries in Settings{skipsWithoutVideos ? ", or stop skipping records without videos" : ""}.
    </p>
    <p class="actions">
      <button
        type="button"
        class="button"
        aria-keyshortcuts={keys.settings.key}
        onclick={() => navigate("settings")}
      >
        <Key label={keys.settings.key} aria-hidden="true" /> Settings
      </button>
    </p>
  </div>
{:else if screen.kind === "scope-dug"}
  <div class="state">
    <h1 class="headline">
      Nothing is left to dig from {SCOPE_NOUN[screen.scope.kind]}
      {screen.scope.name}.
    </h1>
    <p class="quiet">Try a wider year range or include more formats and countries in Settings.</p>
    <p class="actions">
      {#if passed > 0}
        <button
          type="button"
          class="button"
          aria-keyshortcuts={keys.revisit.key}
          onclick={ongoround}
        >
          <Key label={keys.revisit.key} aria-hidden="true" /> Revisit {formatCount(passed)} passed {nounFor(
            passed,
            "record",
          )}
        </button>
      {/if}
      {#if screen.scope.kind === "seller"}
        <a href="#/shop/{screen.scope.id}">Shop my wants from this seller</a>
      {/if}
      <button type="button" class="button" aria-keyshortcuts={keys.back.key} onclick={onleavescope}>
        <Key label="Esc" primary aria-hidden="true" /> Back to the whole queue
      </button>
    </p>
  </div>
{:else if screen.kind === "all-dug"}
  <div class="state finished">
    <Stamp text="all dug" tone="accent" size="xl" seed={1} slam />
    <h1 class="headline">{endOfQueueHeadline(passed)}</h1>
    <p class="quiet">
      {screen.dug === null ? "" : `${formatCount(screen.dug)} dug so far.`}
      To hear more, expand your filters in Settings.
    </p>
    <p class="actions">
      {#if passed > 0}
        <button
          type="button"
          class="button"
          aria-keyshortcuts={keys.revisit.key}
          onclick={ongoround}
        >
          <Key label={keys.revisit.key} primary aria-hidden="true" /> Revisit {formatCount(passed)} passed
          {nounFor(passed, "record")}
        </button>
      {/if}
      {#if snoozed > 0}
        <button
          type="button"
          class="button"
          disabled={loadingSnoozed}
          aria-keyshortcuts={keys.snoozed.key}
          onclick={onhearsnoozed}
        >
          <Key label={keys.snoozed.key} aria-hidden="true" />
          Hear the {formatCount(snoozed)} snoozed {nounFor(snoozed, "record")} again
        </button>
      {/if}
      <button
        type="button"
        class="button"
        aria-keyshortcuts={keys.settings.key}
        onclick={() => navigate("settings")}
      >
        <Key label={keys.settings.key} aria-hidden="true" /> Settings
      </button>
    </p>
  </div>
{:else}
  <p class="state quiet">Loading the queue…</p>
{/if}

<style>
  .state {
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 14px;
    padding-top: 24px;
  }
  .finished {
    gap: 22px;
    padding-top: 56px;
  }
  .headline {
    font-size: var(--text-xl);
    line-height: 1.3;
    max-width: 24em;
  }
  .quiet {
    color: var(--fg-muted);
    max-width: 60ch;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
</style>
