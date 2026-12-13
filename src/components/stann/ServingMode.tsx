"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import * as C from "@/lib/counting";
import { formatShort, localToday } from "@/lib/dates";
import { iddsi } from "@/lib/iddsi";
import { MEAL_LABELS, type MealService } from "@/lib/menu/types";
import * as R from "@/lib/requests";
import * as ops from "@/lib/state/ops";
import { useAppState } from "@/lib/state/store";
import { useWakeLock } from "@/lib/useWakeLock";
import { useDateMeal } from "../DateMealBar";
import { useProfile } from "../useProfile";
import { act } from "../ui";
import { focusService } from "./TodayDashboard";

/**
 * Serving mode: full screen, big type, screen kept on. The count for the service
 * (each entrée with its textures, texture meals, add-ons) and that service's requests,
 * which you tick off as they go out.
 */
export function ServingMode() {
  const router = useRouter();
  const profile = useProfile("stann");
  const times = useAppState((s) => s.workspaces.stann.settings.servingTimes);
  const { date, meal, set } = useDateMeal(focusService(times, profile.meals));
  const d = useAppState((s) => s.workspaces.stann);
  const wake = useWakeLock(true);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const session = d.counts[C.sessionKey(date, meal)];
  const sum = useMemo(() => (session ? C.summarize(session) : null), [session]);
  const textures = useMemo(
    () => (session && sum ? C.textureCounts(session, sum.items) : {}),
    [session, sum],
  );
  const tiles =
    session && sum
      ? session.options.filter(
          (o) =>
            o.role !== "unresolved" &&
            ((sum.byChoice[o.key] ?? 0) > 0 ||
              o.role === "main" ||
              o.role === "alt"),
        )
      : [];
  const addOns =
    session && sum
      ? session.extras.filter(
          (x) => x.kind !== "texture" && (sum.items[x.key] ?? 0) > 0,
        )
      : [];
  const requests = useMemo(
    () =>
      d.requests
        .filter(
          (r) => r.date === date && r.meal === meal && r.status !== "cancelled",
        )
        .sort((a, b) =>
          a.identifier.localeCompare(b.identifier, undefined, {
            numeric: true,
          }),
        ),
    [d.requests, date, meal],
  );
  const served = requests.filter((r) => r.status === "served").length;
  // same dish together ("3 × Grilled cheese"), biggest groups first; one-offs after
  const groups = useMemo(() => {
    const key = (x: string) => x.trim().toLowerCase().replace(/\s+/g, " ");
    const map = new Map<string, R.SpecialRequest[]>();
    for (const r of requests)
      map.set(key(r.item), [...(map.get(key(r.item)) ?? []), r]);
    const all = [...map.values()].map((rs) => ({
      item: rs[0]!.item.trim(),
      requests: rs,
      qty: rs.reduce((n, r) => n + r.quantity, 0),
    }));
    const multi = all
      .filter((g) => g.requests.length > 1 || g.qty > 1)
      .sort((a, b) => b.qty - a.qty || a.item.localeCompare(b.item));
    const singles = all
      .filter((g) => !(g.requests.length > 1 || g.qty > 1))
      .sort((a, b) => a.item.localeCompare(b.item));
    return { multi, singles: singles.flatMap((g) => g.requests) };
  }, [requests]);
  const isToday = date === localToday();

  const toggleServed = (r: R.SpecialRequest) =>
    act((s) =>
      ops.updateRequest(
        s,
        r.id,
        (x) => R.setStatus(x, x.status === "served" ? "ready" : "served"),
        "request.status",
      ),
    );

  const requestCard = (r: R.SpecialRequest) => {
    const out = r.status === "served";
    return (
      <li key={r.id} className="flex">
        <button
          type="button"
          role="checkbox"
          aria-checked={out}
          aria-label={`${r.identifier}: ${r.quantity > 1 ? `${r.quantity} × ` : ""}${r.item}${out ? " — served" : ""}`}
          onClick={() => toggleServed(r)}
          className={`flex w-full items-center gap-4 rounded-2xl border-2 px-4 py-3 text-left ${out ? "border-ok/50 bg-ok-soft" : "border-line bg-surface"}`}
        >
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 text-2xl font-black ${out ? "border-ok bg-ok text-white" : "border-ink/50 bg-surface"}`}
          >
            {out ? "✓" : ""}
          </span>
          <span className={`min-w-0 flex-1 ${out ? "opacity-60" : ""}`}>
            {/* who → what → notes, the same on every card whatever the name length */}
            <span className="block break-words text-xl font-extrabold leading-snug">
              {r.identifier}
            </span>
            <span
              className={`block break-words text-lg font-semibold leading-snug ${out ? "line-through" : ""}`}
            >
              {r.quantity > 1 && (
                <span className="font-extrabold">{r.quantity} × </span>
              )}
              {r.item}
            </span>
            {(r.notes || r.unit || r.verification === "flagged") && (
              <span className="mt-0.5 block break-words text-base leading-snug text-muted">
                {[
                  r.unit,
                  r.notes,
                  r.verification === "flagged"
                    ? `⚠ ${r.flagReason || "flagged for review"}`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[55] flex flex-col overflow-hidden bg-bg text-ink"
      role="main"
      aria-label="Serving mode"
    >
      <header
        className="flex items-center gap-2 bg-primary px-3 pb-2 text-primary-ink"
        style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}
      >
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-extrabold">
            🍽 Serving · {MEAL_LABELS[meal]}
          </h1>
          <p className="text-sm font-semibold opacity-90">
            {isToday ? "Today" : formatShort(date)} ·{" "}
            {clock.toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}{" "}
            ·{" "}
            <span data-testid="wake-state">
              {wake === "on"
                ? "☀︎ Screen stays on"
                : wake === "unsupported"
                  ? "⚠ This phone can't keep the screen on"
                  : "Screen may dim"}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            window.history.length > 1 ? router.back() : router.push("/stann")
          }
          className="min-h-12 rounded-xl border-2 border-primary-ink/60 px-4 text-base font-extrabold"
        >
          Done
        </button>
      </header>

      {profile.meals.length > 1 && (
        <div
          role="tablist"
          aria-label="Service"
          className="grid gap-1 bg-surface-2 p-1"
          style={{
            gridTemplateColumns: `repeat(${profile.meals.length}, minmax(0,1fr))`,
          }}
        >
          {profile.meals.map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={m === meal}
              onClick={() => set({ meal: m as MealService })}
              className={`min-h-11 rounded-lg font-bold ${m === meal ? "bg-primary text-primary-ink" : "text-muted"}`}
            >
              {MEAL_LABELS[m]}
            </button>
          ))}
        </div>
      )}

      <div
        className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-3"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        {/* ── the count ── */}
        <section aria-label="Meal count">
          {!session || !sum ? (
            <div className="rounded-2xl border-2 border-dashed border-line p-4 text-center">
              <p className="text-lg font-bold">
                No count for {MEAL_LABELS[meal].toLowerCase()} yet.
              </p>
              <Link
                href={`/stann/counts?date=${date}&meal=${meal}`}
                className="mt-2 inline-block font-bold text-primary underline"
              >
                Go count
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="text-lg font-extrabold">Count</h2>
                <p className="text-lg font-extrabold">
                  <span
                    data-testid="serve-total"
                    className="text-3xl tabular-nums"
                  >
                    {sum.totalMeals}
                  </span>{" "}
                  meals
                  {session.status !== "complete" && (
                    <span className="ml-1 text-sm font-bold text-warn">
                      · still counting
                    </span>
                  )}
                </p>
              </div>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {tiles.map((o) => {
                  const n = sum.byChoice[o.key] ?? 0;
                  const tx = textures[o.key] ?? [];
                  return (
                    <li
                      key={o.key}
                      className="rounded-2xl border-2 border-line bg-surface p-3"
                      data-testid={`serve-box-${o.label}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-16 shrink-0 text-right text-4xl font-black tabular-nums">
                          {n}
                        </span>
                        <span className="text-xl font-bold leading-tight">
                          {o.label}
                        </span>
                      </div>
                      {tx.length > 0 && (
                        <ul className="mt-1 flex flex-wrap gap-1 pl-[4.75rem]">
                          {tx.map((t) => (
                            <li
                              key={t.levelId}
                              className="rounded-full bg-accent-soft px-3 py-1 text-base font-bold"
                            >
                              {t.count} {iddsi(t.levelId).short}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
              {addOns.length > 0 && (
                <ul
                  className="mt-2 flex flex-wrap gap-2"
                  aria-label="Add-ons and changes"
                >
                  {addOns.map((x) => (
                    <li
                      key={x.key}
                      className="rounded-xl border-2 border-line bg-surface px-3 py-2 text-lg font-bold"
                    >
                      {sum.items[x.key]} × {x.label}
                    </li>
                  ))}
                </ul>
              )}
              {sum.unresolved > 0 && (
                <p className="mt-2 rounded-xl bg-warn-soft p-2 font-bold text-warn">
                  {sum.unresolved} unclear slip(s) not sorted out
                </p>
              )}
            </>
          )}
        </section>

        {/* ── requests ── */}
        <section aria-label="Requests">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-lg font-extrabold">Requests</h2>
            {requests.length > 0 && (
              <p className="font-bold text-muted" data-testid="served-progress">
                {served} of {requests.length} out
              </p>
            )}
          </div>
          {requests.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-line p-4 text-center text-lg text-muted">
              No requests for {MEAL_LABELS[meal].toLowerCase()}.
            </p>
          ) : (
            <div className="space-y-4">
              {groups.multi.map((g) => {
                const left = g.requests
                  .filter((r) => r.status !== "served")
                  .reduce((n, r) => n + r.quantity, 0);
                return (
                  <div
                    key={g.item}
                    role="group"
                    aria-label={`${g.qty} × ${g.item}`}
                  >
                    <h3 className="mb-1 flex items-baseline justify-between gap-2 border-b-2 border-ink/20 pb-1">
                      <span className="text-xl font-extrabold">
                        <span className="tabular-nums">{g.qty}</span> × {g.item}
                      </span>
                      <span
                        className={`shrink-0 font-bold ${left ? "text-muted" : "text-ok"}`}
                      >
                        {left ? `${left} left` : "✓ all out"}
                      </span>
                    </h3>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {g.requests.map((r) => requestCard(r))}
                    </ul>
                  </div>
                );
              })}
              {groups.singles.length > 0 && (
                <div role="group" aria-label="Other requests">
                  {groups.multi.length > 0 && (
                    <h3 className="mb-1 border-b-2 border-ink/20 pb-1 text-xl font-extrabold">
                      Other requests
                    </h3>
                  )}
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {groups.singles.map((r) => requestCard(r))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        {wake !== "on" && (
          <p className="text-sm text-muted">
            Keeping the screen on needs iOS 18.4 or later for Home Screen apps
            (16.4+ in Safari). Until then: Settings → Display &amp; Brightness →
            Auto-Lock.
          </p>
        )}
      </div>
    </div>
  );
}
