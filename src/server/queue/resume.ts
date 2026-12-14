import type { QueueItem } from "../../shared/api.ts";
import type { SavedSession, SessionResolution } from "../../shared/digging-session.ts";
import type { ReplayItem } from "../../shared/replay.ts";
import type { Db } from "../db/db.ts";
import { wantedPressings } from "../db/memberships.ts";
import { getVerdicts } from "../db/verdicts.ts";
import { buildFilterWhere, queueItems } from "./query.ts";

/**
 * The records a saved session pointed at, as they are now. The current and passed records come
 * back only while the session's filters and scope still queue them; `unavailable` counts the
 * saved records that did not come back.
 */
export function resolveSession(db: Db, session: SavedSession): SessionResolution {
  const { state } = session;
  // During a round, the queue position is the one saved before the round started.
  const cursor = state.queueBeforeRound ?? state;
  const ids =
    cursor.currentId === null ? cursor.passedIds : [cursor.currentId, ...cursor.passedIds];
  const queued = queuedReleases(db, session, ids);

  const current = cursor.currentId === null ? null : (queued.get(cursor.currentId) ?? null);
  const passed = cursor.passedIds.map((id) => queued.get(id)).filter((item) => item !== undefined);
  const round = state.roundIds === null ? null : resolveRound(db, state.roundIds);

  const savedCount =
    (cursor.currentId === null ? 0 : 1) + cursor.passedIds.length + (state.roundIds?.length ?? 0);
  const foundCount = (current === null ? 0 : 1) + passed.length + (round?.length ?? 0);
  return { session, current, passed, round, unavailable: savedCount - foundCount };
}

/** The saved queue positions still eligible under the saved filters and scope. */
function queuedReleases(db: Db, session: SavedSession, ids: number[]): Map<number, QueueItem> {
  if (!ids.length) return new Map();
  const where = buildFilterWhere(session.config.filters, { scope: session.state.scope });
  const eligible = db
    .prepare(`SELECT r.id FROM releases r
    WHERE r.id IN (SELECT value FROM json_each(?)) AND ${where.sql}`)
    .pluck()
    .all(JSON.stringify(ids), ...where.params) as number[];
  return new Map(queueItems(db, eligible).map((item) => [item.id, item]));
}

/** Round records come back whatever their verdict, as Twelves hands them over. */
function resolveRound(db: Db, ids: number[]): ReplayItem[] {
  const releases = queueItems(db, ids);
  const keys = releases.map((release) => release.triageKey);
  const verdicts = getVerdicts(db, keys);
  const wants = wantedPressings(db, keys);
  return releases.map((release) => ({
    release,
    verdict: verdicts.get(release.triageKey) ?? null,
    wantlistReleaseIds: wants.get(release.triageKey) ?? [],
  }));
}
