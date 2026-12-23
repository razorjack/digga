import type { Locator } from "@playwright/test";
import { keys as bindings } from "../../../src/client/commands.ts";
import { type Route, ROUTES } from "../../../src/client/routes.ts";
import type { QueueResponse, Stats } from "../../../src/shared/api.ts";
import type { ColorScheme } from "../../../src/shared/config.ts";
import { formatCount } from "../../../src/shared/display.ts";
import { KeysDialog } from "../pages/dialogs.ts";
import { HeaderPage, page } from "../pages/header.ts";
import { SettingsPage } from "../pages/settings.ts";
import { SetupPage } from "../pages/setup.ts";
import { TriagePage, verdictKey } from "../pages/triage.ts";
import type { DiggaApp } from "../support/app.ts";
import { expect, test } from "../support/test.ts";

/** The page's background, the --bg token of styles.css, in each scheme. */
const BACKGROUND = { light: "rgb(238, 233, 220)", dark: "rgb(22, 22, 24)" };

test(
  "SHELL-01 a loaded library opens on Triage with its counts and first record",
  { tag: ["@SHELL-01", "@P0"] },
  async ({ app }) => {
    const stats = await app.api.get<Stats>("/api/stats");
    const queue = await app.api.get<QueueResponse>("/api/queue?limit=1");
    const first = queue.items[0]!;
    const triage = new TriagePage(app);

    await app.open();

    await expect(app.page).toHaveTitle("Triage – Digga");
    const header = app.page.getByRole("banner");
    await expect(header).toContainText(`${formatCount(stats.dug)} dug`);
    await expect(header).toContainText(`${formatCount(stats.remaining)} to go`);
    await expect(triage.record).toHaveAttribute("data-triage-key", first.triageKey);
    await expect(triage.record.getByRole("heading", { level: 1 })).toHaveText(first.artistDisplay);
  },
);

test(
  "SHELL-02/A11Y-04 the view chooser and comma switch pages; the current link, the hash and the title follow",
  { tag: ["@SHELL-02", "@A11Y-04", "@P0"] },
  async ({ app }) => {
    const header = new HeaderPage(app);
    await app.open();
    await expect(shownPage(app, "triage")).toBeVisible();
    await test.step("A11Y-04 initial Triage title", async () => {
      await expect(app.page).toHaveTitle(`${page("triage").label} – Digga`);
    });

    for (const route of ["twelves", "settings", "triage"] as const) {
      await test.step(`SHELL-02/A11Y-04 ${route} navigation and title`, async () => {
        await expect(header.pages).toBeVisible();
        await header.goTo(route);

        await expect(shownPage(app, route)).toBeVisible();
        await expect(header.link(route)).toHaveAttribute("aria-current", "page");
        for (const other of ROUTES.filter((destination) => destination.route !== route))
          await expect(header.link(other.route)).not.toHaveAttribute("aria-current", "page");
        await expect(app.page).toHaveURL(`${app.origin}/#/${route}`);
        await expect(app.page).toHaveTitle(`${page(route).label} – Digga`);
      });
    }
  },
);

test(
  "SHELL-03 page keys are ignored in a text field and with Cmd, Ctrl or Alt, and work from a checkbox",
  { tag: ["@SHELL-03", "@P1"] },
  async ({ app }) => {
    const settings = new SettingsPage(app);
    const twelvesKey = bindings.views.key.toLowerCase();
    await settings.open("discogs");

    await settings.username.click();
    await app.page.keyboard.type(twelvesKey + "2");
    await expect(settings.username).toHaveValue("v2");
    expect(await currentHash(app)).toBe("#/settings/discogs");
    // An unsaved change would make the page key below ask first (decision 174).
    await settings.username.fill("");
    await settings.username.blur();

    for (const modifier of ["Meta", "Control", "Alt"]) {
      await app.page.keyboard.press(`${modifier}+${twelvesKey}`);
      // The key's handler runs before the press returns, and a page key sets the hash in it.
      expect(await currentHash(app), `${modifier}+${twelvesKey}`).toBe("#/settings/discogs");
    }

    // Decision 60: a clicked checkbox used to keep the page keys.
    await settings.showTab("digging");
    const checkbox = settings.root.getByRole("checkbox", {
      name: "Include all undated releases",
    });
    // Twice, so the draft is saved again and the page key leaves without asking.
    await checkbox.click();
    await checkbox.click();
    await expect(checkbox).toBeFocused();
    await new HeaderPage(app).goTo("triage");
  },
);

