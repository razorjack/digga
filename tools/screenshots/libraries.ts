import fs from "node:fs";
import path from "node:path";
import type { BackedUpData } from "../../src/shared/decisions-backup.ts";
import type { FixtureRelease } from "../../tests/e2e/fixtures/catalogue.ts";
import { decisionsBackup, writeDecisionsBackup } from "../../tests/e2e/fixtures/decisions.ts";
import { type DiggaEnvironment, runDiggaOrThrow } from "../../tests/e2e/support/spawn.ts";
import { libraryIn, updateConfig } from "../../tests/e2e/support/templates.ts";
import type { FakeServices } from "../dev/fake-services.ts";
import {
  ACCOUNT_NAME,
  earlierVerdicts,
  LOAD_YEARS,
  MAYBE_LIST_ID,
  SELLER_NAME,
} from "./catalogue.ts";

/**
 * The libraries the screenshots run on, each in its own folder of the run's temp folder. The
 * main one is built with the CLI, as a user's would be; the setup starts from nothing.
 */

/** The years Triage digs, as Settings › Digging shows them. */
export const LISTENING_SPAN: [number, number] = [1998, 2002];
/** Records dug before the screenshots' session. */
const EARLIER_VERDICTS = 1342;

/** Digga's environment for a library in `root/name`, reaching only the fake services. */
export function libraryEnvironment(
  root: string,
  name: string,
  fakes: FakeServices,
): DiggaEnvironment {
  const folder = path.join(root, name);
  const environment = {
    root,
    cwd: path.join(folder, "work"),
    home: path.join(folder, "home"),
    library: libraryIn(folder),
    allowedPort: fakes.port,
    serviceUrls: fakes.urls,
  };
  for (const dir of [environment.cwd, environment.home, environment.library.dataDir])
    fs.mkdirSync(dir, { recursive: true });
  return environment;
}

export interface DiggingLibraryOptions {
  now: number;
  colorScheme: "light" | "dark";
  /** Decisions restored beside the generated ones, by section of the backup. */
  decisions?: Partial<BackedUpData>;
}

/**
 * The library Triage, Twelves, Shop and Settings show: the dump loaded for the account's picks,
 * its collection, wantlist and the seller's shop imported from the fake Discogs, and the records
 * dug before restored from a decisions backup.
 */
export async function buildDiggingLibrary(
  environment: DiggaEnvironment,
  dump: { file: string; releases: FixtureRelease[] },
  { now, colorScheme, decisions = {} }: DiggingLibraryOptions,
): Promise<void> {
  updateConfig(environment.library.configFile, (config) => ({
    ...config,
    discogs: { ...config.discogs, username: ACCOUNT_NAME, maybeListId: MAYBE_LIST_ID },
    universe: { ...config.universe, styles: ["Drum n Bass"], loadYears: LOAD_YEARS },
    filters: {
      ...config.filters,
      yearFrom: LISTENING_SPAN[0],
      yearTo: LISTENING_SPAN[1],
      formats: ["Vinyl"],
      skipWithoutVideos: true,
      skipHistory: true,
    },
    queue: { ...config.queue, strategy: "label_sweep" },
    // In December 2026 YouTube refused, with error 5, a video loaded to start minutes in.
    player: { ...config.player, startAtFraction: 0 },
    appearance: { colorScheme },
  }));
  await runDiggaOrThrow(["dump", "load", dump.file], environment);
  for (const kind of ["collection", "wantlist"])
    await runDiggaOrThrow(["import", kind], environment);
  await runDiggaOrThrow(["import", "seller", SELLER_NAME], environment);

  const verdicts = earlierVerdicts(dump.releases, {
    count: EARLIER_VERDICTS,
    now,
    span: LISTENING_SPAN,
  });
  const backup = writeDecisionsBackup(environment.cwd, {
    ...decisionsBackup([...verdicts, ...(decisions.verdicts ?? [])]),
    trackMarks: decisions.trackMarks ?? [],
  });
  await runDiggaOrThrow(["restore", backup], environment);
  await runDiggaOrThrow(["import", "list"], environment);
}
