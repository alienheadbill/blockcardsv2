/**
 * Monthly recap for St. Ann's: what was ordered (from the counts) and what was requested,
 * week by week (each week labelled with its menu rotation week) and for the whole month.
 * Reads saved counts and requests only — nothing is sent anywhere.
 */
import * as C from "./counting";
import { addDays, dayOfWeek, type ISODate } from "./dates";
import { rotationPosition } from "./menu/rotation";
import { MEAL_SERVICES, type MealService } from "./menu/types";
import type { AppState } from "./state/model";
import { seasonFor } from "./state/ops";

export interface DishLine {
  name: string;
  total: number;
  /** IDDSI level id → how many of this dish were that texture. */
  textures: Record<string, number>;
  /** How many days it was served on. */
  days: number;
}
export interface RequestLine {
  item: string;
  qty: number;
  /** Number of separate requests. */
  times: number;
  who: { identifier: string; qty: number }[];
}
export interface AddOnLine {
  label: string;
  total: number;
}
export interface RecapBlock {
  services: number;
  meals: number;
  dishes: DishLine[];
  addOns: AddOnLine[];
  requests: RequestLine[];
  requestCount: number;
}
export interface RecapWeek extends RecapBlock {
  start: ISODate;
  end: ISODate;
  /** Menu rotation week (1–4) for this calendar week, or null if the rotation isn't set. */
  rotationWeek: number | null;
  /** Every day of the week (inside the month), each meal that was counted or had requests. */
  days: RecapDay[];
}
export interface RecapDay {
  date: ISODate;
  meals: ({ meal: MealService } & RecapBlock)[];
}
export interface MonthRecap {
  month: string; // "2026-12"
  first: ISODate;
  last: ISODate;
  weeks: RecapWeek[];
  total: RecapBlock;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export function monthBounds(month: string): { first: ISODate; last: ISODate } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = `${y}-${String(m).padStart(2, "0")}-01`;
  const next =
    m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { first, last: addDays(next, -1) };
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const idx = y * 12 + (m - 1) + by;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

function block(
  state: AppState,
  from: ISODate,
  to: ISODate,
  meals: readonly MealService[] | null,
): RecapBlock {
  const d = state.workspaces.stann;
  const dishes = new Map<
    string,
    DishLine & { labels: Map<string, number>; dates: Set<string> }
  >();
  const addOns = new Map<string, AddOnLine>();
  let services = 0;
  let mealsTotal = 0;
  for (const s of Object.values(d.counts)) {
    if (s.date < from || s.date > to || (meals && !meals.includes(s.meal)))
      continue;
    const sum = C.summarize(s);
    if (sum.totalMeals <= 0 && sum.slipsProcessed <= 0) continue;
    services++;
    mealsTotal += sum.totalMeals;
    const tex = C.textureCounts(s, sum.items);
    for (const o of s.options) {
      if (o.role === "unresolved") continue;
      const n = sum.byChoice[o.key] ?? 0;
      if (n <= 0) continue;
      const k = norm(o.label);
      const line = dishes.get(k) ?? {
        name: o.label.trim(),
        total: 0,
        textures: {} as Record<string, number>,
        days: 0,
        labels: new Map<string, number>(),
        dates: new Set<string>(),
      };
      line.total += n;
      line.dates.add(s.date);
      line.days = line.dates.size;
      line.labels.set(
        o.label.trim(),
        (line.labels.get(o.label.trim()) ?? 0) + 1,
      );
      for (const t of tex[o.key] ?? [])
        line.textures[t.levelId] = (line.textures[t.levelId] ?? 0) + t.count;
      dishes.set(k, line);
    }
    for (const x of s.extras) {
      if (x.kind === "texture") continue;
      const n = sum.items[x.key] ?? 0;
      if (n <= 0) continue;
      const k = norm(x.label);
      const a = addOns.get(k) ?? { label: x.label.trim(), total: 0 };
      a.total += n;
      addOns.set(k, a);
    }
  }
  const reqs = new Map<string, RequestLine>();
  let requestCount = 0;
  for (const r of d.requests) {
    if (
      r.date < from ||
      r.date > to ||
      r.status === "cancelled" ||
      (meals && !meals.includes(r.meal))
    )
      continue;
    requestCount++;
    const k = norm(r.item);
    const line = reqs.get(k) ?? {
      item: r.item.trim(),
      qty: 0,
      times: 0,
      who: [],
    };
    line.qty += r.quantity;
    line.times++;
    const w = line.who.find((x) => norm(x.identifier) === norm(r.identifier));
    if (w) w.qty += r.quantity;
    else line.who.push({ identifier: r.identifier.trim(), qty: r.quantity });
    reqs.set(k, line);
  }
  const byTotal = <T extends { total?: number; qty?: number }>(a: T, b: T) =>
    (b.total ?? b.qty ?? 0) - (a.total ?? a.qty ?? 0);
  return {
    services,
    meals: mealsTotal,
    // the name used on the most days wins; on a tie, the one written with capitals
    dishes: [...dishes.values()]
      .map(({ labels, dates: _d, ...l }) => ({
        ...l,
        name: [...labels.entries()].sort(
          (a, b) =>
            b[1] - a[1] ||
            Number(/^[A-Z]/.test(b[0])) - Number(/^[A-Z]/.test(a[0])),
        )[0]![0],
      }))
      .sort((a, b) => byTotal(a, b) || a.name.localeCompare(b.name)),
    addOns: [...addOns.values()].sort(
      (a, b) => byTotal(a, b) || a.label.localeCompare(b.label),
    ),
    requests: [...reqs.values()]
      .map((l) => ({
        ...l,
        who: l.who.sort(
          (a, b) =>
            b.qty - a.qty ||
            a.identifier.localeCompare(b.identifier, undefined, {
              numeric: true,
            }),
        ),
      }))
      .sort((a, b) => byTotal(a, b) || a.item.localeCompare(b.item)),
    requestCount,
  };
}

/** Recap for a calendar month, split into Sunday–Saturday weeks (clipped to the month). */
export function monthRecap(
  state: AppState,
  month: string,
  meals: readonly MealService[] | null = null,
): MonthRecap {
  const { first, last } = monthBounds(month);
  const d = state.workspaces.stann;
  const cycle = seasonFor(state).cycleWeeks;
  const weeks: RecapWeek[] = [];
  let sunday = addDays(first, -dayOfWeek(first));
  while (sunday <= last) {
    const start = sunday < first ? first : sunday;
    const sat = addDays(sunday, 6);
    const end = sat > last ? last : sat;
    const pos = d.rotation.week1Start
      ? rotationPosition(sunday, d.rotation, cycle)
      : null;
    weeks.push({
      start,
      end,
      rotationWeek: pos?.week ?? null,
      ...block(state, start, end, meals),
      days: dayList(start, end).map((date) => ({
        date,
        meals: (meals ?? MEAL_SERVICES)
          .map((m) => ({ meal: m, ...block(state, date, date, [m]) }))
          .filter((x) => x.services > 0 || x.requestCount > 0),
      })),
    });
    sunday = addDays(sunday, 7);
  }
  return { month, first, last, weeks, total: block(state, first, last, meals) };
}

function dayList(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let x = from; x <= to; x = addDays(x, 1)) out.push(x);
  return out;
}
