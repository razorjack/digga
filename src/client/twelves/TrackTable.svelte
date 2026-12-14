<script lang="ts">
  import { untrack } from "svelte";
  import type { MarkedTrack } from "../../shared/api.ts";
  import { discogsReleaseUrl } from "../../shared/discogs-urls.ts";
  import { formatDay, formatDuration } from "../../shared/display.ts";
  import { normalizeNote } from "../../shared/notes.ts";
  import Stamp from "../components/Stamp.svelte";
  import { STATUS_COPY } from "../keymap.ts";
  import { columnSort, MARK_COPY, type SortId, trackKey } from "./model.ts";
  import "./box.css";

  let {
    tracks,
    sort,
    selectedKey,
    editingKey,
    onselect,
    onsave,
    oncancel,
  }: {
    tracks: MarkedTrack[];
    /** The shelf's order; the tracks have columns for two of them. */
    sort: SortId;
    selectedKey: string | null;
    /** The track whose note is being edited. */
    editingKey: string | null;
    onselect: (key: string) => void;
    onsave: (track: MarkedTrack, note: string | null) => void;
    oncancel: () => void;
  } = $props();

  let table = $state<HTMLTableElement | null>(null);
  let draft = $state("");

  $effect(() => {
    void selectedKey;
    void tracks;
    table?.querySelector('tr[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  });

  // E starts the draft from the saved note. The shelf reloads after every save, so the draft
  // follows the key being edited, not the track objects, and a reload leaves the typing alone.
  $effect(() => {
    const key = editingKey;
    if (key === null) return;
    draft = untrack(() => tracks.find((track) => trackKey(track) === key)?.mark.notes ?? "");
  });

  /** The note input appears when E is pressed, so it takes focus as it mounts. */
  const focusOnMount = (input: HTMLInputElement) => input.focus();

  function onNoteKey(event: KeyboardEvent, track: MarkedTrack): void {
    event.stopPropagation();
    if (event.isComposing || event.repeat) return;
    if (event.key === "Escape") oncancel();
    if (event.key === "Enter") saveNote(track);
  }

  function saveNote(track: MarkedTrack): void {
    if (editingKey !== trackKey(track)) return;
    const note = normalizeNote(draft);
    if (note === track.mark.notes) oncancel();
    else onsave(track, note);
  }
</script>

<table class="box" bind:this={table}>
  <caption class="visually-hidden">Marked tracks</caption>
  <thead>
    <tr>
      <th scope="col" class="catno">Cat no</th>
      <th scope="col" class="pos" aria-label="Position">Pos</th>
      <th scope="col">Track</th>
      <th scope="col" class="record" aria-sort={columnSort(sort, "record")}>Record</th>
      <th scope="col" class="mark">Mark</th>
      <th scope="col" class="day" aria-sort={columnSort(sort, "decided")}>Marked</th>
    </tr>
  </thead>
  <tbody>
    {#each tracks as track (trackKey(track))}
      {@const key = trackKey(track)}
      {@const release = track.release}
      {@const isSelected = key === selectedKey}
      <!-- J and K select from the keyboard; the click is the mouse equivalent. -->
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <tr
        aria-current={isSelected ? "true" : undefined}
        data-release-id={track.mark.releaseId}
        data-position={track.mark.position}
        onclick={() => onselect(key)}
      >
        <td class="catno figures">{release?.catno ?? ""}</td>
        <td class="pos figures">{track.mark.position}</td>
        <td class="track">
          <span class="title">
            {#if track.track?.artistDisplay && track.track.artistDisplay !== release?.artistDisplay}
              <span class="by">{track.track.artistDisplay} –</span>
            {/if}
            {track.track?.title ?? "No longer on the tracklist"}
            <span class="quiet">{formatDuration(track.track?.durationSeconds ?? null)}</span>
          </span>
          {#if track.tracklistChanged}<p class="quiet">
              The tracklist changed since you marked this. The mark keeps the original track.
            </p>{/if}
          {#if editingKey === key}
            <input
              class="note-input"
              bind:value={draft}
              {@attach focusOnMount}
              maxlength="4000"
              aria-label="Note on the track"
              onkeydown={(event) => onNoteKey(event, track)}
              onblur={() => saveNote(track)}
            />
          {:else if track.mark.notes}
            <p class="note">{track.mark.notes}</p>
          {/if}
        </td>
        <td class="record">
          {#if release}
            <a href={discogsReleaseUrl(release.id)} target="_blank" rel="noopener noreferrer">
              <span class="artist">{release.artistDisplay}</span>
              <span class="quiet">{release.title}</span>
            </a>
            {#if track.verdict}<span class="verdict">{STATUS_COPY[track.verdict.status]}</span>{/if}
          {:else}
            <span class="quiet">Release {track.mark.releaseId} not loaded</span>
          {/if}
        </td>
        <td class="mark">
          <Stamp
            text={MARK_COPY[track.mark.mark]}
            tone={track.mark.mark === "candidate" ? "accent" : "plain"}
            finish={track.mark.mark === "candidate" ? "filled" : "outline"}
            size="sm"
            flat
          />
        </td>
        <td class="day quiet figures">
          <time datetime={track.mark.decidedAt}>{formatDay(track.mark.decidedAt)}</time>
        </td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  /* Column widths count characters of the rows' text; the headers' own text is smaller. */
  th.catno {
    width: calc(9.5 * var(--text-md) + 26px);
  }
  th.pos {
    width: calc(3.5 * var(--text-md) + 20px);
  }
  th.record {
    width: 34%;
  }
  th.mark {
    width: calc(7.5 * var(--text-md) + 20px);
  }
  th.day {
    width: calc(5 * var(--text-md) + 26px);
  }
  .catno,
  .pos {
    font-weight: 600;
    color: var(--fg-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  [aria-current="true"] .catno,
  [aria-current="true"] .pos {
    color: var(--fg);
  }
  .title {
    display: block;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .by {
    color: var(--fg-muted);
    font-weight: 400;
  }
  .quiet {
    color: var(--fg-muted);
    font-weight: 400;
  }
  .note {
    margin-top: 4px;
    font-size: var(--text-sm);
    font-style: italic;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .note-input {
    width: 100%;
    margin-top: 6px;
    border-color: var(--accent-mark);
  }
  td.record {
    font-size: var(--text-sm);
  }
  .record a {
    display: grid;
    text-decoration: none;
  }
  .record a span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .record a:hover .artist {
    text-decoration: underline;
    text-decoration-color: var(--fg-faint);
    text-underline-offset: 3px;
  }
  .verdict {
    color: var(--fg-faint);
  }
  td.day {
    font-size: var(--text-sm);
  }
  @media (max-width: 1100px) {
    th.catno {
      width: calc(8 * var(--text-md) + 26px);
    }
    .record {
      display: none;
    }
  }
</style>
