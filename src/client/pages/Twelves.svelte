<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { MarkedTrack, TwelvesItem } from "../../shared/api.ts";
  import { discogsReleaseUrl } from "../../shared/discogs-urls.ts";
  import { formatCount, formatCounted, formatDay } from "../../shared/display.ts";
  import { normalizeNote } from "../../shared/notes.ts";
  import { type ReplayRequest, replayItemOf, replayTrack } from "../../shared/replay.ts";
  import { api } from "../api.ts";
  import Art from "../components/Art.svelte";
  import CommandKey from "../components/CommandKey.svelte";
  import Flash from "../components/Flash.svelte";
  import Ghost from "../components/Ghost.svelte";
  import Icon from "../components/Icon.svelte";
  import Key from "../components/Key.svelte";
  import Stamp from "../components/Stamp.svelte";
  import {
    action,
    keys,
    leaveRadioGroup,
    releasePointerFocus,
    keyCap,
    verdictCommands,
    type CommandGroup,
  } from "../commands.ts";
  import { STATUS_COPY, verdictBinding, isTriageStatus } from "../keymap.ts";
  import { navigate, openExternal } from "../router.svelte.ts";
  import { settings, ui } from "../stores.svelte.ts";
  import AlternativePressings from "../twelves/AlternativePressings.svelte";
  import { canExpandWants } from "../twelves/alternatives.svelte.ts";
  import { alternativesEnabled } from "../../shared/alternative-pressings.ts";
  import { youtubeSearchUrl } from "../../shared/youtube.ts";
  import { shelfCache } from "../twelves/shelf-cache.ts";
  import ShelfGhost from "../twelves/ShelfGhost.svelte";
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
  const shelfKeys = [keys.shelves.key, ...keys.shelves.aliases];
  const twelves = new TwelvesShelf(api, shelfCache);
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
  let shelfArea: HTMLDivElement;
  let closed = false;
  async function loadShelf(): Promise<void> {
    const position = ui.restoreShelf ? ui.shelfPosition : null;
    ui.restoreShelf = false;
    await twelves.open(position !== null);
    if (!position || closed) return;
    twelves.shelf = position.shelf;
    twelves.sort = position.sort;
    twelves.query = position.query;
    twelves.selectedKey = position.selectedKey;
    twelves.selectedTrackKey = position.selectedTrackKey;
    const index = onTracks ? twelves.selectedTrackIndex : twelves.selectedIndex;
    if (index < 0) twelves.move(position.index);
    await tick();
    if (!closed && index >= 0) shelfArea.scrollTop = position.scrollTop;
  }

  onMount(() => {
    void loadShelf();
    return () => {
      closed = true;
      twelves.destroy();
    };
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
    void twelves.selectedIndex;
    table?.querySelector('tr[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  });

  function hearAgain(range: ReplayRange): void {
    const request =
      twelves.shelf === "tracks" ? selectedTrackReplay() : selectedRecordsReplay(range);
    if (!request) return;
    const { shelf, sort, query, selectedKey, selectedTrackKey } = twelves;
    const index = onTracks ? twelves.selectedTrackIndex : twelves.selectedIndex;
    ui.shelfPosition = {
      shelf,
      sort,
      query,
      selectedKey,
      selectedTrackKey,
      index,
      scrollTop: shelfArea.scrollTop,
    };
    ui.replay(request);
    navigate("triage");
  }

  function selectedTrackReplay(): ReplayRequest | null {
    const track = twelves.selectedTrack;
    if (!track?.release) {
      twelves.showFlash("Load this release into your library to play the track in Triage.");
      return null;
    }
    return replayTrack(track);
  }

  function selectedRecordsReplay(range: ReplayRange): ReplayRequest | null {
    const { visible, selectedIndex: index } = twelves;
    const items = replayedItems(visible, { index, range });
    if (items.length === 0) {
      twelves.showFlash("Load this record into your library to play it in Triage.");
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
    if (editingKey !== item.key) return;
    editingKey = null;
    const note = normalizeNote(noteDraft);
    if (note !== item.note) twelves.saveNote(item, note);
  }

  /** Enter saves the note and Esc cancels it; no key in the field reaches the page's shortcuts. */
  function onNoteKey(event: KeyboardEvent, item: TwelvesItem): void {
    event.stopPropagation();
    if (event.isComposing || event.repeat) return;
    if (event.key === "Enter") saveNote(item);
    if (event.key === "Escape") editingKey = null;
  }

  function saveTrackNote(track: MarkedTrack, note: string | null): void {
    editingKey = null;
    twelves.saveTrackNote(track, note);
  }

  export function explain(reason: string): void {
    twelves.showFlash(reason);
  }

  const editable = $derived(
    twelves.selected?.verdict && isTriageStatus(twelves.selected.verdict.status),
  );
  const undoLabel = $derived.by(() => {
    const last = twelves.undoStack.at(-1);
    if (!last) return "Undo";
    if (last.kind === "note") return "Undo note edit · " + last.title;
    if (last.kind === "alternatives") return "Undo adding alternative pressings";
    return "Restore " + STATUS_COPY[last.previous.status] + " · " + last.title;
  });

  const decisions = $derived(
    verdictCommands(
      (status) => {
        if (twelves.selected) twelves.rejudge(twelves.selected, status);
      },
      { hasMaybeList, blocked: verdictRestriction() },
    ),
  );

  export function shortcuts(): CommandGroup[] {
    const groups: CommandGroup[] = [
      {
        title: "Twelves",
        commands: [
          action(keys.shelves, (key) => (twelves.shelf = SHELVES[Number(key) - 1]!.id)),
          action(keys.filter, () => filterInput?.focus()),
          action(
            { ...keys.back, label: "Clear filter" },
            () => (twelves.query = ""),
            Boolean(twelves.query),
          ),
          action(keys.rowUp, () => twelves.move(-1), hasRows),
          action(keys.rowDown, () => twelves.move(1), hasRows),
          action(keys.pageUp, () => twelves.turnPage(-1), page.count > 1),
          action(keys.pageDown, () => twelves.turnPage(1), page.count > 1),
          action(
            { ...keys.undo, label: undoLabel },
            () => void twelves.undo(),
            twelves.undoStack.length > 0 || twelves.pendingChanges > 0,
          ),
        ],
      },
    ];
    if (!hasRows) return groups;
    groups.push(selectionCommands(), { title: "Verdicts", commands: decisions });
    return groups;
  }

  function selectionCommands(): CommandGroup {
    const selected = twelves.selected;
    const track = twelves.selectedTrack;
    const release = onTracks ? track?.release : selected?.release;
    return {
      title: onTracks ? "Track" : "Record",
      paste: !onTracks && selected ? (url) => twelves.attachVideo(selected, url) : undefined,
      commands: [
        action(keys.replay, () => hearAgain("selected")),
        action(keys.replayFrom, () => hearAgain("to the end"), !onTracks),
        action(keys.note, editSelection),
        action(
          keys.discogs,
          () => {
            if (release) openExternal(discogsReleaseUrl(release.id));
          },
          Boolean(release),
        ),
        action(
          keys.youtube,
          () => {
            if (release)
              openExternal(youtubeSearchUrl(release.artistDisplay + " " + release.title));
          },
          !onTracks && Boolean(release),
        ),
      ],
    };
  }

  function verdictRestriction(): string | undefined {
    if (onTracks) return "Mark tracks as you listen in Triage.";
    if (!editable)
      return "This record comes from your Discogs wantlist or collection. Change it on Discogs, or judge it when Triage plays it.";
    return undefined;
  }

  function editSelection(): void {
    if (onTracks && twelves.selectedTrack) editingKey = trackKey(twelves.selectedTrack);
    else if (twelves.selected) startEditing(twelves.selected);
  }

  function onFilterKey(event: KeyboardEvent): void {
    if (event.isComposing || event.repeat) return;
    if (event.key === "Escape" || event.key === "Enter") {
      if (event.key === "Escape") twelves.query = "";
      (event.currentTarget as HTMLInputElement).blur();
      event.preventDefault();
    }
  }
</script>

{#snippet emptyShelf()}
  {#if twelves.query}
    <p class="empty">Nothing matches “{twelves.query}”.</p>
  {:else}
    <div class="empty">
      <Art name="crate" size={160} />
      <p>
        {#if twelves.shelf === "maybe" && hasMaybeList}No maybes yet. Press {verdictBinding("maybe")
            .key} in Triage to save one here.{:else}{EMPTY[twelves.shelf]}{/if}
      </p>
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
        <label class="sidebar-item">
          <input
            type="radio"
            onclick={releasePointerFocus}
            onkeydown={leaveRadioGroup}
            class="visually-hidden"
            name="shelf"
            value={option.id}
            aria-keyshortcuts={shelfKeys[index]!}
            bind:group={twelves.shelf}
          />
          <Key label={shelfKeys[index]!} size="sm" aria-hidden="true" />
          <span class="shelf-label">{option.label}</span>
          <span class="count figures">
            {#if twelves.loading}
              <span class="ghosts" aria-hidden="true"
                ><Ghost width="2.5em" size="var(--text-sm)" /></span
              >
            {:else}{formatCount(twelves.counts[option.id])}{/if}
          </span>
        </label>
      {/each}
    </fieldset>
    <a class="shop-link" href="#/shop">
      <Icon name="shop" />
      <span>Shop my wants <small>Find copies from one seller</small></span>
    </a>
  </aside>

  <div class="pane">
    <div class="toolbar">
      <search class="tools">
        <label class="filter">
          <Icon name="search" />
          <input
            type="search"
            bind:this={filterInput}
            bind:value={twelves.query}
            onkeydown={onFilterKey}
            placeholder="artist, title, label, cat no"
            aria-label="Filter"
            aria-keyshortcuts={keys.filter.key}
          />
          <Key label={keys.filter.key} size="sm" aria-hidden="true" />
        </label>
        <fieldset class="sort">
          <legend>Sort</legend>
          <div class="segments">
            {#each SORTS as option (option.id)}
              <label>
                <input
                  type="radio"
                  onclick={releasePointerFocus}
                  onkeydown={leaveRadioGroup}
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
            >Alternatives for {formatCounted(expandable.length, "filtered record")}…</button
          >
        </div>
      {/if}
    </div>

    <div class="shelf-area">
      <div class="shelf" bind:this={shelfArea} aria-busy={twelves.refreshing}>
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
                  Press <Key label={keys.discogs.key} /> to open the release on Discogs, then choose “Add
                  to list”.
                {:else if twelves.visible.length > 0}
                  Every maybe here is on your Discogs Maybe list.{:else}Check for new records on
                  your Discogs Maybe list.
                {/if}
              </p>
              <button
                type="button"
                class="button"
                disabled={twelves.checking}
                onclick={() => void twelves.checkList()}
              >
                {twelves.checking ? "Reading your Discogs Maybe list…" : "Check the list again"}
              </button>
            {/if}
          </div>
        {/if}

        {#if showWantlistHandoff && twelves.visible.length > 0}
          <div class="handoff">
            <p>
              {#if twelves.wantsPending.length > 0}
                <b>{formatCount(twelves.wantsPending.length)}</b>
                {wantsPendingText} Press <Key label={verdictBinding("accepted").key} /> on a want or <Key
                  label={verdictBinding("candidate").key}
                /> on a grail to add it.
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
              Press <Key label={keys.youtube.key} /> to search YouTube. Copy a video link and paste it
              here with <CommandKey key={keys.paste.letter} /> to return the record to the queue. A catalogue
              update can also bring it back if Discogs has a new video.
            </p>
          </div>
        {/if}

        {#if twelves.shelf === "snoozed" && twelves.counts.snoozed > 0}
          <div class="handoff">
            <p>
              Press <Key label={keys.replay.key} /> to replay this record or <Key
                label={keyCap(keys.replayFrom.key)}
              /> to play from here. Choose a new verdict or press <Key label={keys.pass.key} /> to keep
              it snoozed.
            </p>
          </div>
        {/if}

        {#if twelves.loading}
          <ShelfGhost />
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
                      <span class="title">Release not loaded ({discogsKeyName(item.key)})</span>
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
                        onblur={() => saveNote(item)}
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
        <Flash message={twelves.flash ?? twelves.progress} align="end" />
      </div>
    </div>

    <footer class="foot">
      <p class="hints" hidden={!hasRows}>
        <span
          ><Key label={keyCap(keys.rowUp.key)} /><Key label={keyCap(keys.rowDown.key)} /> move</span
        >
        <span><Key label={keys.discogs.key} /> Discogs</span>
        <span><Key label={keys.note.key} /> note</span>
        {#if !onTracks && editable}
          <span class="extra"
            >{#each decisions as binding (binding.key)}
              {#if !binding.reason}<Key label={binding.key} />{/if}
            {/each} verdict</span
          >
        {/if}
        {#if !onTracks}
          <span><Key label={keys.youtube.key} /> YouTube</span>
        {/if}
        <span><Key label={keys.replay.key} /> hear again</span>
        {#if !onTracks}
          <span class="extra"><Key label={keyCap(keys.replayFrom.key)} /> play from here</span>
        {/if}
        {#if twelves.undoStack.length}<span><Key label={keys.undo.key} /> {undoLabel}</span>{/if}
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
    padding: 24px 12px;
    overflow-y: auto;
    user-select: none;
  }
  /* A way into Shop from the wants it shops for; the toolbar has the page itself. */
  .shop-link {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 8px;
    padding: 14px 12px 0;
    border-top: 1px solid var(--rule-soft);
    color: var(--fg-muted);
    font-size: var(--text-sm);
    text-decoration: none;
    cursor: default;
    font-weight: 500;
    transition: color var(--ease);
  }
  .shop-link:hover {
    color: var(--fg);
  }
  .shop-link small {
    font-weight: 400;
    font-size: var(--text-xs);
    display: block;
    margin-top: 2px;
    color: var(--fg-faint);
  }
  label:has(:focus-visible) {
    outline: 2px solid var(--accent-mark);
    outline-offset: -2px;
  }
  .shelves {
    display: grid;
    gap: 2px;
  }
  .shelf-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
    gap: 12px 20px;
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
    position: relative;
    display: flex;
    align-items: center;
  }
  .filter :global(svg),
  .filter :global(.key) {
    position: absolute;
    pointer-events: none;
  }
  .filter :global(svg) {
    left: 9px;
  }
  .filter :global(.key) {
    right: 6px;
  }
  .filter input {
    appearance: textfield;
    width: 21em;
    padding-inline: 32px;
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
  [aria-current="true"] .catno {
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
    margin-block: 10px 0;
    background: var(--surface);
    border-radius: var(--radius);
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  /* A notice sits apart from the records below it, closer to the next notice. */
  .handoff + .handoff {
    margin-top: 6px;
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
