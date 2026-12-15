import type { MenuItemConstructorOptions } from "electron";
import { describe, expect, it } from "vite-plus/test";
import { contextMenuTemplate } from "../electron/context-menu.ts";
import { linkTarget } from "../electron/links.ts";
import { menuTemplate } from "../electron/menu.ts";
import { buttonOverlay, drawsButtonsOverToolbar, titleBarOptions } from "../electron/title-bar.ts";
import {
  fitWorkArea,
  parseWindowState,
  reachableBounds,
  stableBounds,
} from "../electron/window-state.ts";

const APP = "http://localhost:51234";

describe("links in the window", () => {
  it("keeps the app's own pages, sends http(s) elsewhere to the browser, and opens nothing else", () => {
    expect(linkTarget(`${APP}/#/settings/discogs`, APP)).toBe("app");
    expect(linkTarget(`${APP}/api/export/verdicts.csv`, APP)).toBe("app");
    expect(linkTarget("https://www.discogs.com/release/1201", APP)).toBe("external");
    expect(linkTarget("http://localhost:3456/", APP)).toBe("external");
    expect(linkTarget("http://127.0.0.1:51234/", APP)).toBe("external");
    expect(linkTarget("file:///etc/passwd", APP)).toBe("other");
    expect(linkTarget("javascript:alert(1)", APP)).toBe("other");
    expect(linkTarget("not a url", APP)).toBe("other");
  });
});

describe("the menu", () => {
  const shown: string[] = [];
  let keysShown = 0;
  const actions = { show: (route: string) => shown.push(route), showKeys: () => (keysShown += 1) };
  const template = menuTemplate(actions, { platform: "darwin", developer: false });
  const submenu = (menus: MenuItemConstructorOptions[], label: string) =>
    menus.find((menu) => (menu.label ?? menu.role) === label)
      ?.submenu as MenuItemConstructorOptions[];
  const click = (item: MenuItemConstructorOptions | undefined) =>
    (item?.click as (() => void) | undefined)?.();
  const names = (items: MenuItemConstructorOptions[]) =>
    items.map((item) => item.label ?? item.role ?? item.type);

  it("has an app's menus: Edit for copy and paste in text fields, View for the pages", () => {
    expect(names(template)).toEqual([
      "appMenu",
      "fileMenu",
      "editMenu",
      "View",
      "Library",
      "windowMenu",
    ]);
    const linux = menuTemplate(actions, { platform: "linux", developer: false });
    expect(names(linux)).toEqual(["File", "editMenu", "View", "Library", "windowMenu"]);
    expect(names(submenu(linux, "File"))).toEqual(["Settings…", "separator", "quit"]);
  });

  it("opens the Settings tab that starts each job, and Settings itself from the app menu", () => {
    shown.length = 0;
    for (const item of submenu(template, "Library")) click(item);
    click(submenu(template, "appMenu").find((item) => item.label === "Settings…"));

    expect(shown).toEqual([
      "#/settings/library",
      "#/settings/discogs",
      "#/settings/backups",
      "#/settings",
    ]);
  });

  it("shows the pages and the keys from View, with Reload and the developer tools only in development", () => {
    shown.length = 0;
    const view = submenu(template, "View");
    expect(names(view)).toEqual([
      "Triage",
      "Twelves",
      "Shop",
      "separator",
      "Keys",
      "separator",
      "togglefullscreen",
    ]);
    for (const item of view) click(item);
    expect(shown).toEqual(["#/triage", "#/twelves", "#/shop"]);
    expect(keysShown).toBe(1);
    // A modifier on each: a menu accelerator without one would take the key from text fields.
    expect(view.flatMap((item) => (item.accelerator ? [item.accelerator] : []))).toEqual([
      "CommandOrControl+1",
      "CommandOrControl+2",
      "CommandOrControl+3",
      "CommandOrControl+/",
    ]);

    const developer = menuTemplate(actions, { platform: "darwin", developer: true });
    expect(names(submenu(developer, "View")).slice(-3)).toEqual([
      "separator",
      "reload",
      "toggleDevTools",
    ]);
  });
});

describe("the context menu", () => {
  const editFlags = {
    canUndo: false,
    canRedo: false,
    canCut: true,
    canCopy: true,
    canPaste: true,
    canDelete: true,
    canSelectAll: true,
    canEditRichly: false,
  };

  it("edits in a text field, copies selected text, and shows nothing elsewhere", () => {
    const field = contextMenuTemplate({ isEditable: true, selectionText: "", editFlags });
    expect(field.map((item) => item.role ?? item.type)).toEqual([
      "cut",
      "copy",
      "paste",
      "separator",
      "selectAll",
    ]);
    const selected = contextMenuTemplate({
      isEditable: false,
      selectionText: "Konflikt",
      editFlags,
    });
    expect(selected.map((item) => item.role)).toEqual(["copy"]);
    expect(contextMenuTemplate({ isEditable: false, selectionText: " ", editFlags })).toEqual([]);
  });

  it("disables what the field cannot do", () => {
    const empty = contextMenuTemplate({
      isEditable: true,
      selectionText: "",
      editFlags: { ...editFlags, canCut: false, canCopy: false },
    });
    expect(empty.filter((item) => item.enabled === false).map((item) => item.role)).toEqual([
      "cut",
      "copy",
    ]);
  });
});

