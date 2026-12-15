import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { formatBytes } from "../../shared/display.ts";
import type { DumpDownloadProgress } from "../../shared/types.ts";
import { type DataDump, type DataDumpClient, DataDumpError } from "../discogs/data-dumps.ts";
import type { Logger } from "../logger.ts";

export interface DumpDownloadDeps {
  dumps: DataDumpClient;
  logger: Logger;
}

export interface DumpDownloadOptions {
  dumpsDir: string;
  /** False for a folder the user chose: a missing one fails the download instead (paths.ts). */
  createDumpsDir: boolean;
  signal?: AbortSignal;
  /** Free bytes in dumpsDir; the default asks the filesystem. */
  freeBytes?: (dir: string) => Promise<number>;
}

export interface DumpDownloadResult extends DumpDownloadProgress {
  file: string;
  /** Absolute path of the dump. */
  path: string;
}

/** Room left beside the dump, so a download cannot fill the disk to the last byte. */
export const SPARE_BYTES = 1024 ** 3;
const PROGRESS_EVERY_MS = 1000;
/** A dump that does not match Discogs' checksum is downloaded once more before the job fails. */
const DOWNLOAD_ATTEMPTS = 2;

/**
 * Downloads the newest releases dump from data.discogs.com into the dumps folder, unless it is
 * there already. The file appears under its own name only once its SHA-256 matches the one
 * Discogs publishes, so a file with a dump's name is always a whole dump.
 */
export async function downloadDump(
  deps: DumpDownloadDeps,
  options: DumpDownloadOptions,
  onProgress?: (progress: DumpDownloadProgress) => void,
): Promise<DumpDownloadResult> {
  ensureDumpsDir(options);
  onProgress?.({ ...emptyProgress(), phase: "finding" });
  const dump = await deps.dumps.newestReleasesDump(options.signal);
  const target = path.join(options.dumpsDir, dump.file);
  if (fs.existsSync(target)) {
    const bytes = fs.statSync(target).size;
    const done = { ...doneProgress(dump, bytes, 0), alreadyDownloaded: true };
    onProgress?.(done);
    deps.logger.info(`${dump.file} is downloaded already`);
    return { ...done, file: dump.file, path: target };
  }

  const { bytes, checksumMismatches } = await downloadVerified(
    deps,
    options,
    { dump, target },
    onProgress,
  );
  const done = doneProgress(dump, bytes, checksumMismatches);
  onProgress?.(done);
  deps.logger.info(`downloaded ${dump.file} (${formatBytes(bytes)}), checksum verified`);
  return { ...done, file: dump.file, path: target };
}

/**
 * Downloads the dump until it matches Discogs' checksum, at most DOWNLOAD_ATTEMPTS times. Each
 * mismatch is reported at once, so a load reading the thrown-away file stops (followDownload).
 */
async function downloadVerified(
  deps: DumpDownloadDeps,
  options: DumpDownloadOptions,
  wanted: { dump: DataDump; target: string },
  onProgress?: (progress: DumpDownloadProgress) => void,
): Promise<{ bytes: number; checksumMismatches: number }> {
  let checksumMismatches = 0;
  for (;;) {
    try {
      const report = (progress: DumpDownloadProgress) =>
        onProgress?.({ ...progress, checksumMismatches });
      const bytes = await downloadOnce(deps, options, wanted, report);
      return { bytes, checksumMismatches };
    } catch (error) {
      if (!(error instanceof ChecksumMismatchError)) throw error;
      checksumMismatches += 1;
      onProgress?.({ ...error.progress, checksumMismatches });
      if (checksumMismatches >= DOWNLOAD_ATTEMPTS) throw error;
      deps.logger.warn(`${error.message}; downloading it once more`);
    }
  }
}

/** One download into `<target>.part`, renamed to the target once its checksum matches. */
async function downloadOnce(
  deps: DumpDownloadDeps,
  options: DumpDownloadOptions,
  wanted: { dump: DataDump; target: string },
  onProgress: (progress: DumpDownloadProgress) => void,
): Promise<number> {
  const { dump, target } = wanted;
  const checksum = await deps.dumps.checksum(dump, options.signal);
  const download = await deps.dumps.download(dump, options.signal);
  // A download always starts from scratch, so a crash's leftover is free space to count.
  fs.rmSync(`${target}.part`, { force: true });
  await ensureRoom(options, download.bytes);
  deps.logger.info(
    `downloading ${dump.file}${download.bytes ? ` (${formatBytes(download.bytes)})` : ""}`,
  );
  const progressAt = (receivedBytes: number): DumpDownloadProgress => ({
    ...emptyProgress(),
    phase: "downloading",
    file: dump.file,
    receivedBytes,
    totalBytes: download.bytes,
  });
  return saveVerified(download, { target, checksum, dump }, progressAt, onProgress);
}

