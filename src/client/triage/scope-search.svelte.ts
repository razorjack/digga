import type { ScopeMatch } from "../../shared/api.ts";
import { normalizeText } from "../../shared/normalize.ts";
import type { Api } from "../api.ts";
import { Generation, SerialQueue, type CurrentCheck } from "../async.ts";
import { errorMessage } from "../stores.svelte.ts";

/** The server needs two characters; one would match most of the catalogue. */
export const SCOPE_SEARCH_MIN_LENGTH = 2;

/** Searches labels and artists as the user types. An answer to older text is dropped. */
export class ScopeSearch {
  text = $state("");
  matches = $state.raw<ScopeMatch[]>([]);
  searching = $state(false);
  error = $state<string | null>(null);

  #api: Pick<Api, "searchScopes">;
  #delayMs: number;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #searches = new Generation();
  #requests = new SerialQueue();
  #onMatch: ((match: ScopeMatch) => void) | null = null;

  constructor(api: Pick<Api, "searchScopes">, delayMs = 80) {
    this.#api = api;
    this.#delayMs = delayMs;
  }

  /** True once the text is long enough to search. */
  get active(): boolean {
    return this.text.trim().length >= SCOPE_SEARCH_MIN_LENGTH;
  }

  /** Takes new text and searches for it after a pause in typing. */
  update(text: string): void {
    this.text = text;
    this.#cancel();
    this.error = null;
    if (!this.active) {
      this.matches = [];
      this.searching = false;
      return;
    }
    // What still matches stays listed until the answer, so more letters narrow the list at once.
    const folded = normalizeText(text);
    this.matches = this.matches.filter((match) => normalizeText(match.name).includes(folded));
    this.searching = true;
    this.#timer = setTimeout(() => this.#send(), this.#delayMs);
  }

  /** Enter skips the typing delay or joins the request for this text. */
  submit(onMatch: (match: ScopeMatch) => void): void {
    this.#onMatch = onMatch;
    if (this.#timer) {
      clearTimeout(this.#timer);
      this.#send();
    }
  }

  #send(): void {
    this.#timer = null;
    const isCurrent = this.#searches.current();
    void this.#requests.run(async () => {
      if (isCurrent()) await this.#search(this.text.trim(), isCurrent);
    });
  }

  clear(): void {
    this.update("");
  }

  #cancel(): void {
    this.#onMatch = null;
    this.#searches.invalidate();
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
  }

  async #search(text: string, isCurrent: CurrentCheck): Promise<void> {
    try {
      const response = await this.#api.searchScopes(text);
      if (!isCurrent()) return;
      this.matches = response.items;
    } catch (error) {
      if (!isCurrent()) return;
      this.matches = [];
      this.error = errorMessage(error);
    }
    this.searching = false;
    const first = this.matches[0];
    if (first) this.#onMatch?.(first);
    this.#onMatch = null;
  }
}
