import fs from "node:fs";
import path from "node:path";
import type { Locator } from "@playwright/test";
import { type AppSession, photographWindow } from "./app.ts";

/**
 * The website's pictures of one scene: the window without its shadow, which the page draws, in
 * two widths, and a close-up for phones, where a whole window is too small to read.
 */

/** Small enough for a laptop's display, and close to the size the page shows it at. */
export const WEBSITE_WINDOW = { width: 1400, height: 875 };

const WINDOW_WIDTHS = { large: 2560, small: 1280 };
const DETAIL_WIDTH = 960;
const WEBP_QUALITY = 0.9;

/** A part of the window, in points. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PictureSize {
  width: number;
  height: number;
}

/** What one scene's pictures measure, for the page's `width` and `height` attributes. */
export interface ScenePictures {
  window: PictureSize;
  detail: PictureSize;
}

interface Output {
  file: string;
  rect: Rect;
  width: number;
}

/** Writes `<name>.webp`, `<name>-small.webp` and `<name>-detail.webp` into the folder. */
export async function captureScene(
  session: AppSession,
  { folder, name, detail }: { folder: string; name: string; detail: Rect },
): Promise<ScenePictures> {
  const png = await photographWindow(session, path.join(folder, `${name}.png`), { shadow: false });
  const whole = { x: 0, y: 0, ...session.window };
  const outputs: Output[] = [
    { file: `${name}.webp`, rect: whole, width: WINDOW_WIDTHS.large },
    { file: `${name}-small.webp`, rect: whole, width: WINDOW_WIDTHS.small },
    { file: `${name}-detail.webp`, rect: detail, width: DETAIL_WIDTH },
  ];
  const pictures = await session.page.evaluate<string[]>(
    `(${ENCODE_IN_PAGE})(${JSON.stringify({
      png: png.toString("base64"),
      window: session.window,
      outputs,
      quality: WEBP_QUALITY,
    })})`,
  );
  for (const [index, { file }] of outputs.entries())
    fs.writeFileSync(path.join(folder, file), Buffer.from(pictures[index]!, "base64"));
  return { window: sizeOf(outputs[0]!), detail: sizeOf(outputs[2]!) };
}

function sizeOf({ rect, width }: Output): PictureSize {
  return { width, height: Math.round((width * rect.height) / rect.width) };
}

/** Ground kept around a close-up's elements, in points. */
export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** The part of the window that holds these elements, with some ground around them. */
export async function around(elements: Locator[], margins: number | Margins = 20): Promise<Rect> {
  const { top: above, right: after, bottom: below, left: before } = eachSide(margins);
  const boxes = await Promise.all(elements.map((element) => element.boundingBox()));
  const shown = boxes.filter((box) => box !== null);
  if (shown.length < elements.length) throw new Error("a detail's element is not on the page");
  const left = Math.min(...shown.map((box) => box.x)) - before;
  const top = Math.min(...shown.map((box) => box.y)) - above;
  const right = Math.max(...shown.map((box) => box.x + box.width)) + after;
  const bottom = Math.max(...shown.map((box) => box.y + box.height)) + below;
  return within({ x: left, y: top, width: right - left, height: bottom - top });
}

function eachSide(margins: number | Margins): Margins {
  if (typeof margins !== "number") return margins;
  return { top: margins, right: margins, bottom: margins, left: margins };
}

/** The rectangle in whole points, kept inside the window. */
function within({ x, y, width, height }: Rect): Rect {
  const left = Math.max(0, Math.round(x));
  const top = Math.max(0, Math.round(y));
  return {
    x: left,
    y: top,
    width: Math.min(WEBSITE_WINDOW.width, Math.round(x + width)) - left,
    height: Math.min(WEBSITE_WINDOW.height, Math.round(y + height)) - top,
  };
}

/**
 * Runs in the page, where Chromium encodes WebP (see readme-picture.ts). The page's origin is the
 * window's top left corner, because Digga's toolbar is the window's title bar.
 */
const ENCODE_IN_PAGE = `async ({ png, window: size, outputs, quality }) => {
  const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const scale = image.width / size.width;
  if (Math.abs(image.height / scale - size.height) > 1)
    throw new Error("the capture is " + image.width + "×" + image.height + " pixels");
  const pictures = [];
  for (const { rect, width } of outputs) {
    const canvas = new OffscreenCanvas(width, Math.round((width * rect.height) / rect.width));
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, rect.x * scale, rect.y * scale, rect.width * scale,
      rect.height * scale, 0, 0, canvas.width, canvas.height);
    const blob = await canvas.convertToBlob({ type: "image/webp", quality });
    const encoded = new Uint8Array(await blob.arrayBuffer());
    let text = "";
    for (let index = 0; index < encoded.length; index += 0x8000)
      text += String.fromCharCode(...encoded.subarray(index, index + 0x8000));
    pictures.push(btoa(text));
  }
  return pictures;
}`;
