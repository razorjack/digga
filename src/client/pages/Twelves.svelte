<script lang="ts">
  import { onMount } from "svelte";
  import type { MarkedTrack, TwelvesItem } from "../../shared/api.ts";
  import { discogsReleaseUrl } from "../../shared/discogs-urls.ts";
  import { formatCount, formatDay } from "../../shared/display.ts";
  import { normalizeNote } from "../../shared/notes.ts";
  import { type ReplayRequest, replayItemOf, replayTrack } from "../../shared/replay.ts";
  import Art from "../components/Art.svelte";
  import CommandKey from "../components/CommandKey.svelte";
  import Flash from "../components/Flash.svelte";
  import Key from "../components/Key.svelte";
  import Stamp from "../components/Stamp.svelte";
  import {
    hasCommandModifier,
    isControlKey,
    NOT_A_VIDEO_LINK,
    pastedLink,
    shortcutKey,
    STATUS_COPY,
    verdictForKey,
  } from "../keymap.ts";
  import { youtubeSearchUrl } from "../../shared/youtube.ts";
  import { navigate, openExternal } from "../router.svelte.ts";
  import { settings, ui } from "../stores.svelte.ts";
  import AlternativePressings from "../twelves/AlternativePressings.svelte";
  import { canExpandWants } from "../twelves/alternatives.svelte.ts";
  import { alternativesEnabled } from "../../shared/alternative-pressings.ts";
  import { TwelvesShelf } from "../twelves/shelf.svelte.ts";
  import Pager from "../twelves/Pager.svelte";
  import TrackTable from "../twelves/TrackTable.svelte";
  import "../twelves/box.css";
  import {
    BOX_STAMP,
    SHELVES,
    SORTS,
    EMPTY,
    columnSort,
    discogsKeyName,
    lowestPriceText,
    notOnList,
    notOnWantlist,
    recordStamp,
    replayedItems,
    trackKey,
    yearAndCountry,
    type ReplayRange,
  } from "../twelves/model.ts";
  const twelves = new TwelvesShelf();
  let alternativeItems = $state<TwelvesItem[] | null>(null);
  const expandable = $derived(twelves.visible.filter(canExpandWants));
  const selectedExpandable = $derived(
    twelves.selected !== null && canExpandWants(twelves.selected),
  );
  const alternativeOptions = $derived(
    settings.value?.discogs.alternativePressings ?? {
      whiteLabels: false,
      promos: false,
      testPressings: false,
    },
  );
  /** Wants and grails go to the Discogs wantlist; their shelves say whether all of them got there. */
  const showWantlistHandoff = $derived(
    twelves.shelf === "accepted" ||
      twelves.shelf === "candidate" ||
      (twelves.shelf === "all" && twelves.wantsPending.length > 0),
  );
  onMount(() => {
    void twelves.load();
    return () => twelves.destroy();
  });
  let editingKey = $state<string | null>(null);

  let noteDraft = $state("");

  let filterInput = $state<HTMLInputElement | null>(null);

  let table = $state<HTMLTableElement | null>(null);

  const hasMaybeList = $derived((settings.value?.discogs.maybeListId ?? null) !== null);
  /** What the wantlist notice says after its count of wants missing from the Discogs wantlist. */
  const wantsPendingText = $derived(
    twelves.wantsPending.length === 1
      ? "record is not on your Discogs wantlist."
      : "records are not on your Discogs wantlist.",
  );
  /** The notice about the Maybe list is on screen; with a list chosen it holds the `I` button. */
  const showsMaybeNotice = $derived(
    twelves.shelf === "maybe" || (twelves.shelf === "all" && twelves.pending > 0),
  );
  const shelfLabel = $derived(SHELVES.find((option) => option.id === twelves.shelf)!.label);

  $effect(() => {
    if (twelves.selectedIndex === -1 && twelves.visible.length > 0)
      twelves.selectedKey = twelves.visible[0]!.key;
  });

  $effect(() => {
    const first = twelves.visibleTracks[0];
    if (twelves.selectedTrackIndex === -1 && first) twelves.selectedTrackKey = trackKey(first);
  });

  const onTracks = $derived(twelves.shelf === "tracks");
  const page = $derived(onTracks ? twelves.trackPage : twelves.page);
  /** The shelf lists something, so the keys that act on a row have one to act on. */
  const hasRows = $derived(page.total > 0);

  $effect(() => {
    void twelves.selectedKey;
    table?.querySelector(".selected")?.scrollIntoView({ block: "nearest" });
  });

  /**
   * Enter hears the selected marked track or record in Triage, Shift+Enter the records from the
   * selected one to the end of the shelf. On the snoozed shelf both start a round from the selection.
   */
  function hearAgain(range: ReplayRange): void {
    const request =
      twelves.shelf === "tracks" ? selectedTrackReplay() : selectedRecordsReplay(range);
    if (!request) return;
    ui.replay(request);
    navigate("triage");
  }

  function selectedTrackReplay(): ReplayRequest | null {
    const track = twelves.selectedTrack;
    if (!track?.release) {
      twelves.showFlash(
        "This track's release is not in your loaded catalogue, so Triage cannot play it.",
      );
      return null;
    }
    return replayTrack(track);
  }

  function selectedRecordsReplay(range: ReplayRange): ReplayRequest | null {
    const { visible, selectedIndex: index, shelf } = twelves;
    const items = replayedItems(visible, { index, shelf, range });
    if (items.length === 0) {
      twelves.showFlash("This record is not in your loaded catalogue, so Triage cannot play it.");
      return null;
    }
    return { items: items.map(replayItemOf) };
  }

  function startEditing(item: TwelvesItem): void {
    editingKey = item.key;
    noteDraft = item.note ?? "";
  }

  /** The note input appears when E is pressed, so it takes focus as it mounts. */
  const focusOnMount = (input: HTMLInputElement) => input.focus();

  function saveNote(item: TwelvesItem): void {
    editingKey = null;
    const note = normalizeNote(noteDraft);
    if (note !== item.note) twelves.saveNote(item, note);
  }

  /** Enter saves the note and Esc cancels it; no key in the field reaches the page's shortcuts. */
  function onNoteKey(event: KeyboardEvent, item: TwelvesItem): void {
    event.stopPropagation();
    if (event.key === "Enter") saveNote(item);
    if (event.key === "Escape") editingKey = null;
  }

  function saveTrackNote(track: MarkedTrack, note: string | null): void {
    editingKey = null;
    twelves.saveTrackNote(track, note);
  }

  const ACTIONS: Record<string, () => void> = {
    j: () => twelves.move(1),
    ArrowDown: () => twelves.move(1),
    k: () => twelves.move(-1),
    ArrowUp: () => twelves.move(-1),
    ArrowLeft: () => twelves.turnPage(-1),
    ArrowRight: () => twelves.turnPage(1),
    s: () => twelves.cycleSort(),
    "/": () => filterInput?.focus(),
    z: () => void twelves.undo(),
    i: () => void twelves.checkList(),
    Enter: () => hearAgain("selected"),
    "Shift+Enter": () => hearAgain("to the end"),
  };

  /** Moving keys repeat while held; every other key acts once per press. */
  const REPEATING_KEYS = new Set(["j", "k", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

  function onkeydown(event: KeyboardEvent): void {
    if (
      alternativeItems !== null ||
      ui.helpOpen ||
      event.defaultPrevented ||
      isControlKey(event) ||
      hasCommandModifier(event)
    )
      return;
    const key = shortcutKey(event);
    if (key === null) return;
    if (event.repeat && !REPEATING_KEYS.has(key)) {
      event.preventDefault();
      return;
    }
    if (runShortcut(key)) event.preventDefault();
  }

  function runShortcut(key: string): boolean {
    const shelfIndex = /^[1-9]$/.test(key) ? Number(key) - 1 : -1;
    if (shelfIndex >= 0) {
      twelves.shelf = SHELVES[shelfIndex]!.id;
      return true;
    }
    const action = ACTIONS[key];
    if (action) {
      action();
      return true;
    }
    return selectedShortcut(key);
  }

  function selectedShortcut(key: string): boolean {
    if (onTracks) return trackShortcut(key);
    const selected = twelves.selected;
    if (!selected) return false;
    if (key === "o" && selected.release) {
      openExternal(discogsReleaseUrl(selected.release.id));
      return true;
    }
    if (key === "y" && selected.release) {
      openExternal(youtubeSearchUrl(`${selected.release.artistDisplay} ${selected.release.title}`));
      return true;
    }
    if (key === "e") {
      startEditing(selected);
      return true;
    }
    const verdict = verdictForKey(key);
    if (!verdict) return false;
    twelves.rejudge(selected, verdict.status);
    return true;
  }

  function trackShortcut(key: string): boolean {
    const track = twelves.selectedTrack;
    if (!track) return false;
    if (key === "o" && track.release) {
      openExternal(discogsReleaseUrl(track.release.id));
      return true;
    }
    if (key === "e") {
      editingKey = trackKey(track);
      return true;
    }
    if (!verdictForKey(key)) return false;
    twelves.showFlash("Mark tracks in Triage, while they play.");
    return true;
  }

  /** A copied YouTube link goes on the selected record's release. */
  function onpaste(event: ClipboardEvent): void {
    const selected = twelves.selected;
    if (alternativeItems !== null || ui.helpOpen || onTracks || !selected) return;
    const link = pastedLink(event);
    if (link === null) return;
    event.preventDefault();
    if (link.isVideo) twelves.attachVideo(selected, link.url);
    else twelves.showFlash(NOT_A_VIDEO_LINK);
  }

  function onFilterKey(event: KeyboardEvent): void {
    if (event.key === "Escape" || event.key === "Enter") {
      if (event.key === "Escape") twelves.query = "";
      (event.currentTarget as HTMLInputElement).blur();
      event.preventDefault();
    }
  }
</script>

<svelte:window {onkeydown} {onpaste} />

{#snippet emptyShelf()}
  {#if twelves.query}
    <p class="empty">Nothing matches “{twelves.query}”.</p>
  {:else}
    <div class="empty">
      <Art name="crate" size={160} />
      <p>{EMPTY[twelves.shelf]}</p>
    </div>
  {/if}
{/snippet}

{#if alternativeItems !== null}
  <AlternativePressings
    items={alternativeItems}
    initialOptions={alternativesEnabled(alternativeOptions)
      ? alternativeOptions
      : { whiteLabels: true, promos: true, testPressings: false }}
    write={(batch) => twelves.addAlternatives(batch)}
    onclose={() => (alternativeItems = null)}
  />
{/if}

<div class="twelves">
  <aside class="sidebar">
    <h1>Twelves</h1>
    <fieldset class="shelves">
      <legend class="visually-hidden">Shelf</legend>
      {#each SHELVES as option, index (option.id)}
        <label>
          <input
            type="radio"
            class="visually-hidden"
            name="shelf"
            value={option.id}
            aria-keyshortcuts={String(index + 1)}
            bind:group={twelves.shelf}
          />
          <Key label={String(index + 1)} size="sm" aria-hidden="true" />
          <span class="shelf-label">{option.label}</span>
          <span class="count figures">{formatCount(twelves.counts[option.id])}</span>
        </label>
      {/each}
    </fieldset>
    <a class="shop-link" href="#/shop">Shop my wants <span>Find copies from one seller</span></a>
  </aside>

  <div class="pane">
    <div class="toolbar">
      <search class="tools">
        <label class="filter">
          <Key label="/" size="sm" />
          <input
            type="search"
            bind:this={filterInput}
            bind:value={twelves.query}
            onkeydown={onFilterKey}
            placeholder="artist, title, label, cat no"
            aria-label="Filter"
            aria-keyshortcuts="/"
          />
        </label>
        <fieldset class="sort" aria-keyshortcuts="S">
          <legend><Key label="S" size="sm" aria-hidden="true" /> Sort</legend>
          <div class="segments">
            {#each SORTS as option (option.id)}
              <label>
                <input
                  type="radio"
                  class="visually-hidden"
                  name="sort"
                  value={option.id}
                  bind:group={twelves.sort}
                />
                {option.label}
              </label>
            {/each}
          </div>
        </fieldset>
      </search>
      {#if !onTracks && expandable.length > 0}
        <div class="bulk" role="group" aria-label="Alternative pressings">
          <button
            type="button"
            class="button"
            disabled={!selectedExpandable || twelves.pendingChanges > 0}
            onclick={() => (alternativeItems = twelves.selected ? [twelves.selected] : [])}
            >Add alternative pressings…</button
          >
          <button
            type="button"
            class="button"
            disabled={twelves.pendingChanges > 0}
            onclick={() => (alternativeItems = [...expandable])}
            >Alternatives for {expandable.length} filtered records…</button
          >
        </div>
      {/if}
    </div>

    <div class="shelf-area">
      <div class="shelf">
        {#if showsMaybeNotice}
          <div class="handoff">
            {#if !hasMaybeList}
              <p>
                Choose your Discogs Maybe list in Settings › Discogs to see which maybes are on it.
              </p>
            {:else}
              <p>
                {#if twelves.pending > 0}
                  <b>{formatCount(twelves.pending)}</b>
                  {twelves.pending === 1 ? "maybe is" : "maybes are"} not on your Discogs Maybe list yet.
                  Digga can't add to Discogs lists, so press <Key label="O" /> to open the release and
                  use “Add to list” there.
                {:else}
                  Every maybe here is on your Discogs Maybe list.
                {/if}
              </p>
              <button
                type="button"
                class="button"
                disabled={twelves.checking}
                aria-keyshortcuts="I"
                onclick={() => void twelves.checkList()}
              >
                <Key label="I" aria-hidden="true" />
                {twelves.checking ? "Reading your Discogs Maybe list…" : "Check the list again"}
              </button>
            {/if}
          </div>
        {/if}

        {#if showWantlistHandoff}
          <div class="handoff">
            <p>
              {#if twelves.wantsPending.length > 0}
                <b>{formatCount(twelves.wantsPending.length)}</b>
                {wantsPendingText} Press <Key label="A" /> on a want or <Key label="C" /> on a grail to
                add it.
              {:else}
                Everything here is on your Discogs wantlist.
              {/if}
            </p>
            {#if twelves.wantsPending.length > 1}
              <button
                type="button"
                class="button"
                disabled={twelves.pushing}
                aria-busy={twelves.pushing}
                onclick={() => twelves.addPendingToWantlist()}
              >
                {twelves.pushing
                  ? "Adding…"
                  : `Add all ${formatCount(twelves.wantsPending.length)}`}
              </button>
            {/if}
          </div>
        {/if}

        {#if twelves.shelf === "no_audio" && twelves.counts.no_audio > 0}
          <div class="handoff">
            <p>
              None of these records had a video that would play. Press <Key label="Y" /> to search YouTube,
              copy a video's link and press <CommandKey key="V" /> here to attach it. The record then
              goes back to the queue. Records that get a video on Discogs come back with the next catalogue
              update.
            </p>
          </div>
        {/if}

        {#if twelves.shelf === "snoozed" && twelves.counts.snoozed > 0}
          <div class="handoff">
            <p>
              Press <Key label="Enter" /> to hear the snoozed records again in Triage, starting from the
              selected one. A verdict replaces the snooze, and <Key label="N" /> keeps it.
            </p>
          </div>
        {/if}

        {#if twelves.loading}
          <p class="empty">Loading…</p>
        {:else if twelves.error}
          <p class="empty">Twelves did not load: {twelves.error}</p>
        {:else if onTracks && twelves.visibleTracks.length === 0}
          {@render emptyShelf()}
        {:else if onTracks}
          <TrackTable
            tracks={twelves.trackPage.items}
            sort={twelves.sort}
            selectedKey={twelves.selectedTrackKey}
            {editingKey}
            onselect={(key) => (twelves.selectedTrackKey = key)}
            onsave={saveTrackNote}
            oncancel={() => (editingKey = null)}
          />
        {:else if twelves.visible.length === 0}
          {@render emptyShelf()}
        {:else}
          <table class="box" bind:this={table}>
            <caption class="visually-hidden">
              {shelfLabel}{#if page.count > 1}, {formatCount(page.first)} to {formatCount(
                  page.last,
                )} of
                {formatCount(page.total)}{/if}
            </caption>
            <thead>
              <tr>
                <th scope="col" class="catno">Cat no</th>
                <th scope="col" class="who" aria-sort={columnSort(twelves.sort, "record")}
                  >Record</th
                >
                <th scope="col" class="where" aria-sort={columnSort(twelves.sort, "label")}>
                  Label<span class="visually-hidden">, year and country</span>
                </th>
                <th scope="col" class="market" aria-sort={columnSort(twelves.sort, "market")}
                  >Market</th
                >
                <th scope="col" class="verdict">Verdict</th>
                <th scope="col" class="day" aria-sort={columnSort(twelves.sort, "decided")}
                  >Decided</th
                >
              </tr>
            </thead>
            <tbody>
              {#each twelves.page.items as item (item.key)}
                {@const release = item.release}
                {@const isSelected = item.key === twelves.selectedKey}
                {@const stamp = recordStamp(item)}
                <!-- J and K select from the keyboard; the click is the mouse equivalent. -->
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
                <tr
                  class:selected={isSelected}
                  aria-current={isSelected ? "true" : undefined}
                  data-triage-key={item.key}
                  data-release-id={release?.id}
                  onclick={() => (twelves.selectedKey = item.key)}
                >
                  <td class="catno figures">{release?.catno ?? ""}</td>
                  <td class="who">
                    {#if release}
                      <a
                        href={discogsReleaseUrl(release.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span class="artist">{release.artistDisplay}</span>
                        <span class="title">{release.title}</span>
                      </a>
                    {:else}
                      <span class="title"
                        >Not in your loaded catalogue ({discogsKeyName(item.key)})</span
                      >
                    {/if}
                    {#if item.membership.wantlistReleaseIds.length > 1}
                      <details>
                        <summary
                          >{item.membership.wantlistReleaseIds.length} wanted pressings</summary
                        >
                        {#each item.membership.wantlistReleaseIds as releaseId (releaseId)}
                          <a
                            href={discogsReleaseUrl(releaseId)}
                            target="_blank"
                            rel="noopener noreferrer">Discogs release {releaseId}</a
                          >
                        {/each}
                      </details>
                    {/if}
                    {#if editingKey === item.key}
                      <input
                        class="note-input"
                        bind:value={noteDraft}
                        {@attach focusOnMount}
                        maxlength="4000"
                        aria-label="Note"
                        onkeydown={(event) => onNoteKey(event, item)}
                        onblur={() => (editingKey = null)}
                      />
                    {:else if item.note}
                      <p class="note">{item.note}</p>
                    {/if}
                    {#each item.pressingNotes as pressing (pressing.releaseId)}
                      <p class="note">
                        {pressing.notes}
                        <span class="quiet">(on {pressing.catno ?? "another pressing"})</span>
                      </p>
                    {/each}
                    {#if notOnList(item)}
                      <p class="pending">not on your Discogs Maybe list yet</p>
                    {:else if notOnWantlist(item)}
                      <p class="pending">not on your Discogs wantlist</p>
                    {/if}
                  </td>
                  <td class="where">
                    {#if release}
                      <span>{release.labelName ?? ""}</span>
                      <span class="quiet">{yearAndCountry(release)}</span>
                    {/if}
                  </td>
                  <td class="market">
                    {#if release?.enrichedAt}
                      <span class:figures={release.lowestPrice !== null}
                        >{lowestPriceText(release)}</span
                      >
                      <span class="quiet">{formatCount(release.communityWant ?? 0)} want</span>
                    {/if}
                  </td>
                  <td class="verdict">
                    <Stamp
                      text={STATUS_COPY[stamp]}
                      tone={BOX_STAMP[stamp].tone}
                      finish={BOX_STAMP[stamp].finish}
                      size="sm"
                      flat
                    />
                  </td>
                  <td class="day quiet figures">
                    <time datetime={item.since}>{formatDay(item.since)}</time>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </div>
      <!-- Messages float over the shelf's corner, so the keys below never move for them. -->
      <div class="toast">
        <Flash message={twelves.progress ?? twelves.flash} align="end" />
      </div>
    </div>

    <footer class="foot">
      <p class="hints" hidden={!hasRows}>
        <span><Key label="J" /><Key label="K" /> move</span>
        <span><Key label="O" /> Discogs</span>
        <span><Key label="E" /> note</span>
        {#if !onTracks}
          <span
            ><Key label="A" /><Key label="M" /><Key label="C" /><Key label="R" /><Key label="L" /> re-judge</span
          >
          {#if hasMaybeList && !showsMaybeNotice}
            <span class="extra"><Key label="I" /> check Maybe list</span>
          {/if}
        {/if}
        {#if twelves.shelf === "no_audio"}
          <span><Key label="Y" /> YouTube</span>
          <span><CommandKey key="V" /> attach a link</span>
        {/if}
        <span><Key label="Enter" /> hear again</span>
        {#if !onTracks && twelves.shelf !== "snoozed"}
          <span class="extra"><Key label="⇧Enter" /> hear to the end</span>
        {/if}
        <span><Key label="Z" /> undo</span>
      </p>
      <div class="status">
        {#if page.count > 1}
          <Pager
            {page}
            noun={onTracks ? "tracks" : "records"}
            onturn={(turn) => twelves.turnPage(turn)}
          />
        {/if}
      </div>
    </footer>
  </div>
</div>

<style>
  /* A split view: the shelves in a sidebar, the shelf beside them between its tools and its keys. */
  .twelves {
    display: grid;
    grid-template-columns: 19em minmax(0, 1fr);
    height: 100%;
  }
  .sidebar {
    display: grid;
    align-content: start;
    gap: 16px;
    min-height: 0;
    padding: 24px 12px;
    overflow-y: auto;
    border-right: 1px solid var(--rule);
    background: var(--surface);
    user-select: none;
  }
  /* A way into Shop from the wants it shops for; the toolbar has the page itself. */
  .shop-link {
    margin-top: 8px;
    padding: 14px 12px 0;
    border-top: 1px solid var(--rule-soft);
    color: var(--fg-muted);
    font-size: var(--text-sm);
    text-underline-offset: 3px;
    transition: color var(--ease);
  }
  .shop-link:hover {
    color: var(--fg);
  }
  .shop-link span {
    display: block;
    margin-top: 2px;
    color: var(--fg-faint);
  }
  .sidebar h1 {
    padding-inline: 12px;
    font-size: var(--text-lg);
  }
  label:has(:focus-visible) {
    outline: 2px solid var(--accent-mark);
    outline-offset: -2px;
  }
  .shelves {
    display: grid;
    gap: 2px;
  }
  .shelves label {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    padding: 6px 12px;
    color: var(--fg-muted);
    transition:
      background-color var(--ease),
      color var(--ease);
  }
  .shelves label:hover {
    color: var(--fg);
  }
  .shelves label:active {
    background: var(--control-active);
  }
  .shelf-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .shelves label:has(:checked) {
    background: var(--bg);
    box-shadow: inset 3px 0 0 var(--accent-mark);
    color: var(--fg);
  }
  .count {
    margin-left: auto;
    color: var(--fg-faint);
    font-size: var(--text-sm);
  }
  .shelves label:has(:checked) .count {
    color: var(--fg-muted);
  }
  .pane {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    min-width: 0;
    min-height: 0;
  }
  /* The filter and the order, then what acts on every record they leave. */
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 28px;
    padding: 12px 24px;
    border-bottom: 1px solid var(--rule);
    font-size: var(--text-sm);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 28px;
    color: var(--fg-muted);
  }
  .bulk {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .bulk button {
    padding-block: 3px;
  }
  .filter {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .filter input {
    appearance: textfield;
    width: 21em;
  }
  .sort {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    user-select: none;
  }
  .sort legend {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .segments {
    display: flex;
  }
  .segments label {
    padding: 3px 10px;
    border: 1px solid var(--rule);
    color: var(--fg-muted);
    transition:
      background-color var(--ease),
      color var(--ease);
  }
  .segments label:hover {
    color: var(--fg);
  }
  .segments label:active {
    background: var(--control-active);
  }
  .segments label + label {
    border-left: 0;
  }
  .segments label:first-child {
    border-radius: var(--radius) 0 0 var(--radius);
  }
  .segments label:last-child {
    border-radius: 0 var(--radius) var(--radius) 0;
  }
  .segments label:has(:checked) {
    background: var(--surface);
    box-shadow: inset 0 -2px 0 var(--accent-mark);
    color: var(--fg);
  }
  .shelf-area {
    position: relative;
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
  }
  .toast {
    position: absolute;
    right: 24px;
    bottom: 12px;
    z-index: 2;
    max-width: calc(100% - 48px);
    pointer-events: none;
  }
  .toast :global(.flash:not(:empty)) {
    padding: 8px 12px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--control);
    box-shadow: var(--shadow);
  }
  /* The notices and the records scroll between the tools and the keys. */
  .shelf {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 0 24px 24px;
    overflow-y: auto;
  }
  .shelf > :global(*) {
    flex: none;
  }
  /* Column widths count characters of the rows' text; the headers' own text is smaller. */
  th.catno {
    width: calc(9.5 * var(--text-md) + 26px);
  }
  th.where {
    width: calc(15 * var(--text-md) + 20px);
  }
  th.market {
    width: calc(8.5 * var(--text-md) + 20px);
  }
  th.verdict {
    width: calc(7.5 * var(--text-md) + 20px);
  }
  th.day {
    width: calc(5 * var(--text-md) + 26px);
  }
  .catno {
    font-weight: 600;
    color: var(--fg-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .selected .catno {
    color: var(--fg);
  }
  .who a {
    display: grid;
    text-decoration: none;
  }
  .artist,
  .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .artist {
    font-weight: 600;
  }
  .title {
    color: var(--fg-muted);
  }
  .who a:hover .artist {
    text-decoration: underline;
    text-decoration-color: var(--fg-faint);
    text-underline-offset: 3px;
  }
  .note {
    margin-top: 4px;
    font-size: var(--text-sm);
    font-style: italic;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pending {
    margin-top: 4px;
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .pending::before {
    content: "○ " / "";
    color: var(--fg-accent);
  }
  .handoff {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 28px;
    padding: 8px 12px 8px 16px;
    margin-block: 16px 4px;
    background: var(--surface);
    box-shadow: inset 3px 0 0 var(--accent-mark);
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  /* A notice sits apart from the records below it, closer to the next notice. */
  .handoff + .handoff {
    margin-top: var(--space-item);
  }
  .handoff p {
    max-width: 90ch;
  }
  .handoff b {
    color: var(--fg);
  }
  .note-input {
    width: 100%;
    margin-top: 6px;
    border-color: var(--accent-mark);
  }
  td.where,
  td.market {
    font-size: var(--text-sm);
  }
  .where span,
  .market span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  td.day {
    font-size: var(--text-sm);
  }
  .quiet {
    color: var(--fg-muted);
  }
  /* Centred in the pane: there is nothing else in it to line up with. */
  .shelf > .empty {
    display: grid;
    justify-items: center;
    gap: 20px;
    max-width: 60ch;
    margin: auto;
    padding: 40px 0;
    color: var(--fg-muted);
    text-align: center;
  }
  .foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 20px;
    min-height: 51px;
    padding: 12px 24px 14px;
    border-top: 1px solid var(--rule);
    background: var(--surface);
    user-select: none;
  }
  .status {
    display: flex;
    align-items: center;
    gap: 28px;
    margin-left: auto;
  }
  .hints[hidden] {
    display: none;
  }
  .hints {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .hints span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  /* A narrow window keeps the keys on one line: the rest are in the Keys dialog. */
  @media (max-width: 1180px) {
    .hints .extra {
      display: none;
    }
  }
  @media (max-width: 1100px) {
    th.catno {
      width: calc(8 * var(--text-md) + 26px);
    }
    .where,
    .market {
      display: none;
    }
  }
</style>
