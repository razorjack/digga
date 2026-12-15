import { expect, type Locator } from "@playwright/test";
import { keys } from "../../src/client/commands.ts";
import { verdictBinding } from "../../src/client/keymap.ts";
import type { FixtureRelease } from "../../tests/e2e/fixtures/catalogue.ts";
import type { AppApiClient } from "../../tests/e2e/support/app.ts";
import type { FakeServices } from "../dev/fake-services.ts";
import type { AppSession } from "./app.ts";
import { SELLER_NAME } from "./catalogue.ts";
import {
  digScope,
  goTo,
  PLAYED_SECONDS,
  PLAYER_TIMEOUT_MS,
  record,
  searchScopes,
  startPlayback,
  UI_TIMEOUT_MS,
  waitForPlayback,
} from "./driving.ts";
import {
  BODYSHOCK,
  INDUSTRY,
  MOVIN_TARGET,
  PLANET_DUST,
  ROADBLOCK,
  SYNDROME,
  VOODOO_DOLL,
  ZARDOZ,
} from "./records.ts";
import {
  connectWithUsername,
  continueToSound,
  COUNT_TIMEOUT_MS,
  downloadStrip,
  heading,
  pickSound,
  progressText,
  searchJungle,
  SETTLE_MS,
  startDownload,
  stopAt,
} from "./setup-scenes.ts";
import { GRAIL_NOTE, recordOf, SELLER_FINDS } from "./website-catalogue.ts";
import { around, type Rect } from "./website-picture.ts";

/**
 * The website's scenes (docs/development/screenshots.md). Each shows a state of the app and answers with the
 * part of the window its close-up shows. They run in this order, each from the page the one
 * before it left, and the same way in both color schemes.
 */

/** The years the website's techstep and neurofunk story picks. */
const STORY_SPAN: [number, number] = [1999, 2001];
/** What the label sweep and the hero dig. */
const LABEL = "Moving Shadow";

export type Scene = (session: AppSession) => Promise<Rect>;

export const WEBSITE_DIGGING_SCENES: Record<string, Scene> = {
  triage: showTriage,
  "label-picker": showLabelPicker,
  "seller-triage": showSellerTriage,
  "seller-shop": showSellerShop,
  twelves: showTwelves,
  "twelves-tracks": showTracks,
};

/** The setup's scenes run on an empty library and drive the fake download. */
export const WEBSITE_SETUP_SCENES: Record<
  string,
  (session: AppSession, fakes: FakeServices) => Promise<Rect>
> = {
  "setup-catalogue": showCatalogueStep,
  "setup-discogs": showDiscogsStep,
  "setup-sound": showSoundStep,
  "setup-crate": showCrateStep,
};

/** The grail's note, a tune heard on another record, and the market data on screen. */
export async function prepareDigging(api: AppApiClient): Promise<void> {
  await api.send("PUT", `/api/releases/${PLANET_DUST.id}/note`, { notes: GRAIL_NOTE });
  await api.send("POST", "/api/listen-log", {
    releaseId: INDUSTRY.id,
    position: "G2",
    videoId: INDUSTRY.videos.find((entry) => entry.title.includes(": Industry"))!.id,
    seconds: 40,
  });
  const priced = ["SHADOW 133", "VRS 005", "outb 008", "RH016", "ABPR013", "METH 042"];
  const enriched: FixtureRelease[] = [
    MOVIN_TARGET,
    INDUSTRY,
    BODYSHOCK,
    ZARDOZ,
    ROADBLOCK,
    PLANET_DUST,
    SYNDROME,
    VOODOO_DOLL,
    ...SELLER_FINDS,
    ...[...priced, "PRO 001 UK", "CYLON 002", "ASHADOW 12"].map(recordOf),
  ];
  for (const fixture of enriched) await api.send("POST", `/api/releases/${fixture.id}/enrich`);
}

