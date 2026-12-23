import { Worker } from "node:worker_threads";
import type { MarkedTrack, QueueItem, ScopeMatch, Stats, TwelvesItem } from "../../shared/api.ts";
import type { Config, Filters } from "../../shared/config.ts";
import type { SavedSession, SessionResolution } from "../../shared/digging-session.ts";
import type { ScopeRef } from "../../shared/scope.ts";
import type { VerdictStatus } from "../../shared/types.ts";
import type { Db } from "../db/db.ts";
import { computeStats } from "../stats.ts";
import { countRemaining } from "./counts.ts";
import { type QueueParams, queryQueue } from "./query.ts";
import { resolveSession } from "./resume.ts";
import { searchScopes } from "./scopes.ts";
import { listMarkedTracks } from "./track-marks.ts";
import { queryTwelves } from "./twelves.ts";

/**
 * Reads of the catalogue and shelves. In a server with a library file
 * they run in a worker with its own connection, so a scan that computes again after a load or a
 * new want never holds up the server's thread, which in the Digga app is the window's too.
 */
export interface QueueReader {
  queue(query: QueueParams): Promise<QueuePage>;
  stats(config: Config, scope: ScopeRef | null): Promise<Stats>;
  twelves(
    statuses: VerdictStatus[] | null,
    filters: Filters | null,
    key?: string,
  ): Promise<TwelvesItem[]>;
  resume(session: SavedSession): Promise<SessionResolution>;
  scopes(text: string): Promise<ScopeMatch[]>;
  trackMarks(): Promise<MarkedTrack[]>;
  /**
   * Reads the queue and the counters ahead of the page that will ask for them, which leaves
   * their scans remembered. A failure waits for the page's own read to report it.
   */
  warm(config: Config): void;
  close(): Promise<void>;
}

export interface QueuePage {
  items: QueueItem[];
  /** The records left in the query's filters and scope. */
  remaining: number | null;
}

/** The queue the settings ask for, in the order Triage reads it; the day seeds a random one. */
export function configuredQueue(config: Config) {
  const { strategy, limit } = config.queue;
  const seed = strategy === "random" ? daySeed() : null;
  return { filters: config.filters, strategy, limit, seed } satisfies QueueParams;
}

export function daySeed(): number {
  return Math.floor(Date.now() / 86400000);
}

export type ReaderRequest =
  | { kind: "queue"; query: QueueParams }
  | { kind: "stats"; config: Config; scope: ScopeRef | null }
  | { kind: "twelves"; statuses: VerdictStatus[] | null; filters: Filters | null; key?: string }
  | { kind: "resume"; session: SavedSession }
  | { kind: "scopes"; text: string }
  | { kind: "trackMarks" };

type ReaderResult =
  | QueuePage
  | SessionResolution
  | Stats
  | ScopeMatch[]
  | TwelvesItem[]
  | MarkedTrack[];

/** A request with the catalogue's version, which the worker keeps its results under. */
export interface ReaderMessage {
  id: number;
  version: string;
  request: ReaderRequest;
}

export type ReaderReply =
  | { id: number; ok: true; result: ReaderResult }
  | { id: number; ok: false; message: string };

export function answerReaderRequest(db: Db, request: ReaderRequest): ReaderResult {
  switch (request.kind) {
    case "queue":
      return {
        items: queryQueue(db, request.query),
        remaining:
          request.query.includeRemaining === false
            ? null
            : countRemaining(db, request.query.filters, request.query.scope ?? null),
      };
    case "stats":
      return computeStats(db, request.config, request.scope);
    case "twelves":
      return db.transaction(() =>
        queryTwelves(db, request.statuses, request.filters, request.key),
      )();
    case "resume":
      return db.transaction(() => resolveSession(db, request.session))();
    case "scopes":
      return searchScopes(db, request.text);
    case "trackMarks":
      return db.transaction(() => listMarkedTracks(db))();
  }
}

