import { keys } from "../../../src/client/commands.ts";
import { PLAYER_STATUS_COPY } from "../../../src/client/player/status.ts";
import { discogsListingUrl } from "../../../src/shared/discogs-urls.ts";
import type { ShoppingResponse } from "../../../src/shared/shopping.ts";
import type { ReleaseDetail } from "../../../src/shared/api.ts";
import { NOT_IN_ANY_DUMP, SHOPKEEPER, SHOP_PRESSING } from "../fixtures/catalogue.ts";
import { HeaderPage } from "../pages/header.ts";
import { expectAccessible } from "../support/axe.ts";
import type { DiggaApp } from "../support/app.ts";
import { expect, test } from "../support/test.ts";

test.use({ diggaOptions: { template: "small-account", savedToken: "e2e-token-dj" } });

async function shoppingDecision(app: DiggaApp, key: string): Promise<void> {
  const saved = app.page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" && response.url().includes("/api/shopping/"),
  );
  await app.page.keyboard.press(key.toLowerCase());
  const response = await saved;
  expect(response.ok()).toBe(true);
  await response.finished();
  await expect(app.page.getByRole("region", { name: "Shopping review" })).toHaveAttribute(
    "aria-busy",
    "false",
  );
}

test(
  "SHOP-01 discovers shopping from Twelves, reads a seller and reviews a persistent shortlist",
  { tag: ["@SHOP-01", "@P0"] },
  async ({ app }, testInfo) => {
    await app.api.send("POST", `/api/discogs/wantlist/${SHOP_PRESSING.id}`);
    await app.open("#/twelves");
    await app.page.getByRole("link", { name: /Shop my wants/ }).click();
    await expect(app.page.getByRole("heading", { name: "Shop my wants" })).toBeVisible();
    await app.page.keyboard.press("/");
    await expect(app.page.getByLabel("Discogs seller")).toBeFocused();
    await app.page.getByLabel("Discogs seller").fill(SHOPKEEPER.username);
    await app.page.getByRole("button", { name: "Load shop", exact: true }).click();
    const review = app.page.getByRole("region", { name: "Shopping review" });
    const copies = app.page.getByRole("complementary", { name: "Shopping copies" });
    await expect(copies.getByRole("button")).toHaveCount(2);
    const first = review.locator("[data-listing-id]");
    await expect(first).toBeVisible();
    const firstId = Number(await first.getAttribute("data-listing-id"));
    const sellerId = Number(await app.page.getByLabel("Seller", { exact: true }).inputValue());
    for (const next of ["s", "PageDown"]) {
      await app.page.keyboard.press(next);
      await expect(first).not.toHaveAttribute("data-listing-id", String(firstId));
      await app.page.keyboard.press("PageUp");
      await expect(first).toHaveAttribute("data-listing-id", String(firstId));
    }
    const browsed = await app.api.get<ShoppingResponse>(`/api/shopping/${sellerId}`);
    expect(browsed.items.every((item) => item.state === "pending")).toBe(true);
    await review.getByRole("button", { name: /Add to shortlist/ }).click();
    await expect(first).not.toHaveAttribute("data-listing-id", String(firstId));
    await shoppingDecision(app, keys.keepCopy.key);
    await app.page.getByRole("radio", { name: /^Shortlist / }).check();
    await expect(review.getByRole("button", { name: /Keep & next/ })).toBeEnabled();
    await expect(app.page.getByLabel("Shortlist subtotal")).toContainText("4.50");
    await expect(review.getByRole("list", { name: "Tracklist" })).toBeVisible();
    await expectAccessible(app.page, "Shopping shortlist");
    await app.page.screenshot({ path: testInfo.outputPath("shopping.png"), fullPage: true });
    await shoppingDecision(app, keys.keepCopy.key);
    await shoppingDecision(app, keys.rejectCopy.key);
    await expect(app.page.getByLabel("Shortlist subtotal")).toContainText("1 shortlisted");
    await shoppingDecision(app, keys.undo.key);
    await expect(app.page.getByLabel("Shortlist subtotal")).toContainText("2 shortlisted");
    const selectedId = Number(await first.getAttribute("data-listing-id"));
    expect(await app.expectExternalOpen(() => app.page.keyboard.press("o"))).toBe(
      discogsListingUrl(selectedId),
    );
    const saved = await app.api.get<ShoppingResponse>(`/api/shopping/${sellerId}`);
    expect(saved.items.every((item) => item.state === "shortlisted")).toBe(true);
    expect(new Set(saved.items.map((item) => item.release.id))).toEqual(
      new Set([SHOP_PRESSING.id, NOT_IN_ANY_DUMP.id]),
    );
    await app.relaunch();
    await app.open(`#/shop/${sellerId}`);
    await app.page.getByRole("radio", { name: /^Shortlist / }).check();
    await expect(app.page.getByLabel("Shortlist subtotal")).toContainText("2 shortlisted");
    await expect(
      app.page.getByRole("complementary", { name: "Shopping copies" }).getByRole("button"),
    ).toHaveCount(2);
  },
);

