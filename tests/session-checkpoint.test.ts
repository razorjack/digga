import { expect, it, vi } from "vite-plus/test";
import { SessionCheckpoint } from "../src/client/triage/checkpoint.svelte.ts";
import type { Api } from "../src/client/api.ts";
import type {
  SavedSession,
  SessionResolution,
  SessionState,
} from "../src/shared/digging-session.ts";
import { DEFAULT_CONFIG } from "../src/shared/config.ts";

function checkpoint() {
  const state: SessionState = {
    seed: null,
    currentId: 1,
    passedIds: [],
    scope: null,
    roundIds: null,
    queueBeforeRound: null,
    playback: null,
  };
  const putSession = vi.fn().mockResolvedValue({ saved: true });
  const getLatestSession = vi.fn().mockResolvedValue(null);
  const resolveSession = vi.fn<Api["resolveSession"]>();
  const api = { getLatestSession, putSession, resolveSession } as unknown as Api;
  const session = {
    status: "ready" as const,
    checkpoint: () => structuredClone(state),
    restoreSession: vi.fn(),
    showFlash: vi.fn(),
  };
  const player = {
    sessionId: null as string | null,
    playbackPosition: () => null,
    restorePlayback: vi.fn(),
    pauseForResume: vi.fn(),
  };
  const settings = { value: structuredClone(DEFAULT_CONFIG), save: vi.fn() };
  return {
    checkpoint: new SessionCheckpoint(api, session, player, settings),
    putSession,
    getLatestSession,
    resolveSession,
    showFlash: session.showFlash,
    state,
    player,
    settings,
  };
}

it("reports omitted records separately and keeps a save error after the resume notice expires", async () => {
  vi.useFakeTimers();
  const test = checkpoint();
  try {
    const now = new Date().toISOString();
    const session: SavedSession = {
      id: crypto.randomUUID(),
      startedAt: now,
      updatedAt: now,
      state: test.state,
      config: test.settings.value,
      dumpDate: null,
      schemaVersion: 1,
    };
    const resolved: SessionResolution = {
      session,
      current: null,
      passed: [],
      round: null,
      unavailable: 1,
    };
    test.getLatestSession.mockResolvedValue(session);
    test.resolveSession.mockResolvedValue(resolved);
    await test.checkpoint.open();
    await test.checkpoint.resume();
    expect(test.showFlash).toHaveBeenCalledWith(expect.stringContaining("One record was left out"));
    expect(test.checkpoint.resumeNotice.text).toBe("Session resumed.");
    expect(test.checkpoint.message).toBe("");

    test.putSession.mockRejectedValueOnce(new Error("disk full"));
    await test.checkpoint.save();
    expect(test.checkpoint.resumeNotice.text).toBeNull();
    vi.advanceTimersByTime(6000);
    expect(test.checkpoint.message).toContain("disk full");
  } finally {
    test.checkpoint.destroy();
    vi.useRealTimers();
  }
});

it("reports a failed save, retries the current state on the next checkpoint and clears the report", async () => {
  const test = checkpoint();
  await test.checkpoint.open();
  test.putSession.mockRejectedValueOnce(new Error("disk full"));
  await test.checkpoint.save();
  expect(test.checkpoint.message).toContain("disk full");
  test.state.currentId = 2;
  await test.checkpoint.save();
  expect(test.putSession.mock.lastCall?.[0].state.currentId).toBe(2);
  expect(test.checkpoint.message).toBe("");
  await test.checkpoint.save();
  expect(test.putSession).toHaveBeenCalledTimes(2);
});

it("does not publish a stale save after starting a fresh session", async () => {
  const test = checkpoint();
  await test.checkpoint.open();
  const pending = Promise.withResolvers<{ saved: boolean }>();
  test.putSession.mockReturnValueOnce(pending.promise);
  const saving = test.checkpoint.save();
  const previousId = test.player.sessionId;
  test.checkpoint.startFresh();
  pending.resolve({ saved: true });
  await saving;
  expect(test.checkpoint.message).toBe("");
  expect(test.player.sessionId).not.toBe(previousId);
  await test.checkpoint.save();
  expect(test.putSession).toHaveBeenCalledTimes(2);
});

it("offers the saved session on the first start only; a restart starts a new session", async () => {
  const test = checkpoint();
  await test.checkpoint.open();
  const first = test.player.sessionId;
  expect(first).not.toBeNull();
  await test.checkpoint.open();
  expect(test.getLatestSession).toHaveBeenCalledTimes(1);
  expect(test.player.sessionId).not.toBeNull();
  expect(test.player.sessionId).not.toBe(first);
});

it("checkpoints changed settings even when the cursor and playback stay still", async () => {
  const test = checkpoint();
  await test.checkpoint.open();
  await test.checkpoint.save();
  test.settings.value.filters.excludeLabels = [{ id: 77, name: "Hidden" }];
  await test.checkpoint.save();
  expect(test.putSession).toHaveBeenCalledTimes(2);
  await test.checkpoint.save();
  expect(test.putSession).toHaveBeenCalledTimes(2);
});

it("can retry a failed lookup or start a fresh session without discarding decisions", async () => {
  for (const retry of [true, false]) {
    const test = checkpoint();
    test.getLatestSession.mockRejectedValueOnce(new Error("offline"));
    await test.checkpoint.open();
    await test.checkpoint.save();
    expect(test.putSession).not.toHaveBeenCalled();
    expect(test.checkpoint.readFailed).toBe(true);
    if (retry) await test.checkpoint.continueSession();
    else test.checkpoint.startFresh();
    expect(test.getLatestSession).toHaveBeenCalledTimes(retry ? 2 : 1);
    expect(test.checkpoint.readFailed).toBe(false);
    await test.checkpoint.save();
    expect(test.putSession).toHaveBeenCalledOnce();
    test.checkpoint.destroy();
  }
});

it("opens on the saved session asked for while the queue loaded, and reports its failure once", async () => {
  const test = checkpoint();
  test.checkpoint.readAhead();
  test.checkpoint.readAhead();
  await test.checkpoint.open();
  expect(test.getLatestSession).toHaveBeenCalledTimes(1);

  const failing = checkpoint();
  failing.getLatestSession.mockRejectedValueOnce(new Error("disk full"));
  failing.checkpoint.readAhead();
  await failing.checkpoint.open();
  expect(failing.checkpoint.readFailed).toBe(true);
});
