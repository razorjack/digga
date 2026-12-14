import { expect, type Locator, type Page } from "@playwright/test";
import { keys } from "../../src/client/commands.ts";
import { verdictBinding } from "../../src/client/keymap.ts";
import type { Route } from "../../src/client/routes.ts";
import { PLAYER_STATUS_COPY } from "../../src/client/player/status.ts";
import type { ListenLogInput, VerdictInput } from "../../src/shared/api.ts";
import type { VerdictStatus } from "../../src/shared/types.ts";
import { type FixtureRelease, triageKeyOf } from "../../tests/e2e/fixtures/catalogue.ts";
import { page as destinationFor } from "../../tests/e2e/pages/header.ts";
import type { AppApiClient } from "../../tests/e2e/support/app.ts";
import { type AppSession, captureWindow, useColorScheme } from "./app.ts";
import { hoursBefore } from "./catalogue.ts";
import {
  BODYSHOCK,
  INDUSTRY,
  MAELSTROM,
  MOVIN_TARGET,
  OBSESSION,
  PLANET_DUST,
  ROADBLOCK,
  SQUARE_WAVES,
  SYNDROME,
  UNREAL,
  VOODOO_DOLL,
  ZARDOZ,
} from "./records.ts";

/**
 * Triage, Shop, Twelves and Settings on the main library (docs/SCREENSHOTS.md), in that order:
 * Triage's verdict shows in Twelves, and Settings' unsaved edit comes last. Each scene waits for
 * the state it shows, then captures the window.
 */

/**
 * YouTube can take a while to start a video. An embed it streams to stops with error 5 about 45 s
 * after it started loading, so the scenes capture within seconds of playback.
 */
const PLAYER_TIMEOUT_MS = 45_000;
const UI_TIMEOUT_MS = 15_000;
/** Seconds of the track the player has played when Triage is captured. */
const PLAYED_SECONDS = 6;

export type DiggingScene = "triage" | "shop" | "twelves" | "settings";
export const DIGGING_SCENES: DiggingScene[] = ["triage", "shop", "twelves", "settings"];

const SCENES: Record<DiggingScene, (session: AppSession) => Promise<void>> = {
  triage: showTriage,
  shop: showShop,
  twelves: showTwelves,
  settings: showSettings,
};

/** Captures each scene asked for into `file(scene)`, the app started after giveDecisions(). */
export async function captureDigging(
  session: AppSession,
  scenes: DiggingScene[],
  file: (scene: DiggingScene) => string,
): Promise<void> {
  for (const scene of DIGGING_SCENES) {
    if (!scenes.includes(scene)) continue;
    await SCENES[scene](session);
    await captureWindow(session, file(scene));
    console.log(`captured ${scene}`);
  }
}

/**
 * What the account decided this week, written through the app's own API as its pages write it,
 * and the market data Discogs gives for the records on screen.
 */
export async function giveDecisions(
  api: AppApiClient,
  now: number,
  scenes: DiggingScene[],
): Promise<void> {
  const verdicts: [FixtureRelease, VerdictStatus, number][] = [
    [ZARDOZ, "accepted", 1],
    [OBSESSION, "accepted", 2],
    [SQUARE_WAVES, "maybe", 3],
    [PLANET_DUST, "candidate", 26],
    [UNREAL, "maybe", 28],
  ];
  // A partial run needs the same Twelves rows and header counts as the full run.
  if (!scenes.includes("triage")) verdicts.push([MOVIN_TARGET, "maybe", 0]);
  for (const [fixture, status, hours] of verdicts) {
    const input: VerdictInput = {
      key: triageKeyOf(fixture),
      status,
      source: "triage",
      releaseId: fixture.id,
      decidedAt: hoursBefore(now, hours),
    };
    await api.send("POST", "/api/verdicts", input);
  }
  await api.send("PUT", `/api/releases/${PLANET_DUST.id}/note`, {
    notes: "The one from the Grooverider tape, side B. Find a clean copy.",
  });
  const heard: ListenLogInput = {
    releaseId: INDUSTRY.id,
    position: "G2",
    videoId: INDUSTRY.videos.find((entry) => entry.title.includes(": Industry"))!.id,
    seconds: 40,
  };
  await api.send("POST", "/api/listen-log", heard);
  const enriched = [MOVIN_TARGET, INDUSTRY, BODYSHOCK, ZARDOZ, OBSESSION, SQUARE_WAVES, ROADBLOCK];
  for (const fixture of [...enriched, PLANET_DUST, UNREAL, SYNDROME, VOODOO_DOLL])
    await api.send("POST", `/api/releases/${fixture.id}/enrich`);
}

/**
 * The label Moving Shadow: E-Z Rollers' record kept as a maybe, then Industry playing from
 * Thunder, with Bodyshock cued up next. The window counts the keys pressed before as the user's
 * gesture, so Industry starts by itself.
 */
