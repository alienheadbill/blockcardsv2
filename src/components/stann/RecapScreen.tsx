"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { formatShort, localToday } from "@/lib/dates";
import { iddsi } from "@/lib/iddsi";
import { MEAL_LABELS, MEAL_SERVICES, type MealService } from "@/lib/menu/types";
import {
  monthRecap,
  shiftMonth,
  type MonthRecap,
  type RecapBlock,
  type RecapDay,
} from "@/lib/recap";
import { useAppState } from "@/lib/state/store";
import { Icon } from "../Icon";
import { Button, Card, csv, downloadFile, Empty } from "../ui";

const monthName = (m: string) => {
  const [y, mo] = m.split("-").map(Number) as [number, number];
  return new Date(y, mo - 1, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
};
const short = (d: string) => formatShort(d).replace(/^\w+,\s*/, "");
const range = (a: string, b: string) =>
  a === b ? short(a) : `${short(a)} – ${short(b)}`;

/** Monthly recap: what was ordered and requested, week by week and for the month. */
export function RecapScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const month = /^\d{4}-\d{2}$/.test(params.get("month") ?? "")
    ? params.get("month")!
    : localToday().slice(0, 7);
  const mealParam = params.get("meal");
  const meal = (MEAL_SERVICES as readonly string[]).includes(mealParam ?? "")
    ? (mealParam as MealService)
    : null;
  const state = useAppState((s) => s);
  const recap = useMemo(
    () => monthRecap(state, month, meal ? [meal] : null),
    [state, month, meal],
  );
  const go = (next: { month?: string; meal?: MealService | null }) => {
    const q = new URLSearchParams();
    q.set("month", next.month ?? month);
    const m = next.meal === undefined ? meal : next.meal;
    if (m) q.set("meal", m);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };
  const empty = recap.total.services === 0 && recap.total.requestCount === 0;

  return (
    <div className="space-y-4">
      <Link
        href="/stann/reports"
        className="no-print text-sm font-semibold text-primary underline"
      >
        ← Reports
      </Link>
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          onClick={() => go({ month: shiftMonth(month, -1) })}
          aria-label="Previous month"
        >
          ‹
        </Button>
        <h1 className="text-center text-2xl font-extrabold">
          {monthName(month)}
          <span className="block text-sm font-semibold text-muted">
            Monthly recap
          </span>
        </h1>
        <Button
          variant="outline"
          onClick={() => go({ month: shiftMonth(month, 1) })}
          aria-label="Next month"
        >
          ›
        </Button>
      </div>

      <div
        className="no-print flex flex-wrap gap-1"
        role="group"
        aria-label="Which meals"
      >
        {[null, ...MEAL_SERVICES].map((m) => (
          <button
            key={m ?? "all"}
            type="button"
            aria-pressed={meal === m}
            onClick={() => go({ meal: m })}
            className={`min-h-10 rounded-full border-2 px-3 text-sm font-bold ${meal === m ? "border-primary bg-primary text-primary-ink" : "border-line"}`}
          >
            {m ? MEAL_LABELS[m] : "All meals"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat n={recap.total.meals} label="meals" testId="recap-meals" />
        <Stat n={recap.total.services} label="services counted" />
        <Stat
          n={recap.total.requestCount}
          label="requests"
          testId="recap-requests"
        />
      </div>

      {empty ? (
        <Empty>
          Nothing counted or requested in {monthName(month)}
          {meal ? ` for ${MEAL_LABELS[meal].toLowerCase()}` : ""}.
        </Empty>
      ) : (
        <>
          <Card
            title="Whole month"
            action={
              <span className="no-print flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  aria-label="Print"
                >
                  <Icon name="print" className="h-5 w-5" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadRecap(recap, meal)}
                >
                  CSV
                </Button>
              </span>
            }
          >
            <BlockView b={recap.total} label="the month" />
          </Card>

          <h2 className="pt-2 text-xl font-extrabold">Week by week</h2>
          {recap.weeks.map((w) => (
            <details
              key={w.start}
              className="rounded-2xl border border-line bg-surface shadow-sm print:break-inside-avoid"
              open={w.services > 0 || w.requestCount > 0}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4">
                <span>
                  <span className="block text-lg font-extrabold">
                    {w.rotationWeek ? `Week ${w.rotationWeek}` : "Week"}
                  </span>
                  <span className="text-sm font-semibold text-muted">
                    {range(w.start, w.end)}
                  </span>
                </span>
                <span className="text-right text-sm font-bold">
                  {w.meals} meals
                  <span className="block text-muted">
                    {w.requestCount} requests
                  </span>
                </span>
              </summary>
              <div className="border-t border-line">
                <ul aria-label={`Days, week of ${range(w.start, w.end)}`}>
                  {w.days.map((day) => (
                    <DayView key={day.date} day={day} showMeal={!meal} />
                  ))}
                </ul>
                {(w.services > 0 || w.requestCount > 0) && (
                  <details className="border-t border-line">
                    <summary className="cursor-pointer list-none px-4 py-3 font-bold text-primary">
                      Week totals ▾
                    </summary>
                    <div className="px-4 pb-4">
                      <BlockView b={w} label="this week" />
                    </div>
                  </details>
                )}
              </div>
            </details>
          ))}
          <p className="text-xs text-muted">
            Weeks run Sunday–Saturday and are labelled with the menu rotation
            week. Only counts and requests saved on this phone are included.
          </p>
        </>
      )}
    </div>
  );
}

/** One day: each meal's counts and requests, compact enough to scan a week at a glance. */
function DayView({ day, showMeal }: { day: RecapDay; showMeal: boolean }) {
  const [wd, rest] = formatShort(day.date).split(", ") as [string, string];
  return (
    <li
      className="border-b border-line px-4 py-3 last:border-b-0"
      aria-label={formatShort(day.date)}
    >
      <div className="flex items-baseline gap-2">
        <span className="w-10 shrink-0 font-extrabold">{wd}</span>
        <span className="text-sm font-semibold text-muted">{rest}</span>
        {day.meals.length === 0 && (
          <span className="ml-auto text-sm text-muted">—</span>
        )}
      </div>
      {day.meals.map((m) => (
        <div key={m.meal} className="mt-1 pl-12">
          {showMeal && (
            <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
              {MEAL_LABELS[m.meal]}
              {m.services > 0 && ` · ${m.meals} meals`}
            </p>
          )}
          {m.dishes.length > 0 && (
            <ul className="leading-snug">
              {m.dishes.map((d) => (
                <li key={d.name} className="flex gap-2">
                  <span className="w-8 shrink-0 text-right font-black tabular-nums">
                    {d.total}
                  </span>
                  <span>
                    {d.name}
                    {Object.entries(d.textures).map(([lvl, n]) => (
                      <span
                        key={lvl}
                        className="ml-1 inline-block whitespace-nowrap rounded-full bg-accent-soft px-1.5 text-xs font-bold"
                      >
                        {n} {iddsi(lvl).short}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {!showMeal && m.services > 0 && m.dishes.length > 1 && (
            <p className="mt-0.5 flex gap-2 border-t border-line pt-0.5 text-sm font-bold">
              <span className="w-8 shrink-0 text-right tabular-nums">
                {m.meals}
              </span>
              <span>meals</span>
            </p>
          )}
          {m.addOns.length > 0 && (
            <p className="text-sm text-muted">
              {m.addOns.map((x) => `${x.total} × ${x.label}`).join(" · ")}
            </p>
          )}
          {m.requests.length > 0 && (
            <p className="mt-0.5 text-sm">
              <span className="font-bold">Requests:</span>{" "}
              {m.requests.map((r, i) => (
                <span key={r.item}>
                  {i > 0 && " · "}
                  <strong>{r.qty}</strong> {r.item}{" "}
                  <span className="text-muted">
                    ({r.who.map((w) => w.identifier).join(", ")})
                  </span>
                </span>
              ))}
            </p>
          )}
          {m.services === 0 && (
            <p className="text-sm text-muted">Not counted</p>
          )}
        </div>
      ))}
    </li>
  );
}

function Stat({
  n,
  label,
  testId,
}: {
  n: number;
  label: string;
  testId?: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-2">
      <span
        className="block text-3xl font-black tabular-nums"
        data-testid={testId}
      >
        {n}
      </span>
      <span className="text-xs font-semibold text-muted">{label}</span>
    </div>
  );
}

function BlockView({ b, label }: { b: RecapBlock; label: string }) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="mb-1 font-extrabold">Ordered</h3>
        {b.dishes.length === 0 ? (
          <Empty>No counts {label}.</Empty>
        ) : (
          <ul className="divide-y divide-line" aria-label={`Ordered ${label}`}>
            {b.dishes.map((d) => (
              <li key={d.name} className="flex items-start gap-3 py-2">
                <span className="w-12 shrink-0 text-right text-xl font-black tabular-nums">
                  {d.total}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-snug">{d.name}</span>
                  <span className="block text-sm text-muted">
                    {d.days === 1 ? "on 1 day" : `on ${d.days} days`}
                    {Object.entries(d.textures).map(
                      ([lvl, n]) => ` · ${n} ${iddsi(lvl).short}`,
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {b.addOns.length > 0 && (
          <p className="mt-2 text-sm">
            <strong>Also:</strong>{" "}
            {b.addOns.map((a) => `${a.total} × ${a.label}`).join(" · ")}
          </p>
        )}
      </div>
      <div>
        <h3 className="mb-1 font-extrabold">Requests</h3>
        {b.requests.length === 0 ? (
          <Empty>No requests {label}.</Empty>
        ) : (
          <ul className="divide-y divide-line" aria-label={`Requests ${label}`}>
            {b.requests.map((r) => (
              <li key={r.item} className="py-2">
                <details>
                  <summary className="flex cursor-pointer list-none items-start gap-3">
                    <span className="w-12 shrink-0 text-right text-xl font-black tabular-nums">
                      {r.qty}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold leading-snug">
                        {r.item}
                      </span>
                      <span className="block text-sm text-muted">
                        {r.times === 1 ? "1 request" : `${r.times} requests`} ·{" "}
                        {r.who.length === 1
                          ? "1 person"
                          : `${r.who.length} people`}{" "}
                        ▾
                      </span>
                    </span>
                  </summary>
                  <ul className="mt-1 pl-[3.75rem] text-sm">
                    {r.who.map((w) => (
                      <li key={w.identifier}>
                        {w.identifier} — {w.qty}
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function downloadRecap(r: MonthRecap, meal: MealService | null) {
  const rows: (string | number)[][] = [
    ["Period", "Type", "Item", "Total", "Days / requests", "Detail"],
  ];
  const add = (period: string, b: RecapBlock) => {
    for (const d of b.dishes)
      rows.push([
        period,
        "Ordered",
        d.name,
        d.total,
        d.days,
        Object.entries(d.textures)
          .map(([l, n]) => `${n} ${iddsi(l).short}`)
          .join("; "),
      ]);
    for (const a of b.addOns)
      rows.push([period, "Add-on", a.label, a.total, "", ""]);
    for (const q of b.requests)
      rows.push([
        period,
        "Request",
        q.item,
        q.qty,
        q.times,
        q.who.map((w) => `${w.identifier}: ${w.qty}`).join("; "),
      ]);
    rows.push([period, "Total meals", "", b.meals, b.services, ""]);
  };
  add(`${r.month} (month)`, r.total);
  for (const w of r.weeks)
    add(
      `${w.rotationWeek ? `Week ${w.rotationWeek} ` : ""}${w.start} to ${w.end}`,
      w,
    );
  downloadFile(
    `recap-${r.month}${meal ? `-${meal}` : ""}.csv`,
    csv(rows),
    "text/csv",
  );
}
