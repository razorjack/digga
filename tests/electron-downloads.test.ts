import path from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { saveDialogOptions } from "../electron/downloads.ts";

describe("a download's save dialog", () => {
  it("starts at the file in the Downloads folder", () => {
    const warnings: string[] = [];
    const options = saveDialogOptions("verdicts.csv", () => path.join("home", "Downloads"), {
      warn: (message) => warnings.push(message),
    });
    expect(options).toEqual({ defaultPath: path.join("home", "Downloads", "verdicts.csv") });
    expect(warnings).toEqual([]);
  });

  it("starts where the system chooses when Windows cannot name the Downloads folder", () => {
    const warnings: string[] = [];
    const options = saveDialogOptions(
      "verdicts.csv",
      () => {
        throw new Error("Failed to get 'downloads' path");
      },
      { warn: (message) => warnings.push(message) },
    );
    expect(options).toEqual({});
    expect(warnings).toEqual([
      "no Downloads folder for verdicts.csv; the save dialog starts elsewhere",
    ]);
  });
});
