<script lang="ts">
  /** Step 1: what Digga is and what the setup does; the one long download starts here. */
  import { formatBytes } from "../../shared/display.ts";
  import { isTyping } from "../keymap.ts";
  import Action from "./Action.svelte";
  import type { SetupFlow } from "./flow.svelte.ts";
  import { formatDumpDate, homeRelative } from "./model.ts";

  let { flow }: { flow: SetupFlow } = $props();

  const catalogue = $derived(flow.setup?.catalogue ?? null);
  const newest = $derived(catalogue?.newest ?? null);
  const picked = $derived(flow.pickedDump);
  const pickedMissing = $derived(picked !== null && catalogue?.dumpFileMissing === true);
  const folderMissing = $derived(picked === null && catalogue?.dumpsDirMissing === true);
  const shortOfSpace = $derived(
    picked === null &&
      !folderMissing &&
      catalogue !== null &&
      catalogue.neededBytes !== null &&
      catalogue.freeBytes !== null &&
      catalogue.freeBytes < catalogue.neededBytes,
  );
  const canFetch = $derived(newest !== null && !shortOfSpace && !folderMissing && !flow.busy);
  /** The desktop app offers another folder, unless DIGGA_DUMPS_DIR names this one. */
  const canChooseFolder = $derived(
    (shortOfSpace || folderMissing) &&
      flow.setup?.desktop === true &&
      catalogue?.dumpsDirSource !== "environment",
  );
  /** The desktop app offers a dump the user has, unless the download has begun. */
  const canChooseFile = $derived(
    flow.setup?.desktop === true && picked === null && flow.download?.status !== "running",
  );

  function fetchCatalogue(): void {
    if (picked !== null && !pickedMissing) flow.goTo("discogs");
    else if (picked === null && canFetch) void flow.fetchCatalogue();
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key !== "Enter" || isTyping(event) || event.target instanceof HTMLButtonElement)
      return;
    event.preventDefault();
    fetchCatalogue();
  }
</script>

<svelte:window {onkeydown} />

<section class="step" aria-labelledby="catalogue-title">
  <h1 id="catalogue-title">Get the catalogue</h1>
  <p class="lead">
    <b>Dig through Discogs by ear.</b> Pick your styles and years, then listen to each record through
    YouTube. Press a key to skip a record or save it in Twelves.
  </p>
  <p class="lead">
    Setup takes about 20 minutes. You can start listening while the catalogue loads.
  </p>

  <div class="what" aria-live="polite" aria-busy={flow.setup === null}>
    {#if picked}
      <p>
        Digga will load <code>{homeRelative(picked)}</code> without moving or changing the file.
      </p>
    {:else if newest && catalogue}
      <p>
        Discogs publishes a new catalogue every month. The latest is from
        <b>{formatDumpDate(newest.date)}</b>{#if newest.bytes}{" "}(<b
            >{formatBytes(newest.bytes)}</b
          >){/if}.
        <br />Download folder:
        <code>{homeRelative(catalogue.dumpsDir)}</code>{#if catalogue.freeBytes !== null}
          ({formatBytes(catalogue.freeBytes)} free){/if}.
      </p>
    {:else if catalogue?.error}
      <p class="problem">
        Digga can't get the list of catalogue files: {catalogue.error}. Check your internet
        connection, or try again later.
      </p>
    {:else}
      <p class="quiet">Checking for the latest Discogs catalogue…</p>
    {/if}
    {#if flow.downloadQuit}
      <p>{flow.downloadQuit}</p>
    {/if}
  </div>

  <!-- The alerts stay in the page, empty until they have something to say, so they are announced. -->
  <div class="outcome">
    <p class="problem" role="alert">
      {#if shortOfSpace && catalogue}
        The catalogue needs {formatBytes(catalogue.neededBytes ?? 0)} of free space, including 1 GB to
        spare. The disk with <code>{homeRelative(catalogue.dumpsDir)}</code> has {formatBytes(
          catalogue.freeBytes ?? 0,
        )} free.
        {#if canChooseFolder}
          Free some space, or choose a folder on another disk.
        {:else}
          Free some space, or put the catalogue on another disk: set <code>DIGGA_DUMPS_DIR</code> in
          <code>.env</code> and start Digga again.
        {/if}
      {:else if pickedMissing && picked}
        Can't find <code>{homeRelative(picked)}</code>. Connect the drive or choose another file.
      {:else if folderMissing && catalogue}
        Can't find <code>{homeRelative(catalogue.dumpsDir)}</code>.
        {#if canChooseFolder}
          Connect the drive or choose another folder.
        {:else}
          Connect the drive or choose another folder in the Digga app.
        {/if}
      {/if}
    </p>
    <p class="problem" role="alert">{flow.error ?? ""}</p>

    <div class="actions">
      {#if picked}
        <Action primary keys="Enter" onclick={fetchCatalogue} disabled={flow.busy || pickedMissing}
          >Continue</Action
        >
        <Action onclick={() => void flow.useDumpFile()} disabled={flow.busy}
          >Choose another file</Action
        >
        {#if pickedMissing}
          <Action onclick={() => void flow.checkCatalogueAgain()} disabled={flow.busy}
            >Check again</Action
          >
        {/if}
      {:else if flow.download?.status === "running"}
        <p class="quiet">The catalogue is downloading.</p>
        <Action primary keys="Enter" onclick={fetchCatalogue} disabled={flow.busy}>Continue</Action>
      {:else if newest?.downloaded}
        <p class="quiet">You already have the catalogue from {formatDumpDate(newest.date)}.</p>
        <Action primary keys="Enter" onclick={fetchCatalogue} disabled={flow.busy}>Continue</Action>
      {:else if newest}
        <Action primary keys="Enter" onclick={fetchCatalogue} disabled={!canFetch}
          >Download the catalogue</Action
        >
      {/if}
      {#if picked === null && (catalogue?.error || shortOfSpace || folderMissing)}
        <Action onclick={() => void flow.checkCatalogueAgain()} disabled={flow.busy}>
          {shortOfSpace || folderMissing ? "Check again" : "Try again"}
        </Action>
      {/if}
      {#if canChooseFolder}
        <Action onclick={() => void flow.chooseDumpsFolder()} disabled={flow.busy}
          >Choose a folder…</Action
        >
      {/if}
      {#if canChooseFile}
        <Action onclick={() => void flow.useDumpFile()} disabled={flow.busy}
          >Use a catalogue file I have</Action
        >
      {/if}
    </div>
  </div>
</section>

<style>
  .step {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  h1 {
    font-size: var(--text-2xl);
    line-height: 1.15;
  }
  .lead {
    max-width: 60ch;
    color: var(--fg-muted);
  }
  .lead b {
    color: var(--fg);
    font-weight: 600;
  }
  .what {
    max-width: 60ch;
    color: var(--fg-muted);
  }
  .what b {
    color: var(--fg);
    font-weight: 600;
  }
  code {
    font-size: var(--text-sm);
    color: var(--fg);
  }
  .quiet {
    color: var(--fg-faint);
  }
  .problem {
    color: var(--fg-error);
  }
  .outcome {
    display: flex;
    flex-direction: column;
    margin-top: 8px;
  }
  .outcome .problem:not(:empty) {
    margin-bottom: 22px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px;
  }
</style>
