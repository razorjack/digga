<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { QueueItem } from "../../shared/api.ts";
  import { type Config, type HiddenLabel, withLabelExcluded } from "../../shared/config.ts";
  import { discogsReleaseUrl } from "../../shared/discogs-urls.ts";
  import { formatCount } from "../../shared/display.ts";
  import { normalizeNote } from "../../shared/notes.ts";
  import { sellerCopies } from "../../shared/listings.ts";
  import { newRecordsScope, SCOPE_NOUN, scopesOfRelease } from "../../shared/scope.ts";
  import { type ReplayRequest, replayItemOf } from "../../shared/replay.ts";
  import type { TrackMark } from "../../shared/types.ts";
  import { youtubeSearchUrl } from "../../shared/youtube.ts";
  import { api } from "../api.ts";
  import Flash from "../components/Flash.svelte";
  import Key from "../components/Key.svelte";
  import {
    hasCommandModifier,
    isControlKey,
    NOT_A_VIDEO_LINK,
    pastedLink,
    shortcutKey,
    trackMarkForKey,
    type TriageStatus,
    verdictForKey,
  } from "../keymap.ts";
  import { TriagePlayer } from "../player/triage-player.svelte.ts";
  import { openExternal } from "../router.svelte.ts";
  import { errorMessage, settings, stats, ui } from "../stores.svelte.ts";
  import { TimedMessage } from "../timed-message.svelte.ts";
  import PlayerPanel from "../triage/PlayerPanel.svelte";
  import QueueState from "../triage/QueueState.svelte";
  import ReleaseFacts from "../triage/ReleaseFacts.svelte";
  import ScopePicker from "../triage/ScopePicker.svelte";
  import ShopCopies from "../triage/ShopCopies.svelte";
  import { loadStatus } from "../load-status.svelte.ts";
  import { SessionCheckpoint } from "../triage/checkpoint.svelte.ts";
  import { queueSettingsChange, type QueueSettingsChange } from "../triage/queue-settings.ts";
  import ResumeSession from "../triage/ResumeSession.svelte";
  import { triageScreen } from "../triage/screen.ts";
  import { type Round, TriageSession } from "../triage/session.svelte.ts";
  import Slip from "../triage/Slip.svelte";
  import Tracklist from "../triage/Tracklist.svelte";
  import UpNext from "../triage/UpNext.svelte";
  import NoteLine from "../triage/NoteLine.svelte";
  import { noteProblem, noteStatusText } from "../triage/note-status.ts";
  import VerdictBar from "../triage/VerdictBar.svelte";

  let { active }: { active: boolean } = $props();

  /** How long a button in the verdict bar looks pressed after its key. */
  const PRESSED_KEY_MS = 140;

  const session = new TriageSession(api, { setLabelHidden });

  /** Saves the queue filters with the label left out or let back in. */
  async function setLabelHidden(label: HiddenLabel, hidden: boolean): Promise<void> {
    const config = settings.value;
    if (!config) throw new Error("the settings have not loaded");
    await settings.save({ ...config, filters: withLabelExcluded(config.filters, label, hidden) });
  }
  onDestroy(() => session.destroy());
  const player = new TriagePlayer(api, {
    startAtFraction: () => settings.value?.player.startAtFraction ?? 0.5,
    skipHeard: () => settings.value?.player.skipHeard ?? true,
  });
  const checkpoint = new SessionCheckpoint(api, session, player, settings);
  onDestroy(() => checkpoint.destroy());
  /** The shortcut key just pressed, which the verdict bar draws as a pressed button for a moment. */
  const pressedKey = new TimedMessage(PRESSED_KEY_MS);
  onDestroy(() => pressedKey.destroy());

  $effect(() => {
    if (active) return checkpoint.autosave();
  });

  const ROUND_TITLES: Record<Round["kind"], string> = {
    snoozed: "Hearing snoozed records again:",
    replay: "Replaying from Twelves:",
  };

  const seekStep = $derived(settings.value?.player.seekStepSeconds ?? 10);
  const startAt = $derived(settings.value?.player.startAtFraction ?? 0.5);
  const hasMaybeList = $derived((settings.value?.discogs.maybeListId ?? null) !== null);
  const detailError = $derived(
    session.current ? (session.detailErrors.get(session.current.id) ?? null) : null,
  );

  /** Bumped by each queue restart; only the latest one opens the session checkpoint. */
  let restartGeneration = 0;
  const settingsLoaded = $derived(settings.value !== null);
  /** The queue starts from the settings, so without them there is nothing to dig. */
  const settingsFailed = $derived(settings.value === null && settings.error !== null);

  // The queue starts once the settings have loaded, and follows each save that changes it: a round
  // or the session carries on through a save of the player's or the account's settings.
  $effect(() => {
    if (!settingsLoaded) return;
    untrack(() => {
      if (settings.value) startQueue(settings.value);
    });
  });
  onDestroy(settings.onSaved(followSavedSettings));

  function followSavedSettings(before: Config | null, config: Config): void {
    if (before && before.player.startAtFraction !== config.player.startAtFraction)
      player.moveStartPoint();
    // A resume saves the session's settings and reloads the queue itself.
    if (checkpoint.restoring) return;
    followQueueSettings(before ? queueSettingsChange(before, config) : { kind: "restart" }, config);
  }

  function followQueueSettings(change: QueueSettingsChange, config: Config): void {
    if (change.kind === "none") return;
    if (change.kind === "labels") {
      for (const label of change.hidden) session.leaveOutLabel(label);
      if (change.shown.length > 0) void session.rereadQueue();
      return;
    }
    startQueue(config);
  }

  function startQueue(config: Config): void {
    const generation = ++restartGeneration;
    void session.start(config.queue.limit).then(() => {
      if (generation === restartGeneration) void checkpoint.open();
    });
  }

  // While a load adds records, the end of the queue asks again every 10 seconds, and once more
  // when the load ends, which brings the coverage releases last.
  $effect(() => {
    if (!loadStatus.loading || !session.finished) return;
    const timer = setInterval(() => void session.readNewArrivals(), 10_000);
    return () => {
      clearInterval(timer);
      void session.readNewArrivals();
    };
  });

  let wasHidden = false;

  onDestroy(ui.onReplay(hearReplay));

  /** Starts a round of the records, or the marked track from its saved moment, Twelves sent. */
  function hearReplay(request: ReplayRequest): void {
    // The new round reads fresh details; another refresh would reset its saved playback.
    wasHidden = false;
    if (request.playback) player.restorePlayback(request.playback);
    session.startRound(request.items);
    player.show(session.currentDetail, session.nextDetail, session.videosChange);
  }

  let loadingSnoozed = $state(false);

  async function hearSnoozed(): Promise<void> {
    if (loadingSnoozed) return;
    loadingSnoozed = true;
    try {
      const snoozed = await api.getTwelves({ status: ["snoozed"] });
      session.startRound(snoozed.items.map(replayItemOf).toReversed());
    } catch (error) {
      session.showFlash(`The snoozed records did not load: ${errorMessage(error)}`);
    } finally {
      loadingSnoozed = false;
    }
  }

  /** E opened the note on the current record. */
  let editingNote = $state(false);
  let noteDraft = $state("");
  let noteItem = $state.raw<QueueItem | null>(null);
  const note = $derived(session.current ? session.noteFor(session.current) : null);
  /** The newest note written on another pressing of the record, shown when this one has none. */
  const pressingNote = $derived(session.currentDetail?.pressingNotes[0] ?? null);
  const noteFailure = $derived(noteProblem(session.noteStatus, session.current?.triageKey ?? null));

  // P replaces the item with fresh market data without closing its note editor.
  const currentKey = $derived(session.current?.triageKey ?? null);
  $effect(() => {
    void currentKey;
    cancelNote();
  });

  function openNote(): void {
    if (!session.current) return;
    noteItem = session.current;
    noteDraft = session.noteFor(noteItem) ?? "";
    editingNote = true;
  }

  function saveNote(text: string): void {
    if (noteItem && session.noteFor(noteItem) !== normalizeNote(text))
      session.setNote(noteItem, text);
    cancelNote();
  }

  function cancelNote(): void {
    editingNote = false;
    noteItem = null;
  }

  function savePendingNote(): void {
    if (editingNote) saveNote(noteDraft);
  }

  function pass(): void {
    savePendingNote();
    session.pass();
  }

  function hideLabel(): void {
    savePendingNote();
    void session.hideLabel();
  }

  /** F opened the picker of a label, artist or seller to dig. */
  let pickingScope = $state(false);
  const recordScopes = $derived(
    session.currentDetail
      ? scopesOfRelease(session.currentDetail.release, session.currentDetail.tracks)
      : [],
  );
  const copies = $derived(sellerCopies(session.scope, session.currentDetail));
  const scopeRemaining = $derived(stats.value?.scopeRemaining ?? null);
  const newRecords = $derived(newRecordsScope(stats.value?.dump.lastLoad ?? null));

  /** Esc ends a round of snoozed records first, then a dig. */
  function leaveRoundOrScope(): boolean {
    if (session.round) {
      session.endRound();
      return true;
    }
    if (!session.scope) return false;
    void session.setScope(null);
    return true;
  }

  const snoozedCount = $derived(stats.value?.verdicts.snoozed ?? 0);
  const screen = $derived(
    triageScreen({
      settingsFailed,
      queueFailed: session.status === "error",
      finished: session.finished,
      current: session.current,
      scope: session.scope,
      stats: stats.value,
      load: loadStatus.loading ? { fraction: loadStatus.fraction } : null,
    }),
  );

  $effect(() => {
    const detail = session.currentDetail;
    const next = session.nextDetail;
    const change = session.videosChange;
    untrack(() => player.show(detail, next, change));
  });

  $effect(() => {
    const hidden = !active;
    untrack(() => player.suspend(hidden));
  });

  // Shown again: Twelves may have sent records back to the queue. A page shown from the start
  // has only just read it.
  $effect(() => {
    if (!active) {
      wasHidden = true;
      return;
    }
    if (!wasHidden) return;
    wasHidden = false;
    untrack(() => void session.rereadQueue());
  });

  function judge(status: TriageStatus): void {
    if (!session.current) return;
    if (status === "maybe" && !hasMaybeList) {
      session.showFlash("To use M, choose your Discogs Maybe list in Settings › Discogs.");
      return;
    }
    savePendingNote();
    session.judge(status);
  }

  function markPlaying(mark: TrackMark): void {
    const entry = player.entry;
    const detail = player.detail;
    if (!entry || !detail) {
      session.showFlash("Play a track before marking it.");
      return;
    }
    if (!entry.track) {
      session.showFlash("Can’t mark this video. It doesn’t match a track on the release.");
      return;
    }
    const moment = { videoId: entry.video.videoId, atSeconds: Math.round(player.time * 10) / 10 };
    session.markTrack(detail.release.id, entry.track, mark, moment);
  }

  /** Returns false when there is nothing to retry, so Enter keeps its usual meaning. */
  function retry(): boolean {
    if (screen.kind === "settings-failed") {
      void settings.retry();
      return true;
    }
    if (screen.kind === "queue-failed" && settings.value) {
      const config = settings.value;
      void session.start(config.queue.limit);
      return true;
    }
    if (session.current && detailError) {
      session.retryDetail(session.current.id);
      return true;
    }
    return false;
  }

  const ACTIONS: Record<string, () => void> = {
    " ": () => player.toggle(),
    j: () => player.nextTrack(),
    k: () => player.previousTrack(),
    o: () => openReleaseLink("discogs"),
    s: () => openReleaseLink("youtube"),
    p: () => void session.price(),
    n: pass,
    z: () => session.undo(),
    x: hideLabel,
    e: openNote,
    f: () => {
      pickingScope = true;
    },
  };

  function openReleaseLink(site: "discogs" | "youtube"): void {
    const item = session.current;
    if (!item) return;
    const url =
      site === "discogs"
        ? discogsReleaseUrl(item.id)
        : youtubeSearchUrl(`${item.artistDisplay} ${item.title}`);
    openExternal(url);
  }

  /** Returns true when the key was a triage shortcut. */
  function handle(event: KeyboardEvent): boolean {
    const mark = event.shiftKey ? trackMarkForKey(event.key.toLowerCase()) : null;
    if (mark) {
      if (!event.repeat) markPlaying(mark);
      return true;
    }
    const key = shortcutKey(event);
    if (key === null) return false;
    if (key === "ArrowLeft" || key === "ArrowRight") {
      player.seekBy(key === "ArrowLeft" ? -seekStep : seekStep);
      return true;
    }
    // Enter and Esc only count as shortcuts when they have something to do.
    if (key === "Enter") return !event.repeat && retry();
    if (key === "Escape") return !event.repeat && leaveRoundOrScope();
    const shortcut = shortcutFor(key);
    if (!shortcut) return false;
    // Holding a key down must not judge a run of releases.
    if (!event.repeat) {
      shortcut();
      pressedKey.show(key);
    }
    return true;
  }

  /** The action of a single-key shortcut, or null when the key is none. */
  function shortcutFor(key: string): (() => void) | null {
    if (/^[1-9]$/.test(key)) return () => player.jumpTo(Number(key) / 10);
    const verdict = verdictForKey(key);
    if (verdict) return () => judge(verdict.status);
    return ACTIONS[key] ?? null;
  }

  /** A YouTube link pasted anywhere on the page belongs to the release on screen. */
  function onpaste(event: ClipboardEvent): void {
    if (!active || ui.helpOpen || pickingScope || !session.current) return;
    const link = pastedLink(event);
    if (link === null) return;
    event.preventDefault();
    if (link.isVideo) void session.attachVideo(link.url);
    else session.showFlash(NOT_A_VIDEO_LINK);
  }

  function onkeydown(event: KeyboardEvent): void {
    if (
      !active ||
      ui.helpOpen ||
      event.defaultPrevented ||
      isControlKey(event) ||
      hasCommandModifier(event)
    )
      return;
    if (handle(event)) event.preventDefault();
  }
