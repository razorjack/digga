import fs from "node:fs";
import type { BackedUpData } from "../../src/shared/decisions-backup.ts";
import type { TrackMark, VerdictStatus } from "../../src/shared/types.ts";
import {
  type FixtureAccount,
  type FixtureMarket,
  type FixtureRelease,
  release,
  seededRandom,
  triageKeyOf,
} from "../../tests/e2e/fixtures/catalogue.ts";
import { ACCOUNT_NAME, hoursBefore, MAYBE_LIST_ID, SELLER_NAME } from "./catalogue.ts";
import {
  DUMPED_RECORDS,
  KERBKRAWLER,
  PLANET_DUST,
  ROADBLOCK,
  SYNDROME,
  VOODOO_DOLL,
  ZARDOZ,
} from "./records.ts";

/**
 * What the website's screenshots show (docs/development/screenshots.md): the README's records, and from
 * website-catalogue.json Moving Shadow's vinyl of 1998 to 2002 and singles on labels near it,
 * as the Discogs dump of 1 December 2026 lists them. Their release ids are local. The account, its
 * decisions and notes, and the seller's copies and prices are examples.
 */

const CATALOGUE_FILE = new URL("website-catalogue.json", import.meta.url);

const catalogue = (JSON.parse(fs.readFileSync(CATALOGUE_FILE, "utf8")) as FixtureRelease[]).map(
  (fields) => release({ ...fields, market: exampleMarket(fields.id) }),
);

/** Market figures that differ from record to record and stay the same from run to run. */
function exampleMarket(id: number): FixtureMarket {
  const random = seededRandom(id);
  const between = (low: number, high: number) => Math.round(low + random() * (high - low));
  return {
    lowestPrice: between(350, 2900) / 100,
    numForSale: between(2, 30),
    have: between(300, 1400),
    want: between(120, 900),
    rating: { average: between(390, 475) / 100, count: between(12, 140) },
  };
}

/** The catalogue's record with this catalogue number. */
export function recordOf(catno: string): FixtureRelease {
  const found = catalogue.find((fixture) => fixture.label.catno === catno);
  if (!found) throw new Error(`website-catalogue.json has no ${catno}`);
  return found;
}

/** The README's records come last, so the setup's "Just pulled" names Voodoo Doll. */
export const WEBSITE_RECORDS = [...withSharedLabels(catalogue), ...DUMPED_RECORDS];

/** The catalogue's labels under the ids the README's records use, so each label is one label. */
function withSharedLabels(records: FixtureRelease[]): FixtureRelease[] {
  const ids = new Map(DUMPED_RECORDS.map(({ label }) => [label.name, label.id]));
  return records.map((fixture) => ({
    ...fixture,
    label: { ...fixture.label, id: ids.get(fixture.label.name) ?? fixture.label.id },
  }));
}

/** In the seller's shop and on the wantlist, so Shop shows them. */
const SELLER_WANTS = [VOODOO_DOLL, PLANET_DUST, SYNDROME, ZARDOZ];
/** In the seller's shop and not judged yet, so Triage finds them there. The first plays. */
export const SELLER_FINDS = ["CYLON 001", "outb 002", "RH020", "UDFR016", "VRS 004"].map(recordOf);

