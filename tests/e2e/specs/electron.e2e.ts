import { execFileSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buttonOverlay, drawsButtonsOverToolbar } from "../../../electron/title-bar.ts";
import { launchEnvironment } from "../../../src/cli/environment.ts";
import type { SettingsTab } from "../../../src/client/settings/tabs.ts";
import { homeRelative } from "../../../src/client/setup/model.ts";
import type { JobsResponse } from "../../../src/shared/api.ts";
import { type Config, DEFAULT_CONFIG } from "../../../src/shared/config.ts";
import { formatCount } from "../../../src/shared/display.ts";
import { discogsReleaseUrl } from "../../../src/shared/discogs-urls.ts";
import type { DumpLoadProgress } from "../../../src/shared/types.ts";
import { youtubeSearchUrl } from "../../../src/shared/youtube.ts";
import { datedVerdicts } from "../fixtures/decisions.ts";
import { DJ, FIRST_RECORD, SECOND_RECORD, triageKeyOf } from "../fixtures/catalogue.ts";
import { bulkDump, writeDump } from "../fixtures/dump.ts";
import { KeysDialog } from "../pages/dialogs.ts";
import { HeaderPage } from "../pages/header.ts";
import { SettingsPage } from "../pages/settings.ts";
import { SetupPage } from "../pages/setup.ts";
import { isRequest, TriagePage } from "../pages/triage.ts";
import { TwelvesPage } from "../pages/twelves.ts";
import { ElectronApp } from "../support/hosts/electron.ts";
import { type CountingListener, countingListener } from "../support/listener.ts";
import { test as base, expect } from "../support/test.ts";

/** macOS keeps Settings in the application menu, other systems in File (electron/menu.ts). */
const SETTINGS_MENU = process.platform === "darwin" ? "Digga" : "File";

/** This system as the app sees it: the host passes XDG_CURRENT_DESKTOP on (spawn.ts). */
const WINDOW_SYSTEM = {
  platform: process.platform,
  currentDesktop: launchEnvironment(process.env).currentDesktop,
};

/** The Electron app's own scenarios (docs/e2e/scenarios/electron.md), on the Electron host only. */
const test = base.extend<{ electron: ElectronApp }>({
  electron: async ({ app }, use) => {
    if (!(app instanceof ElectronApp)) throw new Error("the ELEC scenarios need the Electron host");
    await use(app);
  },
});

test(
  "ELEC-01 the app serves on a free port bound to 127.0.0.1 and opens its window at localhost",
  { tag: ["@ELEC-01", "@P0", "@electron"] },
  async ({ electron }) => {
    const triage = new TriagePage(electron);
    const windowUrl = new URL(electron.windowUrl);

    expect(windowUrl.hostname).toBe("localhost");
    expect(electron.server.stdout).toContain(`listening on http://127.0.0.1:${windowUrl.port}`);
    // The system chose the port; the config's is where a `digga serve` may already listen.
    expect(Number(windowUrl.port)).not.toBe(DEFAULT_CONFIG.server.port);
    const address = otherInterfaceAddress();
    if (address) expect(await connects(address, Number(windowUrl.port))).toBe(false);

    await electron.open();
    await expect(triage.record).toBeVisible();
    expect(new URL(electron.page.url()).origin).toBe(windowUrl.origin);
  },
);

