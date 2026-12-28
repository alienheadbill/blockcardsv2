/**
 * St. Ann's supplier ordering (US Foods by default): an inventory list with pars,
 * a count before each delivery (deliveries Mon / Wed / Fri, ordered the day before by
 * default), and the order that comes out of it.
 * Everything stays on the phone; the order is copied or downloaded and placed in the
 * supplier's own site/app by the cook — the app never talks to US Foods.
 */
import { addDays, dayOfWeek, type ISODate } from "./dates";
import { newId, nowISO } from "./ids";

export const STORAGE_AREAS = [
  "Freezer",
  "Cooler",
  "Dry",
  "Paper & chemicals",
  "Other",
] as const;

export interface OrderItem {
  id: string;
  name: string;
  /** Supplier product / item number (US Foods "Product #"). */
  productNumber: string;
  /** e.g. "6/#10 can", "4/5 lb", "1/30 dz". */
  pack: string;
  /** What you count and order in: case, each, bag… */
  unit: string;
  area: string;
  /** How many to have on hand after a delivery. */
  par: number;
  /** Optional bigger par for the last order day before the weekend (Friday). */
  weekendPar: number | null;
  /** Last count (null = not counted yet). */
  onHand: number | null;
  countedAt?: string;
  /** Typed over the suggestion for the current order (null = use the suggestion). */
  orderOverride: number | null;
  createdAt: string;
}

export interface OrderLine {
  itemId: string;
  name: string;
  productNumber: string;
  pack: string;
  unit: string;
  onHand: number;
  par: number;
  qty: number;
}

export interface PlacedOrder {
  id: string;
  /** The delivery it was ordered for. */
  date: ISODate;
  vendor: string;
  lines: OrderLine[];
  note: string;
  placedAt: string;
}

export interface OrderingData {
  vendor: string;
  /** Delivery (truck) days, 0 = Sunday … 6 = Saturday. */
  days: number[];
  /** How many days before a delivery the order has to go in (0 = same day). */
  leadDays: number;
  items: OrderItem[];
  orders: PlacedOrder[];
}

export const DEFAULT_ORDERING: OrderingData = {
  vendor: "US Foods",
  days: [1, 3, 5],
  leadDays: 1,
  items: [],
  orders: [],
};

export function createOrderItem(
  input: Partial<OrderItem> & { name: string },
): OrderItem {
  const name = input.name.trim();
  if (!name) throw new Error("Item name is required");
  const par = Number(input.par ?? 0);
  if (!Number.isFinite(par) || par < 0)
    throw new Error("Par must be 0 or more");
  const weekendPar =
    input.weekendPar == null || (input.weekendPar as unknown) === ""
      ? null
      : Number(input.weekendPar);
  if (weekendPar != null && (!Number.isFinite(weekendPar) || weekendPar < 0))
    throw new Error("Friday par must be 0 or more");
  return {
    id: input.id ?? newId("oi"),
    name,
    productNumber: (input.productNumber ?? "").trim(),
    pack: (input.pack ?? "").trim(),
    unit: (input.unit ?? "case").trim() || "case",
    area: (input.area ?? "Other").trim() || "Other",
    par,
    weekendPar,
    onHand: input.onHand ?? null,
    ...(input.countedAt ? { countedAt: input.countedAt } : {}),
    orderOverride: input.orderOverride ?? null,
    createdAt: input.createdAt ?? nowISO(),
  };
}

/**
 * The next delivery you can still order for, and the day the order is due
 * (e.g. Monday's truck → order by Sunday). Today counts if today is the order day.
 */
export function nextDelivery(
  from: ISODate,
  days: number[],
  leadDays: number,
): { delivery: ISODate; orderBy: ISODate } | null {
  if (!days.length) return null;
  for (let i = 0; i < 14 + leadDays; i++) {
    const d = addDays(from, i);
    if (days.includes(dayOfWeek(d)) && addDays(d, -leadDays) >= from)
      return { delivery: d, orderBy: addDays(d, -leadDays) };
  }
  return null;
}

/** The delivery an order placed on `date` is for, if `date` is an order day. */
export function deliveryOrderedOn(
  date: ISODate,
  days: number[],
  leadDays: number,
): ISODate | null {
  const d = addDays(date, leadDays);
  return days.includes(dayOfWeek(d)) ? d : null;
}

