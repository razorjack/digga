import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { Deck } from "../src/client/player/deck.ts";
import type { YTNamespace, YTPlayerOptions } from "../src/client/player/youtube.ts";

const VIDEO = { videoId: "voodoo-doll", durationSeconds: 416 };
const START = { fraction: 0 };

const player = {
  loadVideoById: vi.fn(),
  mute: vi.fn(),
  unMute: vi.fn(),
  playVideo: vi.fn(),
  pauseVideo: vi.fn(),
  destroy: vi.fn(),
};
let events: NonNullable<YTPlayerOptions["events"]>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("document", { createElement: () => ({}) });
});
afterEach(() => vi.unstubAllGlobals());

function createDeck(): Deck {
  const Player = function (_slot: unknown, options: YTPlayerOptions) {
    events = options.events!;
    return player;
  };
  const host = { append: vi.fn() } as unknown as ConstructorParameters<typeof Deck>[1];
  const listener = { onState: vi.fn(), onError: vi.fn() };
  return new Deck(1, host, { Player } as unknown as YTNamespace, listener);
}

it("plays a record judged before the player was ready, when its video was preloaded twice", async () => {
  const deck = createDeck();
  const first = deck.load(VIDEO, "preload", START);
  deck.park();
  const second = deck.load(VIDEO, "preload", START);
  deck.play();

  events.onReady!();
  await Promise.all([first, second]);

  expect(player.loadVideoById).toHaveBeenCalledTimes(1);
  expect(player.unMute).toHaveBeenCalled();
  expect(player.mute).not.toHaveBeenCalled();
});

it("loads nothing for a deck parked or destroyed before the player was ready", async () => {
  const parked = createDeck();
  const parkedLoad = parked.load(VIDEO, "play", START);
  parked.park();
  events.onReady!();
  await parkedLoad;

  const destroyed = createDeck();
  const destroyedLoad = destroyed.load(VIDEO, "play", START);
  destroyed.destroy();
  await destroyedLoad;

  expect(player.loadVideoById).not.toHaveBeenCalled();
});
