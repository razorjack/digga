import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { writeDump } from "../../tests/e2e/fixtures/dump.ts";
import { FakeServices, memoryDump } from "../dev/fake-services.ts";
import {
  type AppSession,
  launchApp,
  type LaunchOptions,
  prepareAppCopy,
  quitApp,
  startInColorScheme,
} from "./app.ts";
import { leadOf, screenshotCatalogue, screenshotDump } from "./catalogue.ts";
import {
  captureDigging,
  DIGGING_SCENES,
  type DiggingScene,
  giveDecisions,
} from "./digging-scenes.ts";
import { buildDiggingLibrary, libraryEnvironment } from "./libraries.ts";
import { captureSetup, SETUP_SCENES, type SetupScene } from "./setup-scenes.ts";

/**
 * Takes the README screenshots in the Electron app (docs/SCREENSHOTS.md): builds the client and
 * the libraries in a temp folder, runs the app against fake Discogs services, and writes each
 * picture into docs/assets/screenshots once every scene asked for is captured.
 */

type Scene = DiggingScene | SetupScene;
const SCENES: Scene[] = [...DIGGING_SCENES, ...SETUP_SCENES];
const OUTPUT_DIR = fileURLToPath(new URL("../../docs/assets/screenshots/", import.meta.url));

const USAGE = `usage: vp run screenshots [--only triage,shop] [--out <folder>] [--keep]

Retakes the README screenshots in the Digga app on macOS: ${SCENES.join(", ")}.
--only takes some of them, --out writes them elsewhere than docs/assets/screenshots, and --keep
leaves the run's temp folder, with the libraries and the app's logs, for a look afterwards.`;

interface CaptureOptions {
  scenes: Scene[];
  outputDir: string;
  keep: boolean;
}

async function main(args: string[]): Promise<void> {
  const options = parseOptions(args);
  if (!options) return;
  if (process.platform !== "darwin")
    throw new Error("the screenshots need macOS, whose window frame and shadow they show");

  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "digga-screenshots-")));
  console.log(`working in ${root}`);
  try {
    const pictures = await captureScenes(root, options);
    fs.mkdirSync(options.outputDir, { recursive: true });
    for (const picture of pictures)
      fs.copyFileSync(picture, path.join(options.outputDir, path.basename(picture)));
    console.log(`wrote ${pictures.length} screenshots into ${options.outputDir}`);
  } finally {
    if (options.keep) console.log(`kept ${root}`);
    else fs.rmSync(root, { recursive: true, force: true });
  }
}

/** Every scene asked for, as WebP files in the run's folder. */
async function captureScenes(root: string, { scenes, keep }: CaptureOptions): Promise<string[]> {
  const appDir = path.join(root, "app");
  console.log("building the client…");
  await prepareAppCopy(appDir);
  const pictures = path.join(root, "pictures");
  fs.mkdirSync(pictures);
  const file = (scene: Scene) => path.join(pictures, `${scene}.webp`);

  const { dump, releases } = screenshotDump();
  const fakes = await FakeServices.start({ catalogue: screenshotCatalogue(releases, Date.now()) });
  try {
    const dumpFile = writeDump(path.join(root, "fixtures"), dump);
    const digging = DIGGING_SCENES.filter((scene) => scenes.includes(scene));
    if (digging.length > 0) {
      console.log("building the library…");
      const environment = libraryEnvironment(root, "digging", fakes);
      await buildDiggingLibrary(environment, { file: dumpFile, releases }, Date.now());
      await withApp(
        { appDir, environment, beforeOpen: (api) => giveDecisions(api, Date.now(), digging) },
        (session) => captureDigging(session, digging, file),
        keep,
      );
    }
    const setup = SETUP_SCENES.filter((scene) => scenes.includes(scene));
    if (setup.length > 0) {
      fakes.dumps.list(memoryDump(dump));
      fakes.dumps.holdAt(leadOf("sound"));
      const environment = libraryEnvironment(root, "setup", fakes);
      startInColorScheme(environment, "light");
      await withApp(
        { appDir, environment },
        (session) => captureSetup(session, fakes, setup, file),
        keep,
      );
    }
    if (fakes.violations.length > 0)
      console.warn(`the fake services saw:\n${fakes.violations.join("\n")}`);
  } finally {
    await fakes.stop();
  }
  return scenes.map(file);
}

/** Runs the scenes in the app on the library, quitting it after them whatever happens. */
async function withApp(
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

function parseOptions(args: string[]): CaptureOptions | null {
  const { values } = parseArgs({
    args,
    options: {
      only: { type: "string" },
      out: { type: "string" },
      keep: { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return null;
  }
  const asked = values.only?.split(",").map((name) => name.trim()) ?? SCENES;
  const unknown = asked.filter((name) => !SCENES.includes(name as Scene));
  if (unknown.length > 0) throw new Error(`no scene ${unknown.join(", ")}\n\n${USAGE}`);
  return {
    scenes: SCENES.filter((scene) => asked.includes(scene)),
    outputDir: path.resolve(values.out ?? OUTPUT_DIR),
    keep: values.keep,
  };
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