/** The label sweep: E-Z Rollers' sampler kept as a maybe, then Industry playing from Thunder. */
async function showTriage({ page }: AppSession): Promise<Rect> {
  await goTo(page, "triage");
  const main = page.getByRole("main");
  await expect(record(main)).toBeVisible({ timeout: UI_TIMEOUT_MS });
  await digScope(page, LABEL);
  await expect(record(main, MOVIN_TARGET)).toBeVisible({ timeout: UI_TIMEOUT_MS });

  const saved = page.waitForResponse((response) => response.url().endsWith("/api/verdicts"));
  await page.keyboard.press(verdictBinding("maybe").key.toLowerCase());
  await saved;
  await playRecord(main, INDUSTRY);
  return around([record(main), ...(await firstTracks(main, 4))], {
    top: 24,
    right: 24,
    bottom: 0,
    left: 24,
  });
}

/** Waits for the record to play, with the one after it ready. */
async function playRecord(main: Locator, fixture: FixtureRelease): Promise<void> {
  await expect(record(main, fixture)).toBeVisible({ timeout: UI_TIMEOUT_MS });
  await startPlayback(main);
  await expect(main.getByRole("group", { name: "Up next" })).toContainText("ready to play", {
    timeout: PLAYER_TIMEOUT_MS,
  });
  await waitForPlayback(main, PLAYED_SECONDS);
}

async function firstTracks(main: Locator, count: number): Promise<Locator[]> {
  const rows = main.getByRole("list", { name: "Tracklist" }).getByRole("listitem");
  return Array.from({ length: Math.min(count, await rows.count()) }, (_, index) => rows.nth(index));
}

/** The picker with the label typed and its match chosen. */
async function showLabelPicker({ page }: AppSession): Promise<Rect> {
  const picker = await searchScopes(page, LABEL);
  return around([picker], 28);
}

/** The seller's shop in Triage, with a find on screen that is on no wantlist yet. */
async function showSellerTriage({ page }: AppSession): Promise<Rect> {
  await page.keyboard.press(keys.back.key);
  await expect(page.getByRole("dialog")).toBeHidden();
  await digScope(page, SELLER_NAME);
  const main = page.getByRole("main");
  await playRecord(main, SELLER_FINDS[0]!);
  return around(
    [
      main.getByRole("region", { name: "Player" }),
      main.getByRole("region", { name: `${SELLER_NAME} sells` }),
    ],
    24,
  );
}

/** The seller's copies of what is on the wantlist, with Dylan's on screen and playing. */
async function showSellerShop({ page }: AppSession): Promise<Rect> {
  await goTo(page, "shop");
  const seller = page.getByRole("combobox", { name: "Seller" });
  await seller.selectOption({ index: 1 });
  // The select keeps the focus, and would take the letters the page listens for.
  await seller.blur();
  const copies = page.getByRole("complementary", { name: "Shopping copies" });
  const copy = copies.getByRole("button", { name: VOODOO_DOLL.title });
  await expect(copy).toBeVisible({ timeout: UI_TIMEOUT_MS });
  await copy.click();
  await expect(copy).toHaveAttribute("aria-current", "true");

  const review = page.getByRole("region", { name: "Shopping review" });
  await expect(review.getByRole("heading", { name: VOODOO_DOLL.artists[0] })).toBeVisible();
  await startPlayback(review);
  await waitForPlayback(review, PLAYED_SECONDS);
  await page.mouse.move(0, 0);
  const title = page.getByRole("heading", { level: 1, name: "Shop my wants" });
  return around([title, copies.getByRole("button").first(), copies.getByRole("button").last()], {
    top: 14,
    right: 4,
    bottom: 16,
    left: 12,
  });
}

/** Everything, newest first. */
async function showTwelves({ page }: AppSession): Promise<Rect> {
  await goTo(page, "twelves");
  const row = page.getByRole("row").filter({ hasText: PLANET_DUST.title });
  await expect(row).toBeVisible({ timeout: UI_TIMEOUT_MS });
  await page.mouse.move(0, 0);
  const rows = page.getByRole("table").getByRole("row");
  return leftPart(await around([rows.nth(1), rows.nth(5)], 0), 700);
}