async function showTriage(session: AppSession): Promise<void> {
  const { page } = session;
  await goTo(page, "triage");
  const main = page.getByRole("main");
  await expect(record(main)).toBeVisible({ timeout: UI_TIMEOUT_MS });

  await page.keyboard.press(keys.scope.key);
  const picker = page.getByRole("dialog", { name: "Dig one label, artist or seller" });
  await picker.getByRole("searchbox").fill("Moving Shadow");
  await expect(picker.getByRole("status")).not.toHaveText("Searching…");
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect(record(main, MOVIN_TARGET)).toBeVisible({ timeout: UI_TIMEOUT_MS });

  const saved = page.waitForResponse((response) => response.url().endsWith("/api/verdicts"));
  await page.keyboard.press(verdictBinding("maybe").key.toLowerCase());
  await saved;
  await expect(record(main, INDUSTRY)).toBeVisible({ timeout: UI_TIMEOUT_MS });
  await expect(main.getByRole("group", { name: "Last action" })).toContainText("Movin");
  await startPlayback(main);
  await expect(main.getByRole("region", { name: "Player" })).toContainText(
    INDUSTRY.tracks[0]!.title,
  );
  await expect(main.getByRole("group", { name: "Up next" })).toContainText("ready to play", {
    timeout: PLAYER_TIMEOUT_MS,
  });
  await waitForPlayback(main, PLAYED_SECONDS);
}

/**
 * The seller's shop with three copies on the shortlist and one skipped, the last of them Planet
 * Dust, so Dylan's copy, next in the list, is on screen and playing.
 */
async function showShop(session: AppSession): Promise<void> {
  const { page } = session;
  await goTo(page, "shop");
  const seller = page.getByRole("combobox", { name: "Seller" });
  await seller.selectOption({ index: 1 });
  // The select keeps the focus, and would take the letters the decisions press.
  await seller.blur();
  const copies = page.getByRole("complementary", { name: "Shopping copies" });
  await expect(copies.getByRole("button").first()).toBeVisible({ timeout: UI_TIMEOUT_MS });

  const decisions: [FixtureRelease, { key: string }][] = [
    [MAELSTROM, keys.rejectCopy],
    [SYNDROME, keys.keepCopy],
    [ZARDOZ, keys.keepCopy],
    [PLANET_DUST, keys.keepCopy],
  ];
  for (const [fixture, binding] of decisions) {
    const copy = copies.getByRole("button", { name: new RegExp(escapeRegExp(fixture.title)) });
    await copy.click();
    await expect(copy).toHaveAttribute("aria-current", "true");
    const saved = page.waitForResponse((response) => response.url().includes("/api/shopping/"));
    await page.keyboard.press(binding.key.toLowerCase());
    await saved;
    await expect(copy).toBeHidden();
  }
  const review = page.getByRole("region", { name: "Shopping review" });
  await expect(review.getByRole("heading", { name: VOODOO_DOLL.artists[0] })).toBeVisible();
  await startPlayback(review);
  await expect(review.getByRole("region", { name: "Player" })).toContainText(
    VOODOO_DOLL.tracks[0]!.title,
  );
  await waitForPlayback(review, PLAYED_SECONDS);
}

/** Everything, newest first: this week's verdicts, the grail's note and the imported records. */
async function showTwelves(session: AppSession): Promise<void> {
  const { page } = session;
  await useColorScheme(session, "light");
  await goTo(page, "twelves");
  await expect(page.getByText(PLANET_DUST.title)).toBeVisible({ timeout: UI_TIMEOUT_MS });
  await page.mouse.move(0, 0);
}

/** Settings › Digging with two labels typed into Hidden labels, not saved yet. */
async function showSettings(session: AppSession): Promise<void> {
  const { page } = session;
  await useColorScheme(session, "light");
  await page.keyboard.press(keys.settings.key);
  const hidden = page.getByRole("textbox", { name: "Hidden labels" });
  await hidden.fill("Talkin' Loud\nVirgin");
  // The field updates the draft when it changes, on blur.
  await hidden.blur();
  await expect(page.getByText("Unsaved changes.")).toBeVisible();
  await expect(page.getByText(/^These filters match/)).toBeVisible({ timeout: UI_TIMEOUT_MS });
}

/** The toolbar's keys for a page; returns once the toolbar marks it as the current one. */
async function goTo(page: Page, route: Route): Promise<void> {
  const { label, key } = destinationFor(route);
  const link = page.getByRole("banner").getByRole("link", { name: label, exact: true });
  if ((await link.getAttribute("aria-current")) === "page") return;
  await page.keyboard.press(keys.views.key.toLowerCase());
  await page.keyboard.press(key);
  await expect(link).toHaveAttribute("aria-current", "page");
}

function record(main: Locator, fixture?: FixtureRelease): Locator {
  if (!fixture) return main.locator("header[data-triage-key]");
  return main.locator(`header[data-release-id="${fixture.id}"]`);
}

function playerStatus(scope: Locator, status: keyof typeof PLAYER_STATUS_COPY): Locator {
  return scope
    .getByRole("region", { name: "Player" })
    .getByText(PLAYER_STATUS_COPY[status], { exact: true });
}

/** Space if the player waits for the user's gesture; returns once it plays. */
async function startPlayback(scope: Locator): Promise<void> {
  const playing = playerStatus(scope, "playing");
  const waiting = playerStatus(scope, "needs_gesture");
  await expect(playing.or(waiting)).toBeVisible({ timeout: PLAYER_TIMEOUT_MS });
  if (await waiting.isVisible()) await scope.page().keyboard.press(keys.play.key);
  await expect(playing).toBeVisible({ timeout: PLAYER_TIMEOUT_MS });
}

/** Until the player has played this many seconds since it started the track. */
async function waitForPlayback(scope: Locator, seconds: number): Promise<void> {
  const slider = scope.getByRole("slider", { name: "Position in the track" });
  const start = Number(await slider.inputValue());
  await expect
    .poll(async () => Number(await slider.inputValue()) - start, {
      timeout: PLAYER_TIMEOUT_MS,
    })
    .toBeGreaterThanOrEqual(seconds);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
