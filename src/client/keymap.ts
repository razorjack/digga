import type { TrackMark, VerdictStatus } from "../shared/types.ts";
import { youtubeIdFromUrl } from "../shared/youtube.ts";

/**
 * The modifier that paste and save are held with, as the keyboard labels it: ⌘ on Apple systems,
 * Ctrl elsewhere. The handlers accept either; only the caps differ.
 */
export const COMMAND_MODIFIER = commandModifier(globalThis.navigator?.platform ?? "");

/** Verdicts the triage keys write. */
export type TriageStatus = Extract<
  VerdictStatus,
  "rejected" | "accepted" | "maybe" | "candidate" | "snoozed" | "no_audio"
>;

export type StampTone = "plain" | "accent" | "muted";
/** How a stamp's box is drawn: an outline, a dashed outline, or filled with its tone. */
export type StampFinish = "outline" | "dashed" | "filled";

/** A verdict key; its stamp's words and tone are STATUS_COPY's and STATUS_TONE's. */
export interface VerdictKey {
  status: TriageStatus;
  key: string;
  label: string;
  hint: string;
  /** "judge" verdicts get the large buttons; "defer" ones sit in the smaller group. */
  group: "judge" | "defer";
  /** Only offered once a Discogs Maybe list is chosen in Settings. */
  needsMaybeList?: boolean;
}

export const VERDICT_KEYS: VerdictKey[] = [
  {
    status: "accepted",
    key: "A",
    label: "Add to wants",
    hint: "add to your wantlist",
    group: "judge",
  },
  {
    status: "rejected",
    key: "R",
    label: "Reject",
    hint: "remove this record from the queue",
    group: "judge",
  },
  {
    status: "maybe",
    key: "M",
    label: "Maybe",
    hint: "save in Twelves for later review",
    group: "defer",
    needsMaybeList: true,
  },
  {
    status: "candidate",
    key: "G",
    label: "Grail",
    hint: "mark a record you’ve been hunting for",
    group: "judge",
  },
  {
    status: "snoozed",
    key: "L",
    label: "Listen later",
    hint: "set aside in Twelves for later",
    group: "defer",
  },
  {
    status: "no_audio",
    key: "U",
    label: "Unplayable",
    hint: "move to No audio in Twelves",
    group: "defer",
  },
];

export function wantlistRetry(status: TriageStatus | undefined): string {
  if (status !== "candidate" && status !== "accepted")
    return "Check the current verdict in Twelves.";
  const { key } = verdictBinding(status);
  return `In Twelves, select the record and press ${key} to retry.`;
}

/** A verdict the triage keys write, which Twelves can change; the rest is the account's. */
export function isTriageStatus(status: VerdictStatus): status is TriageStatus {
  return VERDICT_KEYS.some((verdict) => verdict.status === status);
}

/** What a record's stamp says: its verdict, or what the Discogs account holds of it. */
export type RecordStamp = VerdictStatus | "wantlist" | "collection";

/** How each stamp reads on screen. */
export const STATUS_COPY: Record<RecordStamp, string> = {
  rejected: "reject",
  accepted: "want",
  maybe: "maybe",
  candidate: "grail",
  no_audio: "no audio",
  snoozed: "snooze",
  wantlist: "wantlist",
  collection: "owned",
  seen: "seen",
};

export function verdictBinding(status: TriageStatus): VerdictKey {
  return VERDICT_KEYS.find((verdict) => verdict.status === status)!;
}

function trackBinding(mark: TrackMark, status: TriageStatus, label: string) {
  const { key } = verdictBinding(status);
  return { mark, key, label, shortcut: "Shift+" + key };
}

export const TRACK_MARK_KEYS = [
  trackBinding("keep", "accepted", "Keep"),
  trackBinding("meh", "rejected", "Meh"),
  trackBinding("candidate", "candidate", "Grail"),
];

