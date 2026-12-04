import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/AdminNav";
import ListSearch from "@/components/ListSearch";
import DeleteInvoiceButton from "@/components/DeleteInvoiceButton";
import { normalizeInvoices } from "@/lib/normalize";
import type { Invoice } from "@/lib/types";

export const revalidate = 0;

export default async function InvoicesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("invoices")
    .select("*")
    .order("created_at", { ascending: false });

  const invoices = normalizeInvoices((data ?? []) as Invoice[]);

  return (
    <div className="min-h-screen">
      <AdminNav active="/admin/invoices" />
      <main className="mx-auto max-w-5xl px-5 sm:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-display text-2xl">Invoices</h1>
          <Link
            href="/admin/invoices/new"
            className="rounded-xl bg-copper hover:bg-copper-bright transition-colors text-ink font-body text-sm font-medium px-4 py-2"
          >
            + New invoice
          </Link>
        </div>

        {invoices.length === 0 ? (
          <p className="font-body text-muted text-sm">No invoices yet.</p>
        ) : (
          <ListSearch
            placeholder="Search invoice #, customer or phone…"
            statuses={[
              { value: "unpaid", label: "Unpaid" },
              { value: "paid", label: "Paid" },
            ]}
          >
          <div className="space-y-2">
            {invoices.map((inv) => (
              <div
                key={inv.id}
                data-search={`${inv.invoice_no} ${inv.customer_name} ${inv.customer_phone ?? ""}`}
                data-status={inv.status}
                className="flex items-center gap-3 border border-line rounded-2xl bg-surface p-4 hover:border-copper/50 transition-colors"
              >
                <Link href={`/admin/invoices/${inv.id}`} className="flex-1 min-w-0 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-muted">
                      #{inv.invoice_no}
                      {inv.discount_type !== "none" && (
                        <span className="ml-2 text-copper-bright">discount</span>
                      )}
                    </p>
                    <p className="font-body text-sm text-paper truncate">{inv.customer_name}</p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="hidden sm:inline font-mono text-[10px] text-muted">
                      {new Date(inv.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </span>
                    <span className="font-mono text-sm text-paper">
                      MVR {inv.total.toFixed(2)}
                    </span>
                    <span
                      className={`font-mono text-[10px] uppercase tracking-wide px-2 py-1 rounded-sm border ${
                        inv.status === "paid"
                          ? "border-emerald-500/40 text-emerald-300"
                          : "border-copper/50 text-copper-bright"
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>
                </Link>
                <DeleteInvoiceButton id={inv.id} invoiceNo={inv.invoice_no} />
              </div>
            ))}
          </div>
          </ListSearch>
        )}
      </main>
    </div>
  );
}
