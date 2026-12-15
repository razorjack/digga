import {
  barsFor,
  countReleases,
  describeSelection,
  queryFor,
  type Selection,
  selectionFromQuery,
  type StyleYears,
} from "../data/depth.ts";

/**
 * "How deep is your sound?": the form chooses a style and years, and the count and the chart
 * follow. The page is built with the first selection drawn; the counts of the other styles are
 * fetched once the section comes near or is used.
 */

const numbers = new Intl.NumberFormat("en-GB");

export function startDepth(section: HTMLElement): void {
  const form = section.querySelector("form")!;
  const loadStyles = onceLoaded(fetchStyles);

  /** Draws what the form holds, or says which year is wrong. */
  async function update(): Promise<void> {
    if (!reportYears(form)) return;
    const selection = readForm(form);
    try {
      const style = (await loadStyles()).find((entry) => entry.name === selection.style);
      if (style) draw(section, style, selection);
    } catch {
      drawFailure(section);
    }
  }

  /** Also keeps the choice in the page's address, so a copied address opens it again. */
  function choose(): void {
    if (reportYears(form)) history.replaceState(null, "", `?${queryFor(readForm(form))}#depth`);
    void update();
  }

  form.addEventListener("change", choose);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    choose();
  });
  for (const button of section.querySelectorAll<HTMLButtonElement>("[data-example]"))
    button.addEventListener("click", () => {
      fillForm(form, JSON.parse(button.dataset["example"]!) as Selection);
      choose();
    });
  chooseYearsOnChart(section.querySelector<HTMLElement>("[data-chart]")!, (from, to) => {
    fillForm(form, { ...readForm(form), from, to });
    choose();
  });
  whenNear(section, () => void loadStyles().catch(() => null));

  const names = [...form.querySelectorAll("option")].map((option) => option.value);
  const shared = selectionFromQuery(location.search, names);
  if (shared) {
    fillForm(form, shared);
    void update();
  }
}

/** Loads once and keeps the answer; a failed load is tried again the next time it is needed. */
function onceLoaded<Loaded>(load: () => Promise<Loaded>): () => Promise<Loaded> {
  let loading: Promise<Loaded> | null = null;
  return () => {
    loading ??= load().catch((error: unknown) => {
      loading = null;
      throw error;
    });
    return loading;
  };
}

async function fetchStyles(): Promise<StyleYears[]> {
  const response = await fetch("/styles.json");
  if (!response.ok) throw new Error(`styles.json answered ${response.status}`);
  return (await response.json()) as StyleYears[];
}

function field(form: HTMLFormElement, name: string): HTMLInputElement {
  return form.elements.namedItem(name) as HTMLInputElement;
}

function styleField(form: HTMLFormElement): HTMLSelectElement {
  return form.elements.namedItem("style") as HTMLSelectElement;
}

function readForm(form: HTMLFormElement): Selection {
  return {
    style: styleField(form).value,
    from: Number(field(form, "from").value),
    to: Number(field(form, "to").value),
    vinylOnly: field(form, "vinyl").checked,
  };
}

function fillForm(form: HTMLFormElement, selection: Selection): void {
  styleField(form).value = selection.style;
  field(form, "from").value = String(selection.from);
  field(form, "to").value = String(selection.to);
  field(form, "vinyl").checked = selection.vinylOnly;
}

/** Whether the years make a range; the browser says on the field when they do not. */
function reportYears(form: HTMLFormElement): boolean {
  const { from, to } = readForm(form);
  field(form, "to").setCustomValidity(from > to ? "The last year is before the first" : "");
  return form.reportValidity();
}

function draw(section: HTMLElement, style: StyleYears, selection: Selection): void {
  const bars = barsFor(style, selection);
  section.querySelector("[data-count]")!.textContent = numbers.format(
    countReleases(style, selection),
  );
  section.querySelector("[data-meaning]")!.textContent = describeSelection(selection);
  section.querySelector("[data-first]")!.textContent = String(bars[0]?.year ?? "");
  section.querySelector("[data-last]")!.textContent = String(bars.at(-1)?.year ?? "");
  section.querySelector("[data-bars]")!.replaceChildren(
    ...bars.map(({ year, count, share, chosen }) => {
      const bar = document.createElement("i");
      bar.dataset["year"] = String(year);
      bar.title = `${year}: ${numbers.format(count)}`;
      bar.style.setProperty("--share", String(share));
      bar.classList.toggle("chosen", chosen);
      return bar;
    }),
  );
}

function drawFailure(section: HTMLElement): void {
  section.querySelector("[data-count]")!.textContent = "?";
  section.querySelector("[data-meaning]")!.textContent =
    "The counts didn’t load. Check your connection and try again.";
}

/** Pressing a bar picks its year, and dragging over more of them picks them all. */
function chooseYearsOnChart(chart: HTMLElement, choose: (from: number, to: number) => void): void {
  let start: number | null = null;
  let reached: number | null = null;

  const yearAt = (event: PointerEvent) => {
    const { left, width } = chart.getBoundingClientRect();
    const bars = chart.querySelectorAll<HTMLElement>("[data-year]");
    const index = Math.floor(((event.clientX - left) / width) * bars.length);
    return Number(bars[Math.max(0, Math.min(bars.length - 1, index))]?.dataset["year"]);
  };
  const extend = (event: PointerEvent) => {
    if (start === null) return;
    const year = yearAt(event);
    if (year === reached) return;
    reached = year;
    choose(Math.min(start, year), Math.max(start, year));
  };

  chart.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    chart.setPointerCapture(event.pointerId);
    start = yearAt(event);
    reached = null;
    extend(event);
  });
  chart.addEventListener("pointermove", extend);
  for (const end of ["pointerup", "pointercancel"])
    chart.addEventListener(end, () => (start = null));
}

function whenNear(section: HTMLElement, run: () => void): void {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      run();
    },
    { rootMargin: "600px" },
  );
  observer.observe(section);
}