test(
  "SHELL-04 ? opens the Keys dialog with the page's groups; Esc, the close button and the backdrop close it; page keys stay quiet while it is open",
  { tag: ["@SHELL-04", "@P1"] },
  async ({ app }) => {
    const triage = new TriagePage(app);
    const keys = new KeysDialog(app);
    const header = new HeaderPage(app);
    await app.open();
    const key = await triage.currentKey();

    await triage.startListening();
    await keys.open();
    await expect(keys.groupTitles).toHaveText([
      "Record",
      "Player",
      "Release",
      "Mark the playing track",
      "Pages",
    ]);
    await app.page.keyboard.press(bindings.views.key.toLowerCase());
    await app.page.keyboard.press(verdictKey("rejected"));
    expect(await currentHash(app)).toBe("#/triage");
    await expect(keys.root).toBeVisible();
    await keys.close("escape");
    await expect(app.page.locator("body")).toBeFocused();
    expect(await triage.currentKey()).toBe(key);
    expect(app.apiRequests()).not.toContain("POST /api/verdicts");

    for (const way of ["close button", "backdrop", "help key"] as const) {
      await keys.open();
      await keys.close(way);
      await expect(app.page.locator("body"), `focus after closing by the ${way}`).toBeFocused();
    }

    await header.goTo("twelves");
    await keys.open();
    await expect(keys.groupTitles).toHaveText(["Twelves", "Pages"]);
    await keys.close("escape");
    await header.goTo("settings");
    await app.page.getByRole("banner").getByRole("button", { name: "Keys" }).click();
    await expect(keys.groupTitles).toHaveText(["Settings", "Pages"]);
    await keys.close("escape");
  },
);

test(
  "SHELL-07 with the queue and the stats unreachable, the header and Triage say so, and Enter loads the queue once they answer",
  { tag: ["@SHELL-07", "@P1"] },
  async ({ app }) => {
    const triage = new TriagePage(app);
    const header = new HeaderPage(app);
    app.expectProblems({
      aborted: [/^(POST \/api\/queue|GET \/api\/stats)$/],
      consoleErrors: [/^Failed to load resource: net::ERR_FAILED/],
    });
    const queue = await app.abortRequests(
      { method: "POST", path: "/api/queue" },
      { times: Infinity },
    );
    const stats = await app.abortRequests(
      { method: "GET", path: "/api/stats" },
      { times: Infinity },
    );
    await app.open();

    // Triage asks for its queue only once the settings have loaded.
    await expect(triage.root.getByText("The queue did not load.", { exact: true })).toBeVisible();
    await expect(header.root).toContainText("Can't reach Digga");

    await queue.lift();
    await stats.lift();
    await triage.retryQueue();
    // The header reads the stats again when the page changes.
    await header.goTo("twelves");
    await expect(header.root).toContainText(/\d+ dug/);
    await expect(header.root).not.toContainText("Can't reach Digga");
  },
);

test.describe("with the settings unreachable as the app opens", () => {
  test.beforeEach(async ({ app }) => {
    app.expectProblems({
      aborted: [/^GET \/api\/settings$/],
      consoleErrors: [/^Failed to load resource: net::ERR_FAILED/],
    });
  });

  test(
    "SHELL-12 Triage says the settings did not load, starts no queue, and Enter reads them again",
    { tag: ["@SHELL-12", "@P2"] },
    async ({ app }) => {
      const triage = new TriagePage(app);
      const settingsRead = await app.abortRequests(
        { method: "GET", path: "/api/settings" },
        { times: Infinity },
      );
      await app.open();

      await expect(
        triage.root.getByText("The settings did not load.", { exact: true }),
      ).toBeVisible();
      await expect(triage.root.getByRole("button", { name: "try again" })).toHaveAttribute(
        "aria-keyshortcuts",
        "Enter",
      );
      // The queue starts from the settings, so it was never asked for.
      expect(queueReadCount(app)).toBe(0);

      await settingsRead.lift();
      await triage.retrySettings();
      expect(queueReadCount(app)).toBe(1);
    },
  );

  test(
    "SHELL-12 Settings says it did not load, and Try again shows the form",
    { tag: ["@SHELL-12", "@P2"] },
    async ({ app }) => {
      const settings = new SettingsPage(app);
      const triage = new TriagePage(app);
      const header = new HeaderPage(app);
      const settingsRead = await app.abortRequests(
        { method: "GET", path: "/api/settings" },
        { times: Infinity },
      );
      await app.open("#/settings");

      await expect(settings.root.getByText(/^Settings did not load: /)).toBeVisible();
      await expect(settings.saveButton).toBeHidden();

      await settingsRead.lift();
      await settings.retryLoad();
      // Triage, mounted behind Settings, starts its queue once the settings are in.
      await header.goTo("triage");
      await expect(triage.record).toBeVisible();
    },
  );
});

