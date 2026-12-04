import { createClient } from "@/lib/supabase/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductBrowser from "@/components/ProductBrowser";
import HeroShowcase from "@/components/HeroShowcase";
import CartDrawer from "@/components/CartDrawer";
import PromoBanner from "@/components/PromoBanner";
import { getCategories, getLivePromotions, getPublicProducts, getSettings } from "@/lib/catalog";
import { isPromotionLive, toShopProduct } from "@/lib/pricing";

export const revalidate = 0;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ order_error?: string; order_saved?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();

  const [products, s, categories, allPromotions] = await Promise.all([
    getPublicProducts(supabase),
    getSettings(supabase),
    getCategories(supabase),
    getLivePromotions(supabase),
  ]);

  const now = new Date();
  const promotions = allPromotions.filter((p) => isPromotionLive(p, now));
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  const shopProducts = products.map((p) => toShopProduct(p, promotions, categoryNames, now));
  const featured = shopProducts.filter((p) => p.featured);
  const deals = shopProducts.filter((p) => p.pricing.original);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ElectronicsStore",
    name: s?.business_name || "E Tronic",
    image: "https://etronic.store/etronic-mark.png",
    url: "https://etronic.store",
    telephone: s?.phone || undefined,
    address: s?.address
      ? {
          "@type": "PostalAddress",
          streetAddress: s.address,
          addressLocality: "Male'",
          addressCountry: "MV",
        }
      : undefined,
    priceRange: "$$",
  };

  return (
    <div className="theme-light min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <PromoBanner promotions={promotions} categoryNames={categoryNames} />
      <Header />

      {sp?.order_error && (
        <Notice>Something went wrong sending your order. Please try again, or contact us directly.</Notice>
      )}
      {sp?.order_saved && <Notice>Your order was saved. We&rsquo;ll reach out to confirm it shortly.</Notice>}

      <h1 className="sr-only">{s?.business_name || "E Tronic"} — electronics shop in Male&rsquo;, Maldives</h1>

      {featured.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-8 pt-4 sm:pt-6">
          <div className="relative h-[300px] sm:h-[380px] border border-line rounded-2xl overflow-hidden animate-fade-in-up">
            <HeroShowcase products={featured} whatsapp={s?.whatsapp} />
          </div>
        </section>
      )}

      {/* All products */}
      <section id="products" className="mx-auto max-w-6xl px-4 sm:px-8 pt-5 sm:pt-8 pb-10 scroll-mt-16">
        <h2 className="font-display text-xl sm:text-2xl">{deals.length > 0 ? "Products & deals" : "Products"}</h2>
        {shopProducts.length === 0 ? (
          <p className="font-body text-muted text-sm mt-4">No products listed yet. Check back soon.</p>
        ) : (
          <ProductBrowser products={shopProducts} categories={categories} whatsapp={s?.whatsapp} />
        )}
      </section>

      <Footer settings={s} />
      <CartDrawer settings={s} />
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8 pt-6">
      <p className="font-body text-sm text-copper-bright bg-copper/10 border border-copper/30 rounded-xl px-4 py-3">
        {children}
      </p>
    </div>
  );
}
