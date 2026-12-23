import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Deck, DeckListener } from "../src/client/player/deck.ts";
import type { Api } from "../src/client/api.ts";
import { TriagePlayer } from "../src/client/player/triage-player.svelte.ts";
import { PlayerState } from "../src/client/player/youtube.ts";
import type { ReleaseDetail } from "../src/shared/api.ts";
import type { ReleaseRecord } from "../src/shared/types.ts";

const fake = vi.hoisted(() => {
  const decks: FakeDeck[] = [];
  class FakeDeck {
    id: number;
    listener: DeckListener;
    tag: { releaseId: number; entry: number } | null = null;
    videoId: string | null = null;
    state = -1;
    primed = false;
    ready = true;
    load = vi.fn(async (video: { videoId: string }) => {
      this.videoId = video.videoId;
    });
    play = vi.fn();
    pause = vi.fn();
    seekTo = vi.fn();
    park = vi.fn(() => {
      this.tag = null;
      this.videoId = null;
    });
    destroy = vi.fn();
    currentTime = () => 0;
    duration = () => 300;
    constructor(id: number, _host: unknown, _yt: unknown, listener: DeckListener) {
      this.id = id;
      this.listener = listener;
      decks.push(this);
    }
    emitState(state: number): void {
      this.state = state;
      this.listener.onState(this as unknown as Deck, state);
    }
    emitError(videoId: string): void {
      this.listener.onError(this as unknown as Deck, 101, videoId);
    }
  }
  return { decks, FakeDeck };
});

vi.mock("../src/client/player/deck.ts", () => ({ Deck: fake.FakeDeck }));
vi.mock("../src/client/player/youtube.ts", async (original) => ({
  ...(await original<typeof import("../src/client/player/youtube.ts")>()),
  loadYouTubeApi: async () => ({}),
}));

