import type { Filters } from "../../shared/config.ts";
import type { ScopeRef } from "../../shared/scope.ts";
import { rememberForCatalogue } from "../db/catalogue-memo.ts";
import type { Db } from "../db/db.ts";
import { buildFilterWhere, catalogueKey, decidedKeys } from "./query.ts";

/** The records the filters keep, decided or not. */
interface FilteredRecords {
  keys: Set<string>;
  /** The records each load added releases to, by the load's id. */
  addedByLoad: Map<number, Set<string>>;
}

/** Remembered until the catalogue changes, so a count only has to look up the decided records. */
function filteredRecords(db: Db, filters: Filters): FilteredRecords {
  return rememberForCatalogue(db, catalogueKey(db, filters, ["filtered records"]), () => {
    const where = buildFilterWhere(filters, { includeDecided: true });
    const rows = db
      .prepare(`SELECT r.triage_key, r.added_by_load FROM releases r WHERE ${where.sql}`)
      .raw()
      .all(...where.params) as [key: string, load: number | null][];
    const keys = new Set<string>();
    const addedByLoad = new Map<number, Set<string>>();
    for (const [key, load] of rows) {
      keys.add(key);
      if (load === null) continue;
      const added = addedByLoad.get(load);
      if (added) added.add(key);
      else addedByLoad.set(load, new Set([key]));
    }
    return { keys, addedByLoad };
  });
}

function countUndecided(records: ReadonlySet<string>, decided: ReadonlySet<string>): number {
  let undecided = records.size;
  for (const key of decided) if (records.has(key)) undecided -= 1;
  return undecided;
}

const NO_RECORDS: ReadonlySet<string> = new Set();

/** The counters share the same remembered records and decisions. */
export function filteredCounts(db: Db, filters: Filters, loadId: number | undefined) {
  const decided = decidedKeys(db, filters);
  const { keys, addedByLoad } = filteredRecords(db, filters);
  const added = loadId === undefined ? undefined : addedByLoad.get(loadId);
  return {
    filteredKeys: keys.size,
    remaining: countUndecided(keys, decided),
    toDig: countUndecided(added ?? NO_RECORDS, decided),
  };
}

/** Triage keys in the filtered universe, or in a scope of it, that still have no verdict. */
export function countRemaining(db: Db, filters: Filters, scope: ScopeRef | null = null): number {
  if (scope !== null && scope.kind !== "load") return countScopeRemaining(db, filters, scope);
  const { keys, addedByLoad } = filteredRecords(db, filters);
  const records = scope === null ? keys : (addedByLoad.get(scope.id) ?? NO_RECORDS);
  return countUndecided(records, decidedKeys(db, filters));
}

function countScopeRemaining(db: Db, filters: Filters, scope: ScopeRef): number {
  const where = buildFilterWhere(filters, { includeDecided: false, scope });
  const row = db
    .prepare(`SELECT COUNT(DISTINCT r.triage_key) AS n FROM releases r WHERE ${where.sql}`)
    .get(...where.params) as {
    n: number;
  };
  return row.n;
}

/** Triage keys in the universe, optionally after the query-time filters. */
export function countUniverseKeys(db: Db, filters: Filters | null): number {
  if (filters === null) {
    return rememberForCatalogue(db, "universe keys", () => {
      const row = db
        .prepare("SELECT COUNT(DISTINCT triage_key) AS n FROM releases WHERE in_universe = 1")
        .get() as { n: number };
      return row.n;
    });
  }
  return filteredRecords(db, filters).keys.size;
}

export function countUniverseReleases(db: Db): number {
  return (
    db.prepare("SELECT COUNT(*) AS n FROM releases WHERE in_universe = 1").get() as { n: number }
  ).n;
}