/** The account and the seller the website's scenes import from the fake Discogs. */
export function websiteAccounts(now: number): FixtureAccount[] {
  const nearMint = "Near Mint (NM or M-)";
  const veryGoodPlus = "Very Good Plus (VG+)";
  const prices: [FixtureRelease, number, string, string][] = [
    [VOODOO_DOLL, 11, nearMint, "Unplayed shop stock."],
    [PLANET_DUST, 18, veryGoodPlus, ""],
    [SYNDROME, 14, nearMint, ""],
    [ZARDOZ, 24, veryGoodPlus, ""],
    [SELLER_FINDS[0]!, 9.5, veryGoodPlus, "Plays clean, small sticker on the aa label."],
    [SELLER_FINDS[1]!, 12, veryGoodPlus, ""],
    [SELLER_FINDS[2]!, 6, nearMint, ""],
    [SELLER_FINDS[3]!, 16, veryGoodPlus, ""],
    [SELLER_FINDS[4]!, 8, nearMint, ""],
  ];
  const buyer: FixtureAccount = {
    username: ACCOUNT_NAME,
    collection: [ROADBLOCK.id],
    // The wants given in Triage are there too, as a Discogs token would have put them.
    wantlist: [
      ...new Set([
        ...[...SELLER_WANTS, KERBKRAWLER].map((fixture) => fixture.id),
        ...judgedAs("accepted", "candidate"),
      ]),
    ],
    inventory: [],
    currency: "EUR",
    lists: [{ id: MAYBE_LIST_ID, name: "Maybe", public: true, items: judgedAs("maybe") }],
    dateAdded: { collection: hoursBefore(now, 30), wantlist: hoursBefore(now, 52) },
  };
  const seller: FixtureAccount = {
    username: SELLER_NAME,
    collection: [],
    wantlist: [],
    inventory: prices.map(([fixture, price, condition, comments]) => ({
      releaseId: fixture.id,
      condition,
      sleeveCondition: "Generic",
      price,
      comments,
    })),
    currency: "GBP",
    lists: [],
  };
  return [buyer, seller];
}

/**
 * What the account decided before the scenes: the first Moving Shadow albums, so the label sweep
 * has got to E-Z Rollers' sampler, this week's finds, and the tunes marked in them.
 */
export function websiteDecisions(now: number): Partial<BackedUpData> {
  return { verdicts: judged(now), trackMarks: marked(now) };
}

/** Each record's verdict, and how many hours ago it was given. */
const VERDICTS: [FixtureRelease, VerdictStatus, number][] = [
  [recordOf("SHADOW 133"), "accepted", 5],
  [recordOf("VRS 005"), "accepted", 6],
  [PLANET_DUST, "candidate", 26],
  [recordOf("outb 008"), "accepted", 27],
  [recordOf("RH016"), "accepted", 28],
  [recordOf("ABPR013"), "maybe", 29],
  [recordOf("METH 042"), "accepted", 49],
  [recordOf("PRO 001 UK"), "accepted", 50],
  [recordOf("CYLON 002"), "maybe", 51],
  [recordOf("ASHADOW 11"), "rejected", 53],
  [recordOf("ASHADOW 12"), "accepted", 54],
  [recordOf("ASHADOW 14"), "rejected", 55],
];

const judgedAs = (...statuses: VerdictStatus[]) =>
  VERDICTS.filter(([, status]) => statuses.includes(status)).map(([fixture]) => fixture.id);

function judged(now: number): BackedUpData["verdicts"] {
  return VERDICTS.map(([fixture, status, hours]) => ({
    key: triageKeyOf(fixture),
    status,
    source: "triage",
    notes: null,
    releaseId: fixture.id,
    decidedAt: hoursBefore(now, hours),
  }));
}

/** The grail is the newest, so the Tracks shelf opens on it. */
export const GRAIL_NOTE = "The one from the Grooverider tape. Side B!";

function marked(now: number): BackedUpData["trackMarks"] {
  const marks: [FixtureRelease, string, TrackMark, number, string | null][] = [
    [PLANET_DUST, "AA", "candidate", 187, GRAIL_NOTE],
    [recordOf("SHADOW 133"), "X", "keep", 214, null],
    [recordOf("VRS 005"), "A", "keep", 305, "Long mix out of this one."],
    [recordOf("outb 008"), "a", "keep", 141, null],
    [recordOf("RH016"), "AA", "keep", 236, null],
    [recordOf("METH 042"), "AA", "keep", 98, "Heard this on Kool FM, 2001?"],
    [recordOf("PRO 001 UK"), "AA", "keep", 172, null],
  ];
  return marks.map(([fixture, position, mark, atSeconds, notes], index) => {
    const tune = fixture.tracks.find((track) => track.position === position);
    if (!tune) throw new Error(`${fixture.label.catno} has no track ${position}`);
    const video = fixture.videos.find((entry) => entry.title.includes(tune.title));
    return {
      releaseId: fixture.id,
      position,
      mark,
      notes,
      decidedAt: hoursBefore(now, 4 + index * 11),
      heardKey: null,
      artistDisplay: null,
      title: null,
      videoId: video?.id ?? null,
      atSeconds: video ? atSeconds : null,
    };
  });
}
