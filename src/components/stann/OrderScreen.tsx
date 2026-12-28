"use client";
import { useMemo, useRef, useState } from "react";
import { DAY_NAMES, formatShort, localToday, type ISODate } from "@/lib/dates";
import * as O from "@/lib/ordering";
import * as ops from "@/lib/state/ops";
import { useAppState } from "@/lib/state/store";
import {
  act,
  Badge,
  Banner,
  Button,
  Card,
  csv,
  downloadFile,
  Empty,
  Field,
  inputCls,
  Sheet,
  toast,
} from "../ui";

type Tab = "count" | "items" | "past";

const SAMPLE: Partial<O.OrderItem>[] = [
  { name: "Chicken breast, boneless", area: "Freezer", unit: "case" },
  { name: "Ground beef", area: "Freezer", unit: "case" },
  { name: "Mixed vegetables", area: "Freezer", unit: "case" },
  { name: "French fries", area: "Freezer", unit: "case" },
  { name: "Milk, 1%", area: "Cooler", unit: "case" },
  { name: "Eggs", area: "Cooler", unit: "case" },
  { name: "Butter", area: "Cooler", unit: "case" },
  { name: "Shredded cheddar", area: "Cooler", unit: "case" },
  { name: "Lettuce", area: "Cooler", unit: "case" },
  { name: "Bread, white", area: "Dry", unit: "case" },
  { name: "Rice", area: "Dry", unit: "bag" },
  { name: "Elbow macaroni", area: "Dry", unit: "case" },
  { name: "Diced tomatoes", area: "Dry", unit: "case" },
  { name: "Gloves", area: "Paper & chemicals", unit: "case" },
];

const plural = (n: number, unit: string) =>
  `${n} ${unit}${n === 1 || unit.endsWith("s") ? "" : "s"}`;
const num = (s: string) =>
  s.trim() === "" ? null : Number(s.replace(",", "."));

