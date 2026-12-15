import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { writeDump } from "../../tests/e2e/fixtures/dump.ts";
import { FakeServices, memoryDump } from "../dev/fake-services.ts";
import { prepareAppCopy, startInColorScheme, withApp } from "./app.ts";
import { leadOf, type ScreenshotDump, screenshotCatalogue, screenshotDump } from "./catalogue.ts";
import {
  captureDigging,
  DIGGING_SCENES,
  type DiggingScene,
  giveDecisions,
} from "./digging-scenes.ts";
import { buildDiggingLibrary, libraryEnvironment } from "./libraries.ts";
import { README_WINDOW } from "./readme-picture.ts";
import { captureSetup, SETUP_SCENES, type SetupScene } from "./setup-scenes.ts";
import { captureWebsite } from "./website.ts";
import { WEBSITE_SCENES } from "./website-scenes.ts";

/**
 * Takes the README's and the website's screenshots in the Electron app (docs/development/screenshots.md):
 * builds the client and the libraries in a temp folder, runs the app against fake Discogs
 * services, and writes the pictures once every scene asked for is captured.
 */

type Scene = DiggingScene | SetupScene;
const SCENES: Scene[] = [...DIGGING_SCENES, ...SETUP_SCENES];
const OUTPUT_DIR = fileURLToPath(new URL("../../docs/assets/screenshots/", import.meta.url));

const TARGETS = ["readme", "website"] as const;
type Target = (typeof TARGETS)[number];

const USAGE = `usage: vp run screenshots [--target website] [--only triage,shop] [--out <folder>] [--keep]

Retakes screenshots in the Digga app on macOS.
--target readme (the default) writes docs/assets/screenshots: ${SCENES.join(", ")}.
--target website writes website/src/assets/screenshots, each scene in both color schemes:
  ${WEBSITE_SCENES.join(", ")}.
--only takes some of them, --out writes them to another folder, and --keep leaves the run's temp
folder, with the libraries and the app's logs, for a look afterwards.`;

interface CaptureOptions {
  target: Target;
  scenes: string[];
  /** Null for the target's own folder. */
  outputDir: string | null;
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
    const appDir = path.join(root, "app");
    console.log("building the client…");
    await prepareAppCopy(appDir);
    if (options.target === "website") await captureWebsite({ root, appDir, ...options });
    else await captureReadme(root, appDir, options);
  } finally {
    if (options.keep) console.log(`kept ${root}`);
    else fs.rmSync(root, { recursive: true, force: true });
  }
}

async function captureReadme(root: string, appDir: string, options: CaptureOptions): Promise<void> {
  const pictures = await captureScenes(root, appDir, options);
  const outputDir = options.outputDir ?? OUTPUT_DIR;
  fs.mkdirSync(outputDir, { recursive: true });
  for (const picture of pictures)
    fs.copyFileSync(picture, path.join(outputDir, path.basename(picture)));
  console.log(`wrote ${pictures.length} screenshots into ${outputDir}`);
}

/** What both of the README's runs of the app need. */
interface ReadmeRun {
  root: string;
  appDir: string;
  keep: boolean;
  fakes: FakeServices;
  file: (scene: Scene) => string;
}

/** Every README scene asked for, as WebP files in the run's folder. */
async function captureScenes(
  root: string,
  appDir: string,
  { scenes: asked, keep }: CaptureOptions,
): Promise<string[]> {
  const scenes = SCENES.filter((scene) => asked.includes(scene));
  const pictures = path.join(root, "pictures");
  fs.mkdirSync(pictures);
  const file = (scene: Scene) => path.join(pictures, `${scene}.webp`);

  const contents = screenshotDump();
  const fakes = await FakeServices.start({
    catalogue: screenshotCatalogue(contents.releases, Date.now()),
  });
  const run = { root, appDir, keep, fakes, file };
  try {
    const digging = DIGGING_SCENES.filter((scene) => scenes.includes(scene));
    if (digging.length > 0) await runDigging(run, contents, digging);
    const setup = SETUP_SCENES.filter((scene) => scenes.includes(scene));
    if (setup.length > 0) await runSetup(run, contents, setup);
    if (fakes.violations.length > 0)
      console.warn(`the fake services saw:\n${fakes.violations.join("\n")}`);
  } finally {
    await fakes.stop();
  }
  return scenes.map(file);
}

async function runDigging(
  { root, appDir, keep, fakes, file }: ReadmeRun,
  { dump, releases }: ScreenshotDump,
  scenes: DiggingScene[],
): Promise<void> {
  console.log("building the library…");
  const environment = libraryEnvironment(root, "digging", fakes);
  const dumpFile = writeDump(path.join(root, "fixtures"), dump);
  await buildDiggingLibrary(
    environment,
    { file: dumpFile, releases },
    { now: Date.now(), colorScheme: "dark" },
  );
  await withApp(
    {
      appDir,
      environment,
      window: README_WINDOW,
      beforeOpen: (api) => giveDecisions(api, Date.now(), scenes),
    },
    (session) => captureDigging(session, scenes, file),
    keep,
  );
}

async function runSetup(
  { root, appDir, keep, fakes, file }: ReadmeRun,
  { dump }: ScreenshotDump,
  scenes: SetupScene[],
): Promise<void> {
  fakes.dumps.list(memoryDump(dump));
  fakes.dumps.holdAt(leadOf("sound"));
  const environment = libraryEnvironment(root, "setup", fakes);
  startInColorScheme(environment, "light");
  await withApp(
    { appDir, environment, window: README_WINDOW },
    (session) => captureSetup(session, fakes, scenes, file),
    keep,
  );
}

function parseOptions(args: string[]): CaptureOptions | null {
  const { values } = parseArgs({
    args,
    options: {
      target: { type: "string", default: "readme" },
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
  const target = TARGETS.find((name) => name === values.target);
  if (!target) throw new Error(`no target ${values.target}\n\n${USAGE}`);
  const known: string[] = target === "website" ? WEBSITE_SCENES : SCENES;
  const asked = values.only?.split(",").map((name) => name.trim()) ?? known;
  const unknown = asked.filter((name) => !known.includes(name));
  if (unknown.length > 0) throw new Error(`no scene ${unknown.join(", ")}\n\n${USAGE}`);
  return {
    target,
    scenes: known.filter((scene) => asked.includes(scene)),
    outputDir: values.out === undefined ? null : path.resolve(values.out),
    keep: values.keep,
  };
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
