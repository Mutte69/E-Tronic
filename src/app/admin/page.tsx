import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/AdminNav";
import { normalizeInvoices } from "@/lib/normalize";
import { invoiceProfit } from "@/lib/reports";
import { formatMVR, isPromotionLive } from "@/lib/pricing";
import { getLivePromotions } from "@/lib/catalog";
import type { Invoice, Order, Product } from "@/lib/types";

export const revalidate = 0;

// Business days follow Maldives time (UTC+5), whatever the server's clock.
const MV_OFFSET_MS = 5 * 3600 * 1000;
const mvDay = (d: Date | string) => new Date(new Date(d).getTime() + MV_OFFSET_MS).toISOString().slice(0, 10);

export default async function AdminOverview() {
  const supabase = await createClient();
  const since = new Date(Date.now() - 62 * 24 * 3600 * 1000).toISOString();

  const [{ data: invData }, { data: orderData }, { data: productData }, promotions, { count: unpaidCount }] =
    await Promise.all([
      supabase.from("invoices").select("*").gte("created_at", since),
      supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("products").select("id,name,image_url,stock_qty,in_stock,price"),
      getLivePromotions(supabase),
      supabase.from("invoices").select("id", { count: "exact", head: true }).eq("status", "unpaid"),
    ]);

  const invoices = normalizeInvoices((invData ?? []) as Invoice[]);
  const orders = (orderData ?? []) as Order[];
  const products = (productData ?? []) as Product[];

  const today = mvDay(new Date());
  const month = today.slice(0, 7);
  const paid = invoices.filter((i) => i.status === "paid" && i.paid_at);
  const todayPaid = paid.filter((i) => mvDay(i.paid_at!) === today);
  const monthPaid = paid.filter((i) => mvDay(i.paid_at!).slice(0, 7) === month);
  const sum = (list: Invoice[]) => list.reduce((s, i) => s + i.total, 0);
  const monthProfit = monthPaid.reduce((s, i) => s + invoiceProfit(i), 0);
  const unpaidTotal = invoices.filter((i) => i.status === "unpaid").reduce((s, i) => s + i.total, 0);

  const newOrders = orders.filter((o) => o.status === "pending");
  const activeOrders = orders.filter((o) => o.status === "confirmed");
  const lowStock = products
    .filter((p) => p.stock_qty != null && p.stock_qty <= 3)
    .sort((a, b) => (a.stock_qty ?? 0) - (b.stock_qty ?? 0));
  const livePromos = promotions.filter((p) => isPromotionLive(p));

  // last 14 days of paid sales, for a small chart
  const days: { key: string; label: string; total: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 3600 * 1000);
    const key = mvDay(d);
    days.push({
      key,
      label: new Date(key).toLocaleDateString("en-GB", { day: "numeric" }),
      total: sum(paid.filter((p) => mvDay(p.paid_at!) === key)),
    });
  }
  const max = Math.max(1, ...days.map((d) => d.total));

  return (
    <div className="min-h-screen">
      <AdminNav active="/admin" />
      <main className="mx-auto max-w-6xl px-5 sm:px-8 py-8">
        <div className="mb-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted">
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Indian/Maldives" })}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl mt-1">Overview</h1>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <Tile href="/admin/products/new" icon="M12 5v14M5 12h14" label="Add product" primary />
          <Tile href="/admin/orders" icon="M6 7h12l-1 13H7L6 7Zm3 0a3 3 0 0 1 6 0" label="Orders" hint={newOrders.length > 0 ? `${newOrders.length} new` : undefined} badge={newOrders.length} />
          <Tile href="/admin/products" icon="M21 8 12 3 3 8m18 0v8l-9 5m9-13-9 5m0 8-9-5V8m9 13v-8M3 8l9 5" label="Products & prices" />
          <Tile href="/admin/promotions" icon="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Zm5-4.5a1 1 0 1 0 0 .01" label="Offers" />
          <Tile href="/admin/invoices/new" icon="M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h3" label="New invoice" />
          <Tile href="/admin/analytics" icon="M4 20V10m6 10V4m6 16v-7m4 7H3" label="Reports" />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          <Stat label="Today's sales" value={formatMVR(sum(todayPaid))} sub={`${todayPaid.length} paid invoice${todayPaid.length === 1 ? "" : "s"}`} />
          <Stat label="This month" value={formatMVR(sum(monthPaid))} sub={`Profit ${formatMVR(monthProfit)}`} />
          <Stat label="New orders" value={String(newOrders.length)} sub={`${activeOrders.length} confirmed, in progress`} href="/admin/orders" highlight={newOrders.length > 0} />
          <Stat label="Unpaid invoices" value={String(unpaidCount ?? 0)} sub={unpaidTotal > 0 ? `${formatMVR(unpaidTotal)} recent` : "All paid up"} href="/admin/invoices" />
        </div>



        <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6">
          <section className="space-y-6 min-w-0">
            <Panel title="Sales — last 14 days" link={{ href: "/admin/analytics", label: "Reports" }}>
              <div className="flex items-end gap-1.5 h-32">
                {days.map((d) => (
                  <div key={d.key} className="flex-1 min-w-0 flex flex-col items-center gap-1 h-full justify-end" title={`${d.key}: ${formatMVR(d.total)}`}>
                    <div
                      className={`w-full rounded-t ${d.key === today ? "bg-copper-bright" : "bg-copper/70"}`}
                      style={{ height: `${Math.max(2, (d.total / max) * 100)}%` }}
                    />
                    <span className="font-mono text-[8px] sm:text-[9px] text-muted whitespace-nowrap">{d.label}</span>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Orders waiting" link={{ href: "/admin/orders", label: "All orders" }}>
              {newOrders.length + activeOrders.length === 0 ? (
                <p className="font-body text-sm text-muted">No open orders. New WhatsApp orders appear here.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {[...newOrders, ...activeOrders].slice(0, 6).map((o) => (
                    <li key={o.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-body text-sm text-paper truncate">{o.customer_name}</p>
                        <p className="font-mono text-[10px] text-muted">
                          {o.items.length} item{o.items.length === 1 ? "" : "s"} · {new Date(o.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Indian/Maldives" })}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm text-paper">{formatMVR(o.subtotal)}</p>
                        <span className={`font-mono text-[10px] uppercase ${o.status === "pending" ? "text-copper-bright" : "text-sky-300"}`}>
                          {o.status === "pending" ? "New" : "Confirmed"}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </section>

          <section className="space-y-6 min-w-0">
            <Panel title="Low stock" link={{ href: "/admin/products", label: "Products" }}>
              {lowStock.length === 0 ? (
                <p className="font-body text-sm text-muted">Nothing running low. (Only items with a stock count are tracked.)</p>
              ) : (
                <ul className="space-y-2">
                  {lowStock.slice(0, 8).map((p) => (
                    <li key={p.id}>
                      <Link href={`/admin/products/${p.id}/edit`} className="flex items-center gap-3 group min-w-0">
                        <span className="relative w-9 h-9 rounded-lg overflow-hidden bg-surface-raised shrink-0">
                          {p.image_url && <Image src={p.image_url} alt="" fill sizes="36px" className="object-cover" />}
                        </span>
                        <span className="flex-1 min-w-0 font-body text-sm text-paper truncate group-hover:text-copper-bright">{p.name}</span>
                        <span className={`shrink-0 font-mono text-xs ${p.stock_qty! <= 0 ? "text-red-400" : "text-copper-bright"}`}>
                          {p.stock_qty! <= 0 ? "Out" : `${p.stock_qty} left`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Live promotions" link={{ href: "/admin/promotions", label: "Manage" }}>
              {livePromos.length === 0 ? (
                <p className="font-body text-sm text-muted">No promotion running right now.</p>
              ) : (
                <ul className="space-y-2">
                  {livePromos.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 font-body text-sm">
                      <span className="min-w-0 text-paper truncate">{p.title}</span>
                      <span className="shrink-0 font-mono text-copper-bright">−{Math.round(p.percent_off)}%</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </section>
        </div>
      </main>
    </div>
  );
}

function Stat({ label, value, sub, href, highlight }: { label: string; value: string; sub?: string; href?: string; highlight?: boolean }) {
  const body = (
    <div className={`h-full rounded-2xl border p-4 transition-colors ${highlight ? "border-copper/60 bg-copper/10" : "border-line bg-surface"} ${href ? "hover:border-copper/50" : ""}`}>
      <p className="font-body text-[11px] text-muted mb-1">{label}</p>
      <p className="font-display text-xl sm:text-2xl text-paper truncate">{value}</p>
      {sub && <p className="font-mono text-[10px] text-muted mt-1 truncate">{sub}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function Tile({
  href,
  icon,
  label,
  hint,
  primary,
  badge = 0,
}: {
  href: string;
  icon: string;
  label: string;
  hint?: string;
  primary?: boolean;
  badge?: number;
}) {
  return (
    <Link
      href={href}
      className={`relative rounded-2xl p-4 min-h-[92px] flex flex-col justify-between transition-transform active:scale-[0.97] ${
        primary ? "bg-copper text-ink" : badge > 0 ? "bg-copper/10 border border-copper/60 text-paper" : "bg-surface border border-line text-paper hover:border-copper/40"
      }`}
    >
      <svg viewBox="0 0 24 24" className={`w-5 h-5 ${primary ? "" : "text-copper-bright"}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icon} />
      </svg>
      <span>
        <span className="block font-body text-sm sm:text-base font-medium leading-tight">{label}</span>
        {hint && <span className="block font-mono text-[11px] mt-0.5 text-copper-bright">{hint}</span>}
      </span>
      {badge > 0 && (
        <span className="absolute top-3 right-3 min-w-[26px] h-[26px] px-1.5 rounded-full bg-copper text-ink font-mono text-sm font-bold flex items-center justify-center">
          {badge}
        </span>
      )}
    </Link>
  );
}

function Panel({ title, link, children }: { title: string; link?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-display text-base">{title}</h2>
        {link && (
          <Link href={link.href} className="shrink-0 font-body text-xs text-copper-bright hover:text-copper">
            {link.label} →
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}