/** The download does not match the checksum Discogs publishes; nothing of it is kept. */
class ChecksumMismatchError extends DataDumpError {
  readonly progress: DumpDownloadProgress;

  constructor(file: string, progress: DumpDownloadProgress) {
    super(`${file} does not match its published checksum`);
    this.progress = progress;
  }
}

function emptyProgress(): DumpDownloadProgress {
  return {
    phase: "finding",
    file: null,
    receivedBytes: 0,
    totalBytes: null,
    alreadyDownloaded: false,
    checksumMismatches: 0,
  };
}

function doneProgress(
  dump: DataDump,
  bytes: number,
  checksumMismatches: number,
): DumpDownloadProgress {
  return {
    phase: "done",
    file: dump.file,
    receivedBytes: bytes,
    totalBytes: bytes,
    alreadyDownloaded: false,
    checksumMismatches,
  };
}

/** Creates the dumps folder, unless the user chose it: a chosen folder that is gone fails the download. */
function ensureDumpsDir(options: DumpDownloadOptions): void {
  if (options.createDumpsDir) fs.mkdirSync(options.dumpsDir, { recursive: true });
  else if (!fs.existsSync(options.dumpsDir))
    throw new DataDumpError(
      `The folder chosen for the catalogue, ${options.dumpsDir}, is not there: connect its disk, or choose another folder`,
    );
}

async function ensureRoom(options: DumpDownloadOptions, bytes: number | null): Promise<void> {
  if (bytes === null) return;
  const free = await (options.freeBytes ?? freeBytesIn)(options.dumpsDir);
  if (free >= bytes + SPARE_BYTES) return;
  throw new DataDumpError(
    `The catalogue needs ${formatBytes(bytes + SPARE_BYTES)} of free space in ${options.dumpsDir}, including 1 GB to spare. The disk has ${formatBytes(free)} free`,
  );
}

/** Free bytes for this user on the disk of `dir`, which must exist. */
export async function freeBytesIn(dir: string): Promise<number> {
  const stats = await fs.promises.statfs(dir);
  return stats.bavail * stats.bsize;
}

/**
 * Writes the body to `<target>.part` while hashing it, then renames it to the target if the
 * hash matches. Returns the size. A failed, cancelled or mismatched download leaves no file.
 */
async function saveVerified(
  download: { body: AsyncIterable<Uint8Array> },
  expected: { target: string; checksum: string; dump: DataDump },
  progressAt: (receivedBytes: number) => DumpDownloadProgress,
  onProgress: (progress: DumpDownloadProgress) => void,
): Promise<number> {
  const part = `${expected.target}.part`;
  const hash = createHash("sha256");
  let received = 0;
  let reportedAt = 0;
  const file = await fs.promises.open(part, "w");
  try {
    for await (const chunk of download.body) {
      hash.update(chunk);
      await file.write(chunk);
      received += chunk.length;
      if (Date.now() - reportedAt < PROGRESS_EVERY_MS) continue;
      reportedAt = Date.now();
      onProgress(progressAt(received));
    }
    await file.close();
  } catch (error) {
    // The setup says where the download stopped, so the last report is the exact count.
    onProgress(progressAt(received));
    await file.close().catch(() => {});
    discardPartialDownload(part);
    throw error;
  }

  if (hash.digest("hex") !== expected.checksum) {
    discardPartialDownload(part);
    throw new ChecksumMismatchError(expected.dump.file, progressAt(received));
  }
  fs.renameSync(part, expected.target);
  return received;
}

/** Windows can reserve a deleted name until the load worker closes its reader. Free the
 * download path before deleting so the retry can start while that worker winds down. */
function discardPartialDownload(part: string): void {
  if (process.platform !== "win32") return fs.unlinkSync(part);
  const discarded = `${part}.${randomUUID()}`;
  fs.renameSync(part, discarded);
  fs.unlinkSync(discarded);
}
