import { describe, expect, it } from "vitest";
import * as P from "@/lib/prep";
import { initialState } from "@/lib/state/model";
import * as ops from "@/lib/state/ops";

const MON = "2026-11-16";
const TUE = "2026-11-17";
const target: P.PrepTarget = { itemId: "pizza", label: "Pizza", date: TUE, meal: "dinner", stage: "make", kind: "main" };

describe("fixing a prep task added to the wrong day", () => {
  it("moves tomorrow's task to today; doing it today counts as made ahead", () => {
    let s = ops.addPrepTask(initialState(), "stann", { date: TUE, meal: "dinner", title: "Prep Pizza", target });
    const id = s.workspaces.stann.prep.at(-1)!.id;
    s = ops.movePrepTask(s, "stann", id, MON);
    const t = s.workspaces.stann.prep.find((x) => x.id === id)!;
    expect(t).toMatchObject({ date: MON, title: "Prep Pizza", target });
    s = ops.togglePrep(s, "stann", id);
    expect(P.madeAhead(s.workspaces.stann.prep, "pizza", TUE)?.id).toBe(id);
  });

  it("a later day's menu suggestion can go straight on today's list", () => {
    const sugg: P.PrepSuggestion = { key: `${TUE}|dinner|pizza`, date: TUE, meal: "dinner", title: "Prep Pizza", holdingReminder: "", reason: "Main entrée", target };
    const s = ops.acceptSuggestionOn(initialState(), "stann", sugg, MON);
    const t = s.workspaces.stann.prep.at(-1)!;
    expect(t).toMatchObject({ date: MON, suggestionKey: sugg.key, target });
    // the suggestion is used up, so it isn't offered again under Tuesday
    expect(P.pendingSuggestions([sugg], s.workspaces.stann.prep, [])).toEqual([]);
  });

  it("delete, then Undo puts it back in the same place", () => {
    let s = initialState();
    for (const title of ["A", "B", "C"]) s = ops.addPrepTask(s, "stann", { date: MON, title });
    const before = s.workspaces.stann.prep;
    const b = before.find((t) => t.title === "B")!;
    const i = before.indexOf(b);
    s = ops.deletePrepTask(s, "stann", b.id);
    expect(s.workspaces.stann.prep.map((t) => t.title)).not.toContain("B");
    s = ops.restorePrepTask(s, "stann", b, i);
    expect(s.workspaces.stann.prep).toEqual(before);
    // undo twice doesn't duplicate it
    expect(ops.restorePrepTask(s, "stann", b, i).workspaces.stann.prep).toHaveLength(before.length);
  });
});
