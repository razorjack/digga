import { describe, expect, it, vi } from "vite-plus/test";
import { loadYouTubeApi, PLAYER_START_TIMEOUT_MS } from "../src/client/player/youtube.ts";
import { youtubeIdFromUrl } from "../src/shared/youtube.ts";

describe("youtubeIdFromUrl", () => {
  it("extracts ids from the common URL shapes", () => {
    expect(youtubeIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeIdFromUrl("https://youtube.com/watch?v=dQw4w9WgXcQ&t=30")).toBe("dQw4w9WgXcQ");
    expect(youtubeIdFromUrl("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeIdFromUrl("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeIdFromUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeIdFromUrl("https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=x")).toBe(
      "dQw4w9WgXcQ",
    );
  });
  it("rejects other hosts and malformed ids", () => {
    expect(youtubeIdFromUrl("https://vimeo.com/123")).toBeNull();
    expect(youtubeIdFromUrl("https://www.youtube.com/watch?v=short")).toBeNull();
    expect(youtubeIdFromUrl("garbage")).toBeNull();
  });
});

it("cleans up a stalled YouTube script so another attempt can load it", async () => {
  vi.useFakeTimers();
  const previous = vi.fn();
  const remove = vi.fn();
  const append = vi.fn();
  const browser = { onYouTubeIframeAPIReady: previous, YT: {} };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", { createElement: () => ({ remove }), head: { append } });
  try {
    const stalled = loadYouTubeApi();
    expect(loadYouTubeApi()).toBe(stalled);
    const failed = expect(stalled).rejects.toThrow("did not load");
    await vi.advanceTimersByTimeAsync(PLAYER_START_TIMEOUT_MS);
    await failed;
    expect(remove).toHaveBeenCalledOnce();
    expect(browser.onYouTubeIframeAPIReady).toBe(previous);
    const retry = loadYouTubeApi();
    expect(append).toHaveBeenCalledTimes(2);
    browser.YT = { Player: vi.fn() };
    browser.onYouTubeIframeAPIReady();
    await expect(retry).resolves.toBe(browser.YT);
    expect(previous).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