const players: TriagePlayer[] = [];
beforeEach(() => {
  fake.decks.length = 0;
  vi.stubGlobal("navigator", { userActivation: { hasBeenActive: true } });
});
afterEach(() => {
  for (const player of players.splice(0)) player.destroy();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function detail(id: number): ReleaseDetail {
  return {
    release: { id } as ReleaseRecord,
    tracks: [],
    trackVerdicts: [],
    siblings: [],
    listings: [],
    verdict: null,
    pressingNotes: [],
    videos: [
      {
        releaseId: id,
        videoId: `video-${id}`,
        src: "",
        title: "Tune",
        durationSeconds: 300,
        embeddable: true,
        matchedPosition: null,
      },
    ],
  };
}

/** A release with a video for each of the given ids. */
function withVideos(id: number, videoIds: string[]): ReleaseDetail {
  const base = detail(id);
  return { ...base, videos: videoIds.map((videoId) => ({ ...base.videos[0]!, videoId })) };
}

/** The arguments Deck.load() gets for a 300-second video started halfway. */
function deckLoad(videoId: string, mode: string) {
  return [expect.objectContaining({ videoId, durationSeconds: 300 }), mode, { fraction: 0.5 }];
}

async function setup() {
  const http = { postListenLog: vi.fn(async () => ({})) } as unknown as Api;
  const player = new TriagePlayer(http, { startAtFraction: () => 0.5 });
  players.push(player);
  player.show(detail(1), detail(2), "found");
  await player.mount([{}, {}, {}] as Parameters<TriagePlayer["mount"]>[0]);
  return player;
}

describe("the still of the coming video", () => {
  it("covers the player from before YouTube starts until the video plays", async () => {
    const player = new TriagePlayer({} as unknown as Api, { startAtFraction: () => 0.5 });
    players.push(player);
    player.show(withVideos(1, ["first", "second"]), null, "found");
    expect(player.coming).toBe("first");
    await player.mount([{}, {}, {}] as Parameters<TriagePlayer["mount"]>[0]);
    expect(player.coming).toBe("first");

    const active = fake.decks[player.visibleDeckIndex]!;
    active.emitState(PlayerState.BUFFERING);
    expect(player.coming).toBe("first");
    active.emitState(PlayerState.PLAYING);
    expect(player.coming).toBeNull();
    active.emitState(PlayerState.PAUSED);
    active.emitState(PlayerState.BUFFERING);
    expect(player.coming).toBeNull();
  });

  it("shows the saved video of a session about to resume", () => {
    const player = new TriagePlayer({} as unknown as Api, { startAtFraction: () => 0.5 });
    players.push(player);
    player.restorePlayback({ releaseId: 1, videoId: "second", atSeconds: 90 });
    player.show(withVideos(1, ["first", "second"]), null, "found");
    expect(player.coming).toBe("second");
  });

  it.each([
    { name: "stays off a buffered next record", primed: true, coming: null },
    { name: "covers a next record that has not buffered", primed: false, coming: "video-2" },
  ])("$name", async ({ primed, coming }) => {
    const player = await setup();
    fake.decks[1]!.primed = primed;
    player.show(detail(2), null, "found");
    expect(player.visibleDeckIndex).toBe(1);
    expect(player.coming).toBe(coming);
  });

  it("goes with a record that has nothing to play", async () => {
    const player = await setup();
    player.show(withVideos(3, []), null, "found");
    expect(player.coming).toBeNull();
  });
});

describe("player deck ownership", () => {
  it("counts actual playback before and after buffering, without counting the buffer", async () => {
    vi.useFakeTimers();
    const postListenLog = vi.fn(async () => ({}));
    const player = new TriagePlayer({ postListenLog } as unknown as Api, {
      startAtFraction: () => 0.5,
    });
    players.push(player);
    player.show(detail(1), null, "found");
    await player.mount([{}, {}, {}] as Parameters<TriagePlayer["mount"]>[0]);
    const active = fake.decks[player.visibleDeckIndex]!;

    active.emitState(PlayerState.PLAYING);
    await vi.advanceTimersByTimeAsync(1000);
    active.emitState(PlayerState.BUFFERING);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(postListenLog).not.toHaveBeenCalled();

    active.emitState(PlayerState.PLAYING);
    await vi.advanceTimersByTimeAsync(3000);
    expect(postListenLog).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ seconds: 4, heard: true }),
    );
    active.emitState(PlayerState.PAUSED);
    await vi.advanceTimersByTimeAsync(5000);
    player.destroy();
    expect(postListenLog).toHaveBeenCalledTimes(1);
  });

  it("jumps within a paused video without playing it", async () => {
    const player = await setup();
    const active = fake.decks[player.visibleDeckIndex]!;
    active.emitState(PlayerState.PLAYING);
    active.emitState(PlayerState.PAUSED);
    active.play.mockClear();

    player.jumpTo(0.5);

    expect(active.seekTo).toHaveBeenCalledWith(150);
    expect(active.play).not.toHaveBeenCalled();
    expect(player.status).toBe("paused");
  });

  it("shows a jump's position until the player reports it, then the reported time", async () => {
    vi.useFakeTimers();
    const player = await setup();
    const active = fake.decks[player.visibleDeckIndex]!;
    active.emitState(PlayerState.PLAYING);
    active.currentTime = () => 150;
    await vi.advanceTimersByTimeAsync(250);

    player.jumpTo(0.3);
    expect([player.time, player.seeking]).toEqual([90, true]);
    await vi.advanceTimersByTimeAsync(1000);
    expect([player.time, player.seeking]).toEqual([90, true]);

    active.currentTime = () => 89.5;
    await vi.advanceTimersByTimeAsync(250);
    expect([player.time, player.seeking]).toEqual([89.5, false]);
  });

  it("steps arrows pressed in a row from the last target, and lets go of one never reported", async () => {
    vi.useFakeTimers();
    const player = await setup();
    const active = fake.decks[player.visibleDeckIndex]!;
    active.emitState(PlayerState.PLAYING);
    active.currentTime = () => 150;

    player.seekBy(10);
    player.seekBy(10);
    expect(active.seekTo).toHaveBeenLastCalledWith(170);
    await vi.advanceTimersByTimeAsync(10_000);
    expect([player.time, player.seeking]).toEqual([150, false]);
  });

  it("adopts the next release's preload without loading it again", async () => {
    const player = await setup();
    const [first, second] = fake.decks;
    expect(second!.load).toHaveBeenCalledWith(...deckLoad("video-2", "preload"));
    player.show(detail(2), detail(3), "found");
    expect(player.visibleDeckIndex).toBe(1);
    expect(player.entry?.video.videoId).toBe("video-2");
    expect(second!.load).toHaveBeenCalledTimes(1);
    expect(second!.play).toHaveBeenCalledTimes(1);
    expect(first!.load).toHaveBeenLastCalledWith(...deckLoad("video-3", "preload"));
  });

  it("keeps a promoted preload silent while the page is suspended", async () => {
    const player = await setup();
    player.suspend(true);
    player.show(detail(2), null, "found");
    expect(player.status).toBe("paused");
    expect(fake.decks[1]!.play).not.toHaveBeenCalled();
  });

  it("ignores late errors for an earlier video and state from a parked release", async () => {
    const player = await setup();
    player.show(detail(2), detail(3), "found");
    const active = fake.decks[1]!;
    active.emitState(PlayerState.PLAYING);
    active.emitError("old-video");
    fake.decks[0]!.emitState(PlayerState.ENDED);
    expect(player.status).toBe("playing");
    expect(player.entry?.video.videoId).toBe("video-2");
    expect(player.failed.has("old-video")).toBe(true);
    player.show(null, null, "found");
    active.emitState(PlayerState.PLAYING);
    expect(player.status).toBe("idle");
  });

  it("ignores callbacks after destruction", async () => {
    const player = await setup();
    const active = fake.decks[0]!;
    player.destroy();
    const before = player.status;
    active.emitState(PlayerState.PLAYING);
    active.emitError("video-1");
    expect(player.status).toBe(before);
    expect(player.failed.size).toBe(0);
  });

  it("plays a video attached to the open release, and starts a release that had none", async () => {
    const player = await setup();
    const active = fake.decks[0]!;
    const attached = detail(1);
    attached.videos.push({ ...attached.videos[0]!, videoId: "pasted" });
    player.show(attached, detail(2), "attached");
    expect(active.load).toHaveBeenLastCalledWith(...deckLoad("pasted", "play"));
    expect(player.entry?.video.videoId).toBe("pasted");

    const silent = { ...detail(3), videos: [] };
    player.show(silent, null, "found");
    expect(player.status).toBe("no_audio");
    player.show(
      { ...silent, videos: [{ ...detail(3).videos[0]!, videoId: "found" }] },
      null,
      "found",
    );
    expect(player.entry?.video.videoId).toBe("found");
    expect(player.status).toBe("loading");
  });

  it("adds a video P found to the tracklist of a release that plays, and goes on as it was", async () => {
    const player = await setup();
    const active = fake.decks[0]!;
    const loads = active.load.mock.calls.length;
    const status = player.status;
    const found = detail(1);
    found.videos.push({ ...found.videos[0]!, videoId: "found" });

    player.show(found, detail(2), "found");

    expect(player.entries.map((entry) => entry.video.videoId)).toContain("found");
    expect(player.entry?.video.videoId).toBe("video-1");
    expect(player.status).toBe(status);
    expect(active.load).toHaveBeenCalledTimes(loads);
  });
});