</script>

<svelte:window {onkeydown} {onpaste} />

<div class="triage">
  <ResumeSession {checkpoint} />
  <!-- The live region stays in the DOM so a banner is announced when a round or a scope starts. -->
  <div aria-live="polite">
    {#if session.round}
      <p class="banner">
        <span>
          {ROUND_TITLES[session.round.kind]} <b>{formatCount(session.upcoming.length)}</b> of
          {formatCount(session.round.total)} left. A verdict key replaces the saved verdict, and <Key
            label="N"
            size="sm"
          /> keeps it.
        </span>
        <button
          type="button"
          class="button quiet"
          aria-keyshortcuts="Escape"
          onclick={() => session.endRound()}
        >
          <Key label="Esc" size="sm" aria-hidden="true" /> Back to the queue
        </button>
      </p>
    {:else if session.scope}
      <p class="banner">
        <span>
          Digging {SCOPE_NOUN[session.scope.kind]}
          <b>{session.scope.name}</b>{#if scopeRemaining !== null}:
            <b>{formatCount(scopeRemaining)}</b> left that match your filters{/if}.
        </span>
        {#if session.scope.kind === "seller"}
          <a href="#/shop/{session.scope.id}">Shop my wants from this seller</a>
        {/if}
        <button
          type="button"
          class="button quiet"
          aria-keyshortcuts="Escape"
          onclick={() => void session.setScope(null)}
        >
          <Key label="Esc" size="sm" aria-hidden="true" /> Back to the whole queue
        </button>
      </p>
    {/if}
  </div>
  <!-- Announced only: the note line shows the saved note, and a failed save beside it. -->
  <p class="visually-hidden" role="status" aria-label="Note save status">
    {noteStatusText(session.noteStatus)}
  </p>
  <div class="desk">
    <div class="record">
      <div class="body">
        {#if screen.kind === "record"}
          <div class="head">
            <ReleaseFacts
              item={screen.item}
              detail={session.currentDetail}
              pricing={session.pricing.has(screen.item.id)}
              onprice={() => void session.price()}
            />
            {#if note || pressingNote || editingNote || noteFailure}
              <NoteLine
                {note}
                {pressingNote}
                problem={noteFailure}
                bind:draft={noteDraft}
                editing={editingNote}
                onsave={saveNote}
                oncancel={cancelNote}
              />
            {/if}
          </div>
          {#if session.currentDetail}
            <Tracklist
              detail={session.currentDetail}
              {player}
              onplay={(i) => player.playEntry(i)}
            />
          {:else if detailError}
            <p class="state quiet">
              The tracklist did not load: {detailError}. <Key label="Enter" /> tries again.
            </p>
          {:else}
            <p class="state quiet">Loading the tracklist…</p>
          {/if}
        {:else}
          <QueueState
            {screen}
            settingsError={settings.error}
            retryingSettings={settings.loading}
            queueError={session.error}
            passed={session.passed.length}
            snoozed={snoozedCount}
            {loadingSnoozed}
            skipsWithoutVideos={settings.value?.filters.skipWithoutVideos ?? false}
            onretrysettings={() => void settings.retry()}
            ongoround={() => session.goRoundPassed()}
            onleavescope={() => void session.setScope(null)}
            onhearsnoozed={() => void hearSnoozed()}
          />
        {/if}
      </div>
      <Slip slip={session.slip} busy={session.slipBusy} />
    </div>

    <aside class="side">
      <PlayerPanel
        {player}
        item={session.current}
        detail={session.currentDetail}
        {detailError}
        startAtFraction={startAt}
        seekStepSeconds={seekStep}
      />
      {#if copies}
        <ShopCopies {copies} />
      {/if}
      <Flash message={session.flash} label="Triage messages" />
      <UpNext
        next={session.next}
        nextVideos={session.nextDetail?.videos.length ?? null}
        nextReady={player.nextReady}
        inRound={session.round !== null}
      />
    </aside>
  </div>

  <VerdictBar
    disabled={!session.current}
    {hasMaybeList}
    pressedKey={pressedKey.text}
    onjudge={judge}
    onpass={pass}
    onhidelabel={hideLabel}
    onpickscope={() => (pickingScope = true)}
    onundo={() => session.undo()}
    onhelp={() => (ui.helpOpen = true)}
  />

  <ScopePicker
    open={pickingScope}
    {recordScopes}
    {newRecords}
    onpick={(scope) => void session.setScope(scope)}
    onclose={() => (pickingScope = false)}
  />
</div>

<style>
  .triage {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    padding: 6px 28px 6px 40px;
    border-bottom: 1px solid var(--rule);
    background: var(--surface);
    box-shadow: inset 3px 0 0 var(--accent-mark);
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  .banner b {
    color: var(--fg);
    font-weight: 600;
  }
  .desk {
    flex: 1;
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(360px, 1fr);
    grid-template-rows: minmax(0, 1fr);
    gap: 48px;
    padding: 32px 40px 16px;
    min-height: 0;
  }
  /* The record above, and at its foot the last verdict, next to the keys in the bar below. */
  .record {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-height: 0;
    min-width: 0;
  }
  .body {
    flex: 1;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 24px;
    min-height: 0;
    min-width: 0;
  }
  .head {
    display: grid;
    gap: 12px;
    min-width: 0;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
    min-height: 0;
    /* The player gives up height first; a window too short even then scrolls, and shows it. */
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--rule) transparent;
  }
  .side > :global(.flash) {
    margin-top: auto;
  }
  .state {
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 14px;
    padding-top: 24px;
  }
  .quiet {
    color: var(--fg-muted);
    max-width: 60ch;
  }
  @media (max-width: 980px) {
    .triage {
      height: auto;
      min-height: 100%;
    }
    .desk {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto;
      gap: 28px;
      padding: 20px;
    }
    .side {
      overflow: visible;
    }
  }
</style>