test(
  "SHELL-09 System follows the emulated scheme, Light and Dark apply at once and survive a reload, and none restarts Triage's queue",
  { tag: ["@SHELL-09", "@P1"] },
  async ({ app }) => {
    const triage = new TriagePage(app);
    const settings = new SettingsPage(app);
    const header = new HeaderPage(app);
    await app.open();
    // A restarted queue would show the passed record first again.
    await triage.pass();
    const key = await triage.currentKey();
    await header.goTo("settings");
    await settings.showTab("general");
    await expect(settings.colorScheme("system")).toBeChecked();
    const queueReads = queueReadCount(app);
    expect(queueReads).toBeGreaterThan(0);

    await expectScheme(app, "system", BACKGROUND.dark);
    await app.page.emulateMedia({ colorScheme: "light" });
    await expectScheme(app, "system", BACKGROUND.light);

    await settings.chooseColorScheme("dark");
    await expectScheme(app, "dark", BACKGROUND.dark);
    await settings.chooseColorScheme("light");
    await app.page.emulateMedia({ colorScheme: "dark" });
    await expectScheme(app, "light", BACKGROUND.light);
    expect(queueReadCount(app)).toBe(queueReads);

    await triage.showAgain();
    expect(await triage.currentKey()).toBe(key);

    await app.page.reload();
    await expect(triage.record).toBeVisible();
    await expectScheme(app, "light", BACKGROUND.light);
  },
);

// Web only: a browser can be pointed at 127.0.0.1, and the Electron app always opens localhost.
test(
  "SHELL-06 opened on 127.0.0.1, the page warns and links to the same page on localhost",
  { tag: ["@SHELL-06", "@P2", "@web"] },
  async ({ app }) => {
    const address = new URL(app.origin);
    address.hostname = "127.0.0.1";
    const localhost = `${app.origin}/#/twelves`;
    const warning = app.page.getByText(/^YouTube refuses some videos on 127\.0\.0\.1\./);

    await app.page.goto(`${address.origin}/#/twelves`);

    await expect(shownPage(app, "twelves")).toBeVisible();
    await expect(warning).toHaveText(
      `YouTube refuses some videos on 127.0.0.1. Open ${localhost} instead.`,
    );
    const link = warning.getByRole("link", { name: localhost });
    await expect(link).toHaveAttribute("href", localhost);
    await link.click();
    await expect(app.page).toHaveURL(localhost);
    await expect(shownPage(app, "twelves")).toBeVisible();
    await expect(warning).toBeHidden();
  },
);

test("SHELL-08 an unknown hash opens Triage", { tag: ["@SHELL-08", "@P2"] }, async ({ app }) => {
  const header = new HeaderPage(app);

  await app.open("#/nowhere");

  await expect(shownPage(app, "triage")).toBeVisible();
  await expect(header.link("triage")).toHaveAttribute("aria-current", "page");
  await expect(app.page).toHaveTitle(`${page("triage").label} – Digga`);
});

// Web only: the Electron window has no Back or Forward control, in its menus or on its keys.
test(
  "SHELL-10 the browser's Back and Forward move between the pages",
  { tag: ["@SHELL-10", "@P2", "@web"] },
  async ({ app }) => {
    const header = new HeaderPage(app);
    await app.open();
    await expect(shownPage(app, "triage")).toBeVisible();
    await header.goTo("twelves");
    await header.goTo("settings");

    for (const [move, route] of [
      ["back", "twelves"],
      ["back", "triage"],
      ["forward", "twelves"],
      ["forward", "settings"],
    ] as const) {
      if (move === "back") await app.page.goBack();
      else await app.page.goForward();
      await expect(shownPage(app, route), `${move} to ${route}`).toBeVisible();
      await expect(header.link(route)).toHaveAttribute("aria-current", "page");
      await expect(app.page).toHaveTitle(`${page(route).label} – Digga`);
    }
  },
);

