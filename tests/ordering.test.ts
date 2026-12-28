import { describe, expect, it } from "vitest";
import * as O from "@/lib/ordering";
import { restore, exportWorkspace } from "@/lib/state/backup";
import { initialState, migrate } from "@/lib/state/model";
import * as ops from "@/lib/state/ops";

const MWF = [1, 3, 5];
// Mon 12/28/2026, Wed 12/30, Fri 1/1/2027, Sat 1/2
// deliveries Mon / Wed / Fri, ordered the day before. Mon 12/28/2026, Tue 12/29, Wed 12/30, Thu 12/31, Fri 1/1/2027
describe("delivery days", () => {
  it("finds the next delivery you can still order for and when the order is due", () => {
    expect(O.nextDelivery("2026-12-28", MWF, 1)).toEqual({ delivery: "2026-12-30", orderBy: "2026-12-29" }); // Mon: too late for today's truck
    expect(O.nextDelivery("2026-12-29", MWF, 1)).toEqual({ delivery: "2026-12-30", orderBy: "2026-12-29" }); // Tue: order today
    expect(O.nextDelivery("2027-01-02", MWF, 1)).toEqual({ delivery: "2027-01-04", orderBy: "2027-01-03" }); // Sat → order Sun for Mon
    expect(O.nextDelivery("2026-12-28", MWF, 0)).toEqual({ delivery: "2026-12-28", orderBy: "2026-12-28" }); // same-day ordering
    expect(O.nextDelivery("2026-12-28", MWF, 2)).toEqual({ delivery: "2026-12-30", orderBy: "2026-12-28" }); // 2 days ahead: Mon for Wed
    expect(O.deliveryOrderedOn("2026-12-31", MWF, 1)).toBe("2027-01-01"); // Thursday's order is for Friday
    expect(O.deliveryOrderedOn("2026-12-28", MWF, 1)).toBeNull(); // nothing to order on Monday
    expect(O.beforeLongGap("2027-01-01", MWF)).toBe(true); // Friday's delivery covers the weekend
    expect(O.beforeLongGap("2026-12-30", MWF)).toBe(false);
    expect(O.beforeLongGap("2026-12-29", [0, 1, 2, 3, 4, 5, 6])).toBe(false);
  });
});

describe("how much to order", () => {
  const item = O.createOrderItem({ name: "Ground beef", productNumber: "1234567", pack: "4/5 lb", par: 4, weekendPar: 6, unit: "case", area: "Freezer" });
  it("orders back up to par, rounding up, with the bigger par on Friday", () => {
    expect(O.suggestedQty({ ...item, onHand: null }, "2026-12-28", MWF)).toBe(0); // not counted yet
    expect(O.suggestedQty({ ...item, onHand: 1.5 }, "2026-12-28", MWF)).toBe(3); // 4 − 1.5 → 2.5 → 3
    expect(O.suggestedQty({ ...item, onHand: 5 }, "2026-12-28", MWF)).toBe(0);
    expect(O.suggestedQty({ ...item, onHand: 1.5 }, "2027-01-01", MWF)).toBe(5); // Friday: 6 − 1.5
    expect(O.orderQty({ ...item, onHand: 1.5, orderOverride: 1 }, "2026-12-28", MWF)).toBe(1);
  });

  it("count → order → place it; typed-over amounts reset, history kept", () => {
    let s = ops.saveOrderItem(initialState(), { ...item });
    s = ops.saveOrderItem(s, { name: "Milk 1%", pack: "4/1 gal", par: 3, unit: "case", area: "Cooler" });
    const [beef, milk] = s.workspaces.stann.ordering.items;
    s = ops.setOnHand(s, beef!.id, 1);
    s = ops.setOnHand(s, milk!.id, 3);
    let lines = O.orderLines(s.workspaces.stann.ordering, "2026-12-28");
    expect(lines.map((l) => [l.name, l.qty])).toEqual([["Ground beef", 3]]);
    s = ops.setOrderOverride(s, milk!.id, 1); // one extra milk this time
    lines = O.orderLines(s.workspaces.stann.ordering, "2026-12-28");
    expect(lines.map((l) => [l.name, l.qty])).toEqual([["Ground beef", 3], ["Milk 1%", 1]]);
    expect(O.orderText("US Foods", "2026-12-28", lines, "Mon, Dec 28")).toBe("US Foods order — for Mon, Dec 28 delivery\n\n3 cases  Ground beef (4/5 lb)  #1234567\n1 case  Milk 1% (4/1 gal)\n\n2 items");
    s = ops.placeOrder(s, "2026-12-28");
    const o = s.workspaces.stann.ordering;
    expect(o.orders).toHaveLength(1);
    expect(o.orders[0]!.lines.map((l) => l.qty)).toEqual([3, 1]);
    expect(o.items.every((i) => i.orderOverride === null)).toBe(true);
    // counting again changes the suggestion and clears a typed-over amount
    s = ops.setOrderOverride(s, beef!.id, 9);
    s = ops.setOnHand(s, beef!.id, 4);
    expect(s.workspaces.stann.ordering.items[0]!.orderOverride).toBeNull();
    expect(() => ops.setOnHand(s, beef!.id, -1)).toThrow();
    expect(() => ops.placeOrder(ops.setOnHand(s, milk!.id, 9), "2026-12-30")).toThrow(/Nothing to order/);
  });
});

