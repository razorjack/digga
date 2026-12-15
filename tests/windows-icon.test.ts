import fs from "node:fs";
import { expect, it } from "vite-plus/test";

it("ships the Windows caption, taskbar and Explorer sizes as square PNGs in one ICO", () => {
  const icon = fs.readFileSync(new URL("../build/icon.ico", import.meta.url));
  const sizes = [16, 20, 24, 30, 32, 36, 40, 48, 64, 96, 128, 256];
  expect(icon.readUInt16LE(2)).toBe(1);
  expect(icon.readUInt16LE(4)).toBe(sizes.length);

  for (const [index, size] of sizes.entries()) {
    const entry = 6 + 16 * index;
    // The ICO directory stores 256 as zero. PNG stores the full dimensions in IHDR.
    expect(icon.readUInt8(entry) || 256).toBe(size);
    expect(icon.readUInt8(entry + 1) || 256).toBe(size);
    const length = icon.readUInt32LE(entry + 8);
    const offset = icon.readUInt32LE(entry + 12);
    const png = icon.subarray(offset, offset + length);
    expect(png.toString("ascii", 1, 4)).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
    expect(png.toString("ascii", length - 8, length - 4)).toBe("IEND");
  }
});
