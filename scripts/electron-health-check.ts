/**
 * The fused release build's health check (docs/e2e/ELECTRON.md#product-integration-requirements):
 * Playwright cannot attach to a build without the inspector, so this starts the app with no
 * preload and no hold, on an empty library in a new temp folder, with the fake services' URLs and
 * an isolated environment. It passes when the app logs "listening on",
 * answers GET /api/health and shuts down cleanly. `vp run electron:package` runs it after packaging
 * on the macOS app, the unpacked Windows executable or the Linux AppImage.
 *
 *   node scripts/electron-health-check.ts [path/to/Digga.app | path/to/Digga.AppImage | path/to/Digga.exe]
 */
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { HOST_RESOLVER_RULES } from "../tests/e2e/support/browser-guard.ts";
import { SESSION_VARIABLES, parentVariables } from "../tests/e2e/support/spawn.ts";
import { FakeServices } from "../tools/dev/fake-services.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const START_TIMEOUT_MS = 30_000;
/** As in the E2E host: a server that does not stop is a failure. */
const STOP_TIMEOUT_MS = 15_000;
/**
 * Electron's own exit after its server has stopped, which took seconds at high loads; the check
 * kills it after this and says so, as the E2E host does (docs/e2e/ELECTRON.md#quitting).
 */
const EXIT_TIMEOUT_MS = 10_000;
const POLL_MS = 100;
const STARTED = performance.now();

interface Launch {
  executable: string;
  args: string[];
  env: Record<string, string>;
  cwd: string;
  logFile: string;
}

const app = path.resolve(process.argv[2] ?? releaseBuild());
const executable = executableOf(app);
if (!fs.existsSync(executable))
  throw new Error(`${executable} does not exist; run \`vp run electron:package\` first`);

const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "digga-health-")));
const fakes = await FakeServices.start();
try {
  const launch = isolatedLaunch(executable, folder, fakes);
  refuseOutside(launch, folder);
  printLaunch(launch);
  await checkHealth(launch);
  if (fakes.violations.length > 0) throw new Error(`the fakes saw: ${fakes.violations.join("; ")}`);
  console.log(`electron-health-check: ${app} started, answered /api/health and stopped`);
  fs.rmSync(folder, { recursive: true, force: true });
} catch (error) {
  console.error(`electron-health-check: failed; the run's folder is ${folder}`);
  throw error;
} finally {
  await fakes.stop();
}

/** What `vp run electron:package` writes on this system (scripts/package-electron.ts). */
function releaseBuild(): string {
  if (process.platform === "darwin") return path.join(ROOT, "release", "mac-arm64", "Digga.app");
  if (process.platform === "win32") return path.join(ROOT, "release", "win-unpacked", "Digga.exe");
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")) as {
    version: string;
  };
  return path.join(ROOT, "release", `Digga-${version}.AppImage`);
}

/** A macOS bundle runs its executable; an AppImage runs itself. */
function executableOf(build: string): string {
  if (build.endsWith(".app")) return path.join(build, "Contents", "MacOS", "Digga");
  return build;
}

function sessionEnvironment(folder: string): Record<string, string> {
  if (process.platform !== "win32")
    return { ...parentVariables(SESSION_VARIABLES), PATH: "/usr/bin:/bin" };
  const home = path.join(folder, "home");
  return {
    ...parentVariables(["SYSTEMROOT", "WINDIR"]),
    USERPROFILE: home,
    APPDATA: path.join(home, "AppData", "Roaming"),
    LOCALAPPDATA: path.join(home, "AppData", "Local"),
    TEMP: path.join(folder, "tmp"),
    TMP: path.join(folder, "tmp"),
  };
}

/** Every path the app is given lies in the run's folder; the services are the fakes. */
function isolatedLaunch(executable: string, folder: string, fakes: FakeServices): Launch {
  const inFolder = (name: string) => path.join(folder, name);
  for (const name of ["home", "tmp", "library", "cwd", "user-data"]) fs.mkdirSync(inFolder(name));
  return {
    executable,
    args: [
      `--user-data-dir=${inFolder("user-data")}`,
      "--use-mock-keychain",
      "--password-store=basic",
      HOST_RESOLVER_RULES,
    ],
    env: {
      ...sessionEnvironment(folder),
      HOME: inFolder("home"),
      TMPDIR: `${inFolder("tmp")}/`,
      LANG: "en_US.UTF-8",
      TZ: "UTC",
      DIGGA_DATA_DIR: inFolder("library"),
      DIGGA_DUMPS_DIR: inFolder("dumps"),
      DIGGA_CONFIG_FILE: path.join(inFolder("config"), "digga.config.json"),
      DIGGA_DUMPS_URL: fakes.urls.dataDumps,
      DIGGA_DISCOGS_API_URL: fakes.urls.discogsApi,
      DIGGA_YOUTUBE_OEMBED_URL: fakes.urls.youtubeOembed,
    },
    cwd: inFolder("cwd"),
    logFile: path.join(inFolder("user-data"), "digga.log"),
  };
}

/**
 * With productName "Digga" the app's default userData and library are the owner's, so nothing
 * starts unless every path it gets is in the run's folder and each URL is a loopback one.
 */
