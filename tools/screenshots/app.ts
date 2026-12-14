import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { _electron, type ElectronApplication, expect, type Page } from "@playwright/test";
import type { Config } from "../../src/shared/config.ts";
import { AppApiClient } from "../../tests/e2e/support/app.ts";
import {
  assertInside,
  collectOutput,
  type CollectedOutput,
  type DiggaEnvironment,
  diggaVariables,
} from "../../tests/e2e/support/spawn.ts";
import { updateConfig } from "../../tests/e2e/support/templates.ts";

/**
 * The Digga app as the screenshots see it: Electron's main process from a copy of the
 * repository's sources with a client built for the run, a window of the README's size, and the
 * window captured with macOS's own frame and shadow (docs/SCREENSHOTS.md).
 */

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
/** The E2E preload: it refuses paths outside the run's folder, guards the main process's sockets and answers dialogs. */
const PRELOAD = fileURLToPath(
  new URL("../../tests/e2e/support/electron-preload.cjs", import.meta.url),
);
const START_TIMEOUT_MS = 30_000;
const execute = promisify(execFile);

/** The window, in points, as the README's screenshots have it. */
export const WINDOW = { width: 1670, height: 1044 };
/** The picture: the window, its shadow below and around it, and transparency beyond. */
export const PICTURE = { width: 1800, height: 1174, windowLeft: 65, windowTop: 44 };
const WEBP_QUALITY = 0.92;

/**
 * A copy of what the Electron app runs: electron/ and src/, whose server serves the dist/ beside
 * them, build/ with the icon, and package.json. dist/ is built here, so the repository's own
 * dist/ stays as it is.
 */
export async function prepareAppCopy(appDir: string): Promise<void> {
  for (const folder of ["electron", "src", "build"])
    fs.cpSync(path.join(REPOSITORY, folder), path.join(appDir, folder), { recursive: true });
  fs.copyFileSync(path.join(REPOSITORY, "package.json"), path.join(appDir, "package.json"));
  fs.symlinkSync(path.join(REPOSITORY, "node_modules"), path.join(appDir, "node_modules"), "dir");
  const vp = path.join(REPOSITORY, "node_modules", ".bin", "vp");
  await execute(vp, ["build", "--outDir", path.join(appDir, "dist"), "--emptyOutDir"], {
    cwd: REPOSITORY,
    maxBuffer: 16 * 1024 * 1024,
  });
}

export interface AppSession {
  electronApp: ElectronApplication;
  page: Page;
  api: AppApiClient;
  output: CollectedOutput;
}

export interface LaunchOptions {
  appDir: string;
  environment: DiggaEnvironment;
  userDataDir: string;
  /** State given through the API once the server runs, before the window opens the page. */
  beforeOpen?: (api: AppApiClient) => Promise<void>;
}

/** Starts the app on the library, sizes its window and opens the page; returns once it shows. */
export async function launchApp({
  appDir,
  environment,
  userDataDir,
  beforeOpen,
}: LaunchOptions): Promise<AppSession> {
  assertInside(environment.root, userDataDir, "--user-data-dir");
  const electronApp = await _electron.launch({
    args: [
      "-r",
      PRELOAD,
      appDir,
      `--user-data-dir=${userDataDir}`,
      "--use-mock-keychain",
      "--password-store=basic",
      "--allow-pre-commit-input",
    ],
    cwd: environment.cwd,
    env: {
      ...stringVariables(diggaVariables(environment)),
      DIGGA_LOG_LEVEL: "info",
      DIGGA_E2E_TEMP_ROOT: environment.root,
      DIGGA_E2E_DOWNLOADS_DIR: path.join(environment.root, "downloads"),
    },
    timeout: START_TIMEOUT_MS,
  });
  const output = collectOutput(electronApp.process());
  try {
    // The preload's start, heldUrl and release, as the E2E host calls them (hosts/electron.ts).
    await electronApp.evaluate("globalThis.diggaE2e.start()");
    const url = await electronApp.evaluate<string>("globalThis.diggaE2e.heldUrl");
    const api = new AppApiClient(Number(new URL(url).port));
    await beforeOpen?.(api);
    await sizeWindow(electronApp);
    await electronApp.evaluate("globalThis.diggaE2e.release()");
    const page = await electronApp.firstWindow();
    // A reload before the first load ends aborts the app's loadURL(), and the app quits.
    await page.waitForLoadState("load", { timeout: START_TIMEOUT_MS });
    return { electronApp, page, api, output };
  } catch (error) {
    await electronApp.close().catch(() => {});
    throw new Error(`the Digga app did not start (${String(error)}):\n${output.all()}`);
  }
}

