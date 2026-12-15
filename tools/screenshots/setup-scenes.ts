import { expect, type Page } from "@playwright/test";
import { keys } from "../../src/client/commands.ts";
import { formatBytes } from "../../src/shared/display.ts";
import type { FakeServices } from "../dev/fake-services.ts";
import { type AppSession, useColorScheme } from "./app.ts";
import { ACCOUNT_NAME, type Checkpoint, leadOf } from "./catalogue.ts";
import { LISTENING_SPAN } from "./libraries.ts";
import { UI_TIMEOUT_MS } from "./driving.ts";
import { captureWindow } from "./readme-picture.ts";

/**
 * The first run on an empty library (docs/development/screenshots.md): the catalogue downloads from the fake
 * data.discogs.com while the account's collection and wantlist are imported and the sound is
 * picked, then the crate fills. The transfer stops at the dump's checkpoints, so each capture
 * shows the same progress. It starts held at the sound's lead (capture.ts).
 */

export type SetupScene = "setup-sound" | "setup-crate";
export const SETUP_SCENES: SetupScene[] = ["setup-sound", "setup-crate"];

/** The crate reads its counts every few seconds; the load commits within a second. */
export const COUNT_TIMEOUT_MS = 30_000;
/** How long the pages' polling takes to show a stopped transfer's last progress. */
export const SETTLE_MS = 3_000;
/** Longer than the server waits between two reports of a download's progress. */
const REPORT_GAP_MS = 1_500;

/**
 * Runs the setup to the crate, capturing each scene asked for into `file(scene)`; the crate
 * needs the sound step before it, so the setup always runs both steps.
 */
export async function captureSetup(
  session: AppSession,
  fakes: FakeServices,
  scenes: SetupScene[],
  file: (scene: SetupScene) => string,
): Promise<void> {
  const { page } = session;
  await useColorScheme(session, "light");
  await startDownload(page);
  await connectWithUsername(page);
  await continueToSound(page);
  await pickSound(page, LISTENING_SPAN);
  await searchJungle(page);
  await stopAt(page, fakes, "sound");
  await expect(downloadStrip(page)).toContainText(progressText(fakes, "sound"), {
    timeout: UI_TIMEOUT_MS,
  });
  await page.waitForTimeout(SETTLE_MS);
  if (scenes.includes("setup-sound")) await capture(session, file, "setup-sound");
  if (!scenes.includes("setup-crate")) return;

  await page.getByRole("main").getByRole("button", { name: "Fill the crate", exact: true }).click();
  await expect(heading(page, "Fill the crate")).toBeVisible({ timeout: UI_TIMEOUT_MS });
  await useColorScheme(session, "dark");
  await stopAt(page, fakes, "crate");
  await expect(page.getByText(fakes.dumps.checkpoint("crate").last.title)).toBeVisible({
    timeout: COUNT_TIMEOUT_MS,
  });
  await expect(page.getByRole("main").getByText(progressText(fakes, "crate"))).toBeVisible({
    timeout: COUNT_TIMEOUT_MS,
  });
  await page.waitForTimeout(SETTLE_MS);
  await capture(session, file, "setup-crate");
}

async function capture(
  session: AppSession,
  file: (scene: SetupScene) => string,
  scene: SetupScene,
): Promise<void> {
  await captureWindow(session, file(scene));
  console.log(`captured ${scene}`);
}

/** Step A1: Enter starts the download, and the setup moves on to Discogs. */
export async function startDownload(page: Page): Promise<void> {
  const download = page.getByRole("main").getByRole("button", { name: "Download the catalogue" });
  await expect(download).toBeEnabled({ timeout: UI_TIMEOUT_MS });
  await page.keyboard.press(keys.setup.key);
  await expect(heading(page, "Connect to Discogs")).toBeVisible({ timeout: UI_TIMEOUT_MS });
}

/** Step A2 with the username alone: imports the public collection and wantlist, and stays there. */
export async function connectWithUsername(page: Page): Promise<void> {
  const main = page.getByRole("main");
  await main.getByText("No token? Use your username", { exact: true }).click();
  await main.getByLabel("Discogs username", { exact: true }).fill(ACCOUNT_NAME);
  await main.getByRole("button", { name: "Use this username", exact: true }).click();
  await expect(main.getByRole("status").filter({ hasText: "Connected as" })).toBeVisible({
    timeout: UI_TIMEOUT_MS,
  });
}

export async function continueToSound(page: Page): Promise<void> {
  await page.keyboard.press(keys.setup.key);
  await expect(heading(page, "Pick your sound")).toBeVisible({ timeout: UI_TIMEOUT_MS });
}

/** Step B1: the imports suggest Drum n Bass, and the years narrow to the listening span. */
export async function pickSound(page: Page, span: [number, number]): Promise<void> {
  const main = page.getByRole("main");
  await expect(main.getByText("Based on your Discogs collection and wantlist")).toBeVisible({
    timeout: UI_TIMEOUT_MS,
  });
  await expect(main.getByRole("button", { name: "Remove Drum n Bass" })).toBeVisible();
  const years = main.getByRole("group", { name: "Years" });
  for (const [end, year] of [
    ["from", span[0]],
    ["to", span[1]],
  ] as const) {
    const field = years.getByRole("spinbutton", { name: end, exact: true });
    await field.fill(String(year));
    await field.press("Tab");
  }
}

/** Types a search for Jungle, which lists the style without picking it. */
export async function searchJungle(page: Page): Promise<void> {
  const main = page.getByRole("main");
  await main.getByRole("searchbox", { name: "Find a style" }).fill("jung");
  await expect(main.getByRole("checkbox", { name: /^Jungle/ })).toBeVisible();
}

/**
 * Lets the transfer go on to the checkpoint and stops it there. The server reports a download's
 * progress at most once a second, so a report could miss the last bytes before the stop. The
 * transfer therefore waits at the checkpoint's lead for longer than that gap, and the bytes after
 * it arrive, and are reported, at once.
 */
export async function stopAt(
  page: Page,
  fakes: FakeServices,
  checkpoint: Checkpoint,
): Promise<void> {
  const lead = leadOf(checkpoint);
  fakes.dumps.release(lead);
  await expect
    .poll(() => fakes.dumps.sentBytes, { timeout: COUNT_TIMEOUT_MS })
    .toBe(fakes.dumps.checkpoint(lead).offset);
  await page.waitForTimeout(REPORT_GAP_MS);
  fakes.dumps.release(checkpoint);
}

export function heading(page: Page, name: string) {
  return page.getByRole("main").getByRole("heading", { level: 1, name });
}

export function downloadStrip(page: Page) {
  return page.getByRole("main").getByRole("complementary", { name: "Download", exact: true });
}

/** "0.5 MB of 1.9 MB", as the page shows a transfer stopped at the checkpoint. */
export function progressText(fakes: FakeServices, checkpoint: Checkpoint): string {
  const { offset } = fakes.dumps.checkpoint(checkpoint);
  return `${formatBytes(offset)} of ${formatBytes(fakes.dumps.listed.bytes)}`;
}
