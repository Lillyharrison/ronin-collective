import { describe, expect, it } from "vitest";
import type { MaintenanceIssue } from "@/hooks/useMaintenanceIssues";
import { includedRepairs, progressReportText, repairChangeKind, reportBaselineLine } from "./repairsReport";
const baseline = "2026-11-26T00:00:00Z";
const issue = { id: "one", title: "Tap", created_at: "2026-11-20T00:00:00Z", updated_at: "2026-11-28T00:00:00Z", progress_note: "Parts arrived", progress_note_at: "2026-11-27T12:00:00Z", progress_note_by_name: "Drew Smith" } as MaintenanceIssue;
describe("family report changes", () => {
  it("uses creation for NEW even when progress is also newer", () => expect(repairChangeKind({ ...issue, created_at: "2026-11-27T00:00:00Z" }, baseline)).toBe("new"));
  it("uses progress timestamp for UPDATED", () => expect(repairChangeKind(issue, baseline)).toBe("updated"));
  it("does not highlight unrelated updated_at edits", () => expect(repairChangeKind({ ...issue, progress_note_at: null }, baseline)).toBeNull());
  it("does not highlight progress at or before the baseline", () => expect(repairChangeKind({ ...issue, progress_note_at: baseline }, baseline)).toBeNull());
  it("does not highlight without a baseline", () => expect(repairChangeKind(issue, null)).toBeNull());
  it("counts only included changes", () => {
    const selected = includedRepairs([issue, { ...issue, id: "two" }], new Set(["one"]));
    expect(selected.map(i => i.id)).toEqual(["one"]);
    expect(reportBaselineLine(selected, baseline)).toContain("Highlighting 1 change since");
    expect(includedRepairs([issue], new Set())).toEqual([]);
  });
  it("reports zero changes and missing baseline explicitly", () => {
    expect(reportBaselineLine([{ ...issue, progress_note_at: null }], baseline)).toContain("No changes since last family report");
    expect(reportBaselineLine([issue])).toBe("No baseline set, nothing highlighted");
  });
  it("keeps the note and uses the updater first name", () => {
    expect(progressReportText(issue)).toBe("Update 27 Nov, Drew: Parts arrived");
    expect(progressReportText(issue, "es")).toBe("Actualización 27 nov, Drew: Parts arrived");
  });
});
