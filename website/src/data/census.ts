import census from "../../../src/server/style-census.json";
import type { StyleYears } from "./depth.ts";

/** The style census Digga ships (docs/development/census.md), cut down to what the chart draws. */

/** Every style with a dated release, by name. */
export const STYLES: StyleYears[] = census.styles.flatMap((style) =>
  style.firstYear === null
    ? []
    : [
        {
          name: style.name,
          genre: style.genre,
          firstYear: style.firstYear,
          vinyl: style.vinylYears,
          all: style.years,
        },
      ],
);

/** "1 December 2026", the day of the Discogs catalogue it counts. */
export const CENSUS_DATE = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(census.dumpDate));

/** The last year the catalogue can hold. */
export const LAST_YEAR = Number(census.dumpDate.slice(0, 4));

/** The styles under the genre most of their releases carry, for the menu. */
export function stylesByGenre(): [string, string[]][] {
  const genres = new Map<string, string[]>();
  for (const { genre, name } of STYLES) genres.set(genre, [...(genres.get(genre) ?? []), name]);
  return [...genres].sort(([left], [right]) => left.localeCompare(right, "en"));
}
