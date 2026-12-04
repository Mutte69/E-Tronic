import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/AdminNav";
import OrderManager from "@/components/OrderManager";
import type { Order } from "@/lib/types";

export const revalidate = 0;

export default async function OrdersPage() {
  const supabase = await createClient();
  const [{ data }, { data: settings }] = await Promise.all([
    supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(1000),
    supabase.from("settings").select("business_name").eq("id", 1).single(),
  ]);

  const orders = ((data ?? []) as Order[]).map((o) => ({ ...o, items: Array.isArray(o.items) ? o.items : [] }));

  return (
    <div className="min-h-screen">
      <AdminNav active="/admin/orders" />
      <main className="mx-auto max-w-4xl px-5 sm:px-8 py-8">
        <h1 className="font-display text-2xl">Orders</h1>
        <p className="font-body text-xs text-muted mt-1 mb-6">
          New → Confirm → Create invoice → Mark completed. Every website checkout lands here first.
        </p>
        <OrderManager orders={orders} businessName={settings?.business_name ?? "E Tronic"} />
      </main>
    </div>
  );
}
