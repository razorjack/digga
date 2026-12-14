import { describe, expect, it } from "vite-plus/test";
import {
  commandKeys,
  commandModifier,
  commandShortcut,
  isSelectAll,
  isTriageStatus,
  shortcutKey,
  TRACK_MARK_KEYS,
} from "../src/client/keymap.ts";
import { action, findCommand, helpFor, keys, verdictCommands } from "../src/client/commands.ts";
import { PAGES } from "../src/client/routes.ts";

describe("verdict keys", () => {
  it("dispatches the record decisions without any legacy keys", () => {
    const written: string[] = [];
    const groups = [
      {
        title: "Record",
        commands: verdictCommands((status) => written.push(status), { hasMaybeList: true }),
      },
    ];
    for (const key of ["A", "R", "G", "M", "L", "U"]) findCommand(groups, key)?.run(key);
    expect(written).toEqual(["accepted", "rejected", "candidate", "maybe", "snoozed", "no_audio"]);
  });

  it("counts only the statuses a verdict key writes as triage verdicts", () => {
    expect(isTriageStatus("no_audio")).toBe(true);
    expect(isTriageStatus("seen")).toBe(false);
  });
});

it("keeps view numbers behind the chooser and derives help from the enabled actions", () => {
  const commands = [action(keys.views, () => {}), action(keys.undo, () => {}, false)];
  const groups = [{ title: "Pages", commands }];
  for (const page of PAGES) {
    expect(findCommand(groups, page.key)).toBeUndefined();
    expect(keys.views.label).toContain(page.key + " " + page.label);
  }
  expect(helpFor(groups)[0]?.keys).toEqual([{ keys: ["V"], label: keys.views.label }]);
});

it("reserves missing Maybe for an explanation without advertising a verdict", () => {
  const groups = [
    { title: "Verdicts", commands: verdictCommands(() => {}, { hasMaybeList: false }) },
  ];
  expect(findCommand(groups, "M")?.reason).toContain("Maybe list");
  expect(helpFor(groups)[0]?.keys.flatMap((row) => row.keys)).toEqual(["A", "R", "G", "L", "U"]);
  for (const key of ["N", "X", "C", "D", "F"]) expect(findCommand(groups, key)).toBeUndefined();
});

it("shares the aliases and repeat rules between dispatch and help", () => {
  const calls: string[] = [];
  const commands = [keys.next, keys.previous, keys.forward, keys.jump].map((binding) =>
    action(binding, (key) => calls.push(key)),
  );
  const groups = [{ title: "Player", commands }];
  expect(findCommand(groups, "J")).toBe(findCommand(groups, "ArrowDown"));
  expect(findCommand(groups, "K")).toBe(findCommand(groups, "ArrowUp"));
  expect(findCommand(groups, "J")?.repeat).toBeFalsy();
  expect(findCommand(groups, "ArrowRight")?.repeat).toBe(true);
  for (const key of ["0", "5", "9"]) findCommand(groups, key)?.run(key);
  expect(calls).toEqual(["0", "5", "9"]);
  expect(helpFor(groups)[0]?.keys.map((row) => row.keys)).toEqual([
    ["↓", "J"],
    ["↑", "K"],
    ["→"],
    ["0", "…", "9"],
  ]);
});

it("pairs track marks with record verdicts", () => {
  expect(TRACK_MARK_KEYS.map((binding) => [binding.shortcut, binding.mark])).toEqual([
    ["Shift+A", "keep"],
    ["Shift+R", "meh"],
    ["Shift+G", "candidate"],
  ]);
});

describe("isSelectAll", () => {
  type Press = Parameters<typeof isSelectAll>[0];
  const press = (key: string, modifiers: Partial<Press> = {}): Press => ({
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    ...modifiers,
  });

  it("is Cmd+A or Ctrl+A, with Shift or Caps Lock", () => {
    expect(isSelectAll(press("a", { metaKey: true }))).toBe(true);
    expect(isSelectAll(press("A", { ctrlKey: true }))).toBe(true);
  });

  it("is not A alone, A with Alt, or another key", () => {
    expect(isSelectAll(press("a"))).toBe(false);
    expect(isSelectAll(press("a", { metaKey: true, altKey: true }))).toBe(false);
    expect(isSelectAll(press("s", { metaKey: true }))).toBe(false);
  });
});

describe("shortcutKey", () => {
  it("looks letters up in upper case, also with Caps Lock", () => {
    expect(shortcutKey({ key: "a", shiftKey: false })).toBe("A");
    expect(shortcutKey({ key: "A", shiftKey: false })).toBe("A");
  });

  it("keeps shifted letters separate from record decisions", () => {
    expect(shortcutKey({ key: "A", shiftKey: true })).toBe("Shift+A");
    expect(shortcutKey({ key: "É", shiftKey: true })).toBe("Shift+É");
  });

  it("keeps keys that are not letters with Shift, which some layouts need to type them", () => {
    expect(shortcutKey({ key: "/", shiftKey: true })).toBe("/");
    expect(shortcutKey({ key: "1", shiftKey: true })).toBe("1");
    expect(shortcutKey({ key: ",", shiftKey: true })).toBe(",");
    expect(shortcutKey({ key: "ArrowLeft", shiftKey: true })).toBe("ArrowLeft");
  });

  it("tells Shift+Enter from Enter", () => {
    expect(shortcutKey({ key: "Enter", shiftKey: false })).toBe("Enter");
    expect(shortcutKey({ key: "Enter", shiftKey: true })).toBe("Shift+Enter");
  });
});

describe("commandModifier", () => {
  it("is ⌘ on the platforms navigator.platform names for Apple systems", () => {
    for (const platform of ["MacIntel", "iPhone", "iPad"])
      expect(commandModifier(platform)).toBe("⌘");
  });

  it("is Ctrl on Linux, Windows and an unknown platform", () => {
    for (const platform of ["Linux x86_64", "Win32", ""])
      expect(commandModifier(platform)).toBe("Ctrl");
  });
});

describe("commandKeys and commandShortcut", () => {
  it("draw one ⌘ cap on Apple keyboards", () => {
    expect(commandKeys("V", "⌘")).toEqual(["⌘V"]);
    expect(commandShortcut("S", "⌘")).toBe("⌘S");
  });

  it("draw Ctrl and the key elsewhere", () => {
    expect(commandKeys("V", "Ctrl")).toEqual(["Ctrl", "V"]);
    expect(commandShortcut("S", "Ctrl")).toBe("Ctrl+S");
  });
});
