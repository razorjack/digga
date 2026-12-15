import { expect } from "@playwright/test";
import { keys } from "../../src/client/commands.ts";
import { verdictBinding } from "../../src/client/keymap.ts";
import type { ListenLogInput, VerdictInput } from "../../src/shared/api.ts";
import type { VerdictStatus } from "../../src/shared/types.ts";
import { type FixtureRelease, triageKeyOf } from "../../tests/e2e/fixtures/catalogue.ts";
import type { AppApiClient } from "../../tests/e2e/support/app.ts";
import { type AppSession, useColorScheme } from "./app.ts";
import { hoursBefore } from "./catalogue.ts";
import {
  digScope,
  goTo,
  PLAYED_SECONDS,
  PLAYER_TIMEOUT_MS,
  record,
  startPlayback,
  UI_TIMEOUT_MS,
  waitForPlayback,
} from "./driving.ts";
import { captureWindow } from "./readme-picture.ts";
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
 * Triage, Shop, Twelves and Settings on the main library (docs/development/screenshots.md), in that order:
 * Triage's verdict shows in Twelves, and Settings' unsaved edit comes last. Each scene waits for
 * the state it shows, then captures the window.
 */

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

  await digScope(page, "Moving Shadow");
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
    const copy = copies.getByRole("button", { name: fixture.title });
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