test.describe("on a first run", () => {
  test.use({ diggaOptions: { template: "empty", listedDump: "bulk" } });

  // Web only, as above.
  test(
    "SHELL-10 the browser's Back and Forward move between the setup's steps",
    { tag: ["@SHELL-10", "@P2", "@web"] },
    async ({ app }) => {
      const setup = new SetupPage(app);
      await app.open();
      await setup.expectStep("catalogue");
      await setup.fetchCatalogue();
      await setup.skipDiscogs();

      await app.page.goBack();
      await setup.expectStep("discogs");
      await app.page.goBack();
      await setup.expectStep("catalogue");
      await app.page.goForward();
      await setup.expectStep("discogs");
      await app.page.goForward();
      await setup.expectStep("sound");
    },
  );
});

test.describe("in an 840 px window", () => {
  test(
    "SHELL-11 Triage's columns stack, the header wraps, and every control stays reachable",
    { tag: ["@SHELL-11", "@P2"] },
    async ({ app }) => {
      const triage = new TriagePage(app);
      const header = new HeaderPage(app);
      await app.page.setViewportSize({ width: 840, height: 1000 });
      await app.open();
      await triage.judge("rejected");
      await expect(header.root).toContainText("+1 this session");
      await expect(triage.tracklist).toBeVisible();

      // Stacked, the player's column starts below the record's, whose tracklist ends it.
      const record = await box(triage.record, "the record");
      const tracklist = await box(triage.tracklist, "the tracklist");
      const player = await box(triage.player, "the player");
      expect(player.y).toBeGreaterThanOrEqual(tracklist.y + tracklist.height);
      expect(player.x).toBeLessThan(record.x + record.width);

      await expectSideBySide(app, headerItems(header));
      expect(await hasHorizontalScroll(app)).toBe(false);
      await expectReachableButtons(triage.root.getByRole("group", { name: "Verdicts" }));
      await expectTabOrderInView(app);
    },
  );
});

/** What shows that a page is open: Triage's record, or the other pages' heading. */
function shownPage(app: DiggaApp, route: Route): Locator {
  if (route === "triage") return new TriagePage(app).record;
  const main = app.page.getByRole("main");
  return main.getByRole("heading", { level: 1, name: page(route).label });
}

/** The page's hash, read in the page after the key presses before it have been handled. */
function currentHash(app: DiggaApp): Promise<string> {
  return app.page.evaluate(() => window.location.hash);
}

function queueReadCount(app: DiggaApp): number {
  return app.apiRequests().filter((request) => request === "POST /api/queue").length;
}

/** The root's attribute and computed scheme, and the page's background that follows them. */
async function expectScheme(app: DiggaApp, scheme: ColorScheme, background: string): Promise<void> {
  const root = app.page.locator(":root");
  await expect(root).toHaveAttribute("data-color-scheme", scheme);
  await expect(root).toHaveCSS("color-scheme", scheme === "system" ? "light dark" : scheme);
  await expect(app.page.locator("body")).toHaveCSS("background-color", background);
}

