import fs from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { SHIPPED_CENSUS_FILE } from "../src/server/style-census.ts";
import { StyleCensusSchema } from "../src/shared/style-census.ts";
import {
  barsFor,
  countReleases,
  describeSelection,
  EXAMPLES,
  FIRST_SELECTION,
  queryFor,
  type Selection,
  selectionFromQuery,
  type StyleYears,
} from "../website/src/data/depth.ts";

const JUNGLE: StyleYears = {
  name: "Jungle",
  genre: "Electronic",
  firstYear: 1989,
  vinyl: [1, 0, 0, 200, 400, 0, 100],
  all: [2, 0, 0, 250, 500, 10, 150],
};
const selection = (changes: Partial<Selection> = {}): Selection => ({
  style: "Jungle",
  from: 1992,
  to: 1993,
  vinylOnly: true,
  ...changes,
});

describe("countReleases", () => {
  it("counts the first and the last year", () => {
    expect(countReleases(JUNGLE, selection())).toBe(600);
    expect(countReleases(JUNGLE, selection({ vinylOnly: false }))).toBe(750);
  });

  it("counts nothing outside the style's years", () => {
    expect(countReleases(JUNGLE, selection({ from: 1960, to: 1970 }))).toBe(0);
    expect(countReleases(JUNGLE, selection({ from: 1900, to: 2026 }))).toBe(701);
  });
});

describe("barsFor", () => {
  it("leaves out stray years at the ends and keeps empty ones between", () => {
    const bars = barsFor(JUNGLE, selection());
    expect(bars.map(({ year }) => year)).toEqual([1992, 1993, 1994, 1995]);
    expect(bars.map(({ share }) => share)).toEqual([0.5, 1, 0, 0.25]);
    expect(bars.map(({ chosen }) => chosen)).toEqual([true, true, false, false]);
  });

  it("has no bars for a style without releases", () => {
    expect(barsFor({ ...JUNGLE, vinyl: [0, 0] }, selection())).toEqual([]);
  });
});

describe("describeSelection", () => {
  it("names the formats, the style and the years", () => {
    expect(describeSelection(selection())).toBe(
      "vinyl releases tagged Jungle on Discogs, 1992–1993",
    );
    expect(describeSelection(selection({ to: 1992, vinylOnly: false }))).toBe(
      "releases in any format tagged Jungle on Discogs, 1992",
    );
  });
});

describe("shared links", () => {
  it("carry the whole selection", () => {
    for (const shared of [selection(), selection({ style: "Drum n Bass", vinylOnly: false })])
      expect(selectionFromQuery(queryFor(shared), ["Jungle", "Drum n Bass"])).toEqual(shared);
  });

  it.each([
    "",
    "style=Nope&from=1992&to=1993",
    "style=Jungle&from=1992",
    "style=Jungle&from=1&to=1993",
    "style=Jungle&from=1995&to=1993",
  ])("without a whole, valid selection are ignored: %s", (query) => {
    expect(selectionFromQuery(query, ["Jungle"])).toBeNull();
  });
});

it("offers only styles the shipped census has", () => {
  const { styles } = StyleCensusSchema.parse(
    JSON.parse(fs.readFileSync(SHIPPED_CENSUS_FILE, "utf8")),
  );
  const names = styles.map(({ name }) => name);
  for (const { style } of [FIRST_SELECTION, ...EXAMPLES]) expect(names).toContain(style);
});
