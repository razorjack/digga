import fs from "node:fs";
import type { Page } from "@playwright/test";
import { type AppSession, photographWindow } from "./app.ts";

/** The README's pictures: the window with its shadow, centred on a transparent canvas. */

/** The window, in points, as the README's screenshots have it. */
export const README_WINDOW = { width: 1670, height: 1044 };
/** The picture: the window, its shadow below and around it, and transparency beyond. */
const PICTURE = { width: 1800, height: 1174, windowLeft: 65, windowTop: 44 };
const WEBP_QUALITY = 0.92;

export async function captureWindow(session: AppSession, file: string): Promise<void> {
  const png = await photographWindow(session, `${file}.png`, { shadow: true });
  fs.writeFileSync(file, await encodePicture(session.page, png));
}

/**
 * Runs in the page: scales the capture to points, places the window where the README's pictures
 * have it, and encodes the picture as WebP. Chromium encodes WebP, which the system's tools do
 * not, so the run needs no image tools. A blob read through createImageBitmap needs no URL, which
 * the page's content security policy would refuse.
 */
const ENCODE_IN_PAGE = `async ({ png, picture, window: size, quality }) => {
  const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const source = new OffscreenCanvas(image.width, image.height).getContext("2d");
  source.drawImage(image, 0, 0);
  const pixels = source.getImageData(0, 0, image.width, image.height).data;
  let left = image.width, top = image.height, right = -1, bottom = -1;
  for (let y = 0; y < image.height; y += 1)
    for (let x = 0; x < image.width; x += 1)
      if (pixels[(y * image.width + x) * 4 + 3] === 255) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
  const scale = (right - left + 1) / size.width;
  if (Math.abs((bottom - top + 1) / scale - size.height) > 2)
    throw new Error("the capture's window is " + (right - left + 1) + "×" + (bottom - top + 1) + " pixels");
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, picture.windowLeft - left / scale, picture.windowTop - top / scale,
    image.width / scale, image.height / scale);
  const blob = await canvas.convertToBlob({ type: "image/webp", quality });
  const encoded = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let index = 0; index < encoded.length; index += 0x8000)
    text += String.fromCharCode(...encoded.subarray(index, index + 0x8000));
  return btoa(text);
}`;

async function encodePicture(page: Page, png: Buffer): Promise<Buffer> {
  const options = {
    png: png.toString("base64"),
    picture: PICTURE,
    window: README_WINDOW,
    quality: WEBP_QUALITY,
  };
  const encoded = await page.evaluate<string>(`(${ENCODE_IN_PAGE})(${JSON.stringify(options)})`);
  return Buffer.from(encoded, "base64");
}
