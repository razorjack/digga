import { describe, expect, it } from "vite-plus/test";
import { type NoteStatus, noteProblem, noteStatusText } from "../src/client/triage/note-status.ts";

const failed: NoteStatus = { kind: "failed", triageKey: "m:7", reason: "disk full" };

describe("the note status", () => {
  it("says how the last write went", () => {
    expect(noteStatusText(null)).toBe("");
    expect(noteStatusText({ kind: "saving" })).toBe("Saving note…");
    expect(noteStatusText({ kind: "saved" })).toBe("Note saved.");
    expect(noteStatusText(failed)).toBe("Note not saved: disk full");
  });

  it("is a problem only for the record whose note failed", () => {
    expect(noteProblem(failed, "m:7")).toBe("Note not saved: disk full");
    expect(noteProblem(failed, "r:8")).toBeNull();
    expect(noteProblem(failed, null)).toBeNull();
    expect(noteProblem({ kind: "saved" }, "m:7")).toBeNull();
    expect(noteProblem(null, "m:7")).toBeNull();
  });
});