function refuseOutside(launch: Launch, folder: string): void {
  const userData = launch.args.find((arg) => arg.startsWith("--user-data-dir="));
  const paths: Record<string, string | undefined> = {
    "--user-data-dir": userData?.slice("--user-data-dir=".length),
    cwd: launch.cwd,
    HOME: launch.env.HOME,
    TMPDIR: launch.env.TMPDIR,
    DIGGA_DATA_DIR: launch.env.DIGGA_DATA_DIR,
    DIGGA_DUMPS_DIR: launch.env.DIGGA_DUMPS_DIR,
    DIGGA_CONFIG_FILE: launch.env.DIGGA_CONFIG_FILE,
  };
  for (const [name, value] of Object.entries(paths)) {
    const relative = value === undefined ? ".." : path.relative(folder, value);
    if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative))
      throw new Error(`refused to start: ${name} (${value}) is not inside ${folder}`);
  }
  for (const [name, value] of Object.entries(launch.env))
    if (name.endsWith("_URL") && new URL(value).hostname !== "127.0.0.1")
      throw new Error(`refused to start: ${name} (${value}) is not a loopback address`);
}

function printLaunch(launch: Launch): void {
  console.log("electron-health-check: environment");
  for (const [name, value] of Object.entries(launch.env)) console.log(`  ${name}=${value}`);
  console.log(`electron-health-check: in ${launch.cwd}, running`);
  console.log(`  ${[launch.executable, ...launch.args].join(" ")}`);
}

/** Starts the app, waits for its server, asks for its health and stops it, killing it on a failure. */
async function checkHealth(launch: Launch): Promise<void> {
  const child = spawn(launch.executable, launch.args, {
    env: launch.env,
    cwd: launch.cwd,
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr?.on("data", (chunk) => (stderr += String(chunk)));
  try {
    const origin = await waitForListening(launch.logFile, child);
    const health: unknown = await (await fetch(`${origin}/api/health`)).json();
    if (JSON.stringify(health) !== JSON.stringify({ ok: true, name: "digga" }))
      throw new Error(`GET /api/health answered ${JSON.stringify(health)}`);
    console.log(
      `electron-health-check: ${origin}/api/health answered ${JSON.stringify(health)} after ${elapsed()}`,
    );
    await stop(child, launch.logFile);
  } catch (error) {
    child.kill("SIGKILL");
    const log = fs.existsSync(launch.logFile) ? fs.readFileSync(launch.logFile, "utf8") : "";
    console.error(`--- digga.log\n${log}--- stderr\n${stderr}`);
    throw error;
  }
}

/** The packaged app logs to userData/digga.log only; its first line names the server's address. */
async function waitForListening(logFile: string, child: ChildProcess): Promise<string> {
  const listening = await waitForLogLine(logFile, /listening on (http:\/\/127\.0\.0\.1:\d+)$/m, {
    child,
    timeoutMs: START_TIMEOUT_MS,
  });
  return listening[1]!;
}

/**
 * A window close or SIGTERM quits through before-quit, which stops the server, closes the database and logs
 * "stopped"; then Electron exits.
 */
async function stop(child: ChildProcess, logFile: string): Promise<void> {
  const exited = new Promise<number | null>((resolve) => child.once("exit", resolve));
  if (process.platform === "win32") closeWindow(child);
  else child.kill("SIGTERM");
  await waitForLogLine(logFile, /\] stopped$/m, { child: null, timeoutMs: STOP_TIMEOUT_MS });
  console.log(`electron-health-check: the server stopped after ${elapsed()}`);
  const code = await Promise.race([exited, sleep(EXIT_TIMEOUT_MS, "timeout" as const)]);
  if (code !== "timeout") {
    console.log(`electron-health-check: the app exited with ${code} after ${elapsed()}`);
    return;
  }
  child.kill("SIGKILL");
  console.warn(
    `electron-health-check: killed the app, still running ${EXIT_TIMEOUT_MS / 1000} s after its server stopped`,
  );
}

/** SIGTERM on Windows would terminate Electron before it could close the library.
 * The server can answer before the first window becomes visible.
 */
function closeWindow(child: ChildProcess): void {
  if (!child.pid) throw new Error("the app did not start");
  const script = [
    "$app = Get-Process -Id " + child.pid + " -ErrorAction Stop",
    "while (!$app.HasExited -and !$app.MainWindowHandle.ToInt64()) { Start-Sleep -Milliseconds 100; $app.Refresh() }",
    "if ($app.HasExited -or !$app.CloseMainWindow()) { exit 1 }",
  ];
  execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script.join("\n")], {
    windowsHide: true,
    timeout: START_TIMEOUT_MS,
  });
}

/** Reads the log until a line matches; a given child that exits first fails the wait. */
async function waitForLogLine(
  logFile: string,
  pattern: RegExp,
  wait: { child: ChildProcess | null; timeoutMs: number },
): Promise<RegExpExecArray> {
  const deadline = Date.now() + wait.timeoutMs;
  while (Date.now() < deadline) {
    if (wait.child && wait.child.exitCode !== null)
      throw new Error(`the app exited with ${wait.child.exitCode}`);
    const log = fs.existsSync(logFile) ? fs.readFileSync(logFile, "utf8") : "";
    const match = pattern.exec(log);
    if (match) return match;
    await sleep(POLL_MS);
  }
  throw new Error(`the app logged no line matching ${pattern} within ${wait.timeoutMs / 1000} s`);
}

function elapsed(): string {
  return `${((performance.now() - STARTED) / 1000).toFixed(1)} s`;
}
