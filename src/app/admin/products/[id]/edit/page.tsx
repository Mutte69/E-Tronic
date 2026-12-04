import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProductForm from "@/components/ProductForm";
import AdminNav from "@/components/AdminNav";
import { updateProduct } from "@/app/admin/actions";
import type { Product, Category } from "@/lib/types";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: product }, { data: categories }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).single(),
    supabase.from("categories").select("*").order("sort_order").order("created_at"),
  ]);

  if (!product) notFound();

  const updateWithId = updateProduct.bind(null, id);

  return (
    <div className="min-h-screen">
      <AdminNav active="/admin/products" />
      <main className="mx-auto max-w-6xl px-5 sm:px-8 py-8">
        <a href="/admin/products" className="font-body text-xs text-muted hover:text-paper">← Products</a>
        <h1 className="font-display text-2xl mt-2 mb-6">Edit product</h1>
        <ProductForm
          product={product as Product}
          action={updateWithId}
          categories={(categories ?? []) as Category[]}
        />
      </main>
    </div>
  );
}
