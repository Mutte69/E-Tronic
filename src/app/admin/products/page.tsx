import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/AdminNav";
import ProductManager from "@/components/ProductManager";
import { getCategories, getLivePromotions } from "@/lib/catalog";
import type { Product } from "@/lib/types";

export const revalidate = 0;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data }, categories, promotions] = await Promise.all([
    supabase.from("products").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false }),
    getCategories(supabase),
    getLivePromotions(supabase),
  ]);
  const products = ((data ?? []) as Product[]).map((p) => ({
    ...p,
    sale_price: p.sale_price ?? null,
    sale_ends_at: p.sale_ends_at ?? null,
    images: p.images ?? [],
  }));

  return (
    <div className="min-h-screen">
      <AdminNav active="/admin/products" />
      <main className="mx-auto max-w-5xl px-5 sm:px-8 py-8">
        <div className="flex items-center justify-between mb-6 gap-3">
          <div>
            <h1 className="font-display text-2xl">Products</h1>
            <p className="font-body text-xs text-muted mt-1">{products.length} items</p>
          </div>
          <Link
            href="/admin/products/new"
            className="shrink-0 rounded-xl bg-copper hover:bg-copper-bright transition-colors text-ink font-body text-sm font-semibold px-4 py-2.5"
          >
            + Add product
          </Link>
        </div>
        {sp?.saved && (
          <p className="mb-4 font-body text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-2.5">
            Saved ✓
          </p>
        )}
        <ProductManager products={products} categories={categories} promotions={promotions} />
      </main>
    </div>
  );
}
