import manifest from "../assets/screenshots/screenshots.json";

/** The app's screenshots, as `npm run screenshots -- --target website` writes them. */

export type Scene = keyof typeof manifest;
export type Scheme = "light" | "dark";

export interface Picture {
  /** One address, or several with their widths. */
  srcset: string;
  width: number;
  height: number;
}

const files = import.meta.glob<string>("../assets/screenshots/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

function address(name: string): string {
  const found = files[`../assets/screenshots/${name}.webp`];
  if (!found) throw new Error(`there is no screenshot ${name}.webp`);
  return found;
}

/** The whole window, in the widths the harness writes. */
export function windowPicture(scene: Scene, scheme: Scheme): Picture {
  const { width, height } = manifest[scene].window;
  const large = address(`${scene}-${scheme}`);
  const small = address(`${scene}-${scheme}-small`);
  return { srcset: `${small} ${width / 2}w, ${large} ${width}w`, width, height };
}

/** The close-up for phones. */
export function detailPicture(scene: Scene, scheme: Scheme): Picture {
  return { srcset: address(`${scene}-${scheme}-detail`), ...manifest[scene].detail };
}

export const fullSize = (scene: Scene, scheme: Scheme) => address(`${scene}-${scheme}`);
