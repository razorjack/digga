import type { Stats } from "../shared/api.ts";
import type { Config } from "../shared/config.ts";
import type { ScopeRef } from "../shared/scope.ts";
import { rateSummary } from "../shared/rate.ts";
import { type Db, getMeta } from "./db/db.ts";
import { latestDumpLoad } from "./db/dump-loads.ts";
import { countMemberships } from "./db/memberships.ts";
import {
  countDug,
  countHeardTracks,
  countVerdictsByStatus,
  triageDecisionTimes,
} from "./db/verdicts.ts";
import {
  countRemaining,
  countUniverseKeys,
  countUniverseReleases,
  filteredCounts,
} from "./queue/counts.ts";

/** The counters; with a scope, also the records left to dig in it. */
export function computeStats(db: Db, config: Config, scope: ScopeRef | null = null): Stats {
  const load = latestDumpLoad(db);
  const { remaining, filteredKeys, toDig } = filteredCounts(db, config.filters, load?.id);
  return {
    dug: countDug(db),
    universe: {
      releases: countUniverseReleases(db),
      keys: countUniverseKeys(db, null),
      filteredKeys,
    },
    verdicts: countVerdictsByStatus(db),
    discogs: countMemberships(db),
    remaining,
    scopeRemaining: scope ? countRemaining(db, config.filters, scope) : null,
    rate: rateSummary(triageDecisionTimes(db), remaining),
    dump: {
      date: getMeta(db, "dump_date") ?? null,
      loadedAt: getMeta(db, "dump_loaded_at") ?? null,
      lastLoad: load ? { ...load, toDig } : null,
    },
    heardTracks: countHeardTracks(db),
  };
}
