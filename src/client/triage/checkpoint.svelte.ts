import type { Config } from "../../shared/config.ts";
import { formatCount } from "../../shared/display.ts";
import type {
  SavedSession,
  SessionInput,
  SessionResolution,
} from "../../shared/digging-session.ts";
import type { Api } from "../api.ts";
import { type CurrentCheck, Generation } from "../async.ts";
import type { TriagePlayer } from "../player/triage-player.svelte.ts";
import { errorMessage } from "../stores.svelte.ts";
import { TimedMessage } from "../timed-message.svelte.ts";
import type { TriageSession } from "./session.svelte.ts";

const AUTOSAVE_MS = 5000;

interface SettingsAccess {
  value: Config | null;
  save(config: Config): Promise<unknown>;
}

type SessionStateAccess = Pick<
  TriageSession,
  "status" | "checkpoint" | "restoreSession" | "showFlash"
>;
type PlayerStateAccess = Pick<
  TriagePlayer,
  "sessionId" | "playbackPosition" | "restorePlayback" | "pauseForResume"
>;
type SessionIdentity = Pick<SessionInput, "id" | "startedAt">;

/**
 * Saves where the Triage session is, so a later visit can resume there, and offers to resume the
 * latest saved session.
 */
export class SessionCheckpoint {
  /** The saved session the page offers to resume, until the listener chooses. */
  pending = $state.raw<SavedSession | null>(null);
  restoring = $state(false);
  readFailed = $state(false);
  /** Errors stay visible until the operation succeeds or the session changes. */
  message = $state("");
  readonly resumeNotice = new TimedMessage(5000);

  #api: Api;
  #session: SessionStateAccess;
  #player: PlayerStateAccess;
  #settings: SettingsAccess;
  /** The session being saved; null until the listener resumes one or starts fresh. */
  #identity: SessionIdentity | null = null;
  /** Started again by open() and startFresh(); an answer meant for an older one is dropped. */
  #sessions = new Generation();
  /** The latest saved session, asked for ahead of the first open(). */
  #latest: Promise<SavedSession | null> | null = null;
  /** open() has run: the page's first queue start offers the saved session, later ones do not. */
  #opened = false;
  #saving = false;
  /** The state and settings last saved, so an unchanged session is not saved again. */
  #lastState = "";
  /** The status line shows a failed save, which the next successful save clears. */
  #showingSaveError = false;

  constructor(
    api: Api,
    session: SessionStateAccess,
    player: PlayerStateAccess,
    settings: SettingsAccess,
  ) {
    this.#api = api;
    this.#session = session;
    this.#player = player;
    this.#settings = settings;
  }