export const STATUS_TONE: Record<RecordStamp, StampTone> = {
  rejected: "plain",
  accepted: "accent",
  maybe: "plain",
  candidate: "accent",
  no_audio: "muted",
  snoozed: "muted",
  wantlist: "plain",
  collection: "plain",
  seen: "muted",
};

export interface KeyHelp {
  keys: string[];
  label: string;
}

export interface KeyGroup {
  title: string;
  keys: KeyHelp[];
}

/** Inputs that take no typed text, so a focused one (after a click) keeps the shortcuts working. */
const NON_TEXT_INPUTS = new Set(["checkbox", "radio", "range", "button", "submit", "reset"]);

/** True when the key press or paste belongs to a form field rather than to the shortcuts. */
export function isTyping(event: Event): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(target.type);
  return target.isContentEditable || ["TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Keys a focused native control needs for activation or changing its value. */
export function isControlKey(event: KeyboardEvent): boolean {
  if (isTyping(event)) return true;
  if (!(event.target instanceof Element)) return false;
  const control = event.target.closest("input, button, a[href], summary");
  if (!control) return false;
  if (control instanceof HTMLInputElement) {
    if (control.type === "range") {
      // A pointer seek keeps fine horizontal adjustments. Tab focus keeps all native arrows.
      if (control.hasAttribute("data-pointer-seek") && ["ArrowUp", "ArrowDown"].includes(event.key))
        return false;
      return (
        event.key.startsWith("Arrow") || ["Home", "End", "PageUp", "PageDown"].includes(event.key)
      );
    }
    if (control.type === "checkbox") return event.key === " ";
    if (control.type === "radio" && event.key.startsWith("Arrow")) return true;
    return event.key === " " || event.key === "Enter";
  }
  if (control.tagName === "A") return event.key === "Enter";
  return event.key === " " || event.key === "Enter";
}

/** A key pressed in an open dialog, which handles its own keys. */
export function isInDialog(event: Event): boolean {
  return event.target instanceof Element && event.target.closest("dialog[open]") !== null;
}

/** What a page says when the link pasted on it is not one it can attach. */
export const NOT_A_VIDEO_LINK = "That is not a YouTube link.";

/**
 * A link pasted outside a form field, which Digga attaches to a release when it is a YouTube
 * video link; null for anything else, such as text that is no link.
 */
export function pastedLink(event: ClipboardEvent): { url: string; isVideo: boolean } | null {
  if (isTyping(event) || isInDialog(event) || event.defaultPrevented) return null;
  const url = event.clipboardData?.getData("text").trim() ?? "";
  if (!/^https?:\/\/\S+$/i.test(url)) return null;
  return { url, isVideo: youtubeIdFromUrl(url) !== null };
}

/** Some keyboard layouts require Shift to type digits and punctuation. */
export function shortcutKey(event: Pick<KeyboardEvent, "key" | "shiftKey">): string {
  if (event.key === " ") return "Space";
  const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  const letter = key.length === 1 && key !== key.toLowerCase();
  if (event.shiftKey && (letter || key === "Enter")) return "Shift+" + key;
  return key;
}

/** `navigator.platform` names Apple systems Mac…, iPhone or iPad. */
export function commandModifier(platform: string): "⌘" | "Ctrl" {
  return /^(Mac|iPhone|iPad)/.test(platform) ? "⌘" : "Ctrl";
}

/** A Cmd or Ctrl shortcut's caps: one ⌘V cap on Apple keyboards, Ctrl and V elsewhere. */
export function commandKeys(key: string, modifier = COMMAND_MODIFIER): string[] {
  return modifier === "⌘" ? [`⌘${key}`] : ["Ctrl", key];
}

/** The same shortcut as text: ⌘S, or Ctrl+S. */
export function commandShortcut(key: string, modifier = COMMAND_MODIFIER): string {
  return commandKeys(key, modifier).join("+");
}

/** Cmd+A on a Mac, Ctrl+A elsewhere. */
export function isSelectAll(
  event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey">,
): boolean {
  return (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "a";
}
