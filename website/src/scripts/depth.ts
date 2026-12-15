import {
  barsFor,
  countReleases,
  describeSelection,
  queryFor,
  type Selection,
  selectionFromQuery,
  type StyleYears,
} from "../data/depth.ts";

const numbers = new Intl.NumberFormat("en-GB");

/** The first count is static. Fetch the remaining styles when the chart approaches the viewport. */
export function startDepth(section: HTMLElement): void {
  const form = section.querySelector("form")!;
  const loadStyles = onceLoaded(fetchStyles);
  const names = [...form.querySelectorAll("option")].map((option) => option.value);
  let current: Selection | null = null;

  async function update(selection: Selection): Promise<void> {
    current = selection;
    markCurrentExample(section, selection);
    let styles: StyleYears[];
    try {
      styles = await loadStyles();
    } catch {
      if (current === selection) drawFailure(section);
      return;
    }
    if (current !== selection) return;
    const style = styles.find((entry) => entry.name === selection.style);
    if (style) draw(section, style, selection);
  }

  function choose(): void {
    if (!reportYears(form)) return;
    const selection = readForm(form);
    history.replaceState(null, "", `?${queryFor(selection)}#depth`);
    void update(selection);
  }

  form.addEventListener("change", choose);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    choose();
  });
  for (const button of section.querySelectorAll<HTMLButtonElement>("[data-example]")) {
    const example = selectionFromQuery(button.dataset["example"]!, names);
    if (!example) continue;
    button.addEventListener("click", () => {
      fillForm(form, example);
      choose();
    });
  }
  chooseYearsOnChart(section.querySelector<HTMLElement>("[data-chart]")!, (from, to) => {
    fillForm(form, { ...readForm(form), from, to });
    choose();
  });
  whenNear(section, () => void loadStyles().catch(() => null));

  const shared = selectionFromQuery(location.search, names);
  if (shared && shared.to <= Number(field(form, "to").max)) {
    fillForm(form, shared);
    void update(shared);
  }
}

function markCurrentExample(section: HTMLElement, selection: Selection): void {
  const query = queryFor(selection);
  for (const button of section.querySelectorAll<HTMLButtonElement>("[data-example]")) {
    button.setAttribute("aria-current", String(button.dataset["example"] === query));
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
  section.querySelector<HTMLElement>("[data-chart]")!.hidden = bars.length === 0;
  section.querySelector<HTMLElement>("[data-empty]")!.hidden = bars.length > 0;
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
  section.querySelector<HTMLElement>("[data-chart]")!.hidden = true;
  section.querySelector<HTMLElement>("[data-empty]")!.hidden = true;
  section.querySelector("[data-count]")!.textContent = "?";
  section.querySelector("[data-meaning]")!.textContent =
    "The counts didn’t load. Check your connection and try again.";
}

/** Pressing a bar picks its year, and dragging over more of them picks them all. */
function chooseYearsOnChart(chart: HTMLElement, choose: (from: number, to: number) => void): void {
  let start: PointerEvent | null = null;
  let reached: number | null = null;

  const yearAt = (event: PointerEvent) => {
    const { left, width } = chart.getBoundingClientRect();
    const bars = chart.querySelectorAll<HTMLElement>("[data-year]");
    const index = Math.floor(((event.clientX - left) / width) * bars.length);
    return Number(bars[Math.max(0, Math.min(bars.length - 1, index))]?.dataset["year"]);
  };
  const extend = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.pointerId) return;
    // A vertical swipe over the chart should scroll without changing the selection.
    if (event.type === "pointermove" && reached === null && event.pointerType === "touch") {
      const distance = Math.abs(event.clientX - start.clientX);
      if (distance < 8 || distance < Math.abs(event.clientY - start.clientY)) return;
    }
    const first = yearAt(start);
    const year = yearAt(event);
    if (year === reached) return;
    reached = year;
    choose(Math.min(first, year), Math.max(first, year));
  };

  chart.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    chart.setPointerCapture(event.pointerId);
    start = event;
    reached = null;
    if (event.pointerType !== "touch") extend(event);
  });
  chart.addEventListener("pointermove", extend);
  chart.addEventListener("pointerup", extend);
  chart.addEventListener("lostpointercapture", (event) => {
    if (start?.pointerId === event.pointerId) start = null;
  });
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
