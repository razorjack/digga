import fs from "node:fs";
import path from "node:path";
import { loadConfig, saveConfig } from "../../../src/server/config-file.ts";
import type { Config } from "../../../src/shared/config.ts";
import { DJ } from "../fixtures/catalogue.ts";
import { bulkDump, smallDump, writeDump } from "../fixtures/dump.ts";
import type { FakeServices } from "../../../tools/dev/fake-services.ts";
import { type DiggaEnvironment, type DiggaLibrary, runDiggaOrThrow } from "./spawn.ts";

/**
 * Libraries built once per run with the real CLI, which each test copies
 * (docs/e2e/FIXTURES.md#libraries). A template is built the first time a test asks for it,
 * in a folder of its own,
 * and renamed into place; a worker that finds it there already discards its copy.
 */

export type TemplateName = "empty" | "small" | "small-account" | "bulk";

const BUILDERS: Record<
  TemplateName,
  (templates: Templates, environment: DiggaEnvironment) => Promise<void>
> = {
  // Nothing, not even a config file: the first start creates it, as for a new user.
  empty: async () => {},
  small: buildSmall,
  "small-account": buildSmallAccount,
  bulk: buildBulk,
};

export class Templates {
  readonly root: string;
  readonly fakes: FakeServices;

  constructor(root: string, fakes: FakeServices) {
    this.root = root;
    this.fakes = fakes;
  }

  /** The template's folder, built now unless another worker or test has built it. */
  async folder(name: TemplateName): Promise<string> {
    const target = path.join(this.root, "templates", name);
    if (fs.existsSync(target)) return target;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const build = fs.mkdtempSync(path.join(this.root, "templates", `.build-${name}-`));
    await BUILDERS[name](this, this.#buildEnvironment(build));
    publish(build, target);
    return target;
  }

  #buildEnvironment(build: string): DiggaEnvironment {
    const work = fs.mkdtempSync(path.join(this.root, "work-"));
    return {
      root: this.root,
      cwd: work,
      home: path.join(work, "home"),
      library: libraryIn(build),
      allowedPort: this.fakes.port,
      serviceUrls: this.fakes.urls,
    };
  }
}

/** The library in a template or test folder: the data folder with its config, and the dumps. */
export function libraryIn(folder: string): DiggaLibrary {
  const dataDir = path.join(folder, "data");
  return {
    dataDir,
    dumpsDir: path.join(folder, "dumps"),
    configFile: path.join(dataDir, "digga.config.json"),
  };
}

/** A test's own copy of a template. */
export function copyTemplate(template: string, folder: string): DiggaLibrary {
  fs.cpSync(template, folder, { recursive: true });
  return libraryIn(folder);
}

export function updateConfig(configFile: string, change: (config: Config) => Config): void {
  saveConfig(configFile, change(loadConfig(configFile)));
}

async function buildSmall(templates: Templates, environment: DiggaEnvironment): Promise<void> {
  const dump = writeDump(path.join(templates.root, "fixtures"), smallDump("august"));
  await runDiggaOrThrow(["dump", "load", dump], environment);
}

/** The bulk catalogue, for paging; its dump shares September's name, so it has a folder of its own. */
async function buildBulk(templates: Templates, environment: DiggaEnvironment): Promise<void> {
  const dump = writeDump(path.join(templates.root, "fixtures", "bulk"), bulkDump());
  await runDiggaOrThrow(["dump", "load", dump], environment);
}

async function buildSmallAccount(
  templates: Templates,
  environment: DiggaEnvironment,
): Promise<void> {
  fs.cpSync(await templates.folder("small"), path.dirname(environment.library.dataDir), {
    recursive: true,
  });
  updateConfig(environment.library.configFile, (config) => ({
    ...config,
    discogs: { ...config.discogs, username: DJ.username },
  }));
  // The token reaches these imports only; templates keep no credentials.
  const withToken = { ...environment, token: `e2e-token-${DJ.username}` };
  await runDiggaOrThrow(["import", "collection"], withToken);
  await runDiggaOrThrow(["import", "wantlist"], withToken);
}

function publish(build: string, target: string): void {
  try {
    fs.renameSync(build, target);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    // Windows reports EPERM when another worker has already published the directory.
    const published = process.platform === "win32" && code === "EPERM" && fs.existsSync(target);
    if (!published && code !== "ENOTEMPTY" && code !== "EEXIST") throw error;
    fs.rmSync(build, { recursive: true, force: true });
  }
}
