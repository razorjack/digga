import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * What the website's screenshots were taken from. `screenshots.json` beside the pictures keeps,
 * for each scene, a hash of the sources that draw it, so a later change to them tells which
 * pictures may be out of date. It cannot tell whether the change shows in the picture. Imports
 * nothing but Node, so the website can check without the app's dependencies installed.
 */

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
export const WEBSITE_PICTURES = path.join(REPOSITORY, "website/src/assets/screenshots");
export const MANIFEST_FILE = "screenshots.json";

interface PictureSize {
  width: number;
  height: number;
}

export interface ManifestScene {
  window: PictureSize;
  detail: PictureSize;
  sources: string;
}

export type Manifest = Record<string, ManifestScene>;

/** Drawn in every scene: the tokens, the shared components and the toolbar. */
const SHARED_SOURCES = [
  "src/client/App.svelte",
  "src/client/components",
  "src/client/styles.css",
  "src/client/tokens.css",
];
const TRIAGE = ["src/client/pages/Triage.svelte", "src/client/triage", "src/client/player"];
const TWELVES = ["src/client/pages/Twelves.svelte", "src/client/twelves"];
const SETUP = ["src/client/pages/Setup.svelte", "src/client/setup"];

const SCENE_SOURCES: Record<string, string[]> = {
  triage: TRIAGE,
  "label-picker": TRIAGE,
  "seller-triage": TRIAGE,
  "seller-shop": ["src/client/pages/Shop.svelte", "src/client/shopping", "src/client/player"],
  twelves: TWELVES,
  "twelves-tracks": TWELVES,
  "setup-catalogue": SETUP,
  "setup-discogs": SETUP,
  "setup-sound": SETUP,
  "setup-crate": SETUP,
};

/** A hash of the files that draw the scene, whatever order the file system lists them in. */
export function hashSources(scene: string, repository = REPOSITORY): string {
  const own = SCENE_SOURCES[scene];
  if (!own) throw new Error(`manifest.ts names no sources for the scene ${scene}`);
  const hash = createHash("sha256");
  for (const file of [...SHARED_SOURCES, ...own].flatMap((entry) => filesIn(repository, entry)))
    hash
      .update(file.split(path.sep).join("/"))
      .update(fs.readFileSync(path.join(repository, file), "utf8").replaceAll("\r\n", "\n"));
  return hash.digest("hex").slice(0, 16);
}

function filesIn(repository: string, entry: string): string[] {
  const full = path.join(repository, entry);
  if (!fs.existsSync(full)) return [];
  if (fs.statSync(full).isFile()) return [entry];
  return fs
    .readdirSync(full, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.(svelte|ts|css)$/.test(name))
    .sort()
    .map((name) => path.join(entry, name));
}

/** The scenes whose sources changed since their pictures were taken. */
export function staleScenes(manifest: Manifest, repository = REPOSITORY): string[] {
  return Object.entries(manifest)
    .filter(([scene, { sources }]) => hashSources(scene, repository) !== sources)
    .map(([scene]) => scene);
}

export function readManifest(folder = WEBSITE_PICTURES): Manifest {
  return JSON.parse(fs.readFileSync(path.join(folder, MANIFEST_FILE), "utf8")) as Manifest;
}

/** The scenes of the manifest that lack one of their pictures. */
export function incompleteScenes(manifest: Manifest, folder = WEBSITE_PICTURES): string[] {
  const files = new Set(fs.readdirSync(folder));
  return Object.keys(manifest).filter((scene) =>
    ["light", "dark"].some((scheme) =>
      ["", "-small", "-detail"].some((size) => !files.has(`${scene}-${scheme}${size}.webp`)),
    ),
  );
}