/** Is `date` the last order day before a longer gap (e.g. Friday → Monday)? */
export function beforeLongGap(date: ISODate, days: number[]): boolean {
  if (!days.length) return false;
  const sorted = [...days].sort();
  const gaps = sorted.map(
    (d, i) => (sorted[(i + 1) % sorted.length]! - d + 7) % 7 || 7,
  );
  const longest = Math.max(...gaps);
  const idx = sorted.indexOf(dayOfWeek(date));
  return idx >= 0 && gaps[idx] === longest && Math.min(...gaps) !== longest;
}

export function parFor(item: OrderItem, date: ISODate, days: number[]): number {
  return item.weekendPar != null && beforeLongGap(date, days)
    ? item.weekendPar
    : item.par;
}

/** Suggested order: enough to get back up to par, rounded up to whole units. */
export function suggestedQty(
  item: OrderItem,
  date: ISODate,
  days: number[],
): number {
  if (item.onHand == null) return 0;
  return Math.max(0, Math.ceil(parFor(item, date, days) - item.onHand - 1e-9));
}

export function orderQty(
  item: OrderItem,
  date: ISODate,
  days: number[],
): number {
  return item.orderOverride ?? suggestedQty(item, date, days);
}

export function orderLines(data: OrderingData, date: ISODate): OrderLine[] {
  return data.items
    .map((i) => ({
      itemId: i.id,
      name: i.name,
      productNumber: i.productNumber,
      pack: i.pack,
      unit: i.unit,
      onHand: i.onHand ?? 0,
      par: parFor(i, date, data.days),
      qty: orderQty(i, date, data.days),
    }))
    .filter((l) => l.qty > 0);
}

/** Plain text for typing into the supplier's site, or texting to whoever places the order. */
export function orderText(
  vendor: string,
  date: ISODate,
  lines: OrderLine[],
  dateLabel: string,
): string {
  const head = `${vendor} order — for ${dateLabel} delivery`;
  const body = lines.map(
    (l) =>
      `${l.qty} ${l.unit}${l.qty === 1 ? "" : l.unit.endsWith("s") ? "" : "s"}  ${l.name}${l.pack ? ` (${l.pack})` : ""}${l.productNumber ? `  #${l.productNumber}` : ""}`,
  );
  return [
    head,
    "",
    ...body,
    "",
    `${lines.length} item${lines.length === 1 ? "" : "s"}`,
  ].join("\n");
}

/**
 * Read a supplier order guide / item list exported as CSV (or pasted from a spreadsheet).
 * Columns are found by their headings: product number, description/name, pack/size, unit,
 * storage/area, par. Rows without a name are skipped.
 */
export function parseItemList(text: string): {
  items: Partial<OrderItem>[];
  skipped: number;
} {
  const rows = splitRows(text.replace(/^\uFEFF/, ""));
  if (!rows.length) return { items: [], skipped: 0 };
  const header = rows[0]!.map((h) => h.toLowerCase().replace(/[^a-z#]/g, ""));
  const find = (...pats: RegExp[]) =>
    header.findIndex((h) => pats.some((p) => p.test(h)));
  let col = {
    num: find(
      /^(product|item|prod)(number|no|#|num)?#?$/,
      /productnumber|itemnumber|sku|^#$|productid|itemno|prodno/,
    ),
    name: find(/description|productname|itemname|^name$|^item$|^product$/),
    pack: find(/pack|size/),
    unit: find(/^unit$|uom|unitofmeasure|^each/),
    area: find(/storage|area|location|section/),
    par: find(/^par/),
  };
  let start = 1;
  if (col.name < 0) {
    // no headings: "name, product #, pack, par" in that order (or just names)
    col = { name: 0, num: 1, pack: 2, par: 3, unit: -1, area: -1 };
    start = 0;
  }
  const items: Partial<OrderItem>[] = [];
  let skipped = 0;
  for (const r of rows.slice(start)) {
    const get = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
    const name = get(col.name);
    if (!name) {
      skipped++;
      continue;
    }
    const par = Number(get(col.par).replace(/[^\d.]/g, ""));
    items.push({
      name,
      productNumber: get(col.num).replace(/^#/, ""),
      pack: get(col.pack),
      ...(get(col.unit) ? { unit: get(col.unit).toLowerCase() } : {}),
      ...(get(col.area) ? { area: get(col.area) } : {}),
      ...(get(col.par) && Number.isFinite(par) ? { par } : {}),
    });
  }
  return { items, skipped };
}

function splitRows(text: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const sep = lines[0]?.includes("\t") ? "\t" : ",";
  return lines.map((line) => {
    if (sep === "\t") return line.split("\t");
    const out: string[] = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i]!;
      if (q) {
        if (c === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") {
        out.push(cur);
        cur = "";
      } else cur += c;
    }
    out.push(cur);
    return out;
  });
}
