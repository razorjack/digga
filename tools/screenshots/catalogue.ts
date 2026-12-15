import fs from "node:fs";
import { SHIPPED_CENSUS_FILE } from "../../src/server/style-census.ts";
import type { BackedUpData } from "../../src/shared/decisions-backup.ts";
import { StyleCensusSchema } from "../../src/shared/style-census.ts";
import {
  type FixtureAccount,
  type FixtureRelease,
  release,
  seededRandom,
  track,
  triageKeyOf,
  video,
} from "../../tests/e2e/fixtures/catalogue.ts";
import { buildDump, type DumpFile } from "../../tests/e2e/fixtures/dump.ts";
import type { FakeCatalogue } from "../dev/fake-services.ts";
import {
  DUMPED_RECORDS,
  GHETTO_STYLE,
  KERBKRAWLER,
  MAELSTROM,
  OBSESSION,
  PLANET_DUST,
  ROADBLOCK,
  SOCOM,
  SYNDROME,
  VOODOO_DOLL,
  WANTLIST_ONLY_RECORDS,
  WORMHOLE,
  ZARDOZ,
} from "./records.ts";

/**
 * The catalogue and the Discogs accounts behind the README screenshots (docs/development/screenshots.md): the
 * real records in records.ts, and generated releases that give the counts and the setup's chart
 * a realistic size. The generated releases are fictional, on labels no screenshot shows, and
 * their videos are placeholders that the screenshots never play.
 */

/** The account whose library the screenshots show. */
export const ACCOUNT_NAME = "digga_demo";
/** The seller in Shop. */
export const SELLER_NAME = "nightbus_vinyl";
/** The account's Maybe list, which Settings › Discogs has chosen. */
export const MAYBE_LIST_ID = 4401;

/** Generated releases a year, as a share of the census's Drum n Bass releases that year. */
const FILLER_SHARE = 0.85;
/** The years the setup loads for 1998–2002, and the main library loads too. */
export const LOAD_YEARS: [number, number] = [1995, 2005];
const FILLER_FIRST_ID = 100_001;
/** The real records' local ids start here, above every generated one. */
const REAL_FIRST_ID = 9_000_000;
const FILLER_SEED = 20_261_214;
const FILLER_LABELS = 400;
const WORDS = (
  "Amber Basin Carbon Drift Echo Fathom Ghost Harbour Iron Jet Krypton Lunar Magnet Neon Onyx " +
  "Pylon Quarry Radar Signal Tunnel Undercurrent Vapour Wire Xeno Yard Zero"
).split(" ");

/** Where the setup's transfer stops for each capture, as a share of the dump's releases. */
const CHECKPOINT_SHARES = { sound: 0.27, crate: 0.63 };
/** How many releases before its checkpoint a transfer waits at the checkpoint's lead. */
const LEAD_RELEASES = 40;

export type Checkpoint = keyof typeof CHECKPOINT_SHARES;

/** The checkpoint a few releases before `checkpoint`, see setup-scenes.ts. */
export function leadOf(checkpoint: Checkpoint): string {
  return `${checkpoint}-lead`;
}

/**
 * What the fake services know: the dump's releases and the accounts, by default the README's, with
 * their collection and wantlist dated relative to `now`, so Twelves shows them among this week's
 * verdicts.
 */
export function screenshotCatalogue(
  dump: FixtureRelease[],
  now: number,
  accounts: FixtureAccount[] = [account(now), seller()],
): FakeCatalogue {
  const releases = [...dump, ...WANTLIST_ONLY_RECORDS];
  const videos: FakeCatalogue["videos"] = {};
  for (const fixture of releases)
    for (const entry of fixture.videos)
      videos[entry.id] = { title: entry.title, seconds: entry.seconds };
  return { releases, accounts, videos };
}

function account(now: number): FixtureAccount {
  return {
    username: ACCOUNT_NAME,
    collection: [ROADBLOCK.id],
    // Shop matches only the wantlist, so the records this week's verdicts want are on it too.
    wantlist: [
      ...[ZARDOZ, OBSESSION, PLANET_DUST, SYNDROME, VOODOO_DOLL].map((fixture) => fixture.id),
      ...WANTLIST_ONLY_RECORDS.map((fixture) => fixture.id),
    ],
    inventory: [],
    currency: "EUR",
    lists: [{ id: MAYBE_LIST_ID, name: "Maybe", public: true, items: [] }],
    dateAdded: { collection: hoursBefore(now, 30), wantlist: hoursBefore(now, 52) },
  };
}