test(
  "SHOP-02 failed save keeps the copy and keyboard playback belongs to Shop",
  { tag: ["@SHOP-02", "@P1"] },
  async ({ app }) => {
    await app.given.sellerShop(SHOPKEEPER.username);
    await app.api.send("POST", `/api/discogs/wantlist/${SHOP_PRESSING.id}`);
    await app.open();
    await new HeaderPage(app).goTo("shop");
    const option = app.page.getByRole("option", { name: /shopkeeper/ });
    await expect(option).toBeAttached();
    const sellerId = (await option.getAttribute("value"))!;
    await app.page.getByLabel("Seller", { exact: true }).selectOption(sellerId);
    const review = app.page.getByRole("region", { name: "Shopping review" });
    const copies = app.page.getByRole("complementary", { name: "Shopping copies" });
    await copies.getByRole("button", { name: new RegExp(SHOP_PRESSING.title) }).click();
    const record = review.locator("[data-listing-id]");
    await expect(record).toHaveAttribute("data-release-id", String(SHOP_PRESSING.id));
    await expect(review.getByRole("list", { name: "Tracklist" })).toBeVisible();
    const player = review.getByRole("region", { name: "Player" });
    await expect(player.getByText(PLAYER_STATUS_COPY.playing, { exact: true })).toBeVisible();
    await app.page.keyboard.press("Space");
    await expect(player.getByText(PLAYER_STATUS_COPY.paused, { exact: true })).toBeVisible();
    await app.page.keyboard.press("Space");
    await expect(player.getByText(PLAYER_STATUS_COPY.playing, { exact: true })).toBeVisible();
    const listingId = await record.getAttribute("data-listing-id");
    app.expectProblems({
      aborted: [/^PUT \/api\/shopping\//],
      consoleErrors: [/Failed to load resource/],
    });
    const fault = await app.abortRequests({
      method: "PUT",
      path: `/api/shopping/${sellerId}/${listingId}`,
    });
    await app.page.keyboard.press(keys.keepCopy.key.toLowerCase());
    await expect(app.page.getByRole("alert")).toContainText("Not saved:");
    await expect(record).toHaveAttribute("data-listing-id", listingId!);
    await expect(app.page.getByLabel("Shortlist subtotal")).toContainText("0 shortlisted");
    await fault.lift();
    await shoppingDecision(app, keys.keepCopy.key);
    expect(
      app.apiRequests().filter((request) => request.startsWith("POST /api/verdicts")),
    ).toHaveLength(0);
  },
);

test(
  "SHOP-03 refreshes missing audio and plays it without changing the shortlist",
  { tag: ["@SHOP-03", "@P1"] },
  async ({ app }) => {
    await app.given.sellerShop(SHOPKEEPER.username);
    await app.api.send("POST", `/api/discogs/wantlist/${SHOP_PRESSING.id}`);
    await app.given.listen({
      releaseId: SHOP_PRESSING.id,
      position: "B",
      videoId: SHOP_PRESSING.laterVideos[0]!.id,
      seconds: 5,
    });
    await app.open("#/shop");
    const option = app.page.getByRole("option", { name: /shopkeeper/ });
    await expect(option).toBeAttached();
    const sellerId = (await option.getAttribute("value"))!;
    await app.page.getByLabel("Seller", { exact: true }).selectOption(sellerId);
    await app.page
      .getByRole("complementary", { name: "Shopping copies" })
      .getByRole("button", { name: new RegExp(SHOP_PRESSING.title) })
      .click();
    const review = app.page.getByRole("region", { name: "Shopping review" });
    const track = review
      .getByRole("list", { name: "Tracklist" })
      .getByRole("button", { name: /Fault Line/ });
    await expect(track).toBeDisabled();
    const selected = await review.locator("[data-listing-id]").getAttribute("data-listing-id");
    const refreshed = app.page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith(`/releases/${SHOP_PRESSING.id}/enrich`),
    );
    await app.page.keyboard.press(keys.refreshAudio.key.toLowerCase());
    const response = await refreshed;
    expect(response.ok()).toBe(true);
    await response.finished();
    await expect(review.getByRole("button", { name: /Refresh audio/ })).toHaveAttribute(
      "aria-busy",
      "false",
    );
    await expect(track).toBeEnabled();
    await track.click();
    await expect(track).toHaveAttribute("aria-current", "true");
    await expect.poll(() => app.youtube.audible()).toBe(SHOP_PRESSING.laterVideos[0]!.id);
    await expect(review.locator("[data-listing-id]")).toHaveAttribute("data-listing-id", selected!);
    await expect(app.page.getByLabel("Shortlist subtotal")).toContainText("0 shortlisted");
    const detail = await app.api.get<ReleaseDetail>(`/api/releases/${SHOP_PRESSING.id}`);
    expect(
      detail.videos.some(
        (video) =>
          video.videoId === SHOP_PRESSING.laterVideos[0]!.id && video.matchedPosition === "B",
      ),
    ).toBe(true);
  },
);
