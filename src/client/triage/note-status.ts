/** How the last note write in Triage went. */
export type NoteStatus =
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "failed"; triageKey: string; reason: string };

/** What the page says about the last note write; nothing before the first. */
export function noteStatusText(status: NoteStatus | null): string {
  if (status === null) return "";
  if (status.kind === "saving") return "Saving note…";
  if (status.kind === "saved") return "Note saved.";
  return `Note not saved: ${status.reason}`;
}

/** The failed write's message while its record is the one on screen. */
export function noteProblem(status: NoteStatus | null, triageKey: string | null): string | null {
  if (status?.kind !== "failed" || status.triageKey !== triageKey) return null;
  return noteStatusText(status);
}
