import {
  commandKeys,
  isControlKey,
  isInDialog,
  shortcutKey,
  type KeyGroup,
  type TriageStatus,
  type VerdictKey,
  VERDICT_KEYS,
  verdictBinding,
} from "./keymap.ts";
import type { TriagePlayer } from "./player/triage-player.svelte.ts";
import { PAGES, SETTINGS } from "./routes.ts";

export interface Binding {
  key: string;
  label: string;
  aliases?: string[];
  repeat?: boolean;
}

export interface Command extends Binding {
  run: (key?: string) => void;
  available: boolean;
  /** A blocked shortcut explains itself without performing the action. */
  reason?: string;
}

export interface VerdictCommand extends Command {
  verdict: VerdictKey;
}

export interface CommandGroup {
  title: string;
  commands: Command[];
  paste?: (url: string) => void;
}

export function action(binding: Binding, run: (key: string) => void, available = true): Command {
  return { ...binding, run: (key = binding.key) => run(key), available };
}

function modified(letter: string, label: string) {
  return { key: "Mod+" + letter, letter, label, aria: "Meta+" + letter + " Control+" + letter };
}

const skipKey = "S";
const digits = Array.from({ length: 9 }, (_, index) => String(index + 1));
export const keys = {
  views: {
    key: "V",
    label: "Choose a view · " + PAGES.map((page) => page.key + " " + page.label).join(", "),
  },
  settings: SETTINGS,
  save: modified("S", "Save settings"),
  paste: modified("V", "Attach a YouTube link"),
  setup: { key: "Enter", label: "Continue setup or add the first matching style" },
  help: { key: "?", label: "Show or hide keys" },
  back: { key: "Escape", label: "Go back" },
  resume: { key: "C", label: "Resume session" },
  retrySession: { key: "C", label: "Retry session lookup" },
  fresh: { key: "N", label: "Start fresh" },
  retry: { key: "Enter", label: "Retry loading" },
  snoozed: { key: "Enter", label: "Hear snoozed records" },
  pass: { key: skipKey, label: "Skip once" },
  revisit: { key: skipKey, label: "Revisit passed records" },
  undo: { key: "Z", label: "Undo" },
  scope: { key: "/", label: "Filter by label, artist, seller or load" },
  filter: { key: "/", label: "Filter this shelf" },
  seller: { key: "/", label: "Find a seller" },
  note: { key: "E", label: "Edit note" },
  discogs: { key: "O", label: "Open on Discogs" },
  youtube: { key: "Y", label: "Search YouTube" },
  price: { key: "P", label: "Check price, stats and videos" },
  refreshAudio: { key: "P", label: "Refresh audio from Discogs" },
  play: { key: "Space", label: "Play or pause" },
  previous: { key: "ArrowUp", aliases: ["K"], label: "Previous track" },
  next: { key: "ArrowDown", aliases: ["J"], label: "Next track" },
  rewind: { key: "ArrowLeft", label: "Seek back", repeat: true },
  forward: { key: "ArrowRight", label: "Seek forward", repeat: true },
  jump: { key: "0", aliases: digits, label: "Jump to start or 10–90%" },
  shelves: { key: digits[0]!, aliases: digits.slice(1), label: "Choose a shelf" },
  rowUp: { key: "ArrowUp", aliases: ["K"], label: "Previous row", repeat: true },
  rowDown: { key: "ArrowDown", aliases: ["J", skipKey], label: "Next row", repeat: true },
  pageUp: { key: "PageUp", label: "Previous page", repeat: true },
  pageDown: { key: "PageDown", label: "Next page", repeat: true },
  replay: { key: "Enter", label: "Replay selection" },
  replayFrom: { key: "Shift+Enter", label: "Play from here to the end" },
  keepCopy: { key: verdictBinding("accepted").key, label: "Add or keep copy on shortlist" },
  rejectCopy: {
    key: verdictBinding("rejected").key,
    label: "Reject copy or remove from shortlist",
  },
  previousCopy: { key: "PageUp", label: "Previous copy" },
  nextCopy: { key: skipKey, aliases: ["PageDown"], label: "Next copy without deciding" },
} satisfies Record<string, Binding>;

