import { describe, expect, it } from "vite-plus/test";
import { ScopeSearch } from "../src/client/triage/scope-search.svelte.ts";
import type { ScopeMatch, ScopeSearchResponse } from "../src/shared/api.ts";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls instead of sleeping a fixed time, so a busy machine cannot reorder the timers. */
async function until(condition: () => boolean, timeoutMs = 2000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > end) throw new Error("condition not met in time");
    await wait(2);
  }
}

const match = (name: string): ScopeMatch => ({ kind: "label", id: 1, name, records: 3 });

/** Answers each search after the delay its text asks for, so edits can arrive during an earlier request. */
function fakeApi(delays: Record<string, number> = {}) {
  const asked: string[] = [];
  return {
    asked,
    searchScopes: async (text: string): Promise<ScopeSearchResponse> => {
      asked.push(text);
      await wait(delays[text] ?? 0);
      if (text === "fail") throw new Error("server down");
      return { items: [match(text)] };
    },
  };
}

describe("scope search", () => {
  it("searches once typing pauses, from two characters on", async () => {
    const api = fakeApi();
    const search = new ScopeSearch(api, 10);
    search.update("m");
    expect([search.active, search.searching]).toEqual([false, false]);
    search.update("mo");
    search.update("mov");
    expect(search.searching).toBe(true);
    await until(() => !search.searching);
    expect(api.asked).toEqual(["mov"]);
    expect([search.matches, search.searching]).toEqual([[match("mov")], false]);
    search.clear();
    expect([search.text, search.matches]).toEqual(["", []]);
  });

  it("narrows the matches at once while it searches for the longer text", async () => {
    const answers = [match("Moving Shadow"), match("Mosaic")];
    const search = new ScopeSearch({ searchScopes: async () => ({ items: answers }) }, 0);
    search.update("mo");
    await until(() => !search.searching);
    search.update("MOV");
    expect(search.searching).toBe(true);
    expect(search.matches).toEqual([match("Moving Shadow")]);
    search.update("m");
    expect(search.matches).toEqual([]);
  });

  it("drops an answer to text that has changed since", async () => {
    const api = fakeApi({ slow: 40 });
    const search = new ScopeSearch(api, 0);
    search.update("slow");
    await wait(5);
    search.update("fast");
    await until(() => api.asked.length === 2 && !search.searching);

    expect(api.asked).toEqual(["slow", "fast"]);
    expect(search.matches).toEqual([match("fast")]);
  });

  it("submits only the latest text and skips obsolete queued searches", async () => {
    const api = fakeApi({ slow: 40 });
    const search = new ScopeSearch(api, 1000);
    const chosen: ScopeMatch[] = [];
    const select = (item: ScopeMatch) => chosen.push(item);
    search.update("slow");
    search.submit(select);
    await until(() => api.asked.length === 1);
    search.update("obsolete");
    search.submit(select);
    search.update("latest");
    search.submit(select);
    await until(() => !search.searching);
    expect(api.asked).toEqual(["slow", "latest"]);
    expect(chosen).toEqual([match("latest")]);
    search.update("changed");
    expect(search.matches).toEqual([]);
    search.clear();
  });

  it("reports a failed search and clears the error with the next text", async () => {
    const search = new ScopeSearch(fakeApi(), 0);
    search.update("fail");
    await until(() => !search.searching);
    expect([search.error, search.matches, search.searching]).toEqual(["server down", [], false]);
    search.update("f");
    expect(search.error).toBeNull();
  });
});
