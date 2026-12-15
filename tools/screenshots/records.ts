import {
  type FixtureMarket,
  type FixtureRelease,
  release,
  track,
  video,
} from "../../tests/e2e/fixtures/catalogue.ts";

/**
 * The real records the README screenshots show (docs/development/screenshots.md). Their artists, titles,
 * labels, catalogue numbers, years and the tracks on screen are Discogs'; the videos are YouTube
 * uploads of those tracks, most of them by the labels. Release ids are local to the screenshots,
 * and the market figures are examples. A credit of several artists is one name, as Discogs shows
 * it. A record the screenshots never open has no tracklist, and its year is null when no
 * screenshot shows it.
 */

const MOVING_SHADOW = { id: 9001, name: "Moving Shadow" };
const VIRUS = { id: 9002, name: "Virus Recordings" };
const METALHEADZ = { id: 9003, name: "Metalheadz" };
const RENEGADE_HARDWARE = { id: 9004, name: "Renegade Hardware" };
const PROTOTYPE = { id: 9005, name: "Prototype Recordings" };
const OUTBREAK = { id: 9006, name: "Outbreak Records" };

const DNB = ["Drum n Bass"];

function market(lowestPrice: number, want: number, have: number): FixtureMarket {
  return { lowestPrice, numForSale: 12, have, want, rating: { average: 4.5, count: 20 } };
}

/** Moving Shadow's own upload of a track, titled "Artist: Track | CATNO-SIDE | Moving Shadow". */
function shadowUpload(id: string, artist: string, upload: string, seconds: number) {
  const [title, side] = upload.split(" @ ");
  return video(id, `${artist}: ${title} | ${side} | Moving Shadow`, seconds);
}

/** Judged in Triage just before the record on screen, so its stamp shows in the last verdict. */
export const MOVIN_TARGET = release({
  id: 9_000_014,
  artists: ["E-Z Rollers / Diablo"],
  title: "Movin' Target / Don't Fret",
  label: { ...MOVING_SHADOW, catno: "ASHADOW 14S" },
  year: 1998,
  country: "UK",
  styles: DNB,
  tracks: [track("X", "Movin' Target", ""), track("Y", "Don't Fret", "")],
  videos: [
    shadowUpload("B5sVYH48-Gc", "E-Z Rollers", "Movin' Target @ ASHADOW14S-X", 463),
    shadowUpload("hk1f6C3Po9A", "Diablo", "Don't Fret @ ASHADOW14S-Y", 406),
  ],
  market: market(8.05, 237, 412),
});

/**
 * Triage's record. Connected has no video here, so the tracklist shows that state; Industry is
 * heard before, on another listen.
 */
export const INDUSTRY = release({
  id: 9_000_016,
  artists: ["Dom & Roland"],
  title: "Industry",
  label: { ...MOVING_SHADOW, catno: "ASHADOW 16" },
  year: 1998,
  country: "UK",
  styles: DNB,
  quantity: 4,
  descriptions: ["Album"],
  tracks: [
    track("A", "Thunder", "6:01"),
    track("B", "Connected", "7:29"),
    track("C", "Spirit Train", "6:22"),
    track("D", "Elektra", "7:32"),
    track("E", "City", "6:30"),
    track("F", "Chained On Two Sides", "6:16"),
    track("G1", "Time Frame", "6:39"),
    track("G2", "Industry", "4:57"),
    track("H1", "Remote View", "6:24"),
    track("H2", "Kinetic", ""),
  ],
  videos: [
    shadowUpload("JQ3RzmrA9gI", "Dom & Roland", "Thunder @ ASHADOW16CD-01", 363),
    shadowUpload("mrPLdS_DxsE", "Dom & Roland", "Spirit Train @ ASHADOW16CD-05", 384),
    shadowUpload("xlS-CjxQZg0", "Dom & Roland", "Elektra @ ASHADOW16CD-06", 454),
    shadowUpload("AyStEMELlGQ", "Dom & Roland", "City @ ASHADOW16CD-08", 392),
    shadowUpload("Lq2hYiWO4-U", "Dom & Roland", "Chained On Two Sides @ ASHADOW16CD-09", 381),
    shadowUpload("njAEfMnJe8A", "Dom & Roland", "Timeframe @ ASHADOW16CD-07", 401),
    shadowUpload("lBKKRQ8boTg", "Dom & Roland", "Industry @ ASHADOW16CD-11", 298),
    shadowUpload("HPDpgr-K_do", "Dom & Roland", "Remote View @ ASHADOW16CD-02", 385),
    shadowUpload("Tfkie9wgLoU", "Dom & Roland", "Kinetic @ ASHADOW16CD-12", 351),
  ],
  market: {
    lowestPrice: 11.71,
    numForSale: 24,
    have: 928,
    want: 474,
    rating: { average: 4.65, count: 31 },
  },
});

/** Up next in Triage. Its tracks are numbered as on the CD; the screenshots show only its title. */
export const BODYSHOCK = release({
  id: 9_000_017,
  artists: ["Aquasky"],
  title: "Bodyshock",
  label: { ...MOVING_SHADOW, catno: "ASHADOW 17LP" },
  year: 1999,
  country: "UK",
  styles: DNB,
  descriptions: ["Album"],
  tracks: [track("1-1", "Agitator", ""), track("2-1", "Bodyshock", "")],
  videos: [
    shadowUpload("RTj7u80Ty9A", "Aquasky", "Agitator @ ASHADOW17CD-1-1", 441),
    shadowUpload("f5THiITV82M", "Aquasky", "Bodyshock @ ASHADOW17CD-2-1", 415),
  ],
});