/** St. Ann's: inventory list, count before each delivery (Mon/Wed/Fri), and the US Foods order. */
export function OrderScreen() {
  const data = useAppState((s) => s.workspaces.stann.ordering);
  const today = localToday();
  const lead = data.leadDays ?? 1;
  const next = O.nextDelivery(today, data.days, lead);
  const orderDay = next?.delivery ?? today; // the count and order are for this delivery
  const [tab, setTab] = useState<Tab>("count");
  const placed = data.orders.find((o) => o.date === orderDay);
  const dayLabel = formatShort(orderDay);
  const due = next ? (next.orderBy === today ? `today (${formatShort(today)})` : formatShort(next.orderBy)) : "";

  return (
    <div className="space-y-3">
      <section className="rounded-2xl bg-primary p-4 text-primary-ink" aria-label="Next delivery">
        <p className="text-sm font-semibold opacity-90">
          🚚 {data.vendor} · deliveries {data.days.map((d) => DAY_NAMES[d]!.slice(0, 3)).join(" / ")}
        </p>
        <h1 className="text-2xl font-extrabold">Next delivery: {dayLabel}</h1>
        {placed ? (
          <p className="mt-1 font-bold">✓ Ordered — {plural(placed.lines.length, "item")}</p>
        ) : (
          <p className="mt-1 font-bold" data-testid="order-due">
            🛒 Order {lead === 0 ? "the same day" : `by ${due}`}
          </p>
        )}
        {!placed && O.beforeLongGap(orderDay, data.days) && (
          <p className="mt-1 text-sm font-semibold">This delivery covers the weekend — Friday pars are used where you set them.</p>
        )}
      </section>

      <div
        role="tablist"
        aria-label="Ordering"
        className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1"
      >
        {(
          [
            ["count", "Count & order"],
            ["items", `Items (${data.items.length})`],
            ["past", "Past orders"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-11 rounded-lg text-sm font-bold ${tab === id ? "bg-primary text-primary-ink" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "count" && (
        <CountAndOrder
          date={orderDay}
          dayLabel={dayLabel}
          onSetup={() => setTab("items")}
        />
      )}
      {tab === "items" && <ItemsTab />}
      {tab === "past" && <PastOrders />}
    </div>
  );
}

function byArea(items: O.OrderItem[]) {
  const areas = [
    ...O.STORAGE_AREAS,
    ...new Set(
      items
        .map((i) => i.area)
        .filter((a) => !(O.STORAGE_AREAS as readonly string[]).includes(a)),
    ),
  ];
  return areas
    .map((a) => ({
      area: a,
      items: items
        .filter((i) => i.area === a)
        .sort((x, y) => x.name.localeCompare(y.name)),
    }))
    .filter((g) => g.items.length);
}

function CountAndOrder({
  date,
  dayLabel,
  onSetup,
}: {
  date: ISODate;
  dayLabel: string;
  onSetup: () => void;
}) {
  const data = useAppState((s) => s.workspaces.stann.ordering);
  const [review, setReview] = useState(false);
  const lines = useMemo(() => O.orderLines(data, date), [data, date]);
  const counted = data.items.filter((i) => i.onHand != null).length;

  if (!data.items.length)
    return (
      <Card>
        <Empty>No items on your order list yet.</Empty>
        <Button className="mt-3 w-full" onClick={onSetup}>
          Set up the item list
        </Button>
      </Card>
    );

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Count what&apos;s on the shelf. The order is what it takes to get back
        to par (rounded up) — tap − / + to change it. Counted {counted} of{" "}
        {data.items.length}.
      </p>
      {byArea(data.items).map((g) => (
        <Card key={g.area} title={g.area}>
          <ul className="divide-y divide-line">
            {g.items.map((i) => (
              <CountRow key={i.id} item={i} date={date} days={data.days} />
            ))}
          </ul>
        </Card>
      ))}
      <div className="sticky bottom-20 z-10">
        <Button
          size="lg"
          className="w-full shadow-lg"
          onClick={() => setReview(true)}
        >
          Review order · {plural(lines.length, "item")}
        </Button>
      </div>
      <ReviewSheet
        open={review}
        onClose={() => setReview(false)}
        date={date}
        dayLabel={dayLabel}
        lines={lines}
      />
    </div>
  );
}

function CountRow({
  item,
  date,
  days,
}: {
  item: O.OrderItem;
  date: ISODate;
  days: number[];
}) {
  const [text, setText] = useState(
    item.onHand == null ? "" : String(item.onHand),
  );
  const par = O.parFor(item, date, days);
  const qty = O.orderQty(item, date, days);
  const suggested = O.suggestedQty(item, date, days);
  const set = (v: string) => {
    setText(v);
    const n = num(v);
    if (n === null || (Number.isFinite(n) && n >= 0))
      act((s) => ops.setOnHand(s, item.id, n));
  };
  return (
    <li className="py-2" aria-label={item.name}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-bold leading-snug">{item.name}</p>
          <p className="text-xs text-muted">
            {[
              item.pack,
              `par ${par} ${item.unit}`,
              item.productNumber && `#${item.productNumber}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <label className="w-20 shrink-0 text-center">
          <span className="block text-[11px] font-bold text-muted">
            On hand
          </span>
          <input
            className={`${inputCls} px-1 text-center text-lg font-bold`}
            inputMode="decimal"
            value={text}
            placeholder="–"
            onChange={(e) => set(e.target.value.replace(/[^\d.,]/g, ""))}
            aria-label={`On hand: ${item.name}`}
          />
        </label>
        <div className="w-28 shrink-0 text-center">
          <span className="block text-[11px] font-bold text-muted">Order</span>
          <div className="flex items-center justify-center gap-1">
            <button
              type="button"
              className="h-10 w-9 rounded-lg border-2 border-line text-lg font-bold disabled:opacity-30"
              disabled={qty <= 0}
              onClick={() =>
                act((s) =>
                  ops.setOrderOverride(s, item.id, Math.max(0, qty - 1)),
                )
              }
              aria-label={`Order one less ${item.name}`}
            >
              −
            </button>
            <span
              className={`w-8 text-xl font-black tabular-nums ${qty > 0 ? "" : "text-muted"}`}
              data-testid={`order-${item.name}`}
            >
              {item.onHand == null && item.orderOverride == null ? "–" : qty}
            </span>
            <button
              type="button"
              className="h-10 w-9 rounded-lg border-2 border-line text-lg font-bold"
              onClick={() =>
                act((s) => ops.setOrderOverride(s, item.id, qty + 1))
              }
              aria-label={`Order one more ${item.name}`}
            >
              +
            </button>
          </div>
        </div>
      </div>
      {item.orderOverride != null && item.orderOverride !== suggested && (
        <p className="mt-1 text-right text-xs text-muted">
          Changed from {suggested}{" "}
          <button
            type="button"
            className="font-bold text-primary underline"
            onClick={() => act((s) => ops.setOrderOverride(s, item.id, null))}
          >
            Undo
          </button>
        </p>
      )}
    </li>
  );
}

function ReviewSheet({
  open,
  onClose,
  date,
  dayLabel,
  lines,
}: {
  open: boolean;
  onClose: () => void;
  date: ISODate;
  dayLabel: string;
  lines: O.OrderLine[];
}) {
  const vendor = useAppState((s) => s.workspaces.stann.ordering.vendor);
  const text = O.orderText(vendor, date, lines, dayLabel);
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => toast("Order copied"),
      () => toast("Couldn't copy — select the text and copy it", "error"),
    );
  const download = () =>
    downloadFile(
      `${vendor.toLowerCase().replace(/\W+/g, "-")}-order-${date}.csv`,
      csv([
        ["Product Number", "Description", "Pack", "Quantity", "Unit"],
        ...lines.map((l) => [l.productNumber, l.name, l.pack, l.qty, l.unit]),
      ]),
      "text/csv",
    );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`${vendor} order · ${dayLabel} delivery`}
    >
      {lines.length === 0 ? (
        <Empty>
          Nothing to order — count the items, or tap + on anything you need.
        </Empty>
      ) : (
        <div className="space-y-3">
          <ul
            className="divide-y divide-line rounded-xl border border-line"
            aria-label="Order lines"
          >
            {lines.map((l) => (
              <li
                key={l.itemId}
                className="flex items-baseline gap-3 px-3 py-2"
              >
                <span className="w-16 shrink-0 text-right font-black tabular-nums">
                  {plural(l.qty, l.unit)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-snug">{l.name}</span>
                  <span className="text-xs text-muted">
                    {[
                      l.pack,
                      l.productNumber && `#${l.productNumber}`,
                      `had ${l.onHand}, par ${l.par}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => void copy()}>
              📋 Copy order
            </Button>
            <Button variant="outline" onClick={download}>
              ⬇ Spreadsheet
            </Button>
          </div>
          <p className="text-sm text-muted">
            Place it in the {vendor} app or website as usual (copy the list, or
            keep this open beside it), then mark it ordered here.
          </p>
          <Button
            size="lg"
            className="w-full"
            onClick={() => {
              if (act((s) => ops.placeOrder(s, date), "Marked as ordered"))
                onClose();
            }}
          >
            ✓ Mark as ordered
          </Button>
        </div>
      )}
    </Sheet>
  );
}

function ItemsTab() {
  const data = useAppState((s) => s.workspaces.stann.ordering);
  const [editing, setEditing] = useState<O.OrderItem | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => setEditing("new")}>+ Item</Button>
        <Button variant="outline" onClick={() => setImporting(true)}>
          Import list
        </Button>
      </div>
      {data.items.length === 0 ? (
        <Card>
          <Empty>
            No items yet. Add them one at a time, import your {data.vendor}{" "}
            order guide, or start from a sample list and edit it.
          </Empty>
          <Button
            variant="outline"
            className="mt-3 w-full"
            onClick={() => {
              let added = 0;
              act((s) => {
                const r = ops.importOrderItems(s, SAMPLE);
                added = r.added;
                return r.state;
              });
              toast(`Added ${added} sample items — set a par on each`);
            }}
          >
            Start with a sample list
          </Button>
        </Card>
      ) : (
        byArea(data.items).map((g) => (
          <Card key={g.area} title={g.area}>
            <ul className="divide-y divide-line">
              {g.items.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center justify-between gap-2 py-2 text-left"
                    onClick={() => setEditing(i)}
                    aria-label={`Edit ${i.name}`}
                  >
                    <span className="min-w-0">
                      <span className="block font-bold leading-snug">
                        {i.name}
                      </span>
                      <span className="text-xs text-muted">
                        {[i.pack, i.productNumber && `#${i.productNumber}`]
                          .filter(Boolean)
                          .join(" · ") || "No product # yet"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-sm font-bold">
                      par {i.par} {i.unit}
                      {i.weekendPar != null && (
                        <span className="block text-xs text-muted">
                          Fri {i.weekendPar}
                        </span>
                      )}
                      {i.par === 0 && <Badge tone="warn">set par</Badge>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ))
      )}
      <OrderSettings />
      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New item" : "Edit item"}
      >
        {editing !== null && (
          <ItemForm
            key={editing === "new" ? "new" : editing.id}
            item={editing === "new" ? null : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>
      <ImportSheet open={importing} onClose={() => setImporting(false)} />
    </div>
  );
}

function ItemForm({
  item,
  onDone,
}: {
  item: O.OrderItem | null;
  onDone: () => void;
}) {
  const [f, setF] = useState({
    name: item?.name ?? "",
    productNumber: item?.productNumber ?? "",
    pack: item?.pack ?? "",
    unit: item?.unit ?? "case",
    area: item?.area ?? "Dry",
    par: item ? String(item.par) : "",
    weekendPar: item?.weekendPar != null ? String(item.weekendPar) : "",
  });
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const ok = act((s) =>
          ops.saveOrderItem(s, {
            ...(item ?? {}),
            name: f.name,
            productNumber: f.productNumber,
            pack: f.pack,
            unit: f.unit,
            area: f.area,
            par: Number(f.par || 0),
            weekendPar:
              f.weekendPar.trim() === "" ? null : Number(f.weekendPar),
          }),
        );
        if (ok) onDone();
      }}
    >
      <Field label="Name">
        <input
          className={inputCls}
          value={f.name}
          onChange={up("name")}
          placeholder="e.g. Ground beef 80/20"
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Product # (optional)">
          <input
            className={inputCls}
            inputMode="numeric"
            value={f.productNumber}
            onChange={up("productNumber")}
          />
        </Field>
        <Field label="Pack (optional)">
          <input
            className={inputCls}
            value={f.pack}
            onChange={up("pack")}
            placeholder="4/5 lb"
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Count it in">
          <input
            className={inputCls}
            value={f.unit}
            onChange={up("unit")}
            placeholder="case"
            list="order-units"
          />
          <datalist id="order-units">
            {["case", "each", "bag", "box", "lb", "gal", "dozen", "pack"].map(
              (u) => (
                <option key={u} value={u} />
              ),
            )}
          </datalist>
        </Field>
        <Field label="Where it's stored">
          <select className={inputCls} value={f.area} onChange={up("area")}>
            {O.STORAGE_AREAS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Par (keep on hand)">
          <input
            className={inputCls}
            inputMode="decimal"
            value={f.par}
            onChange={up("par")}
            placeholder="0"
          />
        </Field>
        <Field
          label="Friday par (optional)"
          hint="For the weekend; blank = same"
        >
          <input
            className={inputCls}
            inputMode="decimal"
            value={f.weekendPar}
            onChange={up("weekendPar")}
          />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="lg" className="flex-1">
          Save
        </Button>
        {item && (
          <Button
            variant="danger"
            size="lg"
            onClick={() =>
              window.confirm(`Delete ${item.name}?`) &&
              act((s) => ops.deleteOrderItem(s, item.id)) &&
              onDone()
            }
          >
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}

function ImportSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const vendor = useAppState((s) => s.workspaces.stann.ordering.vendor);
  const [text, setText] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => O.parseItemList(text), [text]);
  return (
    <Sheet open={open} onClose={onClose} title="Import items">
      <div className="space-y-3">
        <p className="text-sm">
          Export your <strong>order guide</strong> from {vendor} as a
          spreadsheet (CSV) and pick the file, or copy the rows from a
          spreadsheet and paste them. Columns are found by their headings
          (product number, description, pack, storage, par). Or just type one
          item per line.
        </p>
        <input
          ref={file}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="hidden"
          onChange={async (e) =>
            setText((await e.target.files?.[0]?.text()) ?? "")
          }
        />
        <Button
          variant="outline"
          className="w-full"
          onClick={() => file.current?.click()}
        >
          Choose a CSV file
        </Button>
        <textarea
          className={`${inputCls} min-h-32 font-mono text-sm`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Ground beef\nMilk 1%\nEggs"}
          aria-label="Items to import"
        />
        {text.trim() && (
          <Banner tone="info">
            {preview.items.length} item{preview.items.length === 1 ? "" : "s"}{" "}
            found{preview.items[0] ? ` — e.g. “${preview.items[0].name}”` : ""}.
            Items already on your list are skipped.
          </Banner>
        )}
        <Button
          size="lg"
          className="w-full"
          disabled={!preview.items.length}
          onClick={() => {
            let r = { added: 0, skipped: 0 };
            if (
              act((s) => {
                const x = ops.importOrderItems(s, preview.items);
                r = x;
                return x.state;
              })
            ) {
              toast(
                `Added ${r.added}${r.skipped ? ` · ${r.skipped} already on the list` : ""} — set a par on each`,
              );
              setText("");
              onClose();
            }
          }}
        >
          Add {preview.items.length || ""} items
        </Button>
      </div>
    </Sheet>
  );
}

function OrderSettings() {
  const data = useAppState((s) => s.workspaces.stann.ordering);
  const [vendor, setVendor] = useState(data.vendor);
  const lead = data.leadDays ?? 1;
  return (
    <Card title="Supplier & deliveries">
      <div className="space-y-3">
        <Field label="Supplier">
          <input className={inputCls} value={vendor} onChange={(e) => setVendor(e.target.value)} onBlur={() => vendor !== data.vendor && act((s) => ops.setOrderSettings(s, { vendor }))} />
        </Field>
        <div>
          <p className="mb-1 text-sm font-bold">Delivery days</p>
          <div role="group" aria-label="Delivery days" className="flex flex-wrap gap-1">
            {DAY_NAMES.map((d, i) => {
              const on = data.days.includes(i);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => act((s) => ops.setOrderSettings(s, { days: on ? data.days.filter((x) => x !== i) : [...data.days, i] }))}
                  className={`min-h-10 min-w-12 rounded-lg border-2 px-2 text-sm font-bold ${on ? "border-primary bg-primary text-primary-ink" : "border-line"}`}
                >
                  {d.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
        <Field label="Order has to go in">
          <select className={inputCls} value={lead} onChange={(e) => act((s) => ops.setOrderSettings(s, { leadDays: Number(e.target.value) }))}>
            <option value={0}>the same day as the delivery</option>
            <option value={1}>1 day before the delivery</option>
            <option value={2}>2 days before the delivery</option>
            <option value={3}>3 days before the delivery</option>
          </select>
        </Field>
        <p className="text-sm text-muted">
          So you order on {data.days.map((d) => DAY_NAMES[(d - lead + 7) % 7]!.slice(0, 3)).join(" / ")} for the {data.days.map((d) => DAY_NAMES[d]!.slice(0, 3)).join(" / ")} truck.
        </p>
      </div>
    </Card>
  );
}

function PastOrders() {
  const data = useAppState((s) => s.workspaces.stann.ordering);
  if (!data.orders.length)
    return <Empty>No orders marked as ordered yet.</Empty>;
  return (
    <ul className="space-y-2">
      {data.orders.map((o) => (
        <li key={o.id}>
          <details className="rounded-2xl border border-line bg-surface p-3">
            <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
              <span>{formatShort(o.date)}</span>
              <span className="text-sm text-muted">
                {plural(o.lines.length, "item")} · {o.vendor} ▾
              </span>
            </summary>
            <ul className="mt-2 text-sm">
              {o.lines.map((l) => (
                <li key={l.itemId}>
                  <strong className="tabular-nums">
                    {plural(l.qty, l.unit)}
                  </strong>{" "}
                  {l.name}
                  {l.productNumber && (
                    <span className="text-muted"> #{l.productNumber}</span>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(
                      O.orderText(
                        o.vendor,
                        o.date,
                        o.lines,
                        formatShort(o.date),
                      ),
                    )
                    .then(() => toast("Order copied"))
                }
              >
                Copy
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-danger"
                onClick={() =>
                  window.confirm("Delete this saved order?") &&
                  act((s) => ops.deletePlacedOrder(s, o.id))
                }
              >
                Delete
              </Button>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
