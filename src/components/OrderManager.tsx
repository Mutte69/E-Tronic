"use client";

import { useMemo, useState, useTransition } from "react";
import { createInvoiceFromOrder, deleteOrder, saveOrderNote, setOrderStatus } from "@/app/admin/actions";
import { formatMVR } from "@/lib/pricing";
import type { Order, OrderStatus } from "@/lib/types";

const STATUS: Record<OrderStatus, { label: string; cls: string }> = {
  pending: { label: "New", cls: "bg-copper/15 text-copper-bright border-copper/40" },
  confirmed: { label: "Confirmed", cls: "bg-sky-500/10 text-sky-300 border-sky-500/30" },
  invoiced: { label: "Invoiced", cls: "bg-violet-500/10 text-violet-300 border-violet-500/30" },
  completed: { label: "Completed", cls: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30" },
  cancelled: { label: "Cancelled", cls: "bg-line/40 text-muted border-line" },
};
const TABS: (OrderStatus | "all" | "open")[] = ["open", "pending", "confirmed", "invoiced", "completed", "cancelled", "all"];
const TAB_LABEL: Record<string, string> = { open: "Open", all: "All", ...Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.label])) };

const isOpen = (o: Order) => o.status === "pending" || o.status === "confirmed";

export default function OrderManager({ orders, businessName }: { orders: Order[]; businessName: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("open");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length, open: orders.filter(isOpen).length };
    orders.forEach((o) => (c[o.status] = (c[o.status] ?? 0) + 1));
    return c;
  }, [orders]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    return orders.filter((o) => {
      if (tab === "open" && !isOpen(o)) return false;
      if (tab !== "open" && tab !== "all" && o.status !== tab) return false;
      if (!q) return true;
      return (
        o.customer_name.toLowerCase().includes(q) ||
        (digits.length >= 3 && o.customer_phone.replace(/\D/g, "").includes(digits)) ||
        o.customer_address.toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [orders, tab, query]);

  const listTotal = list.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.subtotal, 0);

  return (
    <div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search name, phone, address or item…"
        className="w-full rounded-xl bg-surface border border-line px-4 py-2.5 font-body text-sm text-paper placeholder:text-muted/60 focus:border-copper outline-none mb-3"
      />
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-4">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`shrink-0 font-body text-xs px-3 py-1.5 rounded-full border transition-colors ${
              tab === t ? "bg-copper text-ink border-copper" : "border-line text-muted hover:text-paper"
            }`}
          >
            {TAB_LABEL[t]} <span className="opacity-70">{counts[t] ?? 0}</span>
          </button>
        ))}
      </div>
      <p className="font-mono text-[11px] text-muted mb-3">
        {list.length} order{list.length === 1 ? "" : "s"} · {formatMVR(listTotal)}
      </p>

      {list.length === 0 ? (
        <p className="font-body text-sm text-muted border border-dashed border-line rounded-2xl p-10 text-center">
          {orders.length === 0 ? "No orders yet. Website checkouts will show up here." : "No orders here."}
        </p>
      ) : (
        <div className="space-y-3">
          {list.map((o) => (
            <OrderCard key={o.id} order={o} businessName={businessName} />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order: o, businessName }: { order: Order; businessName: string }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState(o.notes ?? "");
  const [noteOpen, setNoteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const st = STATUS[o.status] ?? STATUS.pending;
  const phoneDigits = o.customer_phone.replace(/[^0-9]/g, "");
  const waNumber = phoneDigits.length === 7 ? `960${phoneDigits}` : phoneDigits; // local Maldives numbers
  const waText = encodeURIComponent(
    `Hi ${o.customer_name}, this is ${businessName} about your order (${formatMVR(o.subtotal)}). `
  );

  function run(fn: () => Promise<unknown>) {
    setError(null);
    start(async () => {
      try {
        await fn();
      } catch (e) {
        if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT")) return;
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    });
  }

  const btn = "rounded-lg border border-line text-paper hover:border-copper/50 font-body text-xs px-3 py-2 transition-colors disabled:opacity-50";

  return (
    <div className={`rounded-2xl border bg-surface p-4 ${o.status === "pending" ? "border-copper/40" : "border-line"} ${pending ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-body text-sm font-medium text-paper">{o.customer_name}</p>
            <span className={`font-mono text-[10px] uppercase tracking-wide border px-2 py-0.5 rounded-full ${st.cls}`}>{st.label}</span>
          </div>
          <p className="font-mono text-xs text-muted mt-0.5">
            <a href={`tel:${o.customer_phone}`} className="hover:text-paper">{o.customer_phone}</a>
          </p>
          <p className="font-body text-xs text-muted mt-0.5">{o.customer_address}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-mono text-base text-paper">{formatMVR(o.subtotal)}</p>
          <p className="font-mono text-[10px] text-muted">
            {new Date(o.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Indian/Maldives" })}
          </p>
        </div>
      </div>

      <ul className="mt-3 rounded-xl bg-surface-raised/60 border border-line/60 divide-y divide-line/60">
        {o.items.map((item, i) => (
          <li key={i} className="flex items-center justify-between gap-3 px-3 py-2 font-body text-xs">
            <span className="text-paper">
              <span className="font-mono text-copper-bright">{item.qty}×</span> {item.name}
            </span>
            <span className="font-mono text-muted shrink-0">
              {item.original_price && item.original_price > item.price && (
                <span className="line-through mr-1.5">{(item.original_price * item.qty).toFixed(2)}</span>
              )}
              {(item.price * item.qty).toFixed(2)}
            </span>
          </li>
        ))}
      </ul>

      {(o.notes || noteOpen) && (
        <div className="mt-3">
          {noteOpen ? (
            <div className="flex gap-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. paid by transfer, deliver after 5pm"
                className="flex-1 rounded-lg bg-surface-raised border border-line px-3 py-2 font-body text-xs text-paper focus:border-copper outline-none"
              />
              <button
                className={btn}
                disabled={pending}
                onClick={() => run(async () => {
                  await saveOrderNote(o.id, note);
                  setNoteOpen(false);
                })}
              >
                Save
              </button>
            </div>
          ) : (
            <p className="font-body text-xs text-paper/80 bg-surface-raised rounded-lg px-3 py-2">📝 {o.notes}</p>
          )}
        </div>
      )}

      {error && <p className="font-body text-xs text-red-400 mt-2">{error}</p>}

      <div className="flex flex-wrap items-center gap-2 mt-3">
        {waNumber && (
          <a href={`https://wa.me/${waNumber}?text=${waText}`} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-600/90 hover:bg-emerald-600 text-white font-body text-xs font-medium px-3 py-2">
            WhatsApp
          </a>
        )}
        {o.status === "pending" && (
          <button className={`${btn} border-sky-500/40`} disabled={pending} onClick={() => run(() => setOrderStatus(o.id, "confirmed"))}>
            ✓ Confirm
          </button>
        )}
        {(o.status === "pending" || o.status === "confirmed") && (
          <button
            className="rounded-lg bg-copper hover:bg-copper-bright text-ink font-body text-xs font-semibold px-3 py-2 disabled:opacity-50"
            disabled={pending}
            onClick={() => run(() => createInvoiceFromOrder(o.id))}
          >
            Create invoice
          </button>
        )}
        {(o.status === "confirmed" || o.status === "invoiced") && (
          <button className={btn} disabled={pending} onClick={() => run(() => setOrderStatus(o.id, "completed"))}>
            Mark completed
          </button>
        )}
        {o.status !== "cancelled" && o.status !== "completed" && o.status !== "invoiced" && (
          <button
            className={`${btn} text-muted`}
            disabled={pending}
            onClick={() => confirm("Cancel this order?") && run(() => setOrderStatus(o.id, "cancelled"))}
          >
            Cancel
          </button>
        )}
        {(o.status === "cancelled" || o.status === "completed") && (
          <button className={`${btn} text-muted`} disabled={pending} onClick={() => run(() => setOrderStatus(o.id, "pending"))}>
            Reopen
          </button>
        )}
        {!noteOpen && (
          <button className={`${btn} text-muted`} onClick={() => setNoteOpen(true)}>
            {o.notes ? "Edit note" : "+ Note"}
          </button>
        )}
        <button
          className="ml-auto rounded-lg text-muted hover:text-red-400 font-body text-xs px-2 py-2"
          disabled={pending}
          onClick={() => confirm(`Delete the order from ${o.customer_name}? This can't be undone.`) && run(() => deleteOrder(o.id))}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
