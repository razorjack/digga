import type {
  AddAlternativesBatch,
  AlternativeAdditions,
} from "../../shared/alternative-pressings.ts";
import { expectedVerdict, type MarkedTrack, type TwelvesItem } from "../../shared/api.ts";
import type { Verdict } from "../../shared/types.ts";
import { api as appApi, type Api, isConflict } from "../api.ts";
import { keys } from "../commands.ts";
import { Generation, SerialQueue } from "../async.ts";
import { isTriageStatus, type TriageStatus } from "../keymap.ts";
import { waitForJob } from "../jobs.ts";
import { formatCount, formatCounted } from "../../shared/display.ts";
import { isWantlistVerdict } from "../../shared/wantlist.ts";
import { errorMessage, stats, settings } from "../stores.svelte.ts";
import { TimedMessage } from "../timed-message.svelte.ts";
import {
  type ShelfId,
  type SortId,
  missingFromWantlist,
  notOnList,
  notOnWantlist,
  releaseIdOf,
  nameOf,
  rejudgedSentence,
  countShelves,
  pageAround,
  trackKey,
  turnedPageStart,
  unchangedSentence,
  visibleItems,
  visibleTracks,
} from "./model.ts";
import { ShelfCache, type ShelfData } from "./shelf-cache.ts";
import { ShelfWantlist, type WantlistChange } from "./wantlist.ts";

type UndoEntry =
  | { kind: "alternatives"; operationIds: string[] }
  | {
      kind: "verdict";
      title: string;
      previous: Verdict;
      /** What the change saved; undo expects the record to still have it. */
      saved: Verdict;
      wantlist: WantlistChange;
    }
  | { kind: "note"; title: string; key: string; releaseId: number; previous: string | null };

