<script lang="ts">
  import { keys } from "../commands.ts";

  import { onDestroy } from "svelte";
  import {
    type Config,
    type ConfigIssue,
    type HiddenLabel,
    hiddenLabelsFromNames,
    QUEUE_STRATEGIES,
    type QueueStrategy,
  } from "../../shared/config.ts";
  import { formatCount, nounFor } from "../../shared/display.ts";
  import { parseInteger } from "../../shared/integer.ts";
  import Key from "../components/Key.svelte";
  import { stats } from "../stores.svelte.ts";
  import { joinList, parseLines, parseList } from "./fields.ts";
  import { FilterPreview } from "./preview.svelte.ts";
  import { problemAt, reportProblem } from "./problems.ts";

  interface Props {
    draft: Config;
    /** What is wrong with the draft; empty when it can be saved. */
    issues: ConfigIssue[];
    formId: string;
    onsubmit: (event: SubmitEvent) => void;
  }

  let { draft = $bindable(), issues, formId, onsubmit }: Props = $props();
  const id = $props.id();
  const filterPreview = new FilterPreview();

  const STRATEGY_COPY: Record<QueueStrategy, { label: string; hint: string }> = {
    label_sweep: { label: "By label", hint: "in catalogue number order" },
    country: { label: "By country", hint: "then label and catalogue number" },
    year: { label: "By year", hint: "oldest first, then label" },
    random: { label: "Shuffled", hint: "reshuffles once a day" },
  };

  const yearsProblem = $derived(problemAt(issues, "filters.yearTo"));
  const batchProblem = $derived(problemAt(issues, "queue.limit"));
  const seekProblem = $derived(problemAt(issues, "player.seekStepSeconds"));
  const startAtPercent = $derived(Math.round(draft.player.startAtFraction * 100));
  /**
   * Only a library from before Digga stopped reading browser history (decision 171) has records
   * seen there to skip.
   */
  const hasSeenRecords = $derived((stats.value?.verdicts.seen ?? 0) > 0);

  $effect(() => {
    const filters = issues.length === 0 ? $state.snapshot(draft.filters) : null;
    filterPreview.update(filters);
  });

  onDestroy(() => filterPreview.destroy());

  const hiddenLabelLines = (labels: HiddenLabel[]) => labels.map((label) => label.name).join("\n");

  /** A line that still names a hidden label keeps its Discogs id. */
  function setHiddenLabels(text: string): void {
    draft.filters.excludeLabels = hiddenLabelsFromNames(
      parseLines(text),
      draft.filters.excludeLabels,
    );
  }

  /** Every style checked is stored as null, so a style added to the universe is dug too. */
  function setStyleFilter(style: string, checked: boolean): void {
    const all = draft.universe.styles;
    const current = draft.filters.styles ?? all;
    const next = checked ? [...current, style] : current.filter((kept) => kept !== style);
    draft.filters.styles = next.length === all.length ? null : next;
  }
</script>