/** The marked tunes, with the grail selected. */
async function showTracks({ page }: AppSession): Promise<Rect> {
  await page.keyboard.press("8");
  const table = page.getByRole("table", { name: "Marked tracks" });
  await expect(table.getByText(GRAIL_NOTE)).toBeVisible({ timeout: UI_TIMEOUT_MS });
  const rows = table.getByRole("row");
  return leftPart(await around([rows.nth(1), rows.nth(5)], 0), 700);
}

/** The left of a part that is too wide to read on a phone. */
function leftPart(rect: Rect, width: number): Rect {
  return { ...rect, width: Math.min(rect.width, width) };
}

/** A1, with the size of Discogs' own file in the listing (website.ts). */
async function showCatalogueStep({ page }: AppSession): Promise<Rect> {
  const main = page.getByRole("main");
  await expect(main.getByRole("button", { name: "Download the catalogue" })).toBeEnabled({
    timeout: UI_TIMEOUT_MS,
  });
  // The run downloads into its temp folder. This is the folder a new user on macOS is shown.
  await main
    .getByRole("code")
    .first()
    .evaluate((folder) => (folder.textContent = "~/Library/Caches/Digga/dumps"));
  return stepDetail(main, 330);
}

/** A2, connected with a username while the download waits. */
async function showDiscogsStep({ page }: AppSession): Promise<Rect> {
  await startDownload(page);
  await connectWithUsername(page);
  await page.mouse.move(0, 0);
  return stepDetail(page.getByRole("main"), 450);
}

/** B1 with the story's style and years. */
async function showSoundStep({ page }: AppSession, fakes: FakeServices): Promise<Rect> {
  await continueToSound(page);
  await pickSound(page, STORY_SPAN);
  // The search replaces the long list of genres, so the picks and the years fit in the window.
  await searchJungle(page);
  await stopAt(page, fakes, "sound");
  await expect(downloadStrip(page)).toContainText(progressText(fakes, "sound"), {
    timeout: UI_TIMEOUT_MS,
  });
  await page.waitForTimeout(SETTLE_MS);
  // Out of the fields, and down to the chart and the estimate, which a smaller window cuts off.
  await page.evaluate("document.activeElement?.blur()");
  const estimate = page.getByRole("main").getByText(/^About/);
  await estimate.scrollIntoViewIfNeeded();
  const years = page.getByRole("main").getByRole("group", { name: "Years" });
  return leftPart(await around([years, estimate]), 660);
}

/** B2 with the crate filling and Start digging already there. */
async function showCrateStep({ page }: AppSession, fakes: FakeServices): Promise<Rect> {
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Fill the crate", exact: true }).click();
  await expect(heading(page, "Fill the crate")).toBeVisible({ timeout: UI_TIMEOUT_MS });
  await stopAt(page, fakes, "crate");
  await expect(page.getByText(fakes.dumps.checkpoint("crate").last.title)).toBeVisible({
    timeout: COUNT_TIMEOUT_MS,
  });
  await expect(main.getByText(progressText(fakes, "crate"))).toBeVisible({
    timeout: COUNT_TIMEOUT_MS,
  });
  await page.waitForTimeout(SETTLE_MS);
  return stepDetail(main, 380);
}

/** A step's heading and what follows it, for `height` points. */
async function stepDetail(main: Locator, height: number): Promise<Rect> {
  const { x, y } = await around([main.getByRole("heading", { level: 1 })], 24);
  return { x, y, width: 640, height };
}

/** Every scene's name, in the order they are captured. */
export const WEBSITE_SCENES = [
  ...Object.keys(WEBSITE_DIGGING_SCENES),
  ...Object.keys(WEBSITE_SETUP_SCENES),
];