describe("importing an order guide", () => {
  it("reads a spreadsheet export by its headings", () => {
    const csv = `Product Number,Product Description,Brand,Pack Size,Storage
"1234567","BEEF, GROUND 80/20","Some Brand","4/5 LB",Freezer
7654321,MILK 1% GALLON,Dairy Co,4/1 GA,Cooler
,,,,`;
    const { items, skipped } = O.parseItemList(csv);
    expect(items).toEqual([
      { name: "BEEF, GROUND 80/20", productNumber: "1234567", pack: "4/5 LB", area: "Freezer" },
      { name: "MILK 1% GALLON", productNumber: "7654321", pack: "4/1 GA", area: "Cooler" },
    ]);
    expect(skipped).toBe(1);
    // tab-separated (pasted from a spreadsheet) and no headings
    expect(O.parseItemList("Rice\t111\t25 lb\t2").items).toEqual([{ name: "Rice", productNumber: "111", pack: "25 lb", par: 2 }]);
    expect(O.parseItemList("Bread\nButter").items.map((i) => i.name)).toEqual(["Bread", "Butter"]);
  });

  it("doesn't add the same item twice", () => {
    let s = ops.saveOrderItem(initialState(), { name: "Milk 1%", productNumber: "7654321" });
    const r = ops.importOrderItems(s, [{ name: "MILK 1% GALLON", productNumber: "7654321" }, { name: "milk 1%" }, { name: "Eggs" }, { name: "Eggs" }]);
    expect(r).toMatchObject({ added: 1, skipped: 3 });
    s = r.state;
    expect(s.workspaces.stann.ordering.items.map((i) => i.name)).toEqual(["Milk 1%", "Eggs"]);
  });
});

describe("saved data", () => {
  it("data saved before the delivery-day change gets 'order the day before'", () => {
    const st = initialState() as unknown as { schemaVersion: number; workspaces: { stann: { ordering: Record<string, unknown> } } };
    delete st.workspaces.stann.ordering.leadDays;
    st.schemaVersion = 7;
    expect(migrate(st).workspaces.stann.ordering.leadDays).toBe(1);
  });
  it("older saved data gets an empty order list with Mon/Wed/Fri", () => {
    const old = initialState() as unknown as { schemaVersion: number; workspaces: { stann: Record<string, unknown> } };
    delete old.workspaces.stann.ordering;
    old.schemaVersion = 6;
    expect(migrate(old).workspaces.stann.ordering).toEqual({ vendor: "US Foods", days: [1, 3, 5], leadDays: 1, items: [], orders: [] });
  });
  it("backups keep the order list", () => {
    const s = ops.saveOrderItem(initialState(), { name: "Eggs", par: 2 });
    const back = restore(initialState(), JSON.stringify(exportWorkspace(s, "stann")), "stann");
    expect(back.ok && back.state.workspaces.stann.ordering.items.map((i) => i.name)).toEqual(["Eggs"]);
  });
});