async function box(locator: Locator, name: string): Promise<Box> {
  const found = await locator.boundingBox();
  if (!found) throw new Error(`${name} has no box`);
  return found;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What the toolbar shows, by name: each page link and each count. */
function headerItems(header: HeaderPage): Map<string, Locator> {
  const items = new Map<string, Locator>();
  for (const destination of ROUTES)
    items.set(`${destination.label} link`, header.link(destination.route));
  for (const count of ["dug", "to go", "this session"])
    items.set(`"${count}"`, header.root.getByText(new RegExp(`${count}$`)));
  return items;
}

/**
 * Whether the items share a row or wrap onto another depends on the fonts, so only what holds
 * either way is checked: each is whole inside the window and none overlaps another.
 */
async function expectSideBySide(app: DiggaApp, items: Map<string, Locator>): Promise<void> {
  const width = await app.page.evaluate(() => document.documentElement.clientWidth);
  const boxes: [string, Box][] = [];
  for (const [name, item] of items) boxes.push([name, await box(item, name)]);
  for (const [index, [name, item]] of boxes.entries()) {
    expect(item.x, `${name} starts inside the window`).toBeGreaterThanOrEqual(0);
    expect(item.x + item.width, `${name} ends inside the window`).toBeLessThanOrEqual(width);
    for (const [otherName, other] of boxes.slice(index + 1))
      expect(overlaps(item, other), `${name} overlaps ${otherName}`).toBe(false);
  }
}

function overlaps(left: Box, right: Box): boolean {
  const apart =
    left.x + left.width <= right.x ||
    right.x + right.width <= left.x ||
    left.y + left.height <= right.y ||
    right.y + right.height <= left.y;
  return !apart;
}

async function hasHorizontalScroll(app: DiggaApp): Promise<boolean> {
  return app.page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

/**
 * Every button of the group is whole in the window and not under anything, so a click reaches
 * it, and declares its shortcut.
 */
async function expectReachableButtons(group: Locator): Promise<void> {
  const buttons = await group.getByRole("button").all();
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) {
    await expect(button).toBeInViewport({ ratio: 1 });
    await expect(button).toHaveAttribute("aria-keyshortcuts", /\S/);
    const hit = await button.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const found = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );
      return found !== null && element.contains(found);
    });
    expect(hit, `${await button.textContent()} is uncovered`).toBe(true);
  }
}

/**
 * Tab reaches each control in the tab order once, and the browser scrolls it into the window.
 * The walk ends where focus comes back to a control it reached, or leaves the page.
 */
async function expectTabOrderInView(app: DiggaApp): Promise<void> {
  let reached = 0;
  for (let press = 0; press < 50; press += 1) {
    await app.page.keyboard.press("Tab");
    const focus = await app.page.evaluate(() => {
      const element = document.activeElement;
      if (element === null || element === document.body) return "left the page";
      const page = window as unknown as { tabbed?: Set<Element> };
      page.tabbed ??= new Set();
      if (page.tabbed.has(element)) return "reached before";
      page.tabbed.add(element);
      return "new";
    });
    if (focus !== "new") break;
    reached += 1;
    await expect(app.page.locator(":focus")).toBeInViewport();
  }
  expect(reached).toBeGreaterThan(0);
}

test(
  "SHELL-14 a key pressed right after Esc closes the chooser reaches Triage before the next frame",
  { tag: ["@SHELL-14", "@P1"] },
  async ({ app }) => {
    const triage = new TriagePage(app);
    await app.open();
    const original = await triage.currentKey();
    await app.page.keyboard.press(bindings.views.key.toLowerCase());
    await expect(app.page.getByRole("dialog", { name: "Choose view" })).toBeVisible();
    // In one task, since a covered window can go without a frame for seconds.
    await app.page.evaluate(
      (keys) => {
        for (const key of keys)
          document.activeElement?.dispatchEvent(
            new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
          );
      },
      ["Escape", bindings.pass.key.toLowerCase()],
    );
    await expect(triage.record).not.toHaveAttribute("data-triage-key", original);
  },
);

test(
  "SHELL-13 cancelling the chooser and pressing retired keys leave Triage unchanged",
  { tag: ["@SHELL-13", "@P1"] },
  async ({ app }) => {
    const triage = new TriagePage(app);
    await app.open();
    const original = await triage.currentKey();
    const dialog = app.page.getByRole("dialog", { name: "Choose view" });
    await app.page.keyboard.press(bindings.views.key.toLowerCase());
    await expect(dialog).toBeVisible();
    await app.page.keyboard.press("a");
    await expect(dialog).toBeVisible();
    await app.page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    for (const key of ["c", "d", "f", "n", "x", "t", "w", "h", "Shift+k", "Shift+m", "Shift+c"])
      await app.page.keyboard.press(key);
    await expect(app.page.getByRole("dialog")).toHaveCount(0);
    await expect(triage.record).toHaveAttribute("data-triage-key", original);
    await triage.pass();
    expect(
      app
        .apiRequests()
        .filter((request) =>
          /^(PUT \/api\/settings|POST \/api\/(verdicts|track-verdicts))/.test(request),
        ),
    ).toEqual([]);
  },
);