export class TwelvesShelf {
  items = $state.raw<TwelvesItem[]>([]);
  /** Every marked track; the Tracks shelf shows the grail and keep marks. */
  tracks = $state.raw<MarkedTrack[]>([]);
  /** Nothing to show yet. */
  loading = $state(true);
  /** Reading what changed since the shelves were last shown. */
  refreshing = $state(false);
  error = $state<string | null>(null);
  shelf = $state<ShelfId>("all");
  sort = $state<SortId>("newest");
  query = $state("");
  selectedKey = $state<string | null>(null);
  selectedTrackKey = $state<string | null>(null);
  undoStack = $state.raw<UndoEntry[]>([]);
  /** Digga is reading the Discogs Maybe list. */
  checking = $state(false);
  /** Records are being added to the Discogs wantlist. */
  pushing = $state(false);
  /** Work acknowledged immediately, and held until it finishes. */
  #localActivity = $state<string | null>(null);
  #syncActivity = $state<string | null>(null);
  activity = $derived(this.#localActivity ?? this.#syncActivity);
  pendingChanges = $state(0);

  /** How many maybes are not on the Discogs Maybe list. */
  pending = $derived(this.items.filter(notOnList).length);
  counts = $derived(countShelves(this.items, this.tracks));
  visible = $derived(
    visibleItems(this.items, { shelf: this.shelf, sort: this.sort, query: this.query }),
  );
  /** Wants and grails matching the shelf and search that are not on the Discogs wantlist. */
  wantsPending = $derived(missingFromWantlist(this.visible, this.shelf));
  selectedIndex = $derived(this.visible.findIndex((item) => item.key === this.selectedKey));
  selected = $derived(this.selectedIndex === -1 ? null : this.visible[this.selectedIndex]!);
  /** The page of the shelf that holds the selected record. */
  page = $derived(pageAround(this.visible, this.selectedIndex));
  visibleTracks = $derived(visibleTracks(this.tracks, { sort: this.sort, query: this.query }));
  selectedTrackIndex = $derived(
    this.visibleTracks.findIndex((track) => trackKey(track) === this.selectedTrackKey),
  );
  selectedTrack = $derived(
    this.selectedTrackIndex === -1 ? null : this.visibleTracks[this.selectedTrackIndex]!,
  );
  trackPage = $derived(pageAround(this.visibleTracks, this.selectedTrackIndex));

  #client: Api;
  #cache: ShelfCache;
  #wantlist: ShelfWantlist;
  /** Aborted by destroy(); also stops a list check waiting for its import. */
  #closed = new AbortController();
  #loads = new Generation();
  /** Local saves establish undo order. Discogs follows independently, in the same order. */
  #changes = new SerialQueue();
  #syncs = new SerialQueue();
  #syncing = new Map<string, Promise<void>>();
  #revision = 0;
  /** The first row was selected by the page, not brought back from a replay. */
  #staysOnTop = true;
  #flash = new TimedMessage(5000);

  constructor(api: Api = appApi, cache = new ShelfCache(api)) {
    this.#client = api;
    this.#cache = cache;
    this.#wantlist = new ShelfWantlist(api);
    if (cache.latest) this.#show(cache.latest);
  }

  destroy(): void {
    // The next visit opens on the changes made in this one.
    if (!this.loading && !this.error)
      this.#cache.latest = { items: this.items, tracks: this.tracks };
    this.#closed.abort();
    this.#loads.end();
    this.#flash.destroy();
    this.#localActivity = null;
    this.#syncActivity = null;
  }

  /** A short message about what just happened, which clears itself. */
  get flash(): string | null {
    return this.#flash.text;
  }

  get progress(): string | null {
    if (this.activity === null || this.pendingChanges < 2) return this.activity;
    return `${this.activity} ${formatCounted(this.pendingChanges - 1, "change")} queued.`;
  }

  /**
   * Reads the shelves behind what they last showed, or behind a read ahead about to answer.
   * Resolves once there is something to show. Changes wait for the read, so they start from the
   * records as they are now. `restored` keeps a selection brought back from a replay on its record.
   */
  async open(restored: boolean): Promise<void> {
    this.refreshing = true;
    this.#staysOnTop = !restored;
    const fresh = this.#changes.run(async () => {
      await this.load();
      this.refreshing = false;
    });
    if (!this.loading) return;
    const ahead = this.#cache.ahead?.then(
      (data) => this.#showAhead(data),
      () => fresh,
    );
    await Promise.race([ahead ?? fresh, fresh]);
  }

  #showAhead(data: ShelfData): void {
    if (this.loading && !this.#loads.ended) this.#show(data);
  }

  #show(data: ShelfData): void {
    const { selectedIndex, selectedTrackIndex } = this;
    this.items = data.items;
    this.tracks = data.tracks;
    this.loading = false;
    if (this.refreshing) this.#keepPlace(selectedIndex, selectedTrackIndex);
  }

  /**
   * After the refresh, the first row stays selected as the first row, whatever it is now, and a
   * record that left the shelf gives the selection to the one in its place.
   */
  #keepPlace(index: number, trackIndex: number): void {
    const moves = (from: number, to: number) =>
      (from === 0 && this.#staysOnTop) || (from >= 0 && to < 0);
    if (moves(index, this.selectedIndex))
      this.selectedKey = this.visible[Math.min(index, this.visible.length - 1)]?.key ?? null;
    if (moves(trackIndex, this.selectedTrackIndex)) {
      const track = this.visibleTracks[Math.min(trackIndex, this.visibleTracks.length - 1)];
      this.selectedTrackKey = track ? trackKey(track) : null;
    }
  }

  async load(): Promise<void> {
    const isCurrent = this.#loads.next();
    const revision = this.#revision;
    try {
      const data = await this.#cache.read();
      if (!isCurrent()) return;
      // A local edit may have landed while the worker was reading the shelf.
      if (revision !== this.#revision) return await this.load();
      this.#show(data);
      this.error = null;
    } catch (error) {
      if (isCurrent()) this.error = errorMessage(error);
    } finally {
      if (isCurrent()) this.loading = false;
    }
  }

  /** A verdict or wantlist change affects one record and the tracks of all its pressings. */
  async #refreshRecord(key: string): Promise<void> {
    const revision = this.#revision;
    try {
      const response = await this.#client.getTwelves({ key });
      if (this.#closed.signal.aborted) return;
      if (revision !== this.#revision) return await this.load();
      const saved = response.items.find((item) => item.key === key);
      this.#revision += 1;
      const others = this.items.filter((item) => item.key !== key);
      this.items = saved ? [saved, ...others] : others;
      this.error = null;
      const wantlistReleaseIds = saved?.membership.wantlistReleaseIds ?? [];
      this.tracks = this.tracks.map((track) =>
        track.release?.triageKey === key ? { ...track, wantlistReleaseIds } : track,
      );
    } catch (error) {
      if (!this.#closed.signal.aborted) this.error = errorMessage(error);
    }
  }

  /** Settles once every change queued so far has. */
  async settled(): Promise<void> {
    await this.#changes.idle();
    await this.#syncs.idle();
  }

  showFlash(message: string): void {
    if (!this.#closed.signal.aborted) this.#flash.show(message);
  }

  /** Queues a change after the earlier ones; an error it throws shows as the flash. */
  #queueChange(message: string, change: () => Promise<void>): Promise<void> {
    if (this.#closed.signal.aborted) return Promise.resolve();
    this.pendingChanges += 1;
    this.#flash.clear();
    if (!this.activity) this.#localActivity = message;
    return this.#changes.run(async () => {
      this.#localActivity = message;
      try {
        await change();
      } catch (error) {
        this.showFlash(errorMessage(error));
      } finally {
        this.pendingChanges -= 1;
        this.#localActivity = null;
      }
    });
  }

  /** Later verdicts for these records need the memberships returned by this sync. */
  #queueWantlist(keys: string[], message: string, change: () => Promise<void>): void {
    this.pendingChanges += 1;
    const sync = this.#syncs.run(async () => {
      this.#syncActivity = message;
      try {
        await change();
      } catch (error) {
        this.showFlash(errorMessage(error));
      } finally {
        for (const key of keys) {
          if (this.#syncing.get(key) === sync) this.#syncing.delete(key);
        }
        this.pendingChanges -= 1;
        this.#syncActivity = null;
      }
    });
    for (const key of keys) this.#syncing.set(key, sync);
  }

  /** Queues a change to a record, which reads the record as it is when the change runs. */
  #queueRecordChange(
    key: string,
    message: string,
    change: (item: TwelvesItem) => Promise<void>,
    options: { needsMembership?: boolean } = {},
  ): void {
    void this.#queueChange(message, async () => {
      if (options.needsMembership) await this.#syncing.get(key);
      const item = this.items.find((candidate) => candidate.key === key);
      if (item) await change(item);
    });
  }

  /** Re-judges a record decided in Digga, keeping the Discogs wantlist in step. */
  async #writeVerdict(item: TwelvesItem, previous: Verdict, status: TriageStatus): Promise<void> {
    // If the record leaves this shelf, the selection moves to its neighbour, not to the top.
    const index = this.visible.findIndex((visible) => visible.key === item.key);
    const neighbour = (this.visible[index + 1] ?? this.visible[index - 1])?.key ?? null;
    let saved: Verdict;
    try {
      saved = await this.#client.postVerdict({
        key: previous.key,
        status,
        source: "triage",
        releaseId: previous.releaseId,
        expected: expectedVerdict(previous),
      });
      this.#replaceVerdict(item.key, saved);
      if (!this.visible.some((visible) => visible.key === this.selectedKey))
        this.selectedKey = neighbour;
    } catch (error) {
      if (isConflict(error)) await this.load();
      this.showFlash(`Not saved: ${errorMessage(error)}`);
      return;
    }
    const entry: UndoEntry = {
      kind: "verdict",
      title: nameOf(item),
      previous,
      saved,
      wantlist: null,
    };
    this.undoStack = [...this.undoStack, entry];
    stats.refreshSoon();
    this.#queueWantlist([item.key], "Verdict saved. Updating your Discogs wantlist…", async () => {
      const wantlist = await this.#wantlist.syncVerdict(item, status);
      entry.wantlist = wantlist.entry;
      await this.#refreshRecord(item.key);
      this.showFlash(
        `${rejudgedSentence(nameOf(item), status)}${wantlist.note} ${keys.undo.key} undoes it.`,
      );
      if (this.selectedKey === item.key && this.selectedIndex === -1) this.selectedKey = neighbour;
    });
  }

  #replaceVerdict(key: string, verdict: Verdict): void {
    this.#revision += 1;
    this.items = this.items.map((item) =>
      item.key === key ? { ...item, verdict, since: verdict.decidedAt } : item,
    );
    this.tracks = this.tracks.map((track) =>
      track.release?.triageKey === key ? { ...track, verdict } : track,
    );
  }

  /** Saves the note on the record's shown release; an empty note removes it. */
  saveNote(selectedItem: TwelvesItem, note: string | null): void {
    this.#queueRecordChange(selectedItem.key, "Saving note…", async (item) => {
      const releaseId = item.release?.id ?? null;
      if (releaseId === null) {
        this.showFlash("Load this record into your library before adding a note.");
        return;
      }
      try {
        await this.#writeNote(releaseId, note);
      } catch (error) {
        this.showFlash(`Not saved: ${errorMessage(error)}`);
        return;
      }
      this.undoStack = [
        ...this.undoStack,
        { kind: "note", title: nameOf(item), key: item.key, releaseId, previous: item.note },
      ];
      this.showFlash(`${note ? "Note saved." : "Note removed."} ${keys.undo.key} undoes it.`);
    });
  }

  async #writeNote(releaseId: number, note: string | null): Promise<void> {
    const { notes } = await this.#client.putReleaseNote(releaseId, note);
    this.#revision += 1;
    this.items = this.items.map((item) =>
      item.release?.id === releaseId ? { ...item, note: notes } : item,
    );
  }

  /** Z: undoes the last change once the changes before it have run. */
  undo(): Promise<void> {
    return this.#queueChange("Undoing…", () => this.#undoLast());
  }

  async #undoLast(): Promise<void> {
    if (this.undoStack.at(-1)?.kind !== "note") await this.#syncs.idle();
    const entry = this.undoStack.at(-1);
    if (!entry) {
      this.showFlash("Nothing to undo.");
      return;
    }
    if (entry.kind === "alternatives") {
      await this.#undoAlternatives(entry);
      return;
    }
    try {
      if (entry.kind === "note") await this.#writeNote(entry.releaseId, entry.previous);
      else
        await this.#client.postVerdict({
          ...entry.previous,
          expected: expectedVerdict(entry.saved),
        });
    } catch (error) {
      // A verdict changed elsewhere since leaves nothing this page can undo.
      if (isConflict(error)) {
        this.undoStack = this.undoStack.slice(0, -1);
        await this.load();
      }
      this.showFlash(`Undo failed: ${errorMessage(error)}`);
      return;
    }
    this.undoStack = this.undoStack.slice(0, -1);
    if (entry.kind === "note") {
      this.selectedKey = entry.key;
      this.showFlash("Undone.");
      return;
    }
    this.#localActivity = "Restoring your Discogs wantlist…";
    this.#replaceVerdict(entry.previous.key, entry.previous);
    const error = await this.#wantlist.undo(entry.wantlist);
    await this.#refreshRecord(entry.previous.key);
    this.selectedKey = entry.previous.key;
    this.showFlash(
      error ? `Undone in Digga, but your Discogs wantlist did not change: ${error}` : "Undone.",
    );
    void stats.refresh();
  }

  async addAlternatives(batch: AddAlternativesBatch): Promise<AlternativeAdditions[]> {
    const inputs = batch.additions;
    let results: AlternativeAdditions[] = [];
    await this.#queueChange("Adding alternative pressings…", async () => {
      const operationIds = inputs.map((input) => input.operationId);
      const remembered = this.undoStack.some(
        (entry) =>
          entry.kind === "alternatives" &&
          entry.operationIds.some((id) => operationIds.includes(id)),
      );
      if (!remembered) this.undoStack = [...this.undoStack, { kind: "alternatives", operationIds }];
      try {
        results = await this.#client.addAlternativeWants(batch);
      } catch (error) {
        results = inputs.map((input) => ({
          operationId: input.operationId,
          added: [],
          existing: [],
          undone: false,
          errors: [{ releaseId: input.releaseId, error: errorMessage(error) }],
        }));
      }
      await this.load();
      this.showFlash(`Alternative pressings checked. ${keys.undo.key} undoes the additions.`);
      void stats.refresh();
    });
    return results;
  }

  async #undoAlternatives(entry: Extract<UndoEntry, { kind: "alternatives" }>): Promise<void> {
    const remaining: string[] = [];
    const errors: string[] = [];
    for (const operationId of entry.operationIds) {
      try {
        const result = await this.#client.undoAlternativeWants(operationId);
        if (!result.undone) remaining.push(operationId);
        errors.push(...result.errors.map((failure) => `${failure.releaseId}: ${failure.error}`));
      } catch (error) {
        remaining.push(operationId);
        errors.push(errorMessage(error));
      }
    }
    this.undoStack = this.undoStack.slice(0, -1);
    if (remaining.length > 0)
      this.undoStack = [...this.undoStack, { kind: "alternatives", operationIds: remaining }];
    await this.load();
    this.showFlash(
      errors.length > 0
        ? `Could not undo every addition: ${errors.join("; ")}. Press ${keys.undo.key} to try again.`
        : "Additions undone. Your existing wants were kept.",
    );
    void stats.refresh();
  }

  /** Adds every want and grail shown that is missing from the Discogs wantlist. */
  addPendingToWantlist(): void {
    if (this.pushing) return;
    const pending = this.wantsPending;
    if (pending.length === 0) return;
    this.pushing = true;
    const message = "Adding to your Discogs wantlist…";
    void this.#queueChange(message, async () => {
      this.#queueWantlist(
        pending.map((item) => item.key),
        message,
        () => this.#pushPending(pending),
      );
    });
  }

  async #pushPending(pending: TwelvesItem[]): Promise<void> {
    try {
      // Earlier queued changes may have added or removed some of these wants.
      const byKey = new Map(this.items.map((item) => [item.key, item]));
      const current: TwelvesItem[] = [];
      for (const wanted of pending) {
        const item = byKey.get(wanted.key);
        if (item && notOnWantlist(item)) current.push(item);
      }
      await this.#addToWantlist(current);
    } finally {
      this.pushing = false;
    }
  }

  async #addToWantlist(list: TwelvesItem[]): Promise<void> {
    if (list.length === 0) return;
    let added = 0;
    let error: string | null = null;
    for (const item of list) {
      const releaseId = releaseIdOf(item);
      if (releaseId === null) continue;
      this.#syncActivity = `Adding to your Discogs wantlist: ${added + 1} of ${list.length}…`;
      error = await this.#wantlist.add(releaseId);
      if (error) break;
      if (item.verdict)
        this.#rememberRetry(
          item.verdict,
          { change: "added", releaseIds: [releaseId] },
          nameOf(item),
        );
      added += 1;
    }
    if (list.length === 1) await this.#refreshRecord(list[0]!.key);
    else await this.load();
    if (error)
      this.showFlash(
        added > 0
          ? `${formatCount(added)} added, then Discogs refused: ${error}`
          : `Not added to your Discogs wantlist: ${error}`,
      );
    else
      this.showFlash(
        list.length === 1
          ? `${nameOf(list[0]!)}: added to your Discogs wantlist.`
          : `${formatCount(added)} added to your Discogs wantlist.`,
      );
  }

  rejudge(selectedItem: TwelvesItem, status: TriageStatus): void {
    this.#queueRecordChange(
      selectedItem.key,
      "Saving verdict…",
      async (item) => {
        const { verdict } = item;
        if (verdict === null || !isTriageStatus(verdict.status)) {
          this.showFlash(
            "This record comes from your Discogs wantlist or collection. Change it on Discogs, or judge it when Triage plays it.",
          );
          return;
        }
        if (verdict.status === status) {
          if (notOnWantlist(item))
            this.#queueWantlist([item.key], "Adding to your Discogs wantlist…", () =>
              this.#addToWantlist([item]),
            );
          else if (!isWantlistVerdict(status) && item.membership.onWantlist)
            await this.#retryWantlistRemoval(item, verdict);
          else this.showFlash(unchangedSentence(item, status));
          return;
        }
        await this.#writeVerdict(item, verdict, status);
      },
      { needsMembership: true },
    );
  }

  async #retryWantlistRemoval(item: TwelvesItem, verdict: Verdict): Promise<void> {
    const releaseId = releaseIdOf(item);
    if (releaseId === null) return;
    this.#localActivity = "Updating your Discogs wantlist…";
    const removal = await this.#wantlist.removePressings(item, releaseId);
    if (removal.entry) this.#rememberRetry(verdict, removal.entry, nameOf(item));
    await this.#refreshRecord(item.key);
    this.showFlash(`${nameOf(item)}.${removal.note} ${keys.undo.key} undoes it.`);
    void stats.refresh();
  }

  #rememberRetry(verdict: Verdict, retry: NonNullable<WantlistChange>, title: string): void {
    const previous = this.undoStack.findLast(
      (entry) =>
        entry.kind === "verdict" &&
        entry.saved.key === verdict.key &&
        entry.saved.status === verdict.status &&
        entry.saved.decidedAt === verdict.decidedAt,
    );
    if (previous?.kind === "verdict") {
      const releaseIds = [
        ...new Set([...(previous.wantlist?.releaseIds ?? []), ...retry.releaseIds]),
      ];
      this.undoStack = this.undoStack.map((entry) =>
        entry === previous
          ? { ...previous, wantlist: { releaseIds, change: retry.change } }
          : entry,
      );
      return;
    }
    if (retry.change === "added") return;
    this.undoStack = [
      ...this.undoStack,
      { kind: "verdict", title, previous: verdict, saved: verdict, wantlist: retry },
    ];
  }

  /** Attaches a YouTube link to the record's release; a record without audio goes back to the queue. */
  attachVideo(selectedItem: TwelvesItem, url: string): void {
    this.#queueRecordChange(selectedItem.key, "Attaching YouTube link…", async (item) => {
      const releaseId = releaseIdOf(item);
      if (releaseId === null) {
        this.showFlash("Load this record into your library before attaching a link.");
        return;
      }
      let requeued: boolean;
      try {
        const detail = await this.#client.attachVideo(releaseId, url);
        requeued = item.verdict?.status === "no_audio" && detail.verdict === null;
      } catch (error) {
        this.showFlash(`The link was not attached: ${errorMessage(error)}`);
        return;
      }
      await this.load();
      void stats.refresh();
      this.showFlash(`${nameOf(item)}: link attached${requeued ? ", and back in the queue" : ""}.`);
    });
  }

  /** Saves the note on a marked track, keeping its mark. */
  saveTrackNote(track: MarkedTrack, note: string | null): void {
    void this.#queueChange("Saving track note…", async () => {
      const { releaseId, position, mark, heardKey } = track.mark;
      const tune = {
        heardKey,
        artistDisplay: track.track?.artistDisplay ?? "",
        title: track.track?.title ?? "",
      };
      try {
        const saved = await this.#client.postTrackVerdict({
          releaseId,
          position,
          tune,
          mark,
          notes: note,
        });
        if (!saved) throw new Error("The track mark is missing.");
        this.#revision += 1;
        const key = trackKey(track);
        this.tracks = this.tracks.map((row) =>
          trackKey(row) === key ? { ...row, mark: saved } : row,
        );
      } catch (error) {
        this.showFlash(`Not saved: ${errorMessage(error)}`);
        return;
      }
      this.showFlash(note ? "Note saved." : "Note removed.");
    });
  }

  move(delta: number): void {
    if (this.shelf === "tracks") {
      this.#moveTrack(delta);
      return;
    }
    if (this.visible.length === 0) return;
    const index = Math.min(
      this.visible.length - 1,
      Math.max(0, (this.selectedIndex === -1 ? 0 : this.selectedIndex) + delta),
    );
    this.selectedKey = this.visible[index]!.key;
  }

  /** ← and →: selects the first record of the page before or after. */
  turnPage(turn: -1 | 1): void {
    if (this.shelf === "tracks") {
      const start = turnedPageStart(this.visibleTracks.length, this.selectedTrackIndex, turn);
      if (start !== null) this.selectedTrackKey = trackKey(this.visibleTracks[start]!);
      return;
    }
    const start = turnedPageStart(this.visible.length, this.selectedIndex, turn);
    if (start !== null) this.selectedKey = this.visible[start]!.key;
  }

  #moveTrack(delta: number): void {
    const tracks = this.visibleTracks;
    if (tracks.length === 0) return;
    const from = this.selectedTrackIndex === -1 ? 0 : this.selectedTrackIndex;
    const index = Math.min(tracks.length - 1, Math.max(0, from + delta));
    this.selectedTrackKey = trackKey(tracks[index]!);
  }

  async checkList(): Promise<void> {
    if (this.checking) return;
    if (settings.value?.discogs.maybeListId == null) {
      this.showFlash("Choose your Discogs Maybe list in Settings › Discogs first.");
      return;
    }
    this.checking = true;
    try {
      const started = await this.#client.startImport("list");
      const job = await waitForJob(this.#client, started, this.#closed.signal);
      if (job.status !== "done") throw new Error(job.error ?? `the check ended as ${job.status}`);
      if (job.type !== "import_list" || !job.progress)
        throw new Error("Missing list import progress");
      const progress = job.progress;
      await this.load();
      void stats.refresh();
      this.showFlash(
        `Your Discogs Maybe list has ${formatCounted(progress.processed, "record")}, ${formatCount(progress.added)} of them new to Digga.`,
      );
    } catch (error) {
      this.showFlash(`The list check failed: ${errorMessage(error)}`);
    } finally {
      this.checking = false;
    }
  }
}