export function playerCommands(player: TriagePlayer, seconds: number): CommandGroup {
  return {
    title: "Player",
    commands: [
      action(keys.play, () => player.toggle()),
      action(keys.previous, () => player.previousTrack()),
      action(keys.next, () => player.nextTrack()),
      action({ ...keys.rewind, label: keys.rewind.label + " " + seconds + " s" }, () =>
        player.seekBy(-seconds),
      ),
      action({ ...keys.forward, label: keys.forward.label + " " + seconds + " s" }, () =>
        player.seekBy(seconds),
      ),
      action(keys.jump, (key) => player.jumpTo(Number(key) / 10)),
    ],
  };
}

export function verdictCommands(
  judge: (status: TriageStatus) => void,
  {
    hasMaybeList,
    blocked,
    available = true,
  }: { hasMaybeList: boolean; blocked?: string; available?: boolean },
): VerdictCommand[] {
  return VERDICT_KEYS.map((verdict) => {
    const command = action(verdict, () => judge(verdict.status), available);
    command.label = verdict.label + " · " + verdict.hint;
    if (blocked) command.reason = blocked;
    else if (verdict.needsMaybeList && !hasMaybeList)
      command.reason =
        "To use " + verdict.key + ", choose your Discogs Maybe list in Settings › Discogs.";
    return { ...command, verdict };
  });
}

const caps: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Escape: "Esc",
  PageUp: "PgUp",
  PageDown: "PgDn",
};

export function keyCap(key: string): string {
  return caps[key] ?? key.replace("Shift+", "⇧");
}

export function helpFor(groups: CommandGroup[]): KeyGroup[] {
  return groups
    .map((group) => ({
      title: group.title,
      keys: group.commands
        .filter((command) => command.available && !command.reason)
        .map(commandHelp)
        .concat(group.paste ? [pasteHelp] : []),
    }))
    .filter((group) => group.keys.length > 0);
}

function commandHelp(command: Command) {
  if (command.key.startsWith("Mod+"))
    return { keys: commandKeys(command.key.slice(4)), label: command.label };
  const labels = [command.key, ...(command.aliases ?? [])];
  const keys = labels.length > 3 ? [labels[0]!, "…", labels.at(-1)!] : labels.map(keyCap);
  return { keys, label: command.label };
}

const pasteHelp = { keys: commandKeys(keys.paste.letter), label: keys.paste.label };

export function eventShortcut(event: KeyboardEvent): string | null {
  if (event.defaultPrevented || event.isComposing || event.altKey) return null;
  if (event.metaKey || event.ctrlKey) return "Mod+" + shortcutKey(event);
  if (isControlKey(event)) return null;
  return shortcutKey(event);
}

export function findCommand(groups: CommandGroup[], key: string): Command | undefined {
  for (const group of groups) {
    const match = group.commands.find(
      (command) => command.available && (command.key === key || command.aliases?.includes(key)),
    );
    if (match) return match;
  }
  return undefined;
}

export function dispatch(
  event: KeyboardEvent,
  groups: CommandGroup[],
  explain: (reason: string) => void,
): string | undefined {
  const key = eventShortcut(event);
  if (!key || isInDialog(event)) return;
  const command = findCommand(groups, key);
  if (!command) return;
  event.preventDefault();
  if (event.repeat && !command.repeat) return;
  if (command.reason) explain(command.reason);
  else command.run(key);
  return key;
}

/** A radio chosen by pointer releases the arrows. Keyboard users can leave its group with Esc. */
export function releasePointerFocus(event: MouseEvent & { currentTarget: HTMLInputElement }): void {
  const radio = event.currentTarget;
  if (!radio.matches(":focus-visible")) radio.blur();
}

export function leaveRadioGroup(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
  if (event.key !== keys.back.key || event.isComposing) return;
  event.preventDefault();
  event.currentTarget.blur();
}
