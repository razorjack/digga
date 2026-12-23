import type { ReleaseDetail } from "../../shared/api.ts";
import type { ShoppingItem, ShoppingResponse, ShoppingState } from "../../shared/shopping.ts";
import type { Api } from "../api.ts";
import { Generation, type CurrentCheck } from "../async.ts";
import { errorMessage } from "../stores.svelte.ts";

export type ShoppingView = "pending" | "shortlisted" | "skipped";

interface Undo {
  listingId: number;
  state: ShoppingState;
  view: ShoppingView;
}

/** Shopping writes are serialized; a failed save leaves the selected copy in place. */
export class ShoppingSession {
  shop = $state.raw<ShoppingResponse | null>(null);
  view = $state<ShoppingView>("pending");
  selectedId = $state<number | null>(null);
  visited = $state.raw<Set<number>>(new Set());
  detail = $state.raw<ReleaseDetail | null>(null);
  nextDetail = $state.raw<ReleaseDetail | null>(null);
  #preload: { id: number; read: Promise<ReleaseDetail | null> } | null = null;
  detailError = $state<string | null>(null);
  error = $state<string | null>(null);
  message = $state("");
  busy = $state(false);
  loading = $state(false);
  refreshingAudio = $state(false);
  history = $state.raw<Undo[]>([]);
  items = $derived(this.shop?.items.filter((item) => item.state === this.view) ?? []);
  current = $derived(this.items.find((item) => item.listing.id === this.selectedId) ?? null);
  #api: Api;
  /** The shop open now; open() starts a new one. */
  #shops = new Generation();
  /** The detail read for the selected copy; each selection starts a new one. */
  #details = new Generation();

  constructor(api: Api) {
    this.#api = api;
  }

  async open(sellerId: number): Promise<void> {
    if (this.busy) return;
    const isCurrent = this.#shops.next();
    this.loading = true;
    this.error = null;
    this.message = "";
    this.history = [];
    // A shop read again stays on the page until its new copies are in.
    if (this.shop?.seller.id !== sellerId) {
      this.shop = null;
      this.select(null);
    }
    try {
      const shop = await this.#api.getShopping(sellerId);
      if (!isCurrent()) return;
      this.shop = shop;
      this.switchView("pending");
    } catch (error) {
      if (!isCurrent()) return;
      this.shop = null;
      this.select(null);
      this.error = errorMessage(error);
    } finally {
      if (isCurrent()) this.loading = false;
    }
  }

  switchView(view: ShoppingView): void {
    if (this.busy) return;
    this.view = view;
    this.visited = new Set();
    this.select(this.shop?.items.find((item) => item.state === view)?.listing.id ?? null);
  }

  browse(direction: 1 | -1): void {
    if (this.busy || !this.current) return;
    const index = this.items.indexOf(this.current);
    const next = this.items[index + direction];
    if (next) this.select(next.listing.id);
    else this.message = direction === 1 ? "Last copy in this view." : "First copy in this view.";
  }

  select(listingId: number | null): void {
    if (this.busy) return;
    this.selectedId = listingId;
    this.detailError = null;
    this.refreshingAudio = false;
    const isCurrent = this.#details.next();
    const item = this.shop?.items.find((copy) => copy.listing.id === listingId);
    const id = item?.release.id;
    if (id !== this.detail?.release.id) {
      this.detail = id === this.nextDetail?.release.id ? this.nextDetail : null;
      if (item && !this.detail) void this.#readDetail(item, isCurrent);
    }
    this.#preloadNext(item);
  }

  /** Local reads only. Enrich stubs from Discogs when they become the current copy. */
  #preloadNext(current: ShoppingItem | undefined): void {
    this.nextDetail = null;
    const next =
      current &&
      this.items.find(
        (item) => item.release.id !== current.release.id && !this.visited.has(item.listing.id),
      );
    if (!next) {
      this.#preload = null;
      return;
    }
    const id = next.release.id;
    if (this.#preload?.id !== id) {
      this.#preload = { id, read: this.#api.getRelease(id).catch(() => null) };
    }
    const preload = this.#preload;
    void preload.read.then((detail) => {
      if (this.#preload === preload && detail?.tracks.length) this.nextDetail = detail;
    });
  }

  async decide(state: ShoppingState): Promise<void> {
    const item = this.current;
    if (!item || !this.shop || this.busy) return;
    const undo = { listingId: item.listing.id, state: item.state, view: this.view };
    const saved = await this.#save(item.listing.id, state);
    if (!saved) return;
    this.history = [...this.history, undo];
    this.visited = new Set([...this.visited, item.listing.id]);
    this.select(this.items.find((copy) => !this.visited.has(copy.listing.id))?.listing.id ?? null);
    this.message =
      state === "shortlisted"
        ? "Copy saved to your shortlist."
        : "Copy rejected. Find it in Skipped.";
  }

  async undo(): Promise<void> {
    const undo = this.history.at(-1);
    if (!undo || this.busy) return;
    if (!(await this.#save(undo.listingId, undo.state))) return;
    this.history = this.history.slice(0, -1);
    this.view = undo.view;
    this.visited = new Set([...this.visited].filter((id) => id !== undo.listingId));
    this.select(undo.listingId);
    this.message = "Last choice undone.";
  }

  async #save(listingId: number, state: ShoppingState): Promise<boolean> {
    if (!this.shop) return false;
    const isCurrent = this.#shops.current();
    this.busy = true;
    this.error = null;
    try {
      const { item, shortlisted } = await this.#api.putShoppingDecision(
        this.shop.seller.id,
        listingId,
        state,
      );
      if (!isCurrent()) return false;
      const copies = this.shop.items;
      const items = item
        ? copies.map((copy) => (copy.listing.id === listingId ? item : copy))
        : copies.filter((copy) => copy.listing.id !== listingId);
      this.shop = { seller: { ...this.shop.seller, shortlisted }, items };
      return true;
    } catch (error) {
      if (isCurrent()) this.error = `Not saved: ${errorMessage(error)}`;
      return false;
    } finally {
      if (isCurrent()) this.busy = false;
    }
  }

  async #readDetail(item: ShoppingItem, isCurrent: CurrentCheck): Promise<void> {
    try {
      const id = item.release.id;
      const preload = this.#preload;
      const cached = preload?.id === id ? await preload.read : null;
      if (!isCurrent()) return;
      let detail = cached ?? (await this.#api.getRelease(id));
      if (!isCurrent()) return;
      // Wantlist stubs have no tracks until they are read from Discogs or a dump.
      if (!item.release.enrichedAt && detail.tracks.length === 0)
        detail = await this.#api.enrichRelease(item.release.id);
      if (isCurrent()) this.detail = detail;
    } catch (error) {
      if (isCurrent()) this.detailError = errorMessage(error);
    }
  }

  async refreshAudio(): Promise<void> {
    const item = this.current;
    if (!item || this.refreshingAudio || this.busy || this.#details.ended) return;
    const isCurrent = this.#details.next();
    this.refreshingAudio = true;
    this.error = null;
    this.message = "";
    try {
      const detail = await this.#api.enrichRelease(item.release.id);
      if (!isCurrent()) return;
      this.detail = detail;
      this.detailError = null;
      this.message = "Audio links refreshed from Discogs.";
    } catch (error) {
      if (isCurrent()) this.error = `Could not refresh the audio: ${errorMessage(error)}`;
    } finally {
      if (isCurrent()) this.refreshingAudio = false;
    }
  }

  destroy(): void {
    this.#preload = null;
    this.#shops.end();
    this.#details.end();
  }
}
