<script lang="ts">
  import { verdictBinding } from "../keymap.ts";
  import { keys } from "../commands.ts";

  import { type Config, DISCOGS_CURRENCIES } from "../../shared/config.ts";
  import { formatCounted } from "../../shared/display.ts";
  import type { Job } from "../../shared/types.ts";
  import { api } from "../api.ts";
  import Key from "../components/Key.svelte";
  import RequestList from "../setup/RequestList.svelte";
  import { errorMessage, settings, stats } from "../stores.svelte.ts";
  import {
    type DiscogsSettings,
    tokenStorageText,
    usernameAfterTokenSave,
  } from "./discogs.svelte.ts";
  import JobList from "./JobList.svelte";
  import { SAVE_BEFORE_JOB, type SettingsJobs } from "./jobs.svelte.ts";
  import { recentJobs, TAB_JOBS } from "./tabs.ts";

  interface Props {
    draft: Config;
    unsaved: boolean;
    formId: string;
    onsubmit: (event: SubmitEvent) => void;
    discogs: DiscogsSettings;
    jobs: SettingsJobs;
    startJob: (start: () => Promise<Job>) => Promise<void>;
    cancelJob: (job: Job) => void;
    showFlash: (message: string) => void;
  }

  let {
    draft = $bindable(),
    unsaved,
    formId,
    onsubmit,
    discogs,
    jobs,
    startJob,
    cancelJob,
    showFlash,
  }: Props = $props();
  const id = $props.id();

  let tokenDraft = $state("");
  let sellerUsername = $state("");

  const tokenSaved = $derived(discogs.account?.tokenSource === "saved");
  const tokenFromEnvironment = $derived(discogs.account?.tokenSource === "environment");
  const importJobs = $derived(recentJobs(jobs.items, TAB_JOBS.discogs));
  /** The server reads the lists of the saved username, so one typed here has to be saved first. */
  const usernameUnsaved = $derived(
    draft.discogs.username === "" || draft.discogs.username !== settings.value?.discogs.username,
  );
  const canSaveToken = $derived(
    !tokenFromEnvironment && !discogs.tokenSaving && tokenDraft.trim() !== "",
  );
  const canReadLists = $derived(discogs.listsState !== "loading" && !usernameUnsaved);
  /** The Maybe list import reads the list saved in the settings. */
  const canImportMaybeList = $derived(
    !unsaved && (settings.value?.discogs.maybeListId ?? null) !== null,
  );
  const maybeListMissing = $derived(
    draft.discogs.maybeListId !== null &&
      !discogs.lists.some((list) => list.id === draft.discogs.maybeListId),
  );

  /**
   * Saved at once, outside the settings form; private lists need the token, so they reload. The
   * first token also sets the username on the server, which the form then takes.
   */
  async function saveToken(token: string | null): Promise<void> {
    const savedUsername = settings.value?.discogs.username ?? "";
    const stored = await discogs.saveToken(token);
    if (!stored) return;
    tokenDraft = "";
    if (token === null) showFlash("Token removed.");
    else if (discogs.account?.error) showFlash("Token saved, but Discogs did not confirm it.");
    else showFlash("Token saved.");
    if (discogs.account && discogs.account.username !== savedUsername)
      await adoptUsername(savedUsername);
    else if (settings.value?.discogs.username) void discogs.loadLists();
  }

  /**
   * Reads the settings the token save changed, so a later Save keeps the adopted username; the new
   * username then loads the lists.
   */
  async function adoptUsername(savedUsername: string): Promise<void> {
    await settings.load();
    draft.discogs.username = usernameAfterTokenSave(
      draft.discogs.username,
      savedUsername,
      discogs.account,
    );
  }

  async function forgetDiscogsData(account: string): Promise<void> {
    const question = `Remove ${account}'s collection, wantlist and Maybe list from Digga? Your verdicts, notes and marks stay, and nothing changes on Discogs.`;
    if (!confirm(question)) return;
    try {
      const forgotten = await discogs.forgetData();
      showFlash(`Removed ${account}'s Discogs data (${formatCounted(forgotten, "item")}).`);
      void stats.refresh();
    } catch (error) {
      showFlash(`Could not remove it: ${errorMessage(error)}`);
    }
  }

  function submitToken(event: SubmitEvent): void {
    event.preventDefault();
    void saveToken(tokenDraft.trim());
  }

  function readSellerShop(event: SubmitEvent): void {
    event.preventDefault();
    void startJob(() => api.startImport("seller", { username: sellerUsername.trim() }));
  }

  function setMaybeList(value: string): void {
    draft.discogs.maybeListId = value === "" ? null : Number(value);
  }
