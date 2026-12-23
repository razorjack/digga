import type { Route } from "./routes.ts";
import { shelfCache } from "./twelves/shelf-cache.ts";

/**
 * Starts reading what a page shows when the user reaches for it: the pointer over its tab, or V,
 * which is followed by the page's number. The page then opens on the answer.
 */
export function readAheadFor(route: Route): void {
  if (route === "twelves") shelfCache.readAhead();
}
