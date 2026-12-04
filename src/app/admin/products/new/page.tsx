import { createClient } from "@/lib/supabase/server";
import ProductForm from "@/components/ProductForm";
import AdminNav from "@/components/AdminNav";
import { createProduct } from "@/app/admin/actions";
import type { Category } from "@/lib/types";

export default async function NewProductPage() {
  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("*")
    .order("sort_order")
    .order("created_at");

  return (
    <div className="min-h-screen">
      <AdminNav active="/admin/products" />
      <main className="mx-auto max-w-6xl px-5 sm:px-8 py-8">
        <a href="/admin/products" className="font-body text-xs text-muted hover:text-paper">← Products</a>
        <h1 className="font-display text-2xl mt-2 mb-6">Add product</h1>
        <ProductForm action={createProduct} categories={(categories ?? []) as Category[]} />
      </main>
    </div>
  );
}