test(
  "ELEC-17 the toolbar clears the window controls and a quit saves where the window was",
  { tag: ["@ELEC-17", "@P2", "@electron"] },
  async ({ electron }) => {
    const header = new HeaderPage(electron);
    await electron.open();
    await expect(header.pages).toBeVisible();

    const overlay = await electron.page.evaluate(() => {
      const controls = (navigator as Navigator & { windowControlsOverlay: WindowControlsOverlay })
        .windowControlsOverlay;
      return {
        visible: controls.visible,
        area: controls.getTitlebarAreaRect().toJSON() as DOMRect,
      };
    });
    if (WINDOW_SYSTEM.platform === "darwin" || drawsButtonsOverToolbar(WINDOW_SYSTEM)) {
      const toolbar = (await header.root.boundingBox())!;
      const firstPage = (await header.link("triage").boundingBox())!;
      const settings = (await header.link("settings").boundingBox())!;
      expect(overlay.visible).toBe(true);
      expect(toolbar.y).toBe(0);
      expect(toolbar.height).toBe(overlay.area.height);
      expect(
        firstPage.x,
        "the toolbar starts after the buttons on its left",
      ).toBeGreaterThanOrEqual(overlay.area.x);
      expect(
        settings.x + settings.width,
        "the toolbar ends before the buttons on its right",
      ).toBeLessThanOrEqual(overlay.area.x + overlay.area.width);
    } else {
      expect(overlay.visible, "the system's title bar").toBe(false);
    }

    // The host sizes the window at each launch, so what the quit saved is checked, not the reopened window.
    // The bounds fit the work area where they can, since macOS moves a window that does not. A CI
    // runner's display can be smaller than the window's minimum size, which the window keeps.
    const requested = await electron.electronApp.evaluate(({ BrowserWindow, screen }) => {
      const area = screen.getPrimaryDisplay().workArea;
      const [minWidth = 0, minHeight = 0] = BrowserWindow.getAllWindows()[0]!.getMinimumSize();
      const width = Math.max(minWidth, Math.min(1200, area.width));
      const height = Math.max(minHeight, Math.min(760, area.height));
      const x = area.x + Math.max(0, Math.min(120, area.width - width));
      return { x, y: area.y + Math.max(0, Math.min(40, area.height - height)), width, height };
    });
    const placed = await electron.electronApp.evaluate(({ BrowserWindow }, bounds) => {
      const window = BrowserWindow.getAllWindows()[0]!;
      window.setBounds(bounds);
      // Fractional display scaling can round the requested size to the next physical pixel.
      return process.platform === "win32" ? window.getBounds() : bounds;
    }, requested);
    expect(Math.abs(placed.width - requested.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(placed.height - requested.height)).toBeLessThanOrEqual(2);
    await electron.relaunch();
    const saved: unknown = JSON.parse(
      fs.readFileSync(path.join(electron.userDataDir, "window-state.json"), "utf8"),
    );
    expect(saved).toEqual({ bounds: placed, maximized: false });
    const { minimum, workArea } = await electron.electronApp.evaluate(
      ({ BrowserWindow, screen }) => {
        const minimum = BrowserWindow.getAllWindows()[0]!.getMinimumSize();
        return { minimum, workArea: screen.getPrimaryDisplay().workArea };
      },
    );
    const expected =
      process.platform === "win32"
        ? [Math.min(1080, workArea.width), Math.min(680, workArea.height)]
        : [1080, 680];
    expect(minimum).toEqual(expected);
  },
);

test(
  "ELEC-18 View shows the pages and the keys, only development can reload or says it is a development build, and Windows and Linux hide the menu bar",
  { tag: ["@ELEC-18", "@P2", "@electron"] },
  async ({ electron }) => {
    const header = new HeaderPage(electron);
    const keys = new KeysDialog(electron);
    await electron.open();
    await expect(header.pages).toBeVisible();

    await clickMenuItem(electron, "View", "Twelves");
    await expect(header.link("twelves")).toHaveAttribute("aria-current", "page");
    await clickMenuItem(electron, "View", "Keys");
    await expect(keys.root).toBeVisible();
    await clickMenuItem(electron, "View", "Keys");
    await expect(keys.root).toBeHidden();
    await clickMenuItem(electron, "View", "Triage");
    await expect(header.link("triage")).toHaveAttribute("aria-current", "page");

    const bar = await electron.electronApp.evaluate(({ BrowserWindow }) => {
      const window = BrowserWindow.getAllWindows()[0]!;
      return {
        visible: window.isMenuBarVisible(),
        autoHide: process.platform !== "darwin" && window.isMenuBarAutoHide(),
      };
    });
    expect(bar.visible, "the menu bar").toBe(process.platform === "darwin");
    if (process.platform !== "darwin") expect(bar.autoHide, "Alt reveals the bar").toBe(false);

    const view = await electron.electronApp.evaluate(({ app, Menu }) => {
      const menu = Menu.getApplicationMenu()?.items.find((entry) => entry.label === "View");
      const items = menu?.submenu?.items ?? [];
      return { packaged: app.isPackaged, roles: items.map((item) => item.role?.toLowerCase()) };
    });
    expect(view.roles.includes("reload"), "Reload").toBe(!view.packaged);
    expect(view.roles.includes("toggledevtools"), "the developer tools").toBe(!view.packaged);

    const { version } = JSON.parse(
      fs.readFileSync(new URL("../../../package.json", import.meta.url), "utf8"),
    ) as { version: string };
    const settings = new SettingsPage(electron);
    await settings.open("general");
    await expect(settings.about).toContainText(`Digga ${version}`);
    if (view.packaged) await expect(settings.about).not.toContainText("development build");
    else await expect(settings.about).toContainText("development build");
  },
);

test(
  "ELEC-19 Windows menu shortcuts work in a text field and leave modal dialogs alone",
  { tag: ["@ELEC-19", "@P0", "@electron"] },
  async ({ electron }) => {
    test.skip(process.platform !== "win32", "Windows native menu accelerators");
    const settings = new SettingsPage(electron);
    const header = new HeaderPage(electron);
    const keys = new KeysDialog(electron);
    await settings.open("discogs");
    await settings.username.focus();
    await settings.username.press("2");
    await expect(settings.username).toHaveValue("2");
    await pressControl(electron, "Z");
    await expect(settings.username).toHaveValue("");
    await expect(settings.username).toBeFocused();
    await pressControl(electron, "2");
    await expect(header.link("twelves")).toHaveAttribute("aria-current", "page");
    await pressControl(electron, "/");
    await expect(keys.root).toBeVisible();
    await pressControl(electron, "3");
    await pressControl(electron, "/");
    await expect(keys.root).toBeHidden();
    await expect(header.link("twelves")).toHaveAttribute("aria-current", "page");
    await pressControl(electron, "3");
    await expect(header.link("shop")).toHaveAttribute("aria-current", "page");
    await pressControl(electron, "1");
    await expect(header.link("triage")).toHaveAttribute("aria-current", "page");
    await pressControl(electron, ",");
    await expect(header.link("settings")).toHaveAttribute("aria-current", "page");
  },
);

/** Send through Electron so the native menu sees the chord before the page does. */
async function pressControl(electron: ElectronApp, key: string): Promise<void> {
  await electron.electronApp.evaluate(({ BrowserWindow }, keyCode) => {
    // sendInputEvent requires the native window to have focus, even if the DOM field has it.
    const window = BrowserWindow.getAllWindows()[0]!;
    window.focus();
    const contents = window.webContents;
    contents.sendInputEvent({ type: "keyDown", keyCode, modifiers: ["control"] });
    contents.sendInputEvent({ type: "keyUp", keyCode, modifiers: ["control"] });
  }, key);
}

test.describe("with a saved token", () => {
  test.use({ diggaOptions: { savedToken: "e2e-token-dj" } });

  test(
    "ELEC-02 the library is the one the environment names, userData the one --user-data-dir names, and nothing is written in the home folder",
    { tag: ["@ELEC-02", "@P1", "@electron"] },
    async ({ electron, testFolder }) => {
      const triage = new TriagePage(electron);
      await electron.open();
      await expect(triage.record).toBeVisible();
      const userData = fs.realpathSync(electron.userDataDir);
      const { dataDir, dumpsDir } = electron.library;

      expect(
        await electron.electronApp.evaluate(({ app }) => ({
          userData: app.getPath("userData"),
          sessionData: app.getPath("sessionData"),
          crashDumps: app.getPath("crashDumps"),
        })),
      ).toEqual({
        userData,
        sessionData: path.join(userData, "Chromium"),
        crashDumps: path.join(userData, "Crashpad"),
      });
      expect(fs.readdirSync(userData).sort()).toEqual(["Chromium", "Crashpad", "digga.log"]);
      const log = fs.readFileSync(path.join(userData, "digga.log"), "utf8");
      expect(log).toContain(`library: ${dataDir}, dumps: ${dumpsDir}`);
      // The token file is the library's (decision 152); Chromium's files stay in userData.
      expect(fs.readdirSync(dataDir).sort()).toEqual([
        "backups",
        "digga.config.json",
        "digga.lock",
        "digga.sqlite",
        "digga.sqlite-shm",
        "digga.sqlite-wal",
        "secrets.env",
      ]);
      const secrets = fs.readFileSync(path.join(dataDir, "secrets.env"), "utf8");
      if (process.platform === "linux") {
        // The basic password store the host passes leaves safeStorage without encryption on
        // Linux, so the token is saved as text, as the browser version saves it (decision 152).
        expect(secrets).toBe("DISCOGS_TOKEN=e2e-token-dj\n");
      } else {
        expect(secrets).toMatch(/^DISCOGS_TOKEN_ENCRYPTED=/m);
        expect(secrets).not.toContain("e2e-token-dj");
      }
      if (process.platform === "win32") {
        // Windows has no pgrep/lsof. Check the profile roots in the launched process too.
        const home = path.join(testFolder, "home");
        const profile = await electron.electronApp.evaluate(() => ({
          home: process.env.USERPROFILE,
          roaming: process.env.APPDATA,
          local: process.env.LOCALAPPDATA,
        }));
        expect(profile).toEqual({
          home,
          roaming: path.join(home, "AppData", "Roaming"),
          local: path.join(home, "AppData", "Local"),
        });
      } else {
        expect(writtenInHomeFolder(electron, testFolder)).toEqual([]);
      }
    },
  );
});

test.describe("with records in Twelves", () => {
  test.use({
    diggaOptions: { savedToken: "e2e-token-dj", config: { discogs: { username: DJ.username } } },
  });

  test(
    "ELEC-04 O, S, Y and the discogs.com link go to shell.openExternal and open no window",
    { tag: ["@ELEC-04", "@P1", "@electron"] },
    async ({ electron }) => {
      const triage = new TriagePage(electron);
      const twelves = new TwelvesPage(electron);
      const second = triageKeyOf(SECOND_RECORD);
      await electron.given.verdicts(datedVerdicts([{ release: SECOND_RECORD, status: "maybe" }]));
      await electron.open();
      const firstSearch = youtubeSearchUrl(
        `${FIRST_RECORD.artists.join(", ")} ${FIRST_RECORD.title}`,
      );

      expect(await triage.openOnDiscogs()).toBe(discogsReleaseUrl(FIRST_RECORD.id));
      expect(await triage.searchYouTube()).toBe(firstSearch);
      await twelves.open();
      await twelves.select(second);
      expect(await twelves.searchYouTube()).toBe(
        youtubeSearchUrl(`${SECOND_RECORD.artists.join(", ")} ${SECOND_RECORD.title}`),
      );
      const link = twelves.record(second).getByRole("link");
      expect(await electron.expectExternalOpen(() => link.click())).toBe(
        discogsReleaseUrl(SECOND_RECORD.id),
      );

      expect(electron.electronApp.windows()).toEqual([electron.page]);
      expect(
        await electron.electronApp.evaluate(
          ({ BrowserWindow }) => BrowserWindow.getAllWindows().length,
        ),
      ).toBe(1);
      expect(electron.page.url()).toMatch(/#\/twelves$/);
      const opened = [...electron.server.stdout.matchAll(/\] opening (\S+) in the browser$/gm)];
      expect(opened.map((match) => match[1])).toEqual([
        discogsReleaseUrl(FIRST_RECORD.id),
        firstSearch,
        youtubeSearchUrl(`${SECOND_RECORD.artists.join(", ")} ${SECOND_RECORD.title}`),
        discogsReleaseUrl(SECOND_RECORD.id),
      ]);
    },
  );
});

test(
  "ELEC-05 an export saves through will-download into the folder set for it and completes",
  { tag: ["@ELEC-05", "@P1", "@electron"] },
  async ({ electron }) => {
    const settings = new SettingsPage(electron);
    await electron.given.verdict({
      key: triageKeyOf(FIRST_RECORD),
      status: "candidate",
      releaseId: FIRST_RECORD.id,
    });
    await settings.open("backups");

    const csv = await electron.expectDownload(() =>
      settings.exports.getByRole("link", { name: "verdicts (CSV)" }).click(),
    );

    expect(csv.path).toBe(path.join(electron.downloadsDir, csv.name));
    expect(fs.readFileSync(csv.path, "utf8")).toContain(triageKeyOf(FIRST_RECORD));
    const { downloads, openDialogs } = await electron.recorded();
    expect(downloads).toEqual([{ name: csv.name, path: csv.path, state: "completed" }]);
    expect(openDialogs).toEqual([]);
    // The app's own will-download handler saw the same download end.
    await expect
      .poll(() => electron.server.stdout)
      .toContain(`download of ${csv.name} completed: ${csv.path}`);
    expect(electron.page.url()).toMatch(/#\/settings\/backups$/);
  },
);

test.describe("with an account to import", () => {
  test.use({
    diggaOptions: { savedToken: "e2e-token-dj", config: { discogs: { username: DJ.username } } },
  });

  test(
    "ELEC-06 the Library menu opens the Settings tab that starts each job, where the job runs and reports",
    { tag: ["@ELEC-06", "@P2", "@electron"] },
    async ({ electron }) => {
      const settings = new SettingsPage(electron);
      const menuTabs: [string, SettingsTab][] = [
        ["Update the Catalogue…", "library"],
        ["Import from Discogs…", "discogs"],
        ["Back Up…", "backups"],
      ];
      await electron.open();

      for (const [item, tab] of menuTabs) {
        await clickMenuItem(electron, "Library", item);
        await expect(electron.page, item).toHaveURL(new RegExp(`#/settings/${tab}$`));
        await expect(settings.tabLink(tab), item).toHaveAttribute("aria-current", "page");
      }
      await clickMenuItem(electron, "Library", "Import from Discogs…");
      const wantlist = await settings.startJob(
        settings.imports.getByRole("button", { name: "Wantlist" }),
      );
      await settings.waitForJob(wantlist, "done");
      await expect(settings.job(wantlist)).toContainText(`${DJ.wantlist.length} items`);

      await clickMenuItem(electron, "Library", "Back Up…");
      const backedUp = electron.page.waitForResponse((response) =>
        isRequest(response, "POST", "/api/backups"),
      );
      await settings.backups.getByRole("button", { name: "Back up now" }).click();
      expect((await backedUp).ok()).toBe(true);
      await expect(settings.backups.getByText("Backup saved.", { exact: true })).toBeVisible();

      await clickMenuItem(electron, SETTINGS_MENU, "Settings…");
      await expect(electron.page).toHaveURL(/#\/settings$/);
    },
  );

  test(
    "ELEC-14 a quit while the app starts shows no startup error, and the app exits",
    { tag: ["@ELEC-14", "@P1", "@electron"] },
    async ({ electron, fakes }) => {
      // Shutdown cancels the import even while its response remains held at the fake.
      const wantlist = fakes.hold("GET /users/:user/wants");
      try {
        const code = await electron.quitDuringStart(async (api) => {
          await api.send("POST", "/api/jobs/import/wantlist");
          await wantlist.received;
        });

        const launch = electron.server;
        // The context's guard fetches the page's requests, so the refusal reaches the window as ERR_FAILED.
        expect(launch.stderr).toMatch(
          /the first navigation failed: ERR_FAILED \(-2\) loading 'http:\/\/localhost:\d+\/'/,
        );
        expect(launch.stderr).not.toContain("digga-e2e preload: message box");
        expect(launch.stdout).toContain("stopping: cancelled 1 running job(s)");
        expect(launch.stdout).toMatch(/\] stopped$/m);
        expect(code).toBe(0);
      } finally {
        wantlist.release();
      }
    },
  );
});

test.describe("on a new library", () => {
  test.use({ diggaOptions: { template: "empty", listedDump: "bulk" } });

  test(
    "ELEC-07 quitting during the download and the load asks first; Cancel keeps them, Quit stops them",
    { tag: ["@ELEC-07", "@P1", "@electron"] },
    async ({ electron, fakes }) => {
      const setup = new SetupPage(electron);
      const point = fakes.dumps.checkpoint("100-to-dig");
      fakes.dumps.holdAt(point.name);
      await electron.open();
      await setup.fetchCatalogue();
      await expect.poll(() => downloadedBytes(electron)).toBe(point.offset);

      const asked = await electron.expectMessageBox(() => requestQuit(electron), "Cancel");

      expect(asked).toEqual({
        type: "warning",
        message: "Quit while Digga downloads the catalogue?",
        detail: expect.stringMatching(
          /^The download stops at [\d.]+ KB of [\d.]+ KB\. You’ll need to download the whole file again\.$/,
        ),
        buttons: ["Quit", "Cancel"],
        answer: "Cancel",
      });
      expect(await jobStatuses(electron)).toEqual([["dump_download", "running"]]);
      await setup.skipDiscogs();
      await setup.pickStyle("Drum n Bass");
      await setup.fillCrate();
      await setup.waitForRecordsToDig(point.recordsToDig);

      // The host quits as Cmd+Q does; the preload answers the question with its first button, Quit.
      await electron.relaunch();
      const quitting = electron.servers[0]!;
      expect(quitting.stderr).toMatch(
        /message box: \{"type":"warning","message":"Quit while Digga downloads and loads the catalogue\?","detail":"The download stops at .*\. The load stops at \d+%\. Releases already loaded stay in your library\. The next scan starts at the beginning\.","buttons":\["Quit","Cancel"\],"answer":"Quit"\}/,
      );
      expect(quitting.stdout).toContain("stopping: cancelled 2 running job(s)");
      expect(await jobStatuses(electron)).toEqual([
        ["dump_load", "cancelled"],
        ["dump_download", "cancelled"],
      ]);
      await electron.open("#/setup");
      await expect(
        setup.root.getByText("The catalogue stopped loading.", { exact: true }),
      ).toBeVisible();
      await expect(setup.button("Load again")).toBeVisible();

      // With nothing running, quitting asks nothing.
      await electron.relaunch();
      expect(electron.servers[1]!.stderr).not.toContain("message box");
    },
  );

  test(
    "ELEC-16 after a quit stopped the download before any load, step 1 says so and fetching starts it over; a Cancel says nothing",
    { tag: ["@ELEC-16", "@P2", "@electron"] },
    async ({ electron, fakes }) => {
      const setup = new SetupPage(electron);
      const point = fakes.dumps.checkpoint("100-to-dig");
      fakes.dumps.holdAt(point.name);
      await electron.open();
      await setup.fetchCatalogue();
      await expect.poll(() => downloadedBytes(electron)).toBe(point.offset);

      // The preload answers the quit question with Quit.
      await electron.relaunch();
      expect(electron.servers[0]!.stderr).toContain(
        '"message":"Quit while Digga downloads the catalogue?"',
      );
      expect(await jobStatuses(electron)).toEqual([["dump_download", "cancelled"]]);
      await electron.open("#/setup");
      await setup.expectStep("catalogue");
      await expect(
        setup.root.getByText(
          /^The download stopped at [\d.]+ KB of [\d.]+ KB when Digga quit\. Discogs downloads can't be resumed, so the next download starts from the beginning\.$/,
        ),
      ).toBeVisible();

      await setup.fetchCatalogue();
      await expect.poll(() => downloadedBytes(electron)).toBe(point.offset);
      const { jobs } = await electron.api.get<JobsResponse>("/api/jobs");
      expect(jobs.map((job) => [job.type, job.status])).toEqual([
        ["dump_download", "running"],
        ["dump_download", "cancelled"],
      ]);

      await electron.api.send("POST", `/api/jobs/${jobs[0]!.id}/cancel`);
      await expect
        .poll(() => jobStatuses(electron))
        .toEqual([
          ["dump_download", "cancelled"],
          ["dump_download", "cancelled"],
        ]);
      await setup.reload("catalogue");
      await expect(setup.button("Download the catalogue")).toBeEnabled();
      await expect(setup.root.getByText(/when Digga quit/)).toHaveCount(0);
    },
  );

  test(
    "ELEC-08 the Dock shows the download and the load, the Mac stays awake while they run, and a load that ends unseen is announced",
    { tag: ["@ELEC-08", "@P2", "@electron"] },
    async ({ electron, fakes }) => {
      const setup = new SetupPage(electron);
      const point = fakes.dumps.checkpoint("100-to-dig");
      fakes.dumps.holdAt(point.name);
      await electron.open();
      expect((await electron.recorded()).powerSaveBlockers).toEqual([]);

      await setup.fetchCatalogue();
      await expect.poll(() => downloadedBytes(electron)).toBe(point.offset);
      await expect
        .poll(() => lastProgressBar(electron))
        .toBe(point.offset / fakes.dumps.listed.bytes);
      const [blocker] = (await electron.recorded()).powerSaveBlockers;
      expect(blocker).toEqual({
        call: "start",
        type: "prevent-app-suspension",
        id: expect.any(Number),
      });
      await setup.skipDiscogs();
      await setup.pickStyle("Drum n Bass");
      await setup.fillCrate();
      await setup.waitForRecordsToDig(point.recordsToDig);
      await electron.setFocused(false);
      fakes.dumps.release();
      await setup.waitForCatalogue();

      await expect.poll(() => lastProgressBar(electron)).toBe(-1);
      expect((await electron.recorded()).powerSaveBlockers).toEqual([
        blocker,
        { call: "stop", id: blocker!.id },
      ]);
      const kept = await loadKept(electron);
      await expect
        .poll(() => electron.server.stdout)
        .toContain(`notification: The catalogue is in: ${formatCount(kept)} releases kept.`);
    },
  );

  test(
    "ELEC-08 a load that fails while the window is focused clears the Dock, lets the Mac sleep and announces nothing",
    { tag: ["@ELEC-08", "@P2", "@electron"] },
    async ({ electron, fakes }) => {
      const setup = new SetupPage(electron);
      const point = fakes.dumps.checkpoint("100-to-dig");
      fakes.dumps.holdAt(point.name);
      await electron.open();
      await setup.fetchCatalogue();
      await setup.skipDiscogs();
      await setup.pickStyle("Drum n Bass");
      await setup.fillCrate();
      await setup.waitForRecordsToDig(point.recordsToDig);

      await electron.setFocused(true);
      fakes.dumps.set({ failAfterBytes: point.offset });
      fakes.dumps.release();
      await expect(setup.downloadStopped).toBeVisible();

      expect(await jobStatuses(electron)).toEqual([
        ["dump_load", "failed"],
        ["dump_download", "failed"],
      ]);
      await expect.poll(() => lastProgressBar(electron)).toBe(-1);
      const blockers = (await electron.recorded()).powerSaveBlockers;
      expect(blockers.map((blocker) => blocker.call)).toEqual(["start", "stop"]);
      expect(electron.server.stdout).toContain("the computer may sleep again");
      expect(electron.server.stdout).not.toContain("notification:");
    },
  );

  test(
    "ELEC-09 a dump file the user has loads from where it is, without a download, and is never offered for deletion",
    { tag: ["@ELEC-09", "@P2", "@electron"] },
    async ({ electron, fakes, testFolder }) => {
      const setup = new SetupPage(electron);
      const file = writeDump(path.join(testFolder, "my dumps"), bulkDump());
      const chosenLine = `Digga will load ${homeRelative(file)} without moving or changing the file.`;
      await electron.open();

      // The preload cancels a dialog it has no answer for; step 1 stays as it was.
      await setup.useDumpFile();
      await expect(setup.button("Download the catalogue")).toBeEnabled();
      await setup.expectStep("catalogue");

      await electron.answerOpenDialog([file]);
      await setup.useDumpFile();
      await setup.expectStep("discogs");
      await setup.back("catalogue");
      await expect(setup.root.getByText(chosenLine)).toBeVisible();
      await expect(setup.button("Use a catalogue file I have")).toBeHidden();

      // A file that has gone, as on a disk that is not connected, keeps the setup on step 1.
      const ejected = `${file}.ejected`;
      fs.renameSync(file, ejected);
      await setup.reload("catalogue");
      const missing = setup.alert(/^Can't find/);
      await expect(missing).toHaveText(
        `Can't find ${homeRelative(file)}. Connect the drive or choose another file.`,
      );
      await expect(setup.button("Continue")).toBeDisabled();
      await expect(setup.button("Choose another file")).toBeEnabled();
      fs.renameSync(ejected, file);
      await setup.readCatalogueAgain("Check again");
      await expect(missing).toBeHidden();
      await setup.continueFromCatalogue();
      await setup.skipDiscogs();
      await setup.pickStyle("Drum n Bass");
      await setup.fillCrate();
      await setup.waitForCatalogue();

      const dialog = {
        title: "Use a catalogue file you have",
        properties: ["openFile"],
        filters: [{ name: "Discogs catalogue file", extensions: ["xml.gz"] }],
      };
      expect((await electron.recorded()).openDialogs).toEqual([
        { ...dialog, filePaths: [] },
        { ...dialog, filePaths: [file] },
      ]);
      expect((await electron.api.get<Config>("/api/settings")).setup.dumpFile).toBe(file);
      expect(fakes.dumps.transfers).toBe(0);
      expect(await jobStatuses(electron)).toEqual([["dump_load", "done"]]);
      await expect(
        setup.root.getByText(`Your original file is still at ${homeRelative(file)}.`),
      ).toBeVisible();
      await expect(setup.button("Delete file")).toBeHidden();
      expect(fs.existsSync(file)).toBe(true);
      expect(dumpsIn(electron.library.dumpsDir)).toEqual([]);
    },
  );
});

test.describe("on a new library without DIGGA_DUMPS_DIR", () => {
  test.use({ diggaOptions: { template: "empty", listedDump: "bulk", dumpsDirFromApp: true } });

  test(
    "ELEC-15 a disk short of space offers another folder, which the app keeps and downloads into",
    { tag: ["@ELEC-15", "@P2", "@electron"] },
    async ({ electron, fakes, testFolder }) => {
      const setup = new SetupPage(electron);
      const alert = setup.alert(/^The catalogue needs/);
      const dump = fakes.dumps.listed;
      const chosen = path.join(testFolder, "other disk", "Digga dumps");
      fs.mkdirSync(chosen, { recursive: true });
      // More than any disk has, so the real free space is short whatever the machine.
      fakes.dumps.list(dump, { listedBytes: 900 * 1024 ** 4 });
      await electron.open();
      await expect(alert).toContainText(homeRelative(electron.library.dumpsDir));
      await expect(alert).toContainText("Free some space, or choose a folder on another disk.");
      await expect(alert).not.toContainText("DIGGA_DUMPS_DIR");

      // The preload cancels a dialog it has no answer for, and the folder stays.
      await setup.chooseDumpsFolder();
      await expect(alert).toContainText(homeRelative(electron.library.dumpsDir));
      await electron.answerOpenDialog([chosen]);
      await setup.chooseDumpsFolder();
      await expect(alert).toContainText(homeRelative(chosen));
      await expect(setup.button("Download the catalogue")).toBeDisabled();

      const dialog = {
        title: "Choose a folder for the catalogue",
        properties: ["openDirectory", "createDirectory"],
      };
      expect((await electron.recorded()).openDialogs).toEqual([
        { ...dialog, filePaths: [] },
        { ...dialog, filePaths: [chosen] },
      ]);
      const saved = path.join(electron.library.dataDir, "dumps-folder.json");
      expect(JSON.parse(fs.readFileSync(saved, "utf8"))).toEqual({ dumpsDir: chosen });

      // The next launch reads the listing again, now at the dump's own size, and keeps the folder.
      fakes.dumps.list(dump);
      await electron.relaunch();
      expect(electron.server.stdout).toContain(`dumps: ${chosen}`);
      await electron.open();
      await expect(
        setup.root.getByText(/^Discogs publishes a new catalogue every month\./),
      ).toContainText(homeRelative(chosen));

      // The folder goes, as a disk does when it is ejected; the download looks again and starts nothing.
      const ejected = `${chosen} ejected`;
      fs.renameSync(chosen, ejected);
      await electron.page.keyboard.press("Enter");
      const missing = setup.alert(/^Can't find/);
      await expect(missing).toHaveText(
        `Can't find ${homeRelative(chosen)}. Connect the drive or choose another folder.`,
      );
      await expect(setup.button("Download the catalogue")).toBeDisabled();
      await expect(setup.button("Choose a folder…")).toBeEnabled();
      expect(await jobStatuses(electron)).toEqual([]);
      expect(fs.existsSync(chosen)).toBe(false);

      fs.renameSync(ejected, chosen);
      await setup.readCatalogueAgain("Check again");
      await expect(missing).toBeHidden();
      await setup.fetchCatalogue();
      await expect.poll(() => fs.existsSync(path.join(chosen, dump.name))).toBe(true);
      expect(dumpsIn(electron.library.dumpsDir)).toEqual([]);
    },
  );
});

for (const scheme of ["light", "dark"] as const)
  test.describe(`with the ${scheme} scheme saved`, () => {
    const atHold = { themeSource: "" };
    test.use({
      diggaOptions: {
        config: { appearance: { colorScheme: scheme } },
        beforeRelease: async ({ electronApp }) => {
          atHold.themeSource = await electronApp.evaluate(
            ({ nativeTheme }) => nativeTheme.themeSource,
          );
        },
      },
    });

    test(
      `ELEC-10 nativeTheme follows the saved ${scheme} scheme before the window loads the app, and another one Settings saves at once`,
      { tag: ["@ELEC-10", "@P2", "@electron"] },
      async ({ electron }) => {
        const triage = new TriagePage(electron);
        const settings = new SettingsPage(electron);
        const other = scheme === "light" ? "dark" : "light";

        expect(atHold.themeSource).toBe(scheme);
        // Without the host's emulated scheme the page sees the system's, which nativeTheme sets.
        await electron.page.emulateMedia({ colorScheme: null });
        await electron.open();
        await expect(triage.record).toBeVisible();

        expect(
          await electron.page.evaluate(
            (expected) => matchMedia(`(prefers-color-scheme: ${expected})`).matches,
            scheme,
          ),
        ).toBe(true);

        await settings.open();
        await settings.chooseColorScheme(other);
        expect(
          await electron.electronApp.evaluate(({ nativeTheme }) => nativeTheme.themeSource),
        ).toBe(other);
        const overlays = (await electron.recorded()).titleBarOverlays;
        if (drawsButtonsOverToolbar(WINDOW_SYSTEM))
          expect(overlays.at(-1), "the buttons over the toolbar").toEqual(
            buttonOverlay(other === "dark"),
          );
        else expect(overlays).toEqual([]);
      },
    );
  });

test(
  "ELEC-11 the window's user agent is Chrome's and names neither Electron nor Digga",
  { tag: ["@ELEC-11", "@P1", "@electron"] },
  async ({ electron }) => {
    const triage = new TriagePage(electron);
    const queueRead = electron.page.waitForRequest((request) =>
      new URL(request.url()).pathname.startsWith("/api/queue"),
    );
    await electron.open();
    await expect(triage.record).toBeVisible();

    const userAgent = await electron.page.evaluate(() => navigator.userAgent);
    expect(userAgent).toMatch(/ Chrome\/\d+[\d.]* Safari\/[\d.]+$/);
    expect(userAgent).not.toMatch(/electron|digga/i);
    expect(await (await queueRead).headerValue("user-agent")).toBe(userAgent);
  },
);

/** What the app was like while its window's first navigation was held. */
interface HeldState {
  windows: number;
  contentsUrl: string;
  health: number;
  mainProcess: string;
  worker: string;
  releasedAfter: number;
}

const heldTest = test.extend<{ forbidden: CountingListener; held: HeldState }>({
  // oxlint-disable-next-line no-empty-pattern -- Playwright passes fixtures by destructuring.
  forbidden: async ({}, use) => {
    const listener = await countingListener();
    await use(listener);
    await listener.close();
  },
  // oxlint-disable-next-line no-empty-pattern -- Playwright passes fixtures by destructuring.
  held: async ({}, use) => {
    await use({
      windows: -1,
      contentsUrl: "",
      health: 0,
      mainProcess: "",
      worker: "",
      releasedAfter: 0,
    });
  },
  diggaOptions: async ({ diggaOptions, forbidden, held, testFolder }, use) => {
    const probe = path.join(testFolder, "connect-probe.mjs");
    fs.writeFileSync(probe, CONNECT_PROBE);
    await use({
      ...diggaOptions,
      beforeRelease: async ({ electronApp, url }) => {
        held.windows = electronApp.windows().length;
        held.contentsUrl = await electronApp.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()[0]!.webContents.getURL(),
        );
        const health = new URL("/api/health", url);
        health.hostname = "127.0.0.1";
        held.health = (await fetch(health, { redirect: "error" })).status;
        held.mainProcess = await electronApp.evaluate(
          (_electron, port) =>
            fetch(`http://127.0.0.1:${port}/`).then(
              () => "connected",
              (error: Error) =>
                error.cause instanceof Error ? error.cause.message : error.message,
            ),
          forbidden.port,
        );
        held.worker = await electronApp.evaluate(
          (_electron, { file, port }) => {
            const { Worker } = process.getBuiltinModule("node:worker_threads");
            const worker = new Worker(new URL(file), { workerData: { port } });
            return new Promise<string>((resolve) => worker.once("message", resolve));
          },
          { file: pathToFileURL(probe).href, port: forbidden.port },
        );
        held.releasedAfter = Date.now();
      },
    });
  },
});

heldTest(
  "ELEC-13 the held window loads nothing and the main process and its workers reach only the fakes; once released, the page has the routes and the fake player",
  { tag: ["@ELEC-13", "@P1", "@electron"] },
  async ({ electron, fakes, forbidden, held }) => {
    const triage = new TriagePage(electron);
    const refusal = `digga-e2e guard: refused a connection to 127.0.0.1:${forbidden.port}`;

    expect(held).toMatchObject({ windows: 0, contentsUrl: "", health: 200 });
    expect(held.mainProcess).toContain(refusal);
    expect(held.worker).toBe(`refused: ${refusal}`);
    expect(fakes.log.filter((request) => request.arrivedAt <= held.releasedAfter)).toEqual([]);

    await electron.open();
    await expect(triage.record).toBeVisible();
    await expect.poll(() => electron.youtube.players()).not.toEqual([]);
    const forbiddenUrl = `http://localhost:${forbidden.port}/`;
    electron.expectProblems({
      refused: [new RegExp(`^${forbiddenUrl}$`)],
      consoleErrors: [/^Failed to load resource: net::ERR_BLOCKED_BY_CLIENT/],
    });
    const fetched = await electron.page.evaluate(
      (url) =>
        fetch(url).then(
          () => "loaded",
          () => "failed",
        ),
      forbiddenUrl,
    );

    expect(fetched).toBe("failed");
    expect(electron.log.guard.refused).toEqual([forbiddenUrl]);
    expect(forbidden.connections()).toBe(0);
  },
);

/** A worker that connects to the port it is given and says how that went. */
const CONNECT_PROBE = `
import net from "node:net";
import { parentPort, workerData } from "node:worker_threads";
const socket = net.connect(workerData.port, "127.0.0.1");
socket.on("connect", () => {
  parentPort.postMessage("connected");
  socket.destroy();
});
socket.on("error", (error) => parentPort.postMessage("refused: " + error.message));
`;

/** Quits as Cmd+Q does: before-quit runs, and the app may ask first. */
async function requestQuit(electron: ElectronApp): Promise<void> {
  await electron.electronApp.evaluate(({ app }) => app.quit());
}

/** The bytes the download job has reported, which stop at a checkpoint the fake holds. */
async function downloadedBytes(electron: ElectronApp): Promise<number | null> {
  const { jobs } = await electron.api.get<JobsResponse>("/api/jobs");
  const download = jobs.find((job) => job.type === "dump_download");
  return download?.type === "dump_download" ? (download.progress?.receivedBytes ?? null) : null;
}

/** The value the app last gave the Dock's progress bar; undefined before it gave one. */
async function lastProgressBar(electron: ElectronApp): Promise<number | undefined> {
  return (await electron.recorded()).progressBars.at(-1)?.progress;
}

/** The releases the load kept, as the crate counts them. */
async function loadKept(electron: ElectronApp): Promise<number> {
  const progress = await loadProgress(electron);
  return (progress?.matched ?? 0) + (progress?.coverage ?? 0);
}

async function loadProgress(electron: ElectronApp): Promise<DumpLoadProgress | null> {
  const { jobs } = await electron.api.get<JobsResponse>("/api/jobs");
  const load = jobs.find((job) => job.type === "dump_load");
  return load?.type === "dump_load" ? load.progress : null;
}

/** Each job's type and status, newest first. */
async function jobStatuses(electron: ElectronApp): Promise<[string, string][]> {
  const { jobs } = await electron.api.get<JobsResponse>("/api/jobs");
  return jobs.map((job) => [job.type, job.status]);
}

function dumpsIn(folder: string): string[] {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder).filter((name) => name.endsWith(".xml.gz"));
}

/** The Window Controls Overlay API, which TypeScript's DOM library does not declare. */
interface WindowControlsOverlay {
  visible: boolean;
  getTitlebarAreaRect(): DOMRect;
}

/** Clicks an item of the app's menu bar as a user would, through the main process. */
async function clickMenuItem(electron: ElectronApp, menu: string, item: string): Promise<void> {
  await electron.electronApp.evaluate(
    ({ Menu }, labels) => {
      const top = Menu.getApplicationMenu()?.items.find((entry) => entry.label === labels.menu);
      const found = top?.submenu?.items.find((entry) => entry.label === labels.item);
      if (!found) throw new Error(`the menu has no ${labels.menu} › ${labels.item}`);
      found.click();
    },
    { menu, item },
  );
}

/** An address of this machine other than loopback, where a server bound to 127.0.0.1 is absent. */
function otherInterfaceAddress(): string | undefined {
  const addresses = Object.values(os.networkInterfaces()).flat();
  return addresses.find((address) => address?.family === "IPv4" && !address.internal)?.address;
}

function connects(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect(port, host);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

/**
 * Files the app's processes hold open for writing in the real home folder, where every userData
 * Electron could choose lies, outside the test's folder. The macOS caches and temp files the
 * system keeps for the Electron binary are in /var/folders, outside the home folder. lsof sees
 * the files open now, not those written and closed before.
 */
function writtenInHomeFolder(electron: ElectronApp, testFolder: string): string[] {
  const home = fs.realpathSync(os.userInfo().homedir);
  const folder = fs.realpathSync(testFolder);
  return openForWriting(electron.electronApp.process().pid!).filter(
    (file) => isInside(home, file) && !isInside(folder, file),
  );
}

/** The files a process and its children hold open for writing, from `lsof -F an`. */
function openForWriting(pid: number): string[] {
  const children = execFileSync("pgrep", ["-P", String(pid)], { encoding: "utf8" }).trim();
  const pids = [String(pid), ...children.split("\n").filter(Boolean)];
  const listing = execFileSync("lsof", ["-n", "-P", "-F", "an", "-p", pids.join(",")], {
    encoding: "utf8",
  });
  const files: string[] = [];
  let access = "";
  for (const line of listing.split("\n")) {
    if (line.startsWith("a")) access = line.slice(1);
    else if (line.startsWith("n/") && (access === "w" || access === "u")) files.push(line.slice(1));
  }
  return files;
}

function isInside(folder: string, file: string): boolean {
  const relative = path.relative(folder, file);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}