export const ZARDOZ = release({
  id: 9_000_102,
  artists: ["Ed Rush / Optical"],
  title: "Zardoz / Satellites",
  label: { ...VIRUS, catno: "VRS 002" },
  year: 1998,
  country: "UK",
  styles: DNB,
  tracks: [],
  videos: [],
  market: market(16.03, 708, 1104),
});

export const OBSESSION = release({
  id: 9_000_140,
  artists: ["Future Cut"],
  title: "Obsession",
  label: { ...METALHEADZ, catno: "METH 040" },
  year: 2001,
  country: "UK",
  styles: DNB,
  tracks: [],
  videos: [],
  market: market(26.77, 1239, 1530),
});

export const SQUARE_WAVES = release({
  id: 9_000_210,
  artists: ["Genotype / Monochrome & Subphonics"],
  title: "Square Waves / Capacity",
  label: { ...RENEGADE_HARDWARE, catno: "RH10" },
  year: 1998,
  country: "UK",
  styles: DNB,
  tracks: [],
  videos: [],
  market: market(9.81, 391, 640),
});

/** In the account's collection. */
export const ROADBLOCK = release({
  id: 9_000_219,
  artists: ["Konflict"],
  title: "RoadBlock / State Of Mind",
  label: { ...RENEGADE_HARDWARE, catno: "RH019" },
  year: 1999,
  country: "UK",
  styles: DNB,
  tracks: [],
  videos: [],
  market: market(13.13, 555, 902),
});

/** The grail with the note in Twelves. */
export const PLANET_DUST = release({
  id: 9_000_303,
  artists: ["BC"],
  title: "Planet Dust / Speedball",
  label: { ...PROTOTYPE, catno: "PRO 003UK" },
  year: 2001,
  country: "UK",
  styles: DNB,
  tracks: [track("A", "Planet Dust", "7:10"), track("AA", "Speedball", "7:22")],
  videos: [
    video("6JvFM8jgZiI", "ƆƐI3C - Planet Dust", 433),
    video("eZKNUHvbK1o", "ƆƐI3C - Speedball", 445),
  ],
  market: market(3.85, 67, 150),
});

export const UNREAL = release({
  id: 9_000_404,
  artists: ["Rekoil"],
  title: "Unreal / Thirdrail",
  label: { ...OUTBREAK, catno: "outb 004" },
  year: 2000,
  country: "UK",
  styles: DNB,
  tracks: [],
  videos: [],
  market: market(14.21, 547, 731),
});

/** On the account's wantlist. */
export const SYNDROME = release({
  id: 9_000_227,
  artists: ["Usual Suspects"],
  title: "Syndrome E.P.",
  label: { ...RENEGADE_HARDWARE, catno: "RH27" },
  year: 2000,
  country: "UK",
  styles: DNB,
  tracks: [],
  videos: [],
  market: market(12.68, 536, 849),
});

/** The seller's copy on screen in Shop. */
export const VOODOO_DOLL = release({
  id: 9_000_401,
  artists: ["Dylan"],
  title: "Voodoo Doll / Bitch",
  label: { ...OUTBREAK, catno: "outb 001" },
  year: 1999,
  country: "UK",
  styles: DNB,
  descriptions: ["45 RPM"],
  tracks: [track("a", "Voodoo Doll", "7:05"), track("aa", "Bitch", "8:03")],
  videos: [
    video("_8Sf4zYHb2I", "Dylan - Voodoo Doll", 417),
    video("O9Jr08XARN8", "Dylan - Bitch", 472),
  ],
  market: market(9.5, 610, 880),
});

/** On the wantlist only: the dump has none of these, and Shop lists them by artist and title. */
function wantlistOnly(
  id: number,
  fields: Pick<FixtureRelease, "artists" | "title" | "label" | "year">,
): FixtureRelease {
  return release({ id, ...fields, country: "UK", styles: DNB, tracks: [], videos: [] });
}

export const KERBKRAWLER = wantlistOnly(9_000_108, {
  artists: ["Ed Rush & Optical"],
  title: "Kerbkrawler / Capsule",
  label: { ...VIRUS, catno: "VRS008" },
  year: null,
});

export const WORMHOLE = wantlistOnly(9_000_101, {
  artists: ["Ed Rush & Optical"],
  title: "Wormhole",
  label: { ...VIRUS, catno: "VRS 001 LP" },
  year: 1998,
});

export const SOCOM = wantlistOnly(9_000_107, {
  artists: ["Ed Rush & Optical / Trace & Optical"],
  title: "Socom",
  label: { ...VIRUS, catno: "VRS 007" },
  year: 2000,
});

export const GHETTO_STYLE = wantlistOnly(9_000_235, {
  artists: ["Future Cut"],
  title: "Ghetto Style E.P.",
  label: { ...RENEGADE_HARDWARE, catno: "RH35" },
  year: null,
});

export const MAELSTROM = wantlistOnly(9_000_226, {
  artists: ["Konflict"],
  title: "Maelstrom E.P.",
  label: { ...RENEGADE_HARDWARE, catno: "RH26" },
  year: null,
});

/** In the dump, as Triage, Twelves and Shop's copy on screen need their details. */
export const DUMPED_RECORDS = [
  MOVIN_TARGET,
  INDUSTRY,
  BODYSHOCK,
  ZARDOZ,
  OBSESSION,
  SQUARE_WAVES,
  ROADBLOCK,
  PLANET_DUST,
  UNREAL,
  SYNDROME,
  VOODOO_DOLL,
];

export const WANTLIST_ONLY_RECORDS = [KERBKRAWLER, WORMHOLE, SOCOM, GHETTO_STYLE, MAELSTROM];
