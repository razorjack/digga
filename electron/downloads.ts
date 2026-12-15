import path from "node:path";
import type { SaveDialogOptions } from "electron";
import type { Logger } from "../src/server/logger.ts";

/**
 * Where a download's save dialog starts: its file in the Downloads folder. Windows cannot name
 * that folder for every profile and `app.getPath("downloads")` then throws; the dialog starts
 * where the system chooses instead, so the download still goes ahead.
 */
export function saveDialogOptions(
  filename: string,
  downloadsFolder: () => string,
  logger: Pick<Logger, "warn">,
): SaveDialogOptions {
  try {
    return { defaultPath: path.join(downloadsFolder(), filename) };
  } catch (error) {
    logger.warn(`no Downloads folder for ${filename}; the save dialog starts elsewhere`, error);
    return {};
  }
}
