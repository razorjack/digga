import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeDump } from "../../tests/e2e/fixtures/dump.ts";
import { FakeServices, memoryDump } from "../dev/fake-services.ts";
import { type AppSession, startInColorScheme, withApp } from "./app.ts";
import { leadOf, type ScreenshotDump, screenshotCatalogue, screenshotDump } from "./catalogue.ts";
import { buildDiggingLibrary, libraryEnvironment } from "./libraries.ts";
import { hashSources, MANIFEST_FILE, type ManifestScene, WEBSITE_PICTURES } from "./manifest.ts";
import { drawContactSheet, drawSocialPicture } from "./poster.ts";
import { websiteAccounts, websiteDecisions, WEBSITE_RECORDS } from "./website-catalogue.ts";
import { captureScene, type Rect, type ScenePictures, WEBSITE_WINDOW } from "./website-picture.ts";
import {
  prepareDigging,
  WEBSITE_DIGGING_SCENES,
  WEBSITE_SCENES,
  WEBSITE_SETUP_SCENES,
} from "./website-scenes.ts";

/**
 * Takes the website's screenshots (docs/development/screenshots.md): every scene once per color scheme, on a
 * library of its own that starts in that scheme, so the two differ in nothing but their colors.
 */

const COLOR_SCHEMES = ["light", "dark"] as const;
type ColorScheme = (typeof COLOR_SCHEMES)[number];

/** Discogs' releases file of 1 December 2026, as data.discogs.com lists it. */
const LISTED_DUMP_BYTES = 11_416_941_228;
const CONTACT_SHEET = fileURLToPath(
  new URL("../../test-results/website-screenshots.png", import.meta.url),
);

export interface WebsiteRun {
  /** The run's temp folder. */
  root: string;
  /** The app to run, from prepareAppCopy(). */
  appDir: string;
  scenes: string[];
  outputDir: string | null;
  keep: boolean;
}

/** What one color scheme's run has to work with. */
interface SchemeRun extends WebsiteRun {
  scheme: ColorScheme;
  now: number;
  /** Where the pictures go until the whole run has succeeded. */
  pictures: string;
  fixture: ScreenshotDump;
  fakes: FakeServices;
}

type Sizes = Record<string, ScenePictures>;

export async function captureWebsite(run: WebsiteRun): Promise<void> {
  const pictures = path.join(run.root, "pictures");
  fs.mkdirSync(pictures, { recursive: true });
  const now = Date.now();
  const fixture = screenshotDump(WEBSITE_RECORDS);

  const sizes: Record<ColorScheme, Sizes> = { light: {}, dark: {} };
  for (const scheme of COLOR_SCHEMES)
    sizes[scheme] = await captureScheme({ ...run, scheme, now, pictures, fixture });
  requireMatchingSizes(sizes);

  const outputDir = run.outputDir ?? WEBSITE_PICTURES;
  publishPictures(pictures, outputDir, sizes.dark);
  await drawSocialPicture(outputDir);
  await drawContactSheet(outputDir, WEBSITE_SCENES, CONTACT_SHEET);
  console.log(`wrote ${run.scenes.length} scenes into ${outputDir}`);
  console.log(`look them over in ${CONTACT_SHEET}`);
}

async function captureScheme(options: Omit<SchemeRun, "fakes">): Promise<Sizes> {
  const { fixture, now } = options;
  const catalogue = screenshotCatalogue(fixture.releases, now, websiteAccounts(now));
  const fakes = await FakeServices.start({ catalogue });
  try {
    const run = { ...options, fakes };
    const sizes = { ...(await captureDigging(run)), ...(await captureSetup(run)) };
    if (fakes.violations.length > 0)
      console.warn(`the fake services saw:\n${fakes.violations.join("\n")}`);
    return sizes;
  } finally {
    await fakes.stop();
  }
}

/** Triage, Shop and Twelves on a library that has been dug for a while. */
async function captureDigging(run: SchemeRun): Promise<Sizes> {
  const { root, appDir, scheme, now, fixture, fakes, keep } = run;
  const sizes: Sizes = {};
  if (!run.scenes.some((scene) => scene in WEBSITE_DIGGING_SCENES)) return sizes;

  console.log(`${scheme}: building the library…`);
  const environment = libraryEnvironment(root, `digging-${scheme}`, fakes);
  const file = writeDump(path.join(root, "fixtures"), fixture.dump);
  await buildDiggingLibrary(
    environment,
    { file, releases: fixture.releases },
    { now, colorScheme: scheme, decisions: websiteDecisions(now) },
  );
  await withApp(
    { appDir, environment, window: WEBSITE_WINDOW, beforeOpen: prepareDigging },
    async (session) => {
      for (const [name, show] of Object.entries(WEBSITE_DIGGING_SCENES))
        await capture(run, session, sizes, { name, detail: await show(session) });
    },
    keep,
  );
  return sizes;
}

/** The first run on an empty library, whose download stops where the scenes need it. */
async function captureSetup(run: SchemeRun): Promise<Sizes> {
  const { root, appDir, scheme, fixture, fakes, keep } = run;
  const sizes: Sizes = {};
  if (!run.scenes.some((scene) => scene in WEBSITE_SETUP_SCENES)) return sizes;

  fakes.dumps.list(memoryDump(fixture.dump), { listedBytes: LISTED_DUMP_BYTES });
  fakes.dumps.holdAt(leadOf("sound"));
  const environment = libraryEnvironment(root, `setup-${scheme}`, fakes);
  startInColorScheme(environment, scheme);
  await withApp(
    { appDir, environment, window: WEBSITE_WINDOW },
    async (session) => {
      for (const [name, show] of Object.entries(WEBSITE_SETUP_SCENES))
        await capture(run, session, sizes, { name, detail: await show(session, fakes) });
    },
    keep,
  );
  return sizes;
}

/** Every scene runs, since each starts from the one before it; only those asked for are kept. */
async function capture(
  { scenes, scheme, pictures }: SchemeRun,
  session: AppSession,
  sizes: Sizes,
  { name, detail }: { name: string; detail: Rect },
): Promise<void> {
  if (!scenes.includes(name)) return;
  sizes[name] = await captureScene(session, {
    folder: pictures,
    name: `${name}-${scheme}`,
    detail,
  });
  console.log(`captured ${name}, ${scheme}`);
}

/** The page swaps one scheme's picture for the other in place, so the two must be one size. */
function requireMatchingSizes({ light, dark }: Record<ColorScheme, Sizes>): void {
  for (const [name, sizes] of Object.entries(light))
    if (JSON.stringify(sizes) !== JSON.stringify(dark[name]))
      throw new Error(`${name} is not the same size in the light and the dark scheme`);
}

/** Moves the finished pictures into place and records what they were taken from. */
function publishPictures(pictures: string, outputDir: string, sizes: Sizes): void {
  fs.mkdirSync(outputDir, { recursive: true });
  for (const file of fs.readdirSync(pictures))
    fs.copyFileSync(path.join(pictures, file), path.join(outputDir, file));

  const file = path.join(outputDir, MANIFEST_FILE);
  const earlier = fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, ManifestScene>)
    : {};
  for (const [name, size] of Object.entries(sizes))
    earlier[name] = { ...size, sources: hashSources(name) };
  const ordered = Object.fromEntries(
    WEBSITE_SCENES.filter((name) => earlier[name]).map((name) => [name, earlier[name]]),
  );
  fs.writeFileSync(file, `${JSON.stringify(ordered, null, 2)}\n`);
}