  /** Saves every few seconds and when the page is hidden. The cleanup saves once more. */
  autosave(): () => void {
    const save = () => void this.save();
    const timer = setInterval(save, AUTOSAVE_MS);
    document.addEventListener("visibilitychange", save);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", save);
      save();
    };
  }

  /**
   * Asks for the saved session while the first queue loads, so its offer shows together with the
   * first record instead of pushing it down a moment later.
   */
  readAhead(): void {
    if (this.#opened || this.#latest) return;
    this.#latest = this.#api.getLatestSession();
    // open() reports the failure.
    this.#latest.catch(() => {});
  }

  /**
   * Runs after each queue (re)start. The first start offers the latest saved session; a restart
   * after a settings change starts a new session.
   */
  async open(): Promise<void> {
    const restarted = this.#opened && !this.readFailed;
    this.readFailed = false;
    this.#opened = true;
    const isCurrent = this.#reset();
    const latest = this.#latest;
    this.#latest = null;
    if (restarted) {
      this.startFresh();
      return;
    }

    try {
      const saved = await (latest ?? this.#api.getLatestSession());
      if (!isCurrent()) return;
      this.pending = saved;
      if (!saved) this.startFresh();
    } catch (error) {
      if (!isCurrent()) return;
      this.readFailed = true;
      this.#showMessage(`Could not read the last session: ${errorMessage(error)}`);
    }
  }

  /** The same key retries a failed lookup and accepts an offer. */
  async continueSession(): Promise<void> {
    if (this.readFailed) await this.open();
    else await this.resume();
  }

  startFresh(): void {
    this.readFailed = false;
    this.#sessions.invalidate();
    this.#continueSession({ id: crypto.randomUUID(), startedAt: new Date().toISOString() });
    this.#showMessage("");
  }

  async save(): Promise<void> {
    const identity = this.#identity;
    if (!identity || !this.#canSave()) return;
    const state = this.#session.checkpoint(this.#player.playbackPosition());
    const serialized = JSON.stringify({ state, config: this.#settings.value });
    if (serialized === this.#lastState) return;

    const isCurrent = this.#sessions.current();
    this.#saving = true;
    try {
      await this.#api.putSession({ ...identity, state });
      if (!isCurrent()) return;
      this.#lastState = serialized;
      if (this.#showingSaveError) this.#showMessage("");
    } catch (error) {
      if (!isCurrent()) return;
      this.#showMessage(`Session position not saved: ${errorMessage(error)}`);
      this.#showingSaveError = true;
    } finally {
      this.#saving = false;
    }
  }

  /** Resumes the offered session: its settings, queue position, round and playback position. */
  async resume(): Promise<void> {
    const saved = this.pending;
    const config = this.#settings.value;
    if (!saved || !config || this.restoring) return;
    const isCurrent = this.#sessions.current();
    this.restoring = true;
    this.#player.pauseForResume();

    try {
      const resolved = await this.#api.resolveSession(saved.id);
      if (!isCurrent()) return;
      await this.#settings.save(withSessionSettings(config, saved));
      if (!isCurrent()) return;
      this.#restorePlayback(resolved);
      await this.#session.restoreSession(resolved);
      if (!isCurrent()) return;
      this.#continueSession(saved);
      this.#showMessage("");
      this.resumeNotice.show("Session resumed.");
      if (resolved.unavailable > 0) this.#session.showFlash(omittedRecords(resolved.unavailable));
    } catch (error) {
      if (isCurrent()) this.#showMessage(`Could not resume the session: ${errorMessage(error)}`);
    } finally {
      if (isCurrent()) this.restoring = false;
    }
  }

  destroy(): void {
    this.#sessions.end();
    this.resumeNotice.destroy();
    this.#identity = null;
  }

  #showMessage(message: string): void {
    this.resumeNotice.clear();
    this.message = message;
    this.#showingSaveError = false;
  }

  /** Forgets the session and any offer; returns the check for the new generation. */
  #reset(): CurrentCheck {
    this.#identity = null;
    this.pending = null;
    this.restoring = false;
    this.#showMessage("");
    this.#player.sessionId = null;
    this.#player.restorePlayback(null);
    return this.#sessions.next();
  }

  /** Saves and listens from now on belong to this session. */
  #continueSession(session: SessionIdentity): void {
    this.#identity = { id: session.id, startedAt: session.startedAt };
    this.#lastState = "";
    this.pending = null;
    this.#player.sessionId = session.id;
  }

  /** A chosen session, with the queue ready and no other save or resume running. */
  #canSave(): boolean {
    if (this.pending || this.restoring || this.#saving) return false;
    return this.#session.status === "ready";
  }

  /** The saved playback position applies only when its record is the first one resumed. */
  #restorePlayback(resolved: SessionResolution): void {
    const firstId = resolved.round?.[0]?.release?.id ?? resolved.current?.id;
    const playback = resolved.session.state.playback;
    this.#player.restorePlayback(playback?.releaseId === firstId ? playback : null);
  }
}

function withSessionSettings(config: Config, saved: SavedSession): Config {
  const { filters, queue, player } = saved.config;
  return { ...config, filters, queue, player };
}

function omittedRecords(count: number): string {
  if (count === 1)
    return "One record was left out because it has a verdict, no longer matches your filters or is missing from the catalogue.";
  return `${formatCount(count)} records were left out because they have a verdict, no longer match your filters or are missing from the catalogue.`;
}
