import { expect, type Locator, type Page } from "@playwright/test";
import { keys } from "../../src/client/commands.ts";
import { PLAYER_STATUS_COPY } from "../../src/client/player/status.ts";
import type { Route } from "../../src/client/routes.ts";
import type { FixtureRelease } from "../../tests/e2e/fixtures/catalogue.ts";
import { page as destinationFor } from "../../tests/e2e/pages/header.ts";

/** How the README's and the website's scenes drive the app: its keys, its picker and its player. */

/**
 * YouTube can take a while to start a video. An embed it streams to stops with error 5 about 45 s
 * after it started loading, so the scenes capture within seconds of playback.
 */
export const PLAYER_TIMEOUT_MS = 45_000;
export const UI_TIMEOUT_MS = 15_000;
/** Seconds of the track the player has played when a scene with a player is captured. */
export const PLAYED_SECONDS = 6;

/** The toolbar's keys for a page; returns once the toolbar marks it as the current one. */
export async function goTo(page: Page, route: Route): Promise<void> {
  const { label, key } = destinationFor(route);
  const link = page.getByRole("banner").getByRole("link", { name: label, exact: true });
  if ((await link.getAttribute("aria-current")) === "page") return;
  await page.keyboard.press(keys.views.key.toLowerCase());
  await page.keyboard.press(key);
  await expect(link).toHaveAttribute("aria-current", "page");
}

/** Opens the picker and searches it for a label, artist or seller, whose matches it then lists. */
export async function searchScopes(page: Page, name: string): Promise<Locator> {
  await page.keyboard.press(keys.scope.key);
  const picker = page.getByRole("dialog", { name: "Dig one label, artist or seller" });
  await picker.getByRole("searchbox").fill(name);
  await expect(picker.getByRole("status")).not.toHaveText("Searching…");
  await expect(picker.getByRole("radio").first()).toBeChecked();
  return picker;
}

/** Narrows Triage to the first match of a label, artist or seller. */
export async function digScope(page: Page, name: string): Promise<void> {
  const picker = await searchScopes(page, name);
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
}

/** The record on screen in Triage; with a fixture, only when it is that one. */
export function record(main: Locator, fixture?: FixtureRelease): Locator {
  if (!fixture) return main.locator("header[data-triage-key]");
  return main.locator(`header[data-release-id="${fixture.id}"]`);
}

function playerStatus(scope: Locator, status: keyof typeof PLAYER_STATUS_COPY): Locator {
  return scope
    .getByRole("region", { name: "Player" })
    .getByText(PLAYER_STATUS_COPY[status], { exact: true });
}

/** Space if the player waits for the user's gesture; returns once it plays. */
export async function startPlayback(scope: Locator): Promise<void> {
  const playing = playerStatus(scope, "playing");
  const waiting = playerStatus(scope, "needs_gesture");
  await expect(playing.or(waiting)).toBeVisible({ timeout: PLAYER_TIMEOUT_MS });
  if (await waiting.isVisible()) await scope.page().keyboard.press(keys.play.key);
  await expect(playing).toBeVisible({ timeout: PLAYER_TIMEOUT_MS });
}

/** Until the player has played this many seconds since it started the track. */
export async function waitForPlayback(scope: Locator, seconds: number): Promise<void> {
  const slider = scope.getByRole("slider", { name: "Position in the track" });
  const start = Number(await slider.inputValue());
  await expect
    .poll(async () => Number(await slider.inputValue()) - start, {
      timeout: PLAYER_TIMEOUT_MS,
    })
    .toBeGreaterThanOrEqual(seconds);
}
