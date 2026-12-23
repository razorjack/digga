import type { MarkedTrack, TwelvesItem } from "../../shared/api.ts";
import { type Api, api as appApi } from "../api.ts";

export interface ShelfData {
  items: TwelvesItem[];
  tracks: MarkedTrack[];
}

/**
 * What the shelves held when they were last read. Twelves opens on it and reads the shelves again
 * behind it, so only the first visit waits, and often not even that: the page reads ahead when the
 * user reaches for Twelves.
 */
export class ShelfCache {
  latest: ShelfData | null = null;
  /** The read ahead still running, which the page can show before its own read answers. */
  ahead: Promise<ShelfData> | null = null;
  #api: Pick<Api, "getTwelves" | "getTrackMarks">;

  constructor(api: Pick<Api, "getTwelves" | "getTrackMarks">) {
    this.#api = api;
  }

  async read(): Promise<ShelfData> {
    const [response, marks] = await Promise.all([
      this.#api.getTwelves(),
      this.#api.getTrackMarks(),
    ]);
    const data = { items: response.items, tracks: marks.items };
    this.latest = data;
    return data;
  }

  readAhead(): void {
    if (this.latest || this.ahead) return;
    const reading = this.read();
    this.ahead = reading;
    const settled = () => (this.ahead = null);
    // The page's own read reports a failure that lasts.
    reading.then(settled, settled);
  }
}

export const shelfCache = new ShelfCache(appApi);
