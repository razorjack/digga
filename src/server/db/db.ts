import BetterSqlite3 from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrationBackupFile } from "../paths.ts";
import { ensureScopeNames } from "./scope-names.ts";
import { rekeyTunes } from "./tune-keys.ts";
import { rematchVideos } from "./video-matches.ts";

/**
 * The only module that imports better-sqlite3. Everything else receives a Db.
 * Its Node-API prebuilds load in Electron too, so the app needs no rebuild; keeping the import
 * here keeps any later change to how the addon loads in one place.
 */
export type Db = BetterSqlite3.Database;
export type Statement<Params extends unknown[] | Record<string, unknown> = unknown[]> =
  BetterSqlite3.Statement<Params>;

export interface OpenOptions {
  readonly?: boolean;
  /** Skip WAL and migrations, for a database that is not the library, such as a backup copy. */
  foreign?: boolean;
}

const MIGRATIONS_DIR = fileURLToPath(new URL("./migrations/", import.meta.url));

export function openDb(file: string, options: OpenOptions = {}): Db {
  if (file !== ":memory:" && !options.readonly)
    fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new BetterSqlite3(file, {
    readonly: options.readonly ?? false,
    fileMustExist: options.readonly ?? false,
  });
  if (options.foreign) return db;
  if (file !== ":memory:" && !options.readonly) db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("synchronous = NORMAL");
  if (options.readonly) return db;

  try {
    backupBeforeMigration(db, file);
    applyMigrations(db);
    rekeyTunes(db);
    rematchVideos(db);
    ensureScopeNames(db);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

export function listMigrations(
  dir: string = MIGRATIONS_DIR,
): { version: number; name: string; file: string }[] {
  return fs
    .readdirSync(dir)
    .filter((file) => /^\d{4}_.+\.sql$/.test(file))
    .sort()
    .map((name) => ({
      version: Number.parseInt(name.slice(0, 4), 10),
      name,
      file: path.join(dir, name),
    }));
}

/**
 * Applies numbered .sql migrations that are newer than meta.schema_version. Refuses a library
 * that a newer Digga migrated, since this version would write rows that one does not expect.
 */
export function applyMigrations(db: Db, dir: string = MIGRATIONS_DIR): number[] {
  db.exec("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)");
  const migrations = listMigrations(dir);
  const current = getMeta(db, "schema_version");
  let version = current ? Number.parseInt(current, 10) : 0;
  const known = newestSchemaVersion(dir);
  if (version > known)
    throw new Error(
      `This library has schema version ${version}, newer than this Digga knows (${known}). Use the newer Digga that wrote it.`,
    );

  const applied: number[] = [];
  for (const migration of migrations) {
    if (migration.version <= version) continue;
    const sql = fs.readFileSync(migration.file, "utf8");
    writeTransaction(db, () => {
      db.exec(sql);
      setMeta(db, "schema_version", String(migration.version));
    });
    version = migration.version;
    applied.push(migration.version);
  }
  return applied;
}

/** The schema version the newest migration brings a database to. */
export function newestSchemaVersion(dir: string = MIGRATIONS_DIR): number {
  return listMigrations(dir).at(-1)?.version ?? 0;
}

/**
 * The schema version a database file records, read without migrating it; null for a file that is
 * not a SQLite database or that no Digga wrote. The connection can write, because only a
 * connection that can write removes the -wal and -shm files that opening a WAL database creates.
 */
export function readSchemaVersion(file: string): number | null {
  const db = new BetterSqlite3(file, { fileMustExist: true });
  try {
    const version = savedSchemaVersion(db);
    return version > 0 ? version : null;
  } catch (error) {
    if (error instanceof BetterSqlite3.SqliteError && error.code === "SQLITE_NOTADB") return null;
    throw error;
  } finally {
    db.close();
  }
}

/** Writes a consistent copy of the database, committed WAL content included, through a partial file. */
export function copyDatabase(db: Db, file: string): void {
  const partial = `${file}.partial`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.rmSync(partial, { force: true });
  db.prepare("VACUUM INTO ?").run(partial);
  fs.renameSync(partial, file);
}

/**
 * Runs `fn` in a transaction that takes the write lock before its first read, for every
 * transaction that writes. A deferred transaction that reads and then writes fails at once with
 * SQLITE_BUSY_SNAPSHOT ("database is locked") when another connection, such as the dump-load
 * worker's, commits in between; the busy timeout does not apply to that error. Taking the lock
 * first makes the other connection's write wait instead. Inside another transaction, `fn` runs
 * in a savepoint of it. Read-only transactions stay deferred, so they never block a writer.
 */
export function writeTransaction<Result>(db: Db, fn: () => Result): Result {
  return db.transaction(fn).immediate();
}

export function getMeta(db: Db, key: string): string | undefined {
  const row = db.prepare("SELECT value FROM meta WHERE key = ?").get(key) as
    | { value: string | null }
    | undefined;
  return row?.value ?? undefined;
}

export function setMeta(db: Db, key: string, value: string): void {
  db.prepare(
    "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, value);
}

export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Copies a database with pending migrations to `before-migration-<version>.sqlite`, apart from the
 * rotating daily copies. A new database has nothing to keep.
 */
function backupBeforeMigration(db: Db, file: string): void {
  if (file === ":memory:") return;
  const version = savedSchemaVersion(db);
  const pending = listMigrations().some((migration) => migration.version > version);
  if (version === 0 || !pending) return;
  copyDatabase(db, migrationBackupFile(file, version));
}

/** The applied schema version; 0 for a database without the meta table. */
function savedSchemaVersion(db: Db): number {
  const hasMeta = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'")
    .get();
  if (!hasMeta) return 0;
  return Number(getMeta(db, "schema_version") ?? 0);
}
