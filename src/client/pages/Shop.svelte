<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { discogsListingUrl } from "../../shared/discogs-urls.ts";
  import { formatAge, formatCount, formatCounted, formatPrice } from "../../shared/display.ts";
  import { type GradeTone, listingGrade } from "../../shared/listings.ts";
  import { type ShoppingItem, shortlistTotals } from "../../shared/shopping.ts";
  import { youtubeSearchUrl } from "../../shared/youtube.ts";
  import { api } from "../api.ts";
  import Art from "../components/Art.svelte";
  import Ghost from "../components/Ghost.svelte";
  import Key from "../components/Key.svelte";
  import Stamp from "../components/Stamp.svelte";
  import {
    action,
    keys,
    leaveRadioGroup,
    releasePointerFocus,
    playerCommands,
    type CommandGroup,
  } from "../commands.ts";
  import type { StampTone } from "../keymap.ts";
  import { TriagePlayer } from "../player/triage-player.svelte.ts";
  import { getAnchor, navigate, openExternal } from "../router.svelte.ts";
  import { ShoppingSession, type ShoppingView } from "../shopping/session.svelte.ts";
  import { ShoppingShops } from "../shopping/shops.svelte.ts";
  import { settings } from "../stores.svelte.ts";
  import PlayerPanel from "../triage/PlayerPanel.svelte";
  import RecordGhost from "../triage/RecordGhost.svelte";
  import Tracklist from "../triage/Tracklist.svelte";
  import TracklistGhost from "../triage/TracklistGhost.svelte";

  const session = new ShoppingSession(api);
  const shops = new ShoppingShops(api);
  const player = new TriagePlayer(api, {
    startAtFraction: () => settings.value?.player.startAtFraction ?? 0.5,
    skipHeard: () => false,
  });
  let username = $state("");
  let closed = false;
  const anchor = $derived(getAnchor());
  const current = $derived(session.current);
  /** While a shop loads, the saved one the page asked for, so the page keeps its layout. */
  const opening = $derived(
    session.loading ? shops.sellers.find((shop) => String(shop.id) === anchor) : undefined,
  );
  const seller = $derived(session.shop?.seller ?? opening ?? null);
  const loadingCopies = $derived(session.loading && !session.shop);
  /** No copy to show, and none on its way. */
  const idle = $derived(!current && !loadingCopies);
  const pressing = $derived(
    current
      ? [current.release.year, current.release.country, current.release.formatSummary]
          .filter(Boolean)
          .join(" · ")
      : "",
  );
  const grade = $derived(current ? listingGrade(current.listing) : null);
  const locked = $derived(session.busy || shops.busy || session.loading);
  const totals = $derived(shortlistTotals(session.shop?.items ?? []));
  const sellers = $derived(shops.sellers.map((shop) => (shop.id === seller?.id ? seller : shop)));
  const shortlist = $derived(
    session.shop?.items.filter((item) => item.state === "shortlisted") ?? [],
  );
  const unpriced = $derived(
    shortlist.filter(
      (item) =>
        item.availability !== "available" ||
        item.listing.price === null ||
        item.listing.currency === null,
    ).length,
  );
  const partial = $derived(seller !== null && seller.listingsRead < seller.listings);
  const reviewing = $derived(session.view === "shortlisted");
  const views: { value: ShoppingView; label: string }[] = [
    { value: "pending", label: "To review" },
    { value: "shortlisted", label: "Shortlist" },
    { value: "skipped", label: "Skipped" },
  ];
  const COPY_WIDTHS = ["52%", "38%", "64%", "45%", "58%", "36%", "49%"];
  const STAMP_TONES: Record<GradeTone, StampTone> = { top: "accent", fair: "plain", worn: "muted" };

  function viewCount(view: ShoppingView): number {
    return session.shop?.items.filter((item) => item.state === view).length ?? 0;
  }

  function copyPrice(item: ShoppingItem): string {
    return item.listing.price === null
      ? "Price unavailable"
      : formatPrice(item.listing.price, item.listing.currency);
  }

  onMount(() => {
    void shops.load();
    return () => {
      closed = true;
      shops.destroy();
      session.destroy();
    };
  });

  $effect(() => {
    const id = Number(anchor);
    if (Number.isSafeInteger(id) && id > 0) untrack(() => void session.open(id));
  });

  $effect(() => {
    const { detail, nextDetail } = session;
    untrack(() => player.show(detail, nextDetail, "found"));
  });

  async function readShop(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    session.message = "";
    const id = await shops.read("seller", username.trim());
    if (!closed && id !== null) {
      selectSeller(String(id));
      username = "";
    }
  }

  function selectSeller(id: string): void {
    if (anchor === id) void session.open(Number(id));
    else navigate("shop", id);
  }

  async function refresh(kind: "seller" | "wantlist"): Promise<void> {
    const selected = seller;
    const view = session.view;
    const selectedId = session.selectedId;
    session.message = "";
    await shops.read(kind, kind === "seller" ? selected?.username : undefined);
    if (closed || shops.error || !selected) return;
    await session.open(selected.id);
    if (closed) return;
    session.switchView(view);
    if (session.items.some((item) => item.listing.id === selectedId)) session.select(selectedId);
  }

  const keepFocus = (event: MouseEvent) => event.preventDefault();

  let sellerInput: HTMLInputElement;
  let copies = $state<HTMLUListElement>();
  let choosingWithPointer = false;

  $effect(() => {
    void session.selectedId;
    copies?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  });

  function changeSeller(select: HTMLSelectElement): void {
    selectSeller(select.value);
    if (choosingWithPointer) select.blur();
    choosingWithPointer = false;
  }

  export function explain(reason: string): void {
    session.message = reason;
  }

  const undoLabel = $derived.by(() => {
    const last = session.history.at(-1);
    const copy = session.shop?.items.find((item) => item.listing.id === last?.listingId);
    if (!copy) return keys.undo.label;
    const decision = copy.state === "shortlisted" ? "shortlist" : "rejection";
    return "Undo " + decision + " · " + copy.release.title;
  });

  const canChoose = $derived(!locked && current !== null);
  const nextCopy = $derived(action(keys.nextCopy, () => session.browse(1), canChoose));
  const keepCopy = $derived(
    action(
      { ...keys.keepCopy, label: reviewing ? "Keep & next" : "Add to shortlist" },
      () => void session.decide("shortlisted"),
      canChoose,
    ),
  );
  const rejectCopy = $derived(
    action(
      { ...keys.rejectCopy, label: reviewing ? "Remove & next" : "Reject copy" },
      () => void session.decide("skipped"),
      canChoose,
    ),
  );
  const undo = $derived(
    action(
      { ...keys.undo, label: undoLabel },
      () => void session.undo(),
      !locked && session.history.length > 0,
    ),
  );
  const refreshAudio = $derived(
    action(
      keys.refreshAudio,
      () => void session.refreshAudio(),
      canChoose && !session.refreshingAudio,
    ),
  );
  const retry = $derived(
    action(
      keys.retry,
      () => session.select(session.selectedId),
      Boolean(session.detailError) && canChoose,
    ),
  );

  export function shortcuts(): CommandGroup[] {
    const item = current;
    const groups: CommandGroup[] = [
      {
        title: "Shopping",
        commands: [
          action(keys.seller, () => sellerInput.focus(), !locked),
          action(keys.previousCopy, () => session.browse(-1), canChoose),
          nextCopy,
          keepCopy,
          rejectCopy,
          undo,
          refreshAudio,
        ],
      },
    ];
    if (!item) return groups;
    const { release, listing } = item;
    groups.push(playerCommands(player, settings.value?.player.seekStepSeconds ?? 10), {
      title: "Copy",
      commands: [
        action(keys.discogs, () => openExternal(discogsListingUrl(listing.id))),
        action(keys.youtube, () =>
          openExternal(youtubeSearchUrl(release.artistDisplay + " " + release.title)),
        ),
        retry,
      ],
    });
    return groups;
  }