describe("the title bar", () => {
  const linux = (currentDesktop: string[]) => ({ platform: "linux" as const, currentDesktop });

  it("is the toolbar on macOS, under the traffic lights macOS draws", () => {
    expect(titleBarOptions({ platform: "darwin", currentDesktop: [] }, true)).toEqual({
      titleBarStyle: "hidden",
      titleBarOverlay: { height: 52 },
      trafficLightPosition: { x: 20, y: 19 },
    });
  });

  it("is the toolbar under KDE Plasma and GNOME, with buttons in the scheme's colours", () => {
    expect(drawsButtonsOverToolbar(linux(["KDE"]))).toBe(true);
    expect(drawsButtonsOverToolbar(linux(["ubuntu", "GNOME"]))).toBe(true);
    expect(titleBarOptions(linux(["KDE"]), true)).toEqual({
      titleBarStyle: "hidden",
      titleBarOverlay: { color: "#00000000", symbolColor: "#ebe5d4", height: 52 },
    });
    expect(buttonOverlay(false)).toEqual({
      color: "#00000000",
      symbolColor: "#1c1a15",
      height: 52,
    });
  });

  it("puts the Windows caption buttons on the toolbar and follows Appearance", () => {
    const windows = { platform: "win32" as const, currentDesktop: [] };
    expect(drawsButtonsOverToolbar(windows)).toBe(true);
    for (const dark of [true, false]) {
      expect(titleBarOptions(windows, dark)).toEqual({
        titleBarStyle: "hidden",
        titleBarOverlay: buttonOverlay(dark),
      });
    }
  });

  it("is the system's elsewhere, where a tiling window manager may draw none", () => {
    expect(titleBarOptions(linux(["sway"]), true)).toEqual({});
    expect(titleBarOptions(linux([]), false)).toEqual({});
    expect(drawsButtonsOverToolbar({ platform: "darwin", currentDesktop: ["KDE"] })).toBe(false);
  });
});

describe("the window's size and place", () => {
  const display = { x: 0, y: 0, width: 1512, height: 944 };
  const minimum = { width: 1080, height: 680 };

  it("keeps the caption and verdicts on screen after undocking or changing scale", () => {
    const laptop = { x: -1280, y: 40, width: 1280, height: 672 };
    expect(fitWorkArea({ x: -1400, y: 60, width: 1440, height: 900 }, laptop)).toEqual(laptop);
    const moved = { x: -1100, y: 20, width: 1090, height: 650 };
    expect(fitWorkArea(moved, laptop)).toEqual({ ...moved, y: 40 });
    expect(fitWorkArea({ ...moved, x: -300, y: 500 }, laptop)).toEqual({
      ...moved,
      x: -1090,
      y: 62,
    });
  });

  it("keeps fractional scaling from growing the window but saves a move and resize", () => {
    const requested = { x: 120, y: 80, width: 1200, height: 760 };
    const opened = { ...requested, width: 1201, height: 761 };
    expect(stableBounds(requested, opened, opened)).toEqual(requested);
    const changed = { x: 240, height: 800 };
    expect(stableBounds(requested, opened, { ...opened, ...changed })).toEqual({
      ...requested,
      ...changed,
    });
  });

  it("reads only a state the app wrote", () => {
    const bounds = { x: 10, y: 40, width: 1200, height: 800 };
    expect(parseWindowState({ bounds, maximized: true })).toEqual({ bounds, maximized: true });
    expect(parseWindowState({ bounds, maximized: "yes" })).toBeNull();
    expect(parseWindowState({ bounds: { ...bounds, width: "1200" }, maximized: false })).toBeNull();
    expect(parseWindowState(null)).toBeNull();
  });

  it("restores the bounds while a display shows the window's top edge, at least the minimum size", () => {
    expect(
      reachableBounds({ x: 100, y: 50, width: 1200, height: 800 }, [display], minimum),
    ).toEqual({
      x: 100,
      y: 50,
      width: 1200,
      height: 800,
    });
    expect(reachableBounds({ x: 100, y: 50, width: 600, height: 400 }, [display], minimum)).toEqual(
      {
        x: 100,
        y: 50,
        width: 1080,
        height: 680,
      },
    );
  });

  it("forgets bounds on a display that is gone or with the top edge out of reach", () => {
    expect(
      reachableBounds({ x: 2000, y: 50, width: 1200, height: 800 }, [display], minimum),
    ).toBeNull();
    expect(
      reachableBounds({ x: 1450, y: 50, width: 1200, height: 800 }, [display], minimum),
    ).toBeNull();
    expect(
      reachableBounds({ x: 100, y: -500, width: 1200, height: 800 }, [display], minimum),
    ).toBeNull();
    const external = { x: 1512, y: 0, width: 2560, height: 1440 };
    expect(
      reachableBounds({ x: 2000, y: 50, width: 1200, height: 800 }, [display, external], minimum),
    ).not.toBeNull();
  });
});