describe("a start point moved in Settings", () => {
  async function setupMovable() {
    const start = { fraction: 0.5 };
    const http = { postListenLog: vi.fn(async () => ({})) } as unknown as Api;
    const player = new TriagePlayer(http, { startAtFraction: () => start.fraction });
    players.push(player);
    player.show(detail(1), detail(2), "found");
    await player.mount([{}, {}, {}] as Parameters<TriagePlayer["mount"]>[0]);
    player.suspend(true);
    return { player, start };
  }

  const at = (videoId: string, mode: string, fraction: number) => [
    expect.objectContaining({ videoId }),
    mode,
    { fraction },
  ];

  it("cues the waiting video and the next release's buffer again at it", async () => {
    const { player, start } = await setupMovable();
    const [active, nextRelease] = fake.decks;
    start.fraction = 0.25;

    player.moveStartPoint();

    expect(active!.load).toHaveBeenLastCalledWith(...at("video-1", "cue", 0.25));
    expect(nextRelease!.load).toHaveBeenLastCalledWith(...at("video-2", "preload", 0.25));
    expect(player.time).toBe(75);
    expect(active!.play).not.toHaveBeenCalled();
  });

  it("keeps a video that played or was moved where it is", async () => {
    const { player, start } = await setupMovable();
    const active = fake.decks[player.visibleDeckIndex]!;
    player.seekBy(10);
    active.load.mockClear();
    start.fraction = 0.25;

    player.moveStartPoint();

    expect(active.load).not.toHaveBeenCalled();
    expect(fake.decks[1]!.load).toHaveBeenLastCalledWith(...at("video-2", "preload", 0.25));
  });
});

