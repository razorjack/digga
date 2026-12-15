import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import {
  hashSources,
  incompleteScenes,
  type Manifest,
  readManifest,
  staleScenes,
} from "../tools/screenshots/manifest.ts";

const SIZE = { width: 2560, height: 1600 };

let repository: string;

beforeEach(() => {
  repository = fs.mkdtempSync(path.join(os.tmpdir(), "digga manifest "));
  write("src/client/styles.css", "body {}\n");
  write("src/client/triage/queue.ts", "export {};\n");
  write("src/client/twelves/shelf.ts", "export {};\n");
});

afterEach(() => fs.rmSync(repository, { recursive: true, force: true }));

function write(file: string, contents: string): void {
  const full = path.join(repository, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contents);
}

function manifestOf(...scenes: string[]): Manifest {
  return Object.fromEntries(
    scenes.map((scene) => [
      scene,
      { window: SIZE, detail: SIZE, sources: hashSources(scene, repository) },
    ]),
  );
}

describe("staleScenes", () => {
  it("names the scenes drawn by a changed, added or shared source", () => {
    const manifest = manifestOf("triage", "twelves");
    expect(staleScenes(manifest, repository)).toEqual([]);

    write("src/client/triage/Strip.svelte", "<p>New</p>\n");
    expect(staleScenes(manifest, repository)).toEqual(["triage"]);

    write("src/client/styles.css", "body { margin: 0 }\n");
    expect(staleScenes(manifest, repository)).toEqual(["triage", "twelves"]);
  });

  it("ignores Windows line endings", () => {
    const manifest = manifestOf("triage");
    write("src/client/triage/queue.ts", "export {};\r\n");
    expect(staleScenes(manifest, repository)).toEqual([]);
  });

  it("refuses a scene without sources", () => {
    expect(() => hashSources("nothing", repository)).toThrow("names no sources");
  });
});

describe("the website's pictures", () => {
  it("name every scene that lacks one", () => {
    const folder = path.join(repository, "pictures");
    for (const scheme of ["light", "dark"])
      for (const size of ["", "-small", "-detail"])
        write(`pictures/triage-${scheme}${size}.webp`, "");
    write("pictures/twelves-light.webp", "");
    expect(incompleteScenes(manifestOf("triage", "twelves"), folder)).toEqual(["twelves"]);
  });

  it("are all in the repository", () => {
    expect(incompleteScenes(readManifest())).toEqual([]);
  });
});
