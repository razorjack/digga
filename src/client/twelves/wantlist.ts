import type { TwelvesItem } from "../../shared/api.ts";
import type { VerdictStatus } from "../../shared/types.ts";
import { isWantlistVerdict } from "../../shared/wantlist.ts";
import type { Api } from "../api.ts";
import { errorMessage } from "../stores.svelte.ts";
import { releaseIdOf } from "./model.ts";

export type WantlistChange = { releaseIds: number[]; change: "added" | "removed" } | null;

/** What a re-judgement did to the Discogs wantlist, and the sentence that tells the user. */
interface WantlistOutcome {
  entry: WantlistChange;
  note: string;
}

const NO_WANTLIST_CHANGE: WantlistOutcome = { entry: null, note: "" };

export class ShelfWantlist {
  #client: Api;

  constructor(client: Api) {
    this.#client = client;
  }

  /** Returns Discogs' refusal, or null when the release is on the wantlist. */
  async add(releaseId: number): Promise<string | null> {
    try {
      await this.#client.pushToWantlist(releaseId);
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }

  /** Returns Discogs' refusal, or null when the release is off the wantlist. */
  async #removeFromWantlist(releaseId: number): Promise<string | null> {
    try {
      await this.#client.removeFromWantlist(releaseId);
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }

  /** Puts a record re-judged as a want or grail on the wantlist, or takes a former want off. */
  async syncVerdict(item: TwelvesItem, status: VerdictStatus): Promise<WantlistOutcome> {
    const releaseId = releaseIdOf(item);
    const from = item.verdict?.status ?? null;
    if (releaseId === null || status === from) return NO_WANTLIST_CHANGE;
    // A want that becomes a grail, or the reverse, stays on the wantlist.
    if (isWantlistVerdict(status)) {
      if (item.membership.onWantlist) return NO_WANTLIST_CHANGE;
      return this.#addRejudgedWant(releaseId);
    }
    if (from !== null && isWantlistVerdict(from)) return this.removePressings(item, releaseId);
    return NO_WANTLIST_CHANGE;
  }

  async #addRejudgedWant(releaseId: number): Promise<WantlistOutcome> {
    const error = await this.add(releaseId);
    if (error)
      return {
        entry: null,
        note: ` Discogs did not add it: ${error}. Press the same key to try again.`,
      };
    return {
      entry: { releaseIds: [releaseId], change: "added" },
      note: " Added to your Discogs wantlist.",
    };
  }

  async removePressings(item: TwelvesItem, releaseId: number): Promise<WantlistOutcome> {
    // A push from Triage may have landed since the shelf loaded, even without a known membership.
    const known = item.membership.wantlistReleaseIds;
    const releaseIds = known.length > 0 ? known : [releaseId];
    const removed: number[] = [];
    let error: string | null = null;
    for (const id of releaseIds) {
      error = await this.#removeFromWantlist(id);
      if (error) break;
      if (known.includes(id)) removed.push(id);
    }
    const entry: WantlistChange =
      removed.length > 0 ? { releaseIds: removed, change: "removed" } : null;
    if (error)
      return {
        entry,
        note: ` Discogs did not remove it: ${error}. Press the same key to try again.`,
      };
    return { entry, note: entry ? " Removed from your Discogs wantlist." : "" };
  }

  async undo(wantlist: WantlistChange): Promise<string | null> {
    if (!wantlist) return null;
    const errors: string[] = [];
    for (const releaseId of wantlist.releaseIds) {
      const error =
        wantlist.change === "removed"
          ? await this.add(releaseId)
          : await this.#removeFromWantlist(releaseId);
      if (error) errors.push(error);
    }
    return errors.length > 0 ? errors.join("; ") : null;
  }
}