</script>

<div class="shop">
  <!-- Not an aside: the copies inside it are the page's complementary landmark. -->
  <div class="sidebar">
    <h1>Shop my wants</h1>
    <div class="seller">
      <select
        aria-label="Seller"
        value={seller?.id ?? ""}
        disabled={locked}
        onpointerdown={() => (choosingWithPointer = true)}
        onkeydown={() => (choosingWithPointer = false)}
        onchange={(event) => changeSeller(event.currentTarget)}
      >
        <option value="" disabled>Choose a saved shop</option>
        {#each sellers as shop (shop.id)}
          <option value={shop.id}>{shop.username} · {formatCounted(shop.wants, "want")}</option>
        {/each}
      </select>
      {#if seller}
        <p class="quiet">
          updated <time datetime={seller.readAt}>{formatAge(seller.readAt)}</time>
          {#if partial}<span class="warning"
              >· {formatCount(seller.listingsRead)} of {formatCount(seller.listings)} listings loaded.
              Some matches may be missing.</span
            >{/if}
        </p>
      {/if}
    </div>
    {#if seller}
      <fieldset class="views">
        <legend class="visually-hidden">Shopping view</legend>
        {#each views as view (view.value)}
          <label>
            <input
              type="radio"
              onclick={releasePointerFocus}
              onkeydown={leaveRadioGroup}
              name="shopping-view"
              value={view.value}
              checked={session.view === view.value}
              disabled={locked}
              onchange={() => session.switchView(view.value)}
            />
            {view.label}
            <span class="count figures">{loadingCopies ? "" : viewCount(view.value)}</span>
          </label>
        {/each}
      </fieldset>

      <aside aria-label="Shopping copies">
        {#if loadingCopies}
          <div class="ghosts copies" aria-hidden="true">
            {#each COPY_WIDTHS as width, index (index)}
              <div>
                <Ghost {width} size="var(--text-sm)" />
                <Ghost width="58%" size="var(--text-sm)" />
              </div>
            {/each}
          </div>
        {/if}
        <ul bind:this={copies}>
          {#each session.items as item (item.listing.id)}
            <li>
              <button
                type="button"
                aria-current={current?.listing.id === item.listing.id ? "true" : undefined}
                disabled={locked}
                onmousedown={keepFocus}
                onclick={() => session.select(item.listing.id)}
              >
                <span class="artist">{item.release.artistDisplay}</span>
                <span class="price" class:figures={item.listing.price !== null}
                  >{copyPrice(item)}</span
                >
                <span class="title">{item.release.title}</span>
                <span class="catno figures"
                  >{item.release.catno ?? `release ${item.release.id}`}</span
                >
                {#if item.availability !== "available"}<span class="warning"
                    >{item.availability === "unknown"
                      ? "Availability unknown"
                      : "No longer listed"}</span
                  >{/if}
              </button>
            </li>
          {/each}
        </ul>
      </aside>

      <div class="subtotal" role="group" aria-label="Shortlist subtotal">
        <p><b>{opening?.shortlisted ?? shortlist.length} shortlisted</b></p>
        {#if shortlist.length > 0}
          {#each totals as total (total.currency)}<p class="amount figures">
              {formatPrice(total.amount, total.currency)}
            </p>{/each}
          <p class="quiet">
            before shipping and taxes{unpriced > 0
              ? `, ${formatCounted(unpriced, "copy", "copies")} not counted`
              : ""}
          </p>
          <p class="quiet">Open each copy on Discogs to buy it.</p>
        {/if}
      </div>
    {/if}
  </div>

  <div class="pane">
    <header class="bar">
      <form onsubmit={readShop}>
        <label for="shopping-username"
          ><Key label={keys.seller.key} size="sm" aria-hidden="true" /> Discogs seller</label
        >
        <input
          id="shopping-username"
          bind:this={sellerInput}
          onkeydown={(event) => {
            if (event.key === keys.back.key && !event.isComposing) {
              event.preventDefault();
              sellerInput.blur();
            }
          }}
          aria-keyshortcuts={keys.seller.key}
          bind:value={username}
          placeholder="Discogs username"
          required
          autocomplete="off"
          spellcheck="false"
          disabled={locked}
        />
        <button type="submit" class="button" disabled={locked || !username.trim()}>Load shop</button
        >
      </form>
      <div class="refresh">
        {#if seller}
          <button
            type="button"
            class="button"
            disabled={locked}
            onclick={() => void refresh("seller")}>Refresh shop</button
          >
        {/if}
        <button
          type="button"
          class="button"
          disabled={locked || !settings.value?.discogs.username}
          onclick={() => void refresh("wantlist")}>Refresh my wantlist</button
        >
      </div>
    </header>

    <section class="review" aria-label="Shopping review" aria-busy={session.busy}>
      <div class="desk">
        {#if idle && !seller}
          <div class="state">
            <Art name="crate" size={160} />
            <h2>Start with a seller</h2>
            <p>
              Enter a seller’s Discogs username or choose a saved shop. You’ll see exact matches for
              the pressings on your Discogs wantlist.
            </p>
            {#if sellers.length > 0}
              <ul class="saved" aria-label="Saved shops">
                {#each sellers as shop (shop.id)}
                  <li>
                    <button
                      type="button"
                      disabled={locked}
                      onclick={() => selectSeller(String(shop.id))}
                    >
                      <span class="name">{shop.username}</span>
                      <span class="quiet"
                        >{formatCounted(shop.wants, "want")} · {shop.shortlisted} shortlisted · updated
                        <time datetime={shop.readAt}>{formatAge(shop.readAt)}</time></span
                      >
                    </button>
                  </li>
                {/each}
              </ul>
            {/if}
            <p class="quiet">
              Listen to the release, then check the seller’s grading and comments for the condition
              of each copy. Your Triage filters and verdicts don’t affect matches.
            </p>
            <p class="quiet">
              <a href="#/settings/discogs">Import your wantlist</a> if you haven’t already.
            </p>
            {#if shops.error}<button type="button" class="button" onclick={() => void shops.load()}
                >Reload saved shops</button
              >{/if}
          </div>
        {:else if idle}
          <div class="state">
            {#if session.items.length > 0}
              <h2>Review complete</h2>
              <p class="quiet">Select a copy to listen again.</p>
            {:else if reviewing}
              <h2>Your shortlist is empty</h2>
              <p class="quiet">Press {keys.keepCopy.key} on a copy to add it here.</p>
            {:else if session.view === "skipped"}
              <h2>No skipped copies</h2>
              <p class="quiet">
                Press {keys.rejectCopy.key} to reject a copy without changing your Discogs wantlist.
              </p>
            {:else if session.shop?.items.length === 0}
              <h2>No matching copies</h2>
              <p class="quiet">Refresh your wantlist or the shop to check for new listings.</p>
            {:else}
              <h2>You’ve reviewed every copy</h2>
              <p class="quiet">
                Your choices are saved in Digga. Rejecting a copy leaves your Discogs wantlist
                unchanged.
              </p>
            {/if}
            {#if shortlist.length > 0 && !reviewing}
              <button
                type="button"
                class="button"
                disabled={locked}
                onclick={() => session.switchView("shortlisted")}>Review shortlist</button
              >
            {/if}
          </div>
        {/if}

        <div class="listening" hidden={idle}>
          <div class="record">
            {#if loadingCopies}
              <RecordGhost label="Loading shop…" />
            {:else if current}
              <div
                class="facts"
                data-release-id={current.release.id}
                data-listing-id={current.listing.id}
              >
                <header class="identity">
                  <div class="label-line">
                    {#if current.release.catno}<Stamp
                        text={current.release.catno}
                        seed={current.release.id}
                        size="lg"
                      />{/if}
                    <p class="label">{current.release.labelName ?? "Unknown label"}</p>
                  </div>
                  <h2>{current.release.artistDisplay}</h2>
                  <p class="title">{current.release.title}</p>
                  <p class="quiet">{pressing}</p>
                </header>

                <div class="copy">
                  <p class="eyebrow">{seller?.username}’s copy</p>
                  <div class="offer">
                    <strong>{copyPrice(current)}</strong>
                    {#if grade}
                      <span aria-hidden="true"
                        ><Stamp
                          text={grade.text}
                          tone={grade.tone ? STAMP_TONES[grade.tone] : "plain"}
                          seed={current.listing.id}
                        /></span
                      >
                      <span class="visually-hidden">{grade.spoken}</span>
                    {/if}
                    <a
                      href={discogsListingUrl(current.listing.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-keyshortcuts={keys.discogs.key}>View copy on Discogs</a
                    >
                  </div>
                  {#if current.listing.comments}<p class="comment">
                      {current.listing.comments}
                    </p>{/if}
                  {#if current.priceChanged}<p class="warning">
                      Price changed since your decision: previously {current.savedPrice === null
                        ? "unknown"
                        : formatPrice(current.savedPrice, current.savedCurrency)}.
                    </p>{/if}
                  {#if current.availability !== "available"}<p class="warning">
                      {current.availability === "unknown"
                        ? "Only part of this shop loaded. Check Discogs to see if this copy is still for sale."
                        : "This copy is no longer listed. Your choice is saved."}
                    </p>{/if}
                </div>
              </div>
            {/if}

            <div class="tracks" hidden={loadingCopies}>
              {#if session.detail}
                <Tracklist
                  detail={session.detail}
                  {player}
                  onplay={(index) => player.playEntry(index)}
                />
              {:else if !session.detailError}<TracklistGhost />{/if}
              <div class="track-tools">
                <button
                  type="button"
                  class="text"
                  disabled={!refreshAudio.available}
                  aria-busy={session.refreshingAudio}
                  aria-keyshortcuts={keys.refreshAudio.key}
                  onmousedown={keepFocus}
                  onclick={() => refreshAudio.run()}
                >
                  <Key label={keys.refreshAudio.key} size="sm" aria-hidden="true" />
                  {session.refreshingAudio ? "Refreshing audio…" : "Refresh audio"}
                </button>
                {#if session.detailError}<button
                    type="button"
                    class="text"
                    aria-keyshortcuts={retry.key}
                    disabled={!retry.available}
                    onclick={() => retry.run()}>Retry loading release</button
                  >{/if}
              </div>
            </div>
          </div>

          <div class="side">
            <PlayerPanel
              {player}
              item={current?.release ?? null}
              detail={session.detail}
              detailError={session.detailError}
              loading={loadingCopies}
              mode="shopping"
              startAtFraction={settings.value?.player.startAtFraction ?? 0.5}
              seekStepSeconds={settings.value?.player.seekStepSeconds ?? 10}
            />
          </div>
        </div>
      </div>

      <footer class:idle={!seller}>
        {#if seller}
          <div class="actions">
            <button
              type="button"
              class="button decision accent"
              disabled={!keepCopy.available}
              onmousedown={keepFocus}
              aria-keyshortcuts={keepCopy.key}
              onclick={() => keepCopy.run()}
            >
              <Key label={keys.keepCopy.key} primary size="lg" aria-hidden="true" />
              <span>{keepCopy.label}</span>
            </button>
            <button
              type="button"
              class="button decision"
              disabled={!rejectCopy.available}
              onmousedown={keepFocus}
              aria-keyshortcuts={rejectCopy.key}
              onclick={() => rejectCopy.run()}
            >
              <Key label={keys.rejectCopy.key} primary size="lg" aria-hidden="true" />
              <span>{rejectCopy.label}</span>
            </button>
            <button
              type="button"
              class="text"
              disabled={!nextCopy.available}
              onmousedown={keepFocus}
              aria-keyshortcuts={[keys.nextCopy.key, ...keys.nextCopy.aliases].join(" ")}
              onclick={() => nextCopy.run()}
            >
              <Key label={nextCopy.key} aria-hidden="true" /> Next copy
            </button>
            <button
              type="button"
              class="text"
              disabled={!undo.available}
              onmousedown={keepFocus}
              aria-keyshortcuts={keys.undo.key}
              aria-label={undoLabel}
              title={undoLabel}
              onclick={() => undo.run()}
            >
              <Key label={keys.undo.key} aria-hidden="true" /> undo
            </button>
          </div>
        {/if}
        <div class="messages">
          <p class="error" role="alert">{shops.error || session.error || ""}</p>
          <p role="status">{session.message || shops.message}</p>
        </div>
      </footer>
    </section>
  </div>
</div>

<style>
  /* The bare buttons here are rows and key legends; the rest take the shared button classes. */
  button.text {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 0;
    background: none;
    padding: 4px 0;
    color: var(--fg-muted);
    transition: color var(--ease);
  }
  button.text:not(:disabled):hover {
    color: var(--fg);
  }
  button.text:disabled {
    opacity: 0.5;
  }
  .quiet {
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .warning {
    color: var(--fg-accent);
  }
  .error {
    color: var(--fg-error);
  }
  /*
   * A split view like Twelves: the shop, its three lists and the shortlist's total in a sidebar,
   * and beside it where shops and wants come from, the copy under review and its keys.
   */
  .shop {
    display: grid;
    grid-template-columns: 19em minmax(0, 1fr);
    height: 100%;
  }
  .sidebar {
    display: flex;
    flex-direction: column;
  }
  .sidebar h1 {
    padding: 24px 24px 16px;
  }
  .seller {
    display: grid;
    gap: 6px;
    padding: 0 12px 12px;
  }
  .seller .quiet {
    padding-inline: 12px;
  }
  select {
    width: 100%;
  }
  .pane {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
  }

  /* Where the shops and the wants come from. */
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 28px;
    padding: 12px 24px;
    border-bottom: 1px solid var(--rule);
    font-size: var(--text-sm);
  }
  form,
  .refresh {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
  }
  .bar .button {
    padding-block: 3px;
  }
  label {
    color: var(--fg-muted);
  }
  form label {
    margin-right: 4px;
  }
  input {
    width: 12em;
  }

  .views {
    display: flex;
    gap: 2px;
    margin: 0;
    padding: 0 12px 12px;
    border: 0;
    border-bottom: 1px solid var(--rule);
    font-size: var(--text-sm);
  }
  .views label {
    position: relative;
    flex: 1;
    display: flex;
    justify-content: center;
    align-items: baseline;
    gap: 6px;
    padding: 6px 4px;
    border-radius: var(--radius);
    color: var(--fg-muted);
    white-space: nowrap;
    transition:
      background-color var(--ease),
      color var(--ease);
  }
  .views label:hover {
    color: var(--fg);
  }
  .views label:has(:checked) {
    background: var(--segment);
    box-shadow: var(--relief);
    color: var(--fg);
  }
  .views label:has(:focus-visible) {
    outline: 2px solid var(--accent-mark);
    outline-offset: 1px;
  }
  .views label:has(:disabled) {
    opacity: 0.6;
  }
  .views input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
  }
  .count {
    color: var(--fg-faint);
    font-size: var(--text-xs);
  }
  aside {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 8px 0;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .copies {
    mask-image: linear-gradient(black, transparent);
  }
  .copies div {
    display: grid;
    gap: 2px;
    padding: 10px 24px;
  }
  /* A shop can hold thousands of copies: only the rows in view are laid out and painted. */
  aside li {
    content-visibility: auto;
    contain-intrinsic-size: auto 62px;
  }
  aside li button {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 2px 12px;
    width: 100%;
    padding: 10px 24px;
    border: 0;
    background: transparent;
    text-align: left;
    font-size: var(--text-sm);
    transition: background-color var(--ease);
  }
  aside li button:not(:disabled):hover {
    background: color-mix(in srgb, var(--bg) 50%, transparent);
  }
  aside li button[aria-current] {
    background: var(--selected);
    box-shadow: inset 3px 0 0 var(--accent-mark);
  }
  .artist,
  .name {
    font-weight: 600;
  }
  .artist,
  aside .title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .price {
    text-align: right;
  }
  .title,
  .catno {
    color: var(--fg-muted);
  }
  .catno {
    text-align: right;
    font-size: var(--text-xs);
    align-self: center;
  }
  li .warning {
    grid-column: 1 / -1;
    font-size: var(--text-xs);
  }
  .subtotal {
    display: grid;
    gap: 2px;
    padding: 14px 24px 16px;
    border-top: 1px solid var(--rule);
    font-size: var(--text-sm);
  }
  .amount {
    font-size: var(--text-xl);
    font-weight: 600;
    margin-block: 2px 4px;
  }

  .review {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .desk {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    padding: 32px 40px 16px;
  }
  /* Centred in the pane: there is nothing else in it to line up with. */
  .state {
    display: grid;
    justify-items: center;
    gap: 14px;
    max-width: 60ch;
    margin: auto;
    text-align: center;
  }
  .saved {
    display: grid;
    gap: 2px;
    width: 100%;
    margin-block: 8px;
    border-block: 1px solid var(--rule);
  }
  .saved li + li {
    border-top: 1px solid var(--rule-soft);
  }
  .saved button {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 16px;
    width: 100%;
    padding: 10px 12px;
    border: 0;
    background: none;
    text-align: left;
    transition: background-color var(--ease);
  }
  .saved button:not(:disabled):hover {
    background: var(--surface);
  }
  .saved button:not(:disabled):active {
    background: var(--control-active);
  }
  .state h2 {
    font-size: var(--text-xl);
    line-height: 1.3;
  }
  .listening {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(300px, 1fr);
    gap: 48px;
  }
  .listening[hidden] {
    display: none;
  }
  .record,
  .facts {
    display: grid;
    align-content: start;
    gap: var(--space-heading);
    min-width: 0;
  }
  /* The record reads as it does in Triage: the same sizes for its stamp, artist and title. */
  .identity {
    display: grid;
    gap: 10px;
    min-width: 0;
  }
  .label-line {
    display: flex;
    align-items: center;
    gap: 18px;
    margin-bottom: 6px;
    min-width: 0;
  }
  .label {
    color: var(--fg-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .identity h2 {
    font-family: var(--display);
    font-size: clamp(26px, 2.6vw, var(--text-3xl));
    font-weight: 400;
    line-height: 1.15;
    letter-spacing: 0.01em;
    overflow-wrap: anywhere;
  }
  .identity .title {
    color: var(--fg);
    font-size: clamp(18px, 1.6vw, var(--text-xl));
    font-weight: 500;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .copy {
    display: grid;
    gap: 8px;
    padding-left: 14px;
    box-shadow: inset 3px 0 0 var(--accent-mark);
  }
  .eyebrow {
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .offer {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 20px;
  }
  .offer strong {
    font-size: var(--text-xl);
    font-weight: 600;
  }
  .offer a {
    font-size: var(--text-sm);
    color: var(--fg-muted);
  }
  .comment {
    color: var(--fg-muted);
    font-size: var(--text-sm);
    white-space: pre-wrap;
    max-width: 70ch;
  }
  .copy .warning {
    font-size: var(--text-sm);
  }
  .tracks:not([hidden]) {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
  .track-tools {
    display: flex;
    gap: 20px;
    font-size: var(--text-sm);
  }
  .side {
    min-width: 0;
  }

  footer {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px 24px;
    padding: 14px 40px 16px;
    border-top: 1px solid var(--rule);
    background: var(--surface);
  }
  .actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }
  .decision {
    padding: 7px 14px 7px 8px;
    font-weight: 600;
  }
  .accent span {
    color: var(--fg-accent);
  }
  .actions .text {
    margin-left: 14px;
    font-size: var(--text-sm);
  }
  .messages {
    font-size: var(--text-sm);
    text-align: right;
    color: var(--fg-muted);
  }

  footer.idle {
    border-top: 0;
    background: none;
  }

  @media (max-width: 1180px) {
    .listening {
      grid-template-columns: minmax(0, 1fr);
      gap: 28px;
    }
  }
  /* A browser window this narrow puts the sidebar above the copy under review. */
  @media (max-width: 800px) {
    .shop {
      grid-template-columns: minmax(0, 1fr);
      height: auto;
      min-height: 100%;
    }
    .sidebar {
      border-right: 0;
      border-bottom: 1px solid var(--rule);
    }
    aside {
      max-height: 240px;
    }
    .desk {
      padding: 20px;
    }
    footer {
      padding: 12px 20px;
    }
  }
</style>
