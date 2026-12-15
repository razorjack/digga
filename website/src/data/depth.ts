/** How many releases a Discogs style has over some years: the page's "How deep is your sound?". */

/** Releases per year from `firstYear` on, on vinyl and in every format. */
export interface StyleYears {
  name: string;
  genre: string;
  firstYear: number;
  vinyl: number[];
  all: number[];
}

export interface Selection {
  style: string;
  from: number;
  to: number;
  vinylOnly: boolean;
}

export interface Bar {
  year: number;
  count: number;
  /** A share of the busiest year, from 0 to 1. */
  share: number;
  chosen: boolean;
}

export const FIRST_SELECTION: Selection = {
  style: "Drum n Bass",
  from: 1999,
  to: 2001,
  vinylOnly: true,
};

/** A style and the years it is dug for, as ways into the chart. */
export const EXAMPLES: Selection[] = [
  { style: "Jungle", from: 1993, to: 1995, vinylOnly: true },
  { style: "Gabber", from: 1992, to: 1996, vinylOnly: true },
  { style: "Acid House", from: 1987, to: 1990, vinylOnly: true },
  { style: "Italo-Disco", from: 1982, to: 1986, vinylOnly: true },
  { style: "Roots Reggae", from: 1974, to: 1979, vinylOnly: true },
  { style: "Krautrock", from: 1970, to: 1976, vinylOnly: true },
];

/** Releases in the chosen years, the first and the last included. */
export function countReleases(style: StyleYears, { from, to, vinylOnly }: Selection): number {
  const counts = vinylOnly ? style.vinyl : style.all;
  return counts.reduce((total, count, index) => {
    const year = style.firstYear + index;
    return year >= from && year <= to ? total + count : total;
  }, 0);
}

/**
 * The style's years as bars. Years at either end with under a hundredth of the busiest year's
 * releases are left out, so a stray early release does not stretch the chart.
 */
export function barsFor(style: StyleYears, { from, to, vinylOnly }: Selection): Bar[] {
  const counts = vinylOnly ? style.vinyl : style.all;
  const busiest = Math.max(...counts);
  if (busiest === 0) return [];
  const isKnown = (count: number) => count >= busiest / 100;
  const first = counts.findIndex(isKnown);
  const last = counts.findLastIndex(isKnown);
  return counts.slice(first, last + 1).map((count, index) => {
    const year = style.firstYear + first + index;
    return { year, count, share: count / busiest, chosen: year >= from && year <= to };
  });
}

/** What the count counts: "vinyl releases tagged Drum n Bass on Discogs, 1999–2001". */
export function describeSelection({ style, from, to, vinylOnly }: Selection): string {
  const releases = vinylOnly ? "vinyl releases" : "releases in any format";
  const years = from === to ? String(from) : `${from}–${to}`;
  return `${releases} tagged ${style} on Discogs, ${years}`;
}

const YEAR = /^(19|20)\d\d$/;

/** The selection a shared link carries, or null for a link without a whole one. */
export function selectionFromQuery(query: string, styles: string[]): Selection | null {
  const values = new URLSearchParams(query);
  const style = values.get("style");
  const from = values.get("from") ?? "";
  const to = values.get("to") ?? "";
  if (!style || !styles.includes(style) || !YEAR.test(from) || !YEAR.test(to)) return null;
  if (Number(from) > Number(to)) return null;
  return { style, from: Number(from), to: Number(to), vinylOnly: values.get("vinyl") !== "0" };
}

export function queryFor({ style, from, to, vinylOnly }: Selection): string {
  const values = new URLSearchParams({ style, from: String(from), to: String(to) });
  if (!vinylOnly) values.set("vinyl", "0");
  return values.toString();
}
