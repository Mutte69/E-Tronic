import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/AdminNav";
import NewQuotationForm from "@/components/NewQuotationForm";
import type { Product } from "@/lib/types";
import { getLivePromotions } from "@/lib/catalog";
import { getPriceInfo } from "@/lib/pricing";

export default async function NewQuotationPage() {
  const supabase = await createClient();
  const { data: products } = await supabase
    .from("products")
    .select("*")
    .order("name", { ascending: true });
  // pre-fill each line with today's price (sale / promotion applied);
  // it can still be changed on the invoice line
  const promotions = await getLivePromotions(supabase);
  const withCurrentPrices = ((products ?? []) as Product[]).map((p) => ({
    ...p,
    price: getPriceInfo(p, promotions).price,
  }));

  return (
    <div className="min-h-screen">
      <AdminNav active="/admin/quotations" />
      <main className="mx-auto max-w-5xl px-5 sm:px-8 py-8">
        <h1 className="font-display text-2xl mb-6">New quotation</h1>
        <NewQuotationForm products={withCurrentPrices} />
      </main>
    </div>
  );
}