</script>

<form id={formId} {onsubmit}>
  <section aria-labelledby="{id}-discogs-title">
    <header>
      <h2 id="{id}-discogs-title">Discogs</h2>
      <p>
        Connect with a token to check prices and update your Discogs wantlist. Press <Key
          label={verdictBinding("accepted").key}
          size="sm"
        /> or <Key label={verdictBinding("candidate").key} size="sm" /> in Triage to add a record.
      </p>
      <RequestList />
    </header>
    <div class="fields">
      <div class="field">
        <label class="name" for="{id}-username">Username</label>
        <input
          id="{id}-username"
          aria-describedby="{id}-username-hint {id}-data-account"
          bind:value={draft.discogs.username}
          autocomplete="off"
          spellcheck="false"
        />
        <span class="hint" id="{id}-username-hint"
          >Import the collection and wantlist for this account.</span
        >
        {#if discogs.account?.dataAccount}
          {@const dataAccount = discogs.account.dataAccount}
          <span class="hint" id="{id}-data-account">
            To switch accounts, remove {dataAccount}’s imported collection, wantlist and Maybe list
            from Digga first.
            <button
              type="button"
              class="link"
              disabled={discogs.forgetting}
              onclick={() => void forgetDiscogsData(dataAccount)}
            >
              Remove imported data
            </button>
          </span>
        {/if}
      </div>
      <div class="field">
        <label class="name" for="{id}-token">Token</label>
        <div class="inline wrap">
          <input
            id="{id}-token"
            form="{id}-token-form"
            type="password"
            class="token"
            autocomplete="off"
            spellcheck="false"
            required
            disabled={tokenFromEnvironment}
            aria-invalid={discogs.tokenError !== null ? "true" : undefined}
            placeholder={tokenSaved ? "saved; paste another to replace it" : "paste your token"}
            aria-describedby="{id}-token-status {id}-token-hint"
            bind:value={tokenDraft}
          />
          <button type="submit" form="{id}-token-form" class="button" disabled={!canSaveToken}>
            {discogs.tokenSaving ? "Checking…" : "Save token"}
          </button>
          {#if tokenSaved}
            <button
              type="button"
              class="link"
              disabled={discogs.tokenSaving}
              onclick={() => void saveToken(null)}
            >
              Remove token</button
            >
          {/if}
        </div>
        <p
          class="token-status"
          id="{id}-token-status"
          class:problem={discogs.tokenError !== null || discogs.tokenProblem !== null}
        >
          {discogs.tokenError ? `Not saved: ${discogs.tokenError}.` : discogs.tokenStatus}
        </p>
        <span class="hint" id="{id}-token-hint">
          {#if tokenFromEnvironment}
            The token comes from DISCOGS_TOKEN, set in the environment or a .env file, and overrides
            a saved one. Remove it there to change the token here.
          {:else}
            {tokenStorageText(discogs.account)}
          {/if}
        </span>
      </div>
      <div class="field narrow">
        <label class="name" for="{id}-currency">Currency</label>
        <select
          id="{id}-currency"
          aria-describedby="{id}-currency-hint"
          bind:value={draft.discogs.currency}
        >
          {#each DISCOGS_CURRENCIES as currency (currency)}<option value={currency}
              >{currency}</option
            >{/each}
        </select>
        <span class="hint" id="{id}-currency-hint"
          >Press <Key label={keys.price.key} size="sm" /> in Triage to see the lowest price in this currency.</span
        >
      </div>
      <fieldset class="field" aria-describedby="{id}-alternatives-hint">
        <legend class="name">Also add alternative pressings to Discogs</legend>
        <div class="inline wrap">
          <label
            ><input type="checkbox" bind:checked={draft.discogs.alternativePressings.whiteLabels} /> White
            labels</label
          >
          <label
            ><input type="checkbox" bind:checked={draft.discogs.alternativePressings.promos} /> Promos</label
          >
          <label
            ><input
              type="checkbox"
              bind:checked={draft.discogs.alternativePressings.testPressings}
            /> Test pressings</label
          >
        </div>
        <p class="hint" id="{id}-alternatives-hint">
          When you press {verdictBinding("accepted").key} or {verdictBinding("candidate").key},
          Digga also adds vinyl pressings of the types you select here. Digga checks that the
          master, track credits and mix titles match. Use “Add alternative pressings…” in Twelves to
          review uncertain matches or records you already want.
        </p>
      </fieldset>
      <div class="field">
        <label class="name" for="{id}-maybe-list">Maybe list</label>
        <div class="inline wrap">
          <select
            id="{id}-maybe-list"
            aria-describedby="{id}-maybe-list-hint"
            value={draft.discogs.maybeListId === null ? "" : String(draft.discogs.maybeListId)}
            onchange={(event) => setMaybeList(event.currentTarget.value)}
          >
            <option value="">None (turns off M)</option>
            {#each discogs.lists as list (list.id)}
              <option value={String(list.id)}>{list.name}{list.public ? "" : " (private)"}</option>
            {/each}
            {#if maybeListMissing}
              <option value={String(draft.discogs.maybeListId)}
                >List {draft.discogs.maybeListId}</option
              >
            {/if}
          </select>
          <button
            type="button"
            class="button"
            disabled={!canReadLists}
            aria-describedby={usernameUnsaved ? `${id}-lists-username-hint` : undefined}
            onclick={() => void discogs.loadLists()}
          >
            {#if discogs.listsState === "loading"}Reading lists…{:else if discogs.lists.length > 0}Reload
              lists{:else}Read my lists{/if}
          </button>
        </div>
        <span class="hint" id="{id}-maybe-list-hint">
          {#if discogs.listsState === "error"}
            Could not read your lists: {discogs.listsError}.
          {:else}
            Choose a list to enable <Key label={verdictBinding("maybe").key} size="sm" />. Maybes
            are saved in Twelves. Add them to the list yourself on Discogs.{/if}</span
        >
        {#if usernameUnsaved}
          <span class="hint" id="{id}-lists-username-hint"
            >Save the new username before loading this account’s lists.</span
          >
        {/if}
      </div>
    </div>
  </section>
</form>
<!-- The token field sits in the settings form but saves at once, so it belongs to this form. -->
<form id="{id}-token-form" onsubmit={submitToken}></form>

<section class="jobs" aria-labelledby="{id}-imports-title">
  <header>
    <h2 id="{id}-imports-title">Imports</h2>
    <p role="status" id="{id}-job-settings">{unsaved ? SAVE_BEFORE_JOB : ""}</p>
    <p>Import records from Discogs to see them in Twelves.</p>
  </header>
  <div class="fields">
    <fieldset class="field">
      <legend class="name">From your account</legend>
      <div class="inline wrap">
        <button
          type="button"
          class="button"
          disabled={unsaved}
          aria-describedby={unsaved ? `${id}-job-settings` : undefined}
          onclick={() => startJob(() => api.startImport("collection"))}>Import collection</button
        >
        <button
          type="button"
          class="button"
          disabled={unsaved}
          aria-describedby={unsaved ? `${id}-job-settings` : undefined}
          onclick={() => startJob(() => api.startImport("wantlist"))}>Import wantlist</button
        >
        <button
          type="button"
          class="button"
          disabled={!canImportMaybeList}
          aria-describedby={unsaved ? `${id}-job-settings` : undefined}
          onclick={() => startJob(() => api.startImport("list"))}
        >
          Import Maybe list
        </button>
      </div>
    </fieldset>
    <form onsubmit={readSellerShop}>
      <fieldset class="field">
        <legend class="name">A seller's shop</legend>
        <div class="inline wrap">
          <input
            bind:value={sellerUsername}
            placeholder="username"
            aria-label="Seller's Discogs username"
            aria-describedby="{id}-seller-hint"
            autocomplete="off"
            spellcheck="false"
            required
          />
          <button
            type="submit"
            class="button"
            disabled={unsaved || sellerUsername.trim() === ""}
            aria-describedby={unsaved ? `${id}-job-settings` : undefined}>Load shop</button
          >
        </div>
        <span class="hint" id="{id}-seller-hint">
          Press <Key label={keys.scope.key} size="sm" /> in Triage to hear only this seller’s stock. Open
          <a href="#/shop">Shop my wants</a> to shortlist copies that match your wantlist.</span
        >
      </fieldset>
    </form>
    <JobList jobs={importJobs} error={jobs.error} oncancel={cancelJob} />
  </div>
  <details>
    <summary>How imports run</summary>
    <p>
      You can leave this page during an import. Digga loads up to 10,000 listings per shop, about
      100 per second. Buy directly on Discogs.
    </p>
  </details>
</section>

<style>
  .token {
    width: 26em;
  }
</style>
