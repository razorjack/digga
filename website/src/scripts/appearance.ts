/**
 * Light and Dark under the Triage picture: shows that picture in the chosen scheme and leaves the
 * page in the system's. Until something is chosen, both follow the system.
 */

const SCHEME = /\(prefers-color-scheme: (?:light|dark)\)/;

export function startAppearance(figure: HTMLElement): void {
  const choices = [...figure.querySelectorAll<HTMLInputElement>("input[name='appearance']")];
  const system = matchMedia("(prefers-color-scheme: dark)");
  let chosen = false;

  const check = (scheme: string) => {
    for (const choice of choices) choice.checked = choice.value === scheme;
  };
  const followSystem = () => {
    if (!chosen) check(system.matches ? "dark" : "light");
  };

  for (const choice of choices)
    choice.addEventListener("change", () => {
      chosen = true;
      showScheme(figure, choice.value);
    });
  system.addEventListener("change", followSystem);
  followSystem();
  // The other scheme's picture is fetched before it is asked for, so the switch is immediate.
  figure.addEventListener("pointerenter", () => preloadBoth(figure), { once: true });
  figure.addEventListener("focusin", () => preloadBoth(figure), { once: true });
}

/** Rewrites each source's media query, so the browser picks the size and this picks the scheme. */
function showScheme(figure: HTMLElement, scheme: string): void {
  for (const source of figure.querySelectorAll<HTMLSourceElement>("source[data-scheme]")) {
    source.dataset["media"] ??= source.media;
    const matches = source.dataset["scheme"] === scheme;
    source.media = matches ? source.dataset["media"].replace(SCHEME, "(min-width: 0)") : "not all";
  }
}

function preloadBoth(figure: HTMLElement): void {
  const shown = figure.querySelector("img")!;
  const isPhone = matchMedia("(max-width: 720px)").matches;
  for (const source of figure.querySelectorAll<HTMLSourceElement>("source[data-scheme]")) {
    if ((source.dataset["size"] === "detail") !== isPhone) continue;
    const image = new Image();
    image.sizes = shown.sizes;
    image.srcset = source.srcset;
  }
}
