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
 * window captured with macOS's own frame and shadow (docs/development/screenshots.md).
 */

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
/** The E2E preload: it refuses paths outside the run's folder, guards the main process's sockets and answers dialogs. */
const PRELOAD = fileURLToPath(
  new URL("../../tests/e2e/support/electron-preload.cjs", import.meta.url),
);
const START_TIMEOUT_MS = 30_000;
const execute = promisify(execFile);

/** A window's size in points. */
export interface WindowSize {
  width: number;
  height: number;
}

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
  window: WindowSize;
}

export interface LaunchOptions {
  appDir: string;
  environment: DiggaEnvironment;
  userDataDir: string;
  window: WindowSize;
  /** State given through the API once the server runs, before the window opens the page. */
  beforeOpen?: (api: AppApiClient) => Promise<void>;
}

/** Starts the app on the library, sizes its window and opens the page; returns once it shows. */
export async function launchApp({
  appDir,
  environment,
  userDataDir,
  window,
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
    await sizeWindow(electronApp, window);
    await electronApp.evaluate("globalThis.diggaE2e.release()");
    const page = await electronApp.firstWindow();
    // A reload before the first load ends aborts the app's loadURL(), and the app quits.
    await page.waitForLoadState("load", { timeout: START_TIMEOUT_MS });
    return { electronApp, page, api, output, window };
  } catch (error) {
    await electronApp.close().catch(() => {});
    throw new Error(`the Digga app did not start (${String(error)}):\n${output.all()}`);
  }
}

/** Runs the scenes in the app on the library, quitting it after them whatever happens. */
export async function withApp(
  options: Omit<LaunchOptions, "userDataDir">,
  run: (session: AppSession) => Promise<void>,
  keep: boolean,
): Promise<void> {
  const userData = path.join(path.dirname(options.environment.library.dataDir), "user-data");
  const session = await launchApp({ ...options, userDataDir: userData });
  try {
    await run(session);
  } catch (error) {
    let hint = "Run again with --keep to save the page on failure.";
    if (keep) {
      const failure = path.join(path.dirname(userData), "failure.png");
      try {
        await session.page.screenshot({ path: failure, timeout: 5000 });
        hint = `Page saved to ${failure}`;
      } catch {
        hint = "Could not capture the failed page.";
      }
    }
    throw new Error(`${String(error)}\n${hint}\nApp output:\n${session.output.all()}`);
  } finally {
    await quitApp(session);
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
async function sizeWindow(electronApp: ElectronApplication, wanted: WindowSize): Promise<void> {
  const size = await electronApp.evaluate(({ app, BrowserWindow }, target) => {
    const window = BrowserWindow.getAllWindows()[0]!;
    window.webContents.setAudioMuted(true);
    window.webContents.setBackgroundThrottling(false);
    window.setSize(target.width, target.height);
    window.center();
    app.hide();
    const [width, height] = window.getSize();
    return { width, height };
  }, wanted);
  if (size.width !== wanted.width || size.height !== wanted.height)
    throw new Error(
      `the window is ${size.width}×${size.height} points, not ${wanted.width}×${wanted.height}: ` +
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
 * A PNG of the window as macOS draws it, with its frame and, unless left out, its shadow. The
 * window is brought to the front first so its traffic lights show in colour, and hidden again
 * after. `screencapture` needs Screen Recording permission for the terminal that runs it.
 */
export async function photographWindow(
  { page, electronApp }: AppSession,
  file: string,
  options: { shadow: boolean },
): Promise<Buffer> {
  await page.evaluate("document.fonts.ready.then(() => true)");
  await page.evaluate(BEFORE_FRONT);
  const windowId = await electronApp.evaluate(async ({ app, BrowserWindow }) => {
    app.show();
    app.focus({ steal: true });
    await new Promise((resolve) => setTimeout(resolve, 400));
    return BrowserWindow.getAllWindows()[0]!.getMediaSourceId().split(":")[1]!;
  });
  await page.evaluate(KEEP_FOCUS);
  const withoutShadow = options.shadow ? [] : ["-o"];
  try {
    await execute("screencapture", ["-x", ...withoutShadow, "-t", "png", `-l${windowId}`, file]);
  } finally {
    await electronApp.evaluate(({ app }) => app.hide());
  }

  if (await page.evaluate<boolean>(END_INPUT_GUARD))
    throw new Error("unexpected keyboard input during capture. Run again without typing.");
  if (!fs.existsSync(file) || fs.statSync(file).size === 0)
    throw new Error("screencapture wrote nothing: allow Screen Recording for this terminal");
  const png = fs.readFileSync(file);
  fs.rmSync(file);
  return png;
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
  // Focusing the window selects the text of a field; the caret goes back to its end.
  if (focused instanceof HTMLInputElement && ["text", "search"].includes(focused.type))
    focused.setSelectionRange(focused.value.length, focused.value.length);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
})()`;

const END_INPUT_GUARD = `
  removeEventListener("keydown", globalThis.diggaBlockInput, true);
  globalThis.diggaInterrupted;
`;

function stringVariables(variables: NodeJS.ProcessEnv): Record<string, string> {
  const defined = Object.entries(variables).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  );
  return Object.fromEntries(defined);
}
