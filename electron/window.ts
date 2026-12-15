import {
  app,
  BrowserWindow,
  Menu,
  nativeTheme,
  type Rectangle,
  screen,
  type Session,
  shell,
} from "electron";
import type { Logger } from "../src/server/logger.ts";
import { contextMenuTemplate } from "./context-menu.ts";
import { saveDialogOptions } from "./downloads.ts";
import { linkTarget } from "./links.ts";
import {
  buttonOverlay,
  drawsButtonsOverToolbar,
  titleBarOptions,
  type WindowSystem,
} from "./title-bar.ts";
import {
  fitWorkArea,
  reachableBounds,
  readWindowState,
  saveWindowState,
  stableBounds,
} from "./window-state.ts";

export interface WindowOptions {
  /** The server's localhost address. */
  url: string;
  logger: Logger;
  /** Where the window's size and position are kept between starts. */
  stateFile: string;
  /** The window's own icon for Windows and Linux. */
  icon?: string;
  /** XDG_CURRENT_DESKTOP's names, which decide the title bar on Linux (electron/title-bar.ts). */
  currentDesktop: string[];
}

const DEFAULT_SIZE = { width: 1440, height: 900 };
/** Wide enough that Triage keeps its two columns and the toolbar one row (the page stacks below 980 px). */
const MINIMUM_SIZE = { width: 1080, height: 680 };
/** The page's ground (--bg in styles.css), so the window shows no white before the first paint. */
const GROUND = { dark: "#161618", light: "#eee9dc" };

/**
 * The window shows the app's own pages only. It has no Node and no preload: the renderer is the
 * browser client and reaches the server over HTTP. Links elsewhere open in the user's browser.
 */
export async function openWindow({
  url,
  logger,
  stateFile,
  icon,
  currentDesktop,
}: WindowOptions): Promise<BrowserWindow> {
  const system: WindowSystem = { platform: process.platform, currentDesktop };
  const saved = readWindowState(stateFile);
  const bounds = windowBounds(saved?.bounds ?? null);
  const window = new BrowserWindow({
    ...bounds,
    minWidth: Math.min(MINIMUM_SIZE.width, bounds.width),
    minHeight: Math.min(MINIMUM_SIZE.height, bounds.height),
    show: false,
    title: "Digga",
    icon,
    backgroundColor: nativeTheme.shouldUseDarkColors ? GROUND.dark : GROUND.light,
    ...titleBarOptions(system, nativeTheme.shouldUseDarkColors),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      autoplayPolicy: "no-user-gesture-required",
    },
  });
  const opened = window.getNormalBounds();
  if (saved?.maximized) window.maximize();
  // Keep the menu for accelerators and editing. Auto-hide would bring it back on Alt.
  if (process.platform !== "darwin") window.setMenuBarVisibility(false);
  if (drawsButtonsOverToolbar(system)) matchButtonsToScheme(window);
  window.once("ready-to-show", () => window.show());
  window.on("close", () => {
    const closed = window.getNormalBounds();
    const normal =
      process.platform === "win32"
        ? stableBounds({ ...opened, ...bounds }, opened, closed)
        : closed;
    saveWindowState(stateFile, { bounds: normal, maximized: window.isMaximized() }, logger);
  });
  window.webContents.on("context-menu", (_event, params) => {
    const template = contextMenuTemplate(params);
    if (template.length > 0) Menu.buildFromTemplate(template).popup({ window });
  });
  keepToApp(window, new URL(url).origin, logger);
  // localhost, not 127.0.0.1: YouTube refuses some embeds on IP-address origins.
  await window.loadURL(url);
  return window;
}

/** The saved bounds while a display still shows the window, else the default size, centred. */
function windowBounds(saved: Rectangle | null): Electron.Size & Partial<Electron.Point> {
  const workAreas = screen.getAllDisplays().map((display) => display.workArea);
  const reachable = saved ? reachableBounds(saved, workAreas, MINIMUM_SIZE) : null;
  if (process.platform !== "win32") return reachable ?? DEFAULT_SIZE;
  if (reachable) return fitWorkArea(reachable, screen.getDisplayMatching(reachable).workArea);
  const area = screen.getPrimaryDisplay().workArea;
  return {
    width: Math.min(DEFAULT_SIZE.width, area.width),
    height: Math.min(DEFAULT_SIZE.height, area.height),
  };
}

/**
 * The buttons drawn over the toolbar follow the scheme, which the system or Settings > Appearance
 * changes while the window is open (through the desktop, electron/desktop.ts).
 */
function matchButtonsToScheme(window: BrowserWindow): void {
  const match = () => window.setTitleBarOverlay(buttonOverlay(nativeTheme.shouldUseDarkColors));
  nativeTheme.on("updated", match);
  window.once("closed", () => nativeTheme.off("updated", match));
}

/** No page gets a permission it asks for, and every download asks where to save. */
export function secureSession(session: Session, logger: Logger): void {
  session.setPermissionRequestHandler((_contents, permission, callback) => {
    logger.debug(`denied the page's request for ${permission}`);
    callback(false);
  });
  session.on("will-download", (_event, item) => {
    // Without a save path Electron asks the user where to save, starting here.
    item.setSaveDialogOptions(
      saveDialogOptions(item.getFilename(), () => app.getPath("downloads"), logger),
    );
    item.once("done", (_doneEvent, state) => {
      logger.info(
        `download of ${item.getFilename()} ${state}: ${item.getSavePath() || "not saved"}`,
      );
    });
  });
}

/** New windows and navigation away from the app go to the user's browser, or nowhere. */
function keepToApp(window: BrowserWindow, appOrigin: string, logger: Logger): void {
  window.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url, appOrigin, logger);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event) => {
    if (linkTarget(event.url, appOrigin) === "app") return;
    event.preventDefault();
    openOutside(event.url, appOrigin, logger);
  });
}

function openOutside(url: string, appOrigin: string, logger: Logger): void {
  if (linkTarget(url, appOrigin) !== "external") {
    logger.warn(`refused to open ${url}`);
    return;
  }
  logger.info(`opening ${url} in the browser`);
  shell.openExternal(url).catch((error: unknown) => logger.warn(`could not open ${url}`, error));
}