/** For a database a worker cannot open, in memory or injected by a test. */
export function inlineQueueReader(db: Db): QueueReader {
  return {
    queue: async (query) => answerReaderRequest(db, { kind: "queue", query }) as QueuePage,
    stats: async (config, scope) =>
      answerReaderRequest(db, { kind: "stats", config, scope }) as Stats,
    twelves: async (statuses, filters, key) =>
      answerReaderRequest(db, { kind: "twelves", statuses, filters, key }) as TwelvesItem[],
    resume: async (session) =>
      answerReaderRequest(db, { kind: "resume", session }) as SessionResolution,
    scopes: async (text) => searchScopes(db, text),
    trackMarks: async () => answerReaderRequest(db, { kind: "trackMarks" }) as MarkedTrack[],
    // It would hold up the thread it is meant to spare.
    warm: () => {},
    close: async () => {},
  };
}

const READER_WORKER = new URL("./reader-worker.ts", import.meta.url);

/**
 * Starts the worker at the first read, and again after one stopped. `version` is the catalogue's
 * version on the connection that writes.
 */
export function workerQueueReader(dbFile: string, version: () => string): QueueReader {
  let current: ReaderWorker | null = null;
  const ask = (request: ReaderRequest) => {
    if (!current?.running) current = new ReaderWorker(dbFile);
    return current.ask(version(), request);
  };
  return {
    // The worker answers a request with what answerReaderRequest() returns for its kind.
    queue: (query) => ask({ kind: "queue", query }) as Promise<QueuePage>,
    stats: (config, scope) => ask({ kind: "stats", config, scope }) as Promise<Stats>,
    twelves: (statuses, filters, key) =>
      ask({ kind: "twelves", statuses, filters, key }) as Promise<TwelvesItem[]>,
    resume: (session) => ask({ kind: "resume", session }) as Promise<SessionResolution>,
    scopes: (text) => ask({ kind: "scopes", text }) as Promise<ScopeMatch[]>,
    trackMarks: () => ask({ kind: "trackMarks" }) as Promise<MarkedTrack[]>,
    warm: (config) => void warmUp(ask, config).catch(() => {}),
    async close() {
      const stopping = current;
      current = null;
      await stopping?.terminate();
    },
  };
}

/** The counters wait for the queue's answer, so a page's own queue read never waits for them. */
async function warmUp(
  ask: (request: ReaderRequest) => Promise<ReaderResult>,
  config: Config,
): Promise<void> {
  await ask({ kind: "queue", query: { ...configuredQueue(config), includeRemaining: false } });
  await ask({ kind: "stats", config, scope: null });
}

/** One worker and the reads waiting for it, which fail when it stops. */
class ReaderWorker {
  running = true;
  #worker: Worker;
  #pending = new Map<number, PromiseWithResolvers<ReaderResult>>();
  #lastId = 0;

  constructor(dbFile: string) {
    this.#worker = new Worker(READER_WORKER, { workerData: { dbFile } });
    // An idle reader never keeps the process alive; the server's listener does.
    this.#worker.unref();
    this.#worker.on("message", (reply: ReaderReply) => this.#answer(reply));
    this.#worker.on("error", (error) => this.#failPending(error));
    this.#worker.on("exit", (code) => {
      this.running = false;
      this.#failPending(new Error(`The queue reader stopped with code ${code}`));
    });
  }

  ask(version: string, request: ReaderRequest): Promise<ReaderResult> {
    this.#lastId += 1;
    const reply = Promise.withResolvers<ReaderResult>();
    this.#pending.set(this.#lastId, reply);
    const message: ReaderMessage = { id: this.#lastId, version, request };
    this.#worker.postMessage(message);
    return reply.promise;
  }

  async terminate(): Promise<void> {
    this.running = false;
    await this.#worker.terminate();
  }

  #answer(reply: ReaderReply): void {
    const waiting = this.#pending.get(reply.id);
    this.#pending.delete(reply.id);
    if (reply.ok) waiting?.resolve(reply.result);
    else waiting?.reject(new Error(reply.message));
  }

  #failPending(error: Error): void {
    for (const waiting of this.#pending.values()) waiting.reject(error);
    this.#pending.clear();
  }
}
