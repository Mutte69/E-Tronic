import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/AdminNav";
import SubmitButton from "@/components/SubmitButton";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import { createPromotion, deletePromotion, togglePromotion } from "@/app/admin/actions";
import { getCategories } from "@/lib/catalog";
import type { Product, Promotion } from "@/lib/types";
import { isSaleLive } from "@/lib/pricing";
import Link from "next/link";

export const revalidate = 0;

const input =
  "w-full rounded-xl bg-surface-raised border border-line px-3.5 py-2.5 font-body text-sm text-paper placeholder:text-muted/50 focus:border-copper outline-none";
const label = "block font-body text-xs font-medium text-muted mb-1.5";

function status(p: Promotion, now = new Date()) {
  if (!p.active) return { text: "Paused", cls: "text-muted border-line" };
  if (p.starts_at && new Date(p.starts_at) > now) return { text: "Scheduled", cls: "text-sky-300 border-sky-500/30" };
  if (p.ends_at && new Date(p.ends_at) < now) return { text: "Ended", cls: "text-muted border-line" };
  return { text: "Live", cls: "text-emerald-300 border-emerald-500/40" };
}

const fmt = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Indian/Maldives" }) : null;

export default async function PromotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data, error }, categories, { data: productData }] = await Promise.all([
    supabase.from("promotions").select("*").order("created_at", { ascending: false }),
    getCategories(supabase),
    supabase.from("products").select("id,name,price,sale_price,sale_ends_at"),
  ]);
  const tableMissing = !!error;
  const promotions = (data ?? []) as Promotion[];
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const onSale = ((productData ?? []) as Product[]).filter((p) => isSaleLive(p));

  return (
    <div className="min-h-screen">
      <AdminNav active="/admin/promotions" />
      <main className="mx-auto max-w-5xl px-5 sm:px-8 py-8">
        <h1 className="font-display text-2xl">Offers & discounts</h1>
        <p className="font-body text-xs text-muted mt-1 mb-6 max-w-2xl">
          % off everything or a category, with dates. Single-item sale prices are set in Products. Customers get
          the best price — discounts don&rsquo;t stack.
        </p>

        {tableMissing && (
          <p className="mb-6 font-body text-sm text-copper-bright bg-copper/10 border border-copper/30 rounded-xl px-4 py-3">
            Promotions need the December 2026 database upgrade. Run <code>supabase/upgrade-2026-12.sql</code> in
            the Supabase SQL Editor, then refresh this page.
          </p>
        )}
        {sp?.saved && (
          <p className="mb-4 font-body text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-2.5">
            Promotion created ✓ — it&rsquo;s live on the site now (unless you set a later start date).
          </p>
        )}
        {sp?.error && (
          <p className="mb-4 font-body text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-2.5">{sp.error}</p>
        )}

        <div className="grid lg:grid-cols-[360px_1fr] gap-6 items-start">
          <form action={createPromotion} className="rounded-2xl border border-line bg-surface p-5 space-y-4 lg:sticky lg:top-28">
            <h2 className="font-display text-base">New promotion</h2>
            <div>
              <label className={label} htmlFor="title">Name</label>
              <input id="title" name="title" required maxLength={80} placeholder="e.g. Eid Sale" className={input} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={label} htmlFor="percent_off">% off</label>
                <input id="percent_off" name="percent_off" type="number" min="1" max="99" step="0.5" required placeholder="10" className={`${input} font-mono`} />
              </div>
              <div>
                <label className={label} htmlFor="category_id">Applies to</label>
                <select id="category_id" name="category_id" className={input}>
                  <option value="">Everything</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={label} htmlFor="starts_at">Starts</label>
                <input id="starts_at" name="starts_at" type="date" className={input} />
              </div>
              <div>
                <label className={label} htmlFor="ends_at">Ends</label>
                <input id="ends_at" name="ends_at" type="date" className={input} />
              </div>
            </div>
            <p className="font-body text-[11px] text-muted -mt-2">Leave dates empty to start now and run until you pause it.</p>
            <div>
              <label className={label} htmlFor="description">Banner note <span className="font-normal">(optional)</span></label>
              <input id="description" name="description" maxLength={160} placeholder="e.g. Free delivery in Male'" className={input} />
            </div>
            <label className="flex items-center gap-2 font-body text-sm text-paper">
              <input type="checkbox" name="show_banner" defaultChecked className="accent-copper w-4 h-4" />
              Show a banner at the top of the website
            </label>
            <SubmitButton
              pendingText="Creating…"
              disabled={tableMissing}
              className="w-full justify-center rounded-xl bg-copper hover:bg-copper-bright text-ink font-body text-sm font-semibold py-3"
            >
              Create promotion
            </SubmitButton>
          </form>

          <div className="space-y-6">
            <section>
              <h2 className="font-display text-sm uppercase tracking-widest text-muted mb-3">Promotions</h2>
              {promotions.length === 0 ? (
                <p className="font-body text-sm text-muted border border-dashed border-line rounded-2xl p-8 text-center">
                  No promotions yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {promotions.map((p) => {
                    const st = status(p);
                    return (
                      <div key={p.id} className="rounded-2xl border border-line bg-surface p-4 flex items-center gap-4 flex-wrap">
                        <div className="w-14 h-14 rounded-xl bg-copper/15 border border-copper/30 flex items-center justify-center font-display text-lg text-copper-bright shrink-0">
                          {Math.round(p.percent_off)}%
                        </div>
                        <div className="flex-1 min-w-[10rem]">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-body text-sm font-medium text-paper">{p.title}</p>
                            <span className={`font-mono text-[10px] uppercase border rounded-full px-2 py-0.5 ${st.cls}`}>{st.text}</span>
                          </div>
                          <p className="font-body text-xs text-muted mt-0.5">
                            {p.category_id ? catName.get(p.category_id) ?? "Deleted category" : "All products"}
                            {" · "}
                            {fmt(p.starts_at) ? `from ${fmt(p.starts_at)} ` : ""}
                            {fmt(p.ends_at) ? `until ${fmt(p.ends_at)}` : "no end date"}
                            {p.show_banner ? " · banner on" : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <form action={togglePromotion.bind(null, p.id, !p.active)}>
                            <SubmitButton pendingText="…" className="rounded-lg border border-line text-paper hover:border-copper/50 font-body text-xs px-3 py-2">
                              {p.active ? "Pause" : "Resume"}
                            </SubmitButton>
                          </form>
                          <ConfirmDeleteButton
                            action={deletePromotion.bind(null, p.id)}
                            confirmMessage={`Delete "${p.title}"?`}
                            className="rounded-lg text-muted hover:text-red-400 font-body text-xs px-2 py-2"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section>
              <h2 className="font-display text-sm uppercase tracking-widest text-muted mb-3">
                Products with a sale price ({onSale.length})
              </h2>
              {onSale.length === 0 ? (
                <p className="font-body text-sm text-muted">
                  None. Set one from <Link href="/admin/products" className="text-copper-bright">Products → Quick edit</Link>.
                </p>
              ) : (
                <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
                  {onSale.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <Link href={`/admin/products/${p.id}/edit`} className="font-body text-sm text-paper truncate hover:text-copper-bright">{p.name}</Link>
                      <span className="font-mono text-xs shrink-0">
                        <span className="text-muted line-through mr-2">{p.price.toFixed(2)}</span>
                        <span className="text-copper-bright">{p.sale_price!.toFixed(2)}</span>
                        {p.sale_ends_at && <span className="text-muted ml-2">until {fmt(p.sale_ends_at)}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