describe("the track deck", () => {
  it("buffers the next track and swaps it in on J", async () => {
    const player = await setup();
    player.show(withVideos(5, ["a", "b", "c"]), detail(6), "found");
    const [first, second, third] = fake.decks;
    expect(first!.load).toHaveBeenLastCalledWith(...deckLoad("a", "play"));
    expect(third!.load).toHaveBeenLastCalledWith(...deckLoad("b", "preload"));

    player.nextTrack();
    expect(player.visibleDeckIndex).toBe(2);
    expect(player.entry?.video.videoId).toBe("b");
    expect(third!.load).toHaveBeenCalledTimes(1);
    expect(third!.play).toHaveBeenCalledTimes(1);
    // The deck that played "a" now buffers "c"; the next release stays buffered.
    expect(first!.load).toHaveBeenLastCalledWith(...deckLoad("c", "preload"));
    expect(second!.load).toHaveBeenLastCalledWith(...deckLoad("video-6", "preload"));
  });

  it("buffers the track after one that fails to embed", async () => {
    const player = await setup();
    player.show(withVideos(5, ["a", "b", "c"]), null, "found");
    fake.decks[2]!.emitError("b");
    expect(player.failed.has("b")).toBe(true);
    expect(fake.decks[2]!.load).toHaveBeenLastCalledWith(...deckLoad("c", "preload"));
    player.nextTrack();
    expect(player.entry?.video.videoId).toBe("c");
    expect(player.visibleDeckIndex).toBe(2);
  });

  it("keeps the three decks apart when a verdict follows J", async () => {
    const player = await setup();
    player.show(withVideos(5, ["a", "b"]), withVideos(6, ["x", "y"]), "found");
    player.nextTrack();
    player.show(withVideos(6, ["x", "y"]), detail(7), "found");
    expect(player.entry?.video.videoId).toBe("x");
    const holding = (videoId: string) => fake.decks.findIndex((deck) => deck.videoId === videoId);
    // Playing, next track and next release each sit on a deck of their own.
    const roles = [player.visibleDeckIndex, holding("y"), holding("video-7")];
    expect(roles).toEqual([holding("x"), expect.any(Number), expect.any(Number)]);
    expect(new Set(roles).size).toBe(3);
    expect(roles).not.toContain(-1);
  });
});

describe("refreshing the playing release", () => {
  it("parks removed audio when the refreshed playlist is empty", async () => {
    const player = await setup();
    const deck = fake.decks[player.visibleDeckIndex]!;
    deck.emitState(PlayerState.PLAYING);
    player.show(withVideos(1, []), null, "found");
    expect(player.entry).toBeNull();
    expect(player.status).toBe("no_audio");
    expect(deck.videoId).toBeNull();
    expect(deck.tag).toBeNull();
    expect(player.time).toBe(0);
  });

  it.each([PlayerState.PLAYING, PlayerState.PAUSED])(
    "replaces a removed video without losing playback intent (%s)",
    async (state) => {
      const player = await setup();
      const deck = fake.decks[player.visibleDeckIndex]!;
      deck.emitState(state);
      player.show(withVideos(1, ["replacement"]), null, "found");
      expect(player.entry?.video.videoId).toBe("replacement");
      expect(deck.load).toHaveBeenLastCalledWith(
        ...deckLoad("replacement", state === PlayerState.PAUSED ? "cue" : "play"),
      );
    },
  );
});

it("retries an unresponsive player on the current record and closes the old decks", async () => {
  vi.useFakeTimers();
  const player = await setup();
  fake.decks[0]!.ready = false;
  await vi.advanceTimersByTimeAsync(13000);
  expect(player.status).toBe("unavailable");
  for (const deck of fake.decks) expect(deck.destroy).toHaveBeenCalledOnce();
  player.show(detail(3), null, "found");
  await player.mount([{}, {}, {}] as Parameters<TriagePlayer["mount"]>[0]);
  expect(fake.decks[3]?.videoId).toBe("video-3");
  expect(player.status).not.toBe("unavailable");
});