/** Quits through the app, which stops the server and closes the database. */
export async function quitApp(session: AppSession): Promise<void> {
  // Playwright no longer answers process() once the app has gone.
  const child = session.electronApp.process();
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((resolve) => child.once("exit", resolve));
  const timeout = setTimeout(() => child.kill(), 15_000);
  try {
    await session.electronApp.evaluate(({ app }) => app.quit()).catch(() => {});
    await exited;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Sizes the window and mutes its sound: the videos play while the scenes wait for them. macOS
 * keeps a window within its display, so a display smaller than the window, in points, cannot
 * take the screenshots. The app stays hidden between captures, so keys typed in other apps
 * never reach it, and keeps its timers running at full speed while hidden.
 */
async function sizeWindow(electronApp: ElectronApplication): Promise<void> {
  const size = await electronApp.evaluate(({ app, BrowserWindow }, wanted) => {
    const window = BrowserWindow.getAllWindows()[0]!;
    window.webContents.setAudioMuted(true);
    window.webContents.setBackgroundThrottling(false);
    window.setSize(wanted.width, wanted.height);
    window.center();
    app.hide();
    const [width, height] = window.getSize();
    return { width, height };
  }, WINDOW);
  if (size.width !== WINDOW.width || size.height !== WINDOW.height)
    throw new Error(
      `the window is ${size.width}×${size.height} points, not ${WINDOW.width}×${WINDOW.height}: ` +
        "use a display with room for it",
    );
}

/**
 * The scheme the app starts in, written into the library's settings before it starts: a change
 * after Triage has started a session reloads the page, which then offers to resume it.
 */
export function startInColorScheme(environment: DiggaEnvironment, scheme: "light" | "dark"): void {
  updateConfig(environment.library.configFile, (config) => ({
    ...config,
    appearance: { colorScheme: scheme },
  }));
}

/** The scheme the screenshot shows: saved as the Appearance setting, then the page reloaded. */
export async function useColorScheme(session: AppSession, scheme: "light" | "dark"): Promise<void> {
  const config = await session.api.get<Config>("/api/settings");
  if (config.appearance.colorScheme === scheme) return;
  await session.api.send("PUT", "/api/settings", {
    ...config,
    appearance: { colorScheme: scheme },
  });
  await session.page.reload();
  await expect(session.page.locator(`html[data-color-scheme="${scheme}"]`)).toBeAttached();
}

/**
 * The window as macOS draws it, frame and shadow included, brought to the front first so its
 * traffic lights show in colour, and hidden again after. `screencapture` needs Screen Recording
 * permission for the terminal that runs it.
 */
export async function captureWindow(session: AppSession, file: string): Promise<void> {
  const { page, electronApp } = session;
  await page.evaluate("document.fonts.ready.then(() => true)");
  await page.evaluate(BEFORE_FRONT);
  const windowId = await electronApp.evaluate(async ({ app, BrowserWindow }) => {
    app.show();
    app.focus({ steal: true });
    await new Promise((resolve) => setTimeout(resolve, 400));
    return BrowserWindow.getAllWindows()[0]!.getMediaSourceId().split(":")[1]!;
  });
  await page.evaluate(KEEP_FOCUS);
  const png = `${file}.png`;
  try {
    await execute("screencapture", ["-x", "-t", "png", `-l${windowId}`, png]);
  } finally {
    await electronApp.evaluate(({ app }) => app.hide());
  }

  if (await page.evaluate<boolean>(END_INPUT_GUARD))
    throw new Error("unexpected keyboard input during capture. Run again without typing.");
  if (!fs.existsSync(png) || fs.statSync(png).size === 0)
    throw new Error("screencapture wrote nothing: allow Screen Recording for this terminal");
  fs.writeFileSync(file, await encodePicture(page, fs.readFileSync(png)));
  fs.rmSync(png);
}

// While the window has focus, block accidental typing without recording the keys.
const BEFORE_FRONT = `
  globalThis.diggaFocused = document.activeElement;
  globalThis.diggaInterrupted = false;
  globalThis.diggaBlockInput = (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    globalThis.diggaInterrupted = true;
  };
  addEventListener("keydown", globalThis.diggaBlockInput, true);
`;

/**
 * Runs in the page once the window is in front. Coming to the front focuses the page's first
 * control when nothing had the focus, which would draw a focus ring there; the focus goes back to
 * where the scene left it before the window is captured.
 */
const KEEP_FOCUS = `(async () => {
  const focused = globalThis.diggaFocused;
  if (document.activeElement !== focused) {
    if (focused === document.body) document.activeElement?.blur();
    else focused?.focus();
  }
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
})()`;

const END_INPUT_GUARD = `
  removeEventListener("keydown", globalThis.diggaBlockInput, true);
  globalThis.diggaInterrupted;
`;

/**
 * Runs in the page: scales the capture to points, places the window where the README's pictures
 * have it, and encodes the picture as WebP. Chromium encodes WebP, which the system's tools do
 * not, so the run needs no image tools. A blob read through createImageBitmap needs no URL, which
 * the page's content security policy would refuse.
 */
const ENCODE_IN_PAGE = `async ({ png, picture, window: size, quality }) => {
  const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const source = new OffscreenCanvas(image.width, image.height).getContext("2d");
  source.drawImage(image, 0, 0);
  const pixels = source.getImageData(0, 0, image.width, image.height).data;
  let left = image.width, top = image.height, right = -1, bottom = -1;
  for (let y = 0; y < image.height; y += 1)
    for (let x = 0; x < image.width; x += 1)
      if (pixels[(y * image.width + x) * 4 + 3] === 255) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
  const scale = (right - left + 1) / size.width;
  if (Math.abs((bottom - top + 1) / scale - size.height) > 2)
    throw new Error("the capture's window is " + (right - left + 1) + "×" + (bottom - top + 1) + " pixels");
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, picture.windowLeft - left / scale, picture.windowTop - top / scale,
    image.width / scale, image.height / scale);
  const blob = await canvas.convertToBlob({ type: "image/webp", quality });
  const encoded = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let index = 0; index < encoded.length; index += 0x8000)
    text += String.fromCharCode(...encoded.subarray(index, index + 0x8000));
  return btoa(text);
}`;

async function encodePicture(page: Page, png: Buffer): Promise<Buffer> {
  const options = {
    png: png.toString("base64"),
    picture: PICTURE,
    window: WINDOW,
    quality: WEBP_QUALITY,
  };
  const encoded = await page.evaluate<string>(`(${ENCODE_IN_PAGE})(${JSON.stringify(options)})`);
  return Buffer.from(encoded, "base64");
}

function stringVariables(variables: NodeJS.ProcessEnv): Record<string, string> {
  const defined = Object.entries(variables).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  );
  return Object.fromEntries(defined);
}