<form id={formId} {onsubmit}>
  <section>
    <header>
      <h2>What to dig</h2>
      <p>Filter records already in your library. Save to update the queue.</p>
    </header>
    <div class="fields">
      <fieldset class="field">
        <legend class="name">Years</legend>
        <div class="inline wrap">
          <input
            type="number"
            aria-label="From year"
            max={draft.filters.yearTo}
            value={draft.filters.yearFrom ?? ""}
            oninput={(event) => (draft.filters.yearFrom = parseInteger(event.currentTarget.value))}
          />
          <span class="quiet">to</span>
          <input
            type="number"
            aria-label="To year"
            aria-describedby="{id}-years-problem"
            min={draft.filters.yearFrom}
            value={draft.filters.yearTo ?? ""}
            oninput={(event) => (draft.filters.yearTo = parseInteger(event.currentTarget.value))}
            {@attach reportProblem(issues, "filters.yearTo")}
          />
          <label class="check">
            <input type="checkbox" bind:checked={draft.filters.includeUnknownYear} />
            Include all undated releases
          </label>
          <label class="check">
            <input
              type="checkbox"
              disabled={draft.filters.includeUnknownYear}
              bind:checked={draft.filters.includeUnknownYearOnCoverage}
            />
            Include undated releases from artists and labels in your collection or wantlist
          </label>
        </div>
        <span class="hint problem" id="{id}-years-problem" hidden={!yearsProblem}
          >{yearsProblem}</span
        >
      </fieldset>
      <div class="field">
        <label class="name" for="{id}-formats">Formats</label>
        <input
          id="{id}-formats"
          aria-describedby="{id}-formats-hint"
          value={joinList(draft.filters.formats)}
          onchange={(event) => (draft.filters.formats = parseList(event.currentTarget.value))}
          placeholder="any format"
        />
        <span class="hint" id="{id}-formats-hint">
          Separate Discogs formats with commas, e.g. Vinyl, CD. Leave blank for all formats.
        </span>
      </div>
      <div class="field">
        <label class="name" for="{id}-countries">Countries</label>
        <input
          id="{id}-countries"
          aria-describedby="{id}-countries-hint"
          value={joinList(draft.filters.countries)}
          onchange={(event) => (draft.filters.countries = parseList(event.currentTarget.value))}
          placeholder="any country"
        />
        <span class="hint" id="{id}-countries-hint"
          >Use Discogs names separated by commas, e.g. UK, Germany, US. Leave blank for all
          countries.</span
        >
      </div>
      <fieldset class="field">
        <legend class="name">Format details</legend>
        <div class="inline wrap">
          <input
            aria-label="Only with"
            aria-describedby="{id}-descriptions-hint"
            value={joinList(draft.filters.includeDescriptions)}
            onchange={(event) =>
              (draft.filters.includeDescriptions = parseList(event.currentTarget.value))}
            placeholder="Only with…"
          />
          <input
            aria-label="Leave out"
            aria-describedby="{id}-descriptions-hint"
            value={joinList(draft.filters.excludeDescriptions)}
            onchange={(event) =>
              (draft.filters.excludeDescriptions = parseList(event.currentTarget.value))}
            placeholder="Leave out…"
          />
        </div>
        <span class="hint" id="{id}-descriptions-hint">
          Separate descriptions with commas, e.g. 12", EP, Promo, Test Pressing.
        </span>
      </fieldset>
      <div class="field">
        <label class="name" for="{id}-labels">Hidden labels</label>
        <textarea
          id="{id}-labels"
          rows="3"
          aria-describedby="{id}-labels-hint"
          value={hiddenLabelLines(draft.filters.excludeLabels)}
          onchange={(event) => setHiddenLabels(event.currentTarget.value)}
          placeholder="none"></textarea>
        <span class="hint" id="{id}-labels-hint">
          One label per line, spelled as on Discogs. “Not On Label” also hides self-releases. Press
          <Key label={keys.scope.key} size="sm" /> in Triage and choose “Hide label…” to exclude the label
          on screen.
        </span>
      </div>
      <fieldset class="field">
        <legend class="name">Skip</legend>
        <div class="skips">
          <div class="skip">
            <label class="check">
              <input
                type="checkbox"
                aria-describedby="{id}-videos-hint"
                bind:checked={draft.filters.skipWithoutVideos}
              />
              Records without videos
            </label>
            <span class="hint" id="{id}-videos-hint"
              >Skip a record if none of its pressings have a playable YouTube video.</span
            >
          </div>
          {#if hasSeenRecords}
            <div class="skip">
              <label class="check">
                <input
                  type="checkbox"
                  aria-describedby="{id}-history-hint"
                  bind:checked={draft.filters.skipHistory}
                />
                Records from your browser history
              </label>
              <span class="hint" id="{id}-history-hint"
                >Uncheck to include records found in your history by an earlier version of Digga.</span
              >
            </div>
          {/if}
          <div class="skip">
            <label class="check">
              <input
                type="checkbox"
                aria-describedby="{id}-heard-hint"
                bind:checked={draft.player.skipHeard}
              />
              Tunes heard before
            </label>
            <span class="hint" id="{id}-heard-hint"
              >When choosing the next track, Digga skips tunes you’ve heard. You can still play them
              manually.</span
            >
          </div>
        </div>
      </fieldset>
      {#if draft.universe.styles.length > 1}
        <fieldset class="field">
          <legend class="name">Styles</legend>
          <div class="inline wrap">
            {#each draft.universe.styles as style (style)}
              <label class="check">
                <input
                  type="checkbox"
                  checked={draft.filters.styles === null || draft.filters.styles.includes(style)}
                  onchange={(event) => setStyleFilter(style, event.currentTarget.checked)}
                />
                {style}
              </label>
            {/each}
          </div>
        </fieldset>
      {/if}
    </div>
    <output class="preview">
      {#if filterPreview.value}
        These filters match <b>{formatCount(filterPreview.value.universe.filteredKeys)}</b>
        {nounFor(filterPreview.value.universe.filteredKeys, "record")},
        <b>{formatCount(filterPreview.value.remaining)}</b> still to dig.
      {/if}
    </output>
  </section>

  <section>
    <h2>Queue</h2>
    <div class="fields">
      <fieldset class="field">
        <legend class="name">Order</legend>
        <div class="options">
          {#each QUEUE_STRATEGIES as strategy (strategy)}
            <div class="option">
              <input
                type="radio"
                id="{id}-{strategy}"
                name="strategy"
                value={strategy}
                aria-describedby="{id}-{strategy}-hint"
                bind:group={draft.queue.strategy}
              />
              <label for="{id}-{strategy}">{STRATEGY_COPY[strategy].label}</label>
              <span class="hint" id="{id}-{strategy}-hint">
                {STRATEGY_COPY[strategy].hint}
              </span>
            </div>
          {/each}
        </div>
      </fieldset>
      <div class="field narrow">
        <label class="name" for="{id}-batch">Batch size</label>
        <input
          type="number"
          id="{id}-batch"
          min="1"
          max="5000"
          aria-describedby="{id}-batch-hint {id}-batch-problem"
          bind:value={draft.queue.limit}
          {@attach reportProblem(issues, "queue.limit")}
        />
        <span class="hint" id="{id}-batch-hint">Records to fetch at a time.</span>
        <span class="hint problem" id="{id}-batch-problem" hidden={!batchProblem}
          >{batchProblem}</span
        >
      </div>
    </div>
  </section>

  <section>
    <h2>Player</h2>
    <div class="fields">
      <div class="field">
        <label class="name" for="{id}-start">Start at</label>
        <div class="inline">
          <input
            type="range"
            id="{id}-start"
            min="0"
            max="0.95"
            step="0.05"
            aria-valuetext="{startAtPercent}% into each track"
            bind:value={draft.player.startAtFraction}
          />
          <span>{startAtPercent}% into each track</span>
        </div>
      </div>
      <div class="field narrow">
        <label class="name" for="{id}-seek">Arrow key jump</label>
        <input
          type="number"
          id="{id}-seek"
          min="1"
          max="120"
          aria-describedby="{id}-seek-hint {id}-seek-problem"
          bind:value={draft.player.seekStepSeconds}
          {@attach reportProblem(issues, "player.seekStepSeconds")}
        />
        <span class="hint" id="{id}-seek-hint"
          >Seconds to jump back with <Key label="←" size="sm" /> or forward with <Key
            label="→"
            size="sm"
          />.</span
        >
        <span class="hint problem" id="{id}-seek-problem" hidden={!seekProblem}>{seekProblem}</span>
      </div>
    </div>
  </section>
</form>

<style>
  .options {
    display: grid;
    gap: 8px;
  }
  .option {
    display: grid;
    grid-template-columns: auto 12em 1fr;
    align-items: baseline;
    gap: 12px;
  }
  .skips {
    display: grid;
    gap: var(--space-item);
  }
  .skip {
    display: grid;
    gap: var(--space-hint);
  }
  .skip .hint {
    margin-left: 26px;
  }
  /* The outcome of every filter above, so it stands apart from the last of them. */
  .preview {
    display: block;
    min-height: calc(1.45em + var(--space-item) + 1px);
    padding-top: var(--space-item);
    border-top: 1px dashed var(--rule);
    color: var(--fg-muted);
  }
</style>
