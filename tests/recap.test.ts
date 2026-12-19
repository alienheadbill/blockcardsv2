import { describe, expect, it } from "vitest";
import * as C from "@/lib/counting";
import { monthBounds, monthRecap, shiftMonth } from "@/lib/recap";
import { initialState } from "@/lib/state/model";
import * as ops from "@/lib/state/ops";
import type { AppState } from "@/lib/state/model";

/** Count a dinner: n slips for each box (by position), plus optional textures/add-ons. */
function count(st: AppState, date: string, slips: number[], fn?: (s: C.CountSession) => C.CountSession, entrees?: string[]): AppState {
  st = ops.startSession(st, date, "dinner", entrees);
  return ops.updateSession(st, date, "dinner", (x) => {
    const boxes = x.options.filter((o) => o.role === "main" || o.role === "alt");
    slips.forEach((n, i) => {
      for (let k = 0; k < n; k++) x = C.tapSlip(x, boxes[i]!.key);
    });
    return fn ? fn(x) : x;
  });
}

describe("monthly recap", () => {
  it("month helpers", () => {
    expect(monthBounds("2026-12")).toEqual({ first: "2026-12-01", last: "2026-12-31" });
    expect(monthBounds("2028-02")).toEqual({ first: "2028-02-01", last: "2028-02-29" });
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });

  it("splits the month into weeks labelled with the rotation week and adds everything up", () => {
    let st = initialState();
    // Mon 11/16 (rotation week 2) and Mon 11/23 (week 3), plus a day in October that must be left out
    st = count(st, "2026-11-16", [4, 6], (x) => {
      const alt = x.options.find((o) => o.role === "alt")!.key;
      x = C.tapTexturedSlip(x, "f4", alt);
      return x;
    }, ["Grilled Chicken", "Pot Pie"]);
    st = count(st, "2026-11-23", [5, 3], undefined, ["grilled chicken", "Fish Sticks"]);
    st = count(st, "2026-10-30", [9, 9], undefined, ["Old", "Stuff"]);
    st = ops.addRequest(st, { date: "2026-11-16", meal: "dinner", identifier: "Demo 101", item: "Grilled cheese" });
    st = ops.addRequest(st, { date: "2026-11-23", meal: "dinner", identifier: "Demo 101", item: "grilled cheese " });
    st = ops.addRequest(st, { date: "2026-11-23", meal: "dinner", identifier: "Demo 102", item: "Grilled cheese", quantity: 2 });
    st = ops.addRequest(st, { date: "2026-11-23", meal: "dinner", identifier: "Demo 103", item: "Ham sandwich" });

    const r = monthRecap(st, "2026-11");
    // Nov 2026 starts on a Sunday → 5 weeks (the last is Nov 29–30)
    expect(r.weeks.map((w) => [w.start, w.end, w.rotationWeek])).toEqual([
      ["2026-11-01", "2026-11-07", 4],
      ["2026-11-08", "2026-11-14", 1],
      ["2026-11-15", "2026-11-21", 2],
      ["2026-11-22", "2026-11-28", 3],
      ["2026-11-29", "2026-11-30", 4],
    ]);
    const wk2 = r.weeks[2]!;
    expect(wk2).toMatchObject({ services: 1, meals: 11, requestCount: 1 });
    expect(wk2.dishes).toEqual([
      { name: "Pot Pie", total: 7, textures: { f4: 1 }, days: 1 },
      { name: "Grilled Chicken", total: 4, textures: {}, days: 1 },
    ]);
    // ...and split into days, each meal on its own
    expect(wk2.days.map((d) => d.date)).toEqual(["2026-11-15", "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21"]);
    const mon = wk2.days[1]!;
    expect(mon.meals.map((m) => m.meal)).toEqual(["dinner"]);
    expect(mon.meals[0]).toMatchObject({ meals: 11, requestCount: 1 });
    expect(mon.meals[0]!.dishes.map((d) => [d.name, d.total])).toEqual([["Pot Pie", 7], ["Grilled Chicken", 4]]);
    expect(wk2.days[2]!.meals).toEqual([]); // nothing on Tuesday
    expect(r.weeks[4]!.days.map((d) => d.date)).toEqual(["2026-11-29", "2026-11-30"]); // clipped to the month
    // whole month: the same dish written two ways is one line; October is left out
    expect(r.total).toMatchObject({ services: 2, meals: 19, requestCount: 4 });
    expect(r.total.dishes.map((d) => [d.name, d.total, d.days])).toEqual([
      ["Grilled Chicken", 9, 2],
      ["Pot Pie", 7, 1],
      ["Fish Sticks", 3, 1],
    ]);
    expect(r.total.requests).toEqual([
      { item: "Grilled cheese", qty: 4, times: 3, who: [{ identifier: "Demo 101", qty: 2 }, { identifier: "Demo 102", qty: 2 }] },
      { item: "Ham sandwich", qty: 1, times: 1, who: [{ identifier: "Demo 103", qty: 1 }] },
    ]);
  });

  it("add-ons (no bun / no biscuit) are listed; cancelled requests and other meals can be left out", () => {
    let st = count(initialState(), "2026-12-07", [2, 1], (x) => {
      x = C.addExtra(x, "No biscuit – Pot Pie");
      const key = x.extras.find((e) => e.label === "No biscuit – Pot Pie")!.key;
      return C.tapItem(x, key);
    }, ["Chicken", "Pot Pie"]);
    st = ops.addRequest(st, { date: "2026-12-07", meal: "lunch", identifier: "Demo 1", item: "Soup" });
    st = ops.addRequest(st, { date: "2026-12-07", meal: "dinner", identifier: "Demo 2", item: "Toast" });
    const id = st.workspaces.stann.requests.at(-1)!.id;
    st = ops.updateRequest(st, id, (r) => ({ ...r, status: "cancelled" }), "test");
    const all = monthRecap(st, "2026-12");
    expect(all.total.addOns).toEqual([{ label: "No biscuit – Pot Pie", total: 1 }]);
    expect(all.total.requestCount).toBe(1); // Toast was cancelled
    expect(monthRecap(st, "2026-12", ["dinner"]).total.requestCount).toBe(0); // the soup was lunch
  });
});
