import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { type Db, getMeta, openDb, setMeta, writeTransaction } from "../src/server/db/db.ts";

// The dump-load worker reads a batch's current keys and then writes the batch, while the
// server's connection writes each progress report to the jobs table.
let directory: string;
let worker: Db;
let server: Db;

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "digga-write-transaction-"));
  const file = path.join(directory, "digga.sqlite");
  worker = openDb(file);
  server = openDb(file);
  // Fails at once instead of waiting the default 5 s for the worker's lock.
  server.pragma("busy_timeout = 0");
});

afterEach(() => {
  worker.close();
  server.close();
  fs.rmSync(directory, { recursive: true, force: true });
});

const writeProgress = () => setMeta(server, "progress", "1");

it("a deferred transaction fails when another connection commits between its read and write", () => {
  const readThenWrite = worker.transaction(() => {
    getMeta(worker, "dump_date");
    writeProgress();
    setMeta(worker, "dump_date", "2026-11-01");
  });

  expect(readThenWrite).toThrow(expect.objectContaining({ code: "SQLITE_BUSY_SNAPSHOT" }));
  expect(getMeta(server, "dump_date")).toBeUndefined();
});

it("writeTransaction makes the other connection wait until it commits", () => {
  writeTransaction(worker, () => {
    getMeta(worker, "dump_date");
    expect(writeProgress).toThrow(expect.objectContaining({ code: "SQLITE_BUSY" }));
    setMeta(worker, "dump_date", "2026-11-01");
  });

  writeProgress();
  expect(getMeta(server, "dump_date")).toBe("2026-11-01");
  expect(getMeta(worker, "progress")).toBe("1");
});

it("writeTransaction runs inside an open transaction as a savepoint of it", () => {
  const failingWrite = () =>
    writeTransaction(worker, () => {
      setMeta(worker, "dump_file", "discogs_20261101_releases.xml.gz");
      throw new Error("stop");
    });

  writeTransaction(worker, () => {
    setMeta(worker, "dump_date", "2026-11-01");
    expect(failingWrite).toThrow("stop");
  });

  expect(getMeta(server, "dump_date")).toBe("2026-11-01");
  expect(getMeta(server, "dump_file")).toBeUndefined();
});
