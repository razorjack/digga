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
  import { action, keys, playerCommands, verdictCommands, type CommandGroup } from "../commands.ts";
  import { STATUS_COPY, TRACK_MARK_KEYS, type TriageStatus } from "../keymap.ts";
  import { TriagePlayer } from "../player/triage-player.svelte.ts";
  import { navigate, openExternal } from "../router.svelte.ts";
  import { errorMessage, settings, stats, ui } from "../stores.svelte.ts";
  import { TimedMessage } from "../timed-message.svelte.ts";
  import PlayerPanel from "../triage/PlayerPanel.svelte";
  import QueueState from "../triage/QueueState.svelte";
  import RecordGhost from "../triage/RecordGhost.svelte";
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
  import TracklistGhost from "../triage/TracklistGhost.svelte";
  import UpNext from "../triage/UpNext.svelte";
  import NoteLine from "../triage/NoteLine.svelte";
  import { noteProblem, noteStatusText } from "../triage/note-status.ts";
  import VerdictBar from "../triage/VerdictBar.svelte";

  let { active, preload }: { active: boolean; preload: boolean } = $props();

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

  $effect(() => {
    if (!active || session.slip || player.status === "playing") checkpoint.resumeNotice.clear();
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
  let firstReplay: ReplayRequest | null = null;
  let started = false;
  let visited = $state(false);
  const settingsLoaded = $derived(settings.value !== null);
  /** The queue starts from the settings, so without them there is nothing to dig. */
  const settingsFailed = $derived(settings.value === null && settings.error !== null);

  // Settings previews the start position on a cued record once its counters are ready.
  // Twelves and Shop can run without starting a Triage session.
  $effect(() => {
    if (!active && !preload) return;
    visited = true;
    if (!settingsLoaded || started) return;
    started = true;
    wasHidden = false;
    untrack(() => {
      if (!settings.value) return;
      if (firstReplay) {
        void checkpoint.open();
        hearReplay(firstReplay);
        firstReplay = null;
      } else startQueue(settings.value);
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
    started = true;
    const generation = ++restartGeneration;
    checkpoint.readAhead();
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
  let shelfRound = $state.raw<Round | null>(null);
  const fromShelf = $derived(session.round !== null && session.round === shelfRound);

  function hearReplay(request: ReplayRequest): void {
    if (!started) {
      firstReplay = request;
      return;
    }
    // The new round reads fresh details; another refresh would reset its saved playback.
    wasHidden = false;
    if (request.playback) player.restorePlayback(request.playback);
    session.startRound(request.items, settings.value?.queue.limit);
    shelfRound = session.round;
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

  /** The filter key opened the picker of a label, artist or seller to dig. */
  let pickingScope = $state(false);
  const recordScopes = $derived(
    session.currentDetail
      ? scopesOfRelease(session.currentDetail.release, session.currentDetail.tracks)
      : [],
  );
  const copies = $derived(sellerCopies(session.scope, session.currentDetail));
  const scopeRemaining = $derived(stats.value?.scopeRemaining ?? null);
  const newRecords = $derived(newRecordsScope(stats.value?.dump.lastLoad ?? null));

  function leaveRoundOrScope(): void {
    if (!session.round) {
      void session.setScope(null);
      return;
    }
    const returnToShelf = fromShelf;
    session.endRound();
    if (returnToShelf) {
      ui.restoreShelf = true;
      navigate("twelves");
    }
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
    savePendingNote();
    session.judge(status);
  }

  const markProblem = $derived.by(() => {
    if (!session.current || !player.entry || !player.detail)
      return "Play a track before marking it.";
    if (!player.entry.track)
      return "Can’t mark this video. It doesn’t match a track on the release.";
    return undefined;
  });

  function markPlaying(mark: TrackMark): void {
    const entry = player.entry;
    const detail = player.detail;
    if (!entry?.track || !detail) return;
    const moment = { videoId: entry.video.videoId, atSeconds: Math.round(player.time * 10) / 10 };
    session.markTrack(detail.release.id, entry.track, mark, moment);
  }

  function retry(): void {
    if (screen.kind === "settings-failed") void settings.retry();
    else if (screen.kind === "queue-failed" && settings.value)
      void session.start(settings.value.queue.limit);
    else if (session.current && detailError) session.retryDetail(session.current.id);
  }

  const last = $derived(session.history.at(-1));
  const undoLabel = $derived.by(() => {
    if (!last) return "Undo";
    if (last.kind === "label") return "Unhide " + last.label.name;
    const decision = last.kind === "pass" ? "skip" : STATUS_COPY[last.status];
    return "Undo " + decision + " · " + last.item.title;
  });
  const canRetry = $derived(
    screen.kind === "settings-failed" || screen.kind === "queue-failed" || Boolean(detailError),
  );
  const canRevisit = $derived(
    (screen.kind === "all-dug" || screen.kind === "scope-dug") && session.passed.length > 0,
  );
  const canHearSnoozed = $derived(screen.kind === "all-dug" && snoozedCount > 0 && !loadingSnoozed);
  const decisions = $derived(
    verdictCommands(judge, { hasMaybeList, available: Boolean(session.current) }),
  );
  const skip = $derived(
    action(canRevisit ? keys.revisit : keys.pass, pass, Boolean(session.current) || canRevisit),
  );
  const scope = action(keys.scope, () => (pickingScope = true));
  const undo = $derived(
    action({ ...keys.undo, label: undoLabel }, () => session.undo(), Boolean(last)),
  );

  export function explain(reason: string): void {
    session.showFlash(reason);
  }

  function sessionCommands(): CommandGroup {
    const resume = checkpoint.readFailed ? keys.retrySession : keys.resume;
    return {
      title: "Session",
      commands: [
        action(resume, () => void checkpoint.continueSession(), !checkpoint.restoring),
        action(keys.fresh, () => checkpoint.startFresh(), !checkpoint.restoring),
      ],
    };
  }

  export function shortcuts(): CommandGroup[] {
    const item = session.current;
    const record = item !== null;
    const groups: CommandGroup[] = [
      {
        title: "Record",
        paste: record ? (url) => void session.attachVideo(url) : undefined,
        commands: [
          ...decisions,
          skip,
          undo,
          scope,
          action(keys.note, openNote, record),
          action(keys.retry, retry, canRetry),
          action(keys.snoozed, () => void hearSnoozed(), canHearSnoozed),
          action(
            { ...keys.back, label: fromShelf ? "Return to Twelves" : "Leave round or filter" },
            leaveRoundOrScope,
            Boolean(session.scope || session.round),
          ),
        ],
      },
    ];
    if (checkpoint.pending || checkpoint.readFailed) groups.push(sessionCommands());
    if (item) {
      groups.push(playerCommands(player, seekStep), {
        title: "Release",
        commands: [
          action(keys.discogs, () => openReleaseLink("discogs")),
          action(keys.youtube, () => openReleaseLink("youtube")),
          action(keys.price, () => void session.price(), !session.pricing.has(item.id)),
        ],
      });
    }
    groups.push({
      title: "Mark the playing track",
      commands: TRACK_MARK_KEYS.map((binding) => ({
        ...action({ key: binding.shortcut, label: binding.label }, () => markPlaying(binding.mark)),
        reason: markProblem,
      })),
    });
    return groups;
  }

  export function highlight(key: string): void {
    pressedKey.show(key);
  }

  function openReleaseLink(site: "discogs" | "youtube"): void {
    const item = session.current;
    if (!item) return;
    const url =
      site === "discogs"
        ? discogsReleaseUrl(item.id)
        : youtubeSearchUrl(`${item.artistDisplay} ${item.title}`);
    openExternal(url);
  }
</script>

<div class="triage">
  <ResumeSession {checkpoint} />
  <!-- The live region stays in the DOM so a banner is announced when a round or a scope starts. -->
  <div aria-live="polite">
    {#if session.round}
      <p class="banner">
        <span>
          {ROUND_TITLES[session.round.kind]} <b>{formatCount(session.upcoming.length)}</b> of
          {formatCount(session.round.total)} left. A verdict key replaces the saved verdict, and <Key
            label={keys.pass.key}
            size="sm"
          /> keeps it.
        </span>
        <button
          type="button"
          class="button quiet"
          aria-keyshortcuts={keys.back.key}
          onclick={leaveRoundOrScope}
        >
          <Key label="Esc" size="sm" aria-hidden="true" />
          {fromShelf ? "Back to Twelves" : "Back to the queue"}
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
          aria-keyshortcuts={keys.back.key}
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
              The tracklist did not load: {detailError}. <Key label={keys.retry.key} /> tries again.
            </p>
          {:else}
            <p class="visually-hidden">Loading the tracklist…</p>
            <TracklistGhost />
          {/if}
        {:else if screen.kind === "loading"}
          <RecordGhost />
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
      <Slip
        slip={session.slip}
        busy={session.slipBusy}
        resumeNotice={checkpoint.resumeNotice.text}
        canListen={player.status === "paused" && player.entry !== null}
      />
    </div>

    <aside class="side">
      {#if active || visited}
        <PlayerPanel
          {player}
          item={session.current}
          detail={session.currentDetail}
          {detailError}
          loading={screen.kind === "loading"}
          onmark={markPlaying}
          startAtFraction={startAt}
          seekStepSeconds={seekStep}
        />
      {/if}
      {#if copies}
        <ShopCopies {copies} />
      {/if}
      <Flash message={session.flash} label="Triage messages" />
      <UpNext
        next={session.next}
        loading={screen.kind === "loading"}
        nextVideos={session.nextDetail?.videos.length ?? null}
        nextReady={player.nextReady}
        inRound={session.round !== null}
      />
    </aside>
  </div>

  <VerdictBar {decisions} {skip} {scope} {undo} pressedKey={pressedKey.text} />

  <ScopePicker
    open={pickingScope}
    {recordScopes}
    label={session.current?.labelName ?? null}
    onhide={hideLabel}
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
