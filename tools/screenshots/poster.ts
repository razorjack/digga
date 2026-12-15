import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Page } from "@playwright/test";

/** Pictures made from the website's screenshots: the social preview and a sheet to review a run. */

const SOCIAL_PAGE = new URL("social.html", import.meta.url);
const SOCIAL_SIZE = { width: 1200, height: 630 };
const SHEET_WIDTH = 1800;

/** Writes social.png, what a link to the website shows on other sites. */
export async function drawSocialPicture(folder: string): Promise<void> {
  await withPage(SOCIAL_SIZE, async (page) => {
    await page.goto(SOCIAL_PAGE.href);
    const picture = pathToFileURL(path.join(folder, "triage-dark.webp")).href;
    await page.evaluate(
      `(async () => {
        const shot = document.querySelector(".window");
        shot.src = ${JSON.stringify(picture)};
        await Promise.all([...document.images].map((image) => image.decode()));
        await document.fonts.ready;
      })()`,
    );
    await page.screenshot({ path: path.join(folder, "social.png") });
  });
}

/** Every picture on one sheet, light beside dark, to look a run over before it is committed. */
export async function drawContactSheet(
  folder: string,
  scenes: string[],
  file: string,
): Promise<void> {
  const image = (name: string) => {
    const picture = path.join(folder, `${name}.webp`);
    return fs.existsSync(picture) ? `<img src="${pathToFileURL(picture).href}">` : "";
  };
  const rows = scenes.map(
    (scene) =>
      `<h2>${scene}</h2><div>${["light", "dark"]
        .map((scheme) => image(`${scene}-${scheme}-small`) + image(`${scene}-${scheme}-detail`))
        .join("")}</div>`,
  );
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 24px; background: #777; font: 16px sans-serif; }
    div { display: grid; grid-template-columns: 5fr 3fr 5fr 3fr; gap: 12px; align-items: start; }
    img { width: 100%; }
  </style>${rows.join("")}`;

  fs.mkdirSync(path.dirname(file), { recursive: true });
  // The sheet is a file, since a page without an address may not show pictures from disk.
  const page = path.join(path.dirname(file), "website-screenshots.html");
  fs.writeFileSync(page, html);
  await withPage({ width: SHEET_WIDTH, height: 1000 }, async (sheet) => {
    await sheet.goto(pathToFileURL(page).href);
    await sheet.screenshot({ path: file, fullPage: true });
  });
}

async function withPage(
  viewport: { width: number; height: number },
  draw: (page: Page) => Promise<void>,
): Promise<void> {
  const browser = await chromium.launch();
  try {
    await draw(await browser.newPage({ viewport }));
  } finally {
    await browser.close();
  }
}