/** Three of these go on the shortlist in Shop, for £56 together: Planet Dust, Syndrome and Zardoz. */
function seller(): FixtureAccount {
  const nearMint = "Near Mint (NM or M-)";
  const veryGoodPlus = "Very Good Plus (VG+)";
  const listing = (releaseId: number, price: number, condition = veryGoodPlus, comments = "") => ({
    releaseId,
    condition,
    sleeveCondition: "Generic",
    price,
    comments,
  });
  return {
    username: SELLER_NAME,
    collection: [],
    wantlist: [],
    inventory: [
      listing(VOODOO_DOLL.id, 11, nearMint, "Unplayed shop stock."),
      listing(PLANET_DUST.id, 18),
      listing(SYNDROME.id, 14, nearMint),
      listing(ZARDOZ.id, 24),
      listing(KERBKRAWLER.id, 15),
      listing(WORMHOLE.id, 45, nearMint),
      listing(SOCOM.id, 19),
      listing(GHETTO_STYLE.id, 7),
      listing(OBSESSION.id, 7.5),
      listing(MAELSTROM.id, 22.5, veryGoodPlus, "Light marks, plays through."),
    ],
    currency: "GBP",
    lists: [],
  };
}

/** A dump file and the releases in it. */
export interface ScreenshotDump {
  dump: DumpFile;
  releases: FixtureRelease[];
}

/**
 * The releases dump: generated releases in id order with the real records just before the
 * crate's checkpoint, so the setup's "Just pulled" names the last of them.
 */
export function screenshotDump(records: FixtureRelease[] = DUMPED_RECORDS): ScreenshotDump {
  const filler = generateFiller();
  const crateIndex = Math.round(filler.length * CHECKPOINT_SHARES.crate);
  const releases = [...filler.slice(0, crateIndex), ...records, ...filler.slice(crateIndex)];
  const sound = Math.round(releases.length * CHECKPOINT_SHARES.sound);
  const crate = crateIndex + records.length;
  const checkpoints = {
    [leadOf("sound")]: sound - LEAD_RELEASES,
    sound,
    [leadOf("crate")]: crate - LEAD_RELEASES,
    crate,
  };
  return { dump: buildDump({ date: "2026-12-01", releases, checkpoints }), releases };
}

/** Drum n Bass on vinyl, year by year as the shipped census counts it, scaled by FILLER_SHARE. */
function generateFiller(): FixtureRelease[] {
  const random = seededRandom(FILLER_SEED);
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!;
  const words = (count: number) => Array.from({ length: count }, () => pick(WORDS)).join(" ");
  const labels = Array.from({ length: FILLER_LABELS }, (_, index) => ({
    id: 20_000 + index,
    name: `${words(2)} ${index + 1}`,
    prefix: `GEN${String(index + 1).padStart(3, "0")}`,
  }));

  return shuffled(fillerYears(), random).map((year, index) => {
    const id = FILLER_FIRST_ID + index;
    const label = pick(labels);
    const title = words(2);
    return release({
      id,
      artists: [`${words(1)} ${pick(labels).id}`],
      title,
      label: { id: label.id, name: label.name, catno: `${label.prefix} ${id}` },
      year,
      country: "UK",
      styles: ["Drum n Bass"],
      tracks: [track("A", title, "6:00")],
      videos: [video(`fill${String(id).padStart(7, "0")}`, title, 360)],
    });
  });
}

/** One year for each generated release, as many in each year as the census's share. */
function fillerYears(): number[] {
  const census = StyleCensusSchema.parse(JSON.parse(fs.readFileSync(SHIPPED_CENSUS_FILE, "utf8")));
  const style = census.styles.find((candidate) => candidate.name === "Drum n Bass");
  if (!style?.firstYear) throw new Error("the shipped census has no dated Drum n Bass");
  const years: number[] = [];
  for (let year = LOAD_YEARS[0]; year <= LOAD_YEARS[1]; year += 1) {
    const releases = Math.round((style.years[year - style.firstYear] ?? 0) * FILLER_SHARE);
    for (let index = 0; index < releases; index += 1) years.push(year);
  }
  return years;
}

/** Discogs numbers releases as they are submitted, so the dump mixes the years. */
function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other]!, result[index]!];
  }
  return result;
}

/** Records dug before: rejections of generated records in the listening span, over a season. */
export function earlierVerdicts(
  releases: FixtureRelease[],
  options: { count: number; now: number; span: [number, number] },
): BackedUpData["verdicts"] {
  const inSpan = releases.filter(
    (fixture) =>
      fixture.id < REAL_FIRST_ID &&
      fixture.year !== null &&
      fixture.year >= options.span[0] &&
      fixture.year <= options.span[1],
  );
  const stride = Math.floor(inSpan.length / options.count);
  const verdicts: BackedUpData["verdicts"] = [];
  for (let index = 0; index < options.count; index += 1) {
    const fixture = inSpan[index * stride]!;
    verdicts.push({
      key: triageKeyOf(fixture),
      status: "rejected",
      source: "triage",
      notes: null,
      releaseId: fixture.id,
      decidedAt: hoursBefore(options.now, 72 + index * 1.5),
    });
  }
  return verdicts;
}

export function hoursBefore(now: number, hours: number): string {
  return new Date(now - hours * 3_600_000).toISOString();
}
