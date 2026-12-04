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
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <PromoBanner promotions={promotions} categoryNames={categoryNames} />
      <Header />

      {sp?.order_error && (
        <Notice>Something went wrong sending your order. Please try again, or contact us directly.</Notice>
      )}
      {sp?.order_saved && <Notice>Your order was saved. We&rsquo;ll reach out to confirm it shortly.</Notice>}

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 pt-8 sm:pt-12 pb-8">
        <div className="relative border border-line rounded-3xl overflow-hidden bg-surface animate-fade-in-up">
          <div className={`grid md:min-h-[440px] ${featured.length > 0 ? "md:grid-cols-[1.1fr_0.9fr]" : ""}`}>
            <div className="relative overflow-hidden px-6 sm:px-10 py-10 sm:py-14 flex flex-col justify-center glow-copper">
              <p className="relative inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] uppercase text-copper-bright mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-copper-bright animate-pulse" />
                {s?.hero_eyebrow || "Male’, Maldives"}
              </p>
              <h1 className="relative font-display text-[2rem] sm:text-5xl leading-[1.05] text-balance whitespace-pre-line">
                {s?.hero_heading || "Electronics, sold and serviced right."}
              </h1>
              <p className="relative font-body text-muted mt-5 max-w-md text-sm sm:text-base whitespace-pre-line">
                {s?.hero_subtext ||
                  "Devices, parts, and repairs from E Tronic. Reach out below for stock, pricing, or a service booking."}
              </p>
              <div className="relative flex flex-wrap gap-3 mt-8">
                <a
                  href="#products"
                  className="rounded-xl bg-copper hover:bg-copper-bright text-ink font-body text-sm font-semibold px-5 py-3 transition-colors"
                >
                  Shop products
                </a>
                {s?.whatsapp && (
                  <a
                    href={`https://wa.me/${s.whatsapp.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-line hover:border-copper/60 text-paper font-body text-sm px-5 py-3 transition-colors"
                  >
                    Chat on WhatsApp
                  </a>
                )}
              </div>
            </div>

            {featured.length > 0 && (
              <div className="border-t md:border-t-0 md:border-l border-line">
                <HeroShowcase products={featured} whatsapp={s?.whatsapp} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 pb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ServiceCard
            n="01"
            title={s?.service_1_title || "Sales"}
            body={s?.service_1_body || "New and quality electronics, priced fairly, with stock updated here as it comes in."}
          />
          <ServiceCard
            n="02"
            title={s?.service_2_title || "Repair & service"}
            body={
              s?.service_2_body ||
              "Diagnostics and repairs on the devices we sell and beyond — bring it in or message us the issue."
            }
          />
          <ServiceCard
            n="03"
            title={s?.service_3_title || "Support"}
            body={
              s?.service_3_body ||
              "Questions about a part, a price, or what fits your setup — reach out on WhatsApp any time."
            }
          />
        </div>
      </section>

      {/* All products */}
      <section id="products" className="mx-auto max-w-6xl px-5 sm:px-8 pt-10 pb-10 scroll-mt-16">
        <div className="flex items-end justify-between mb-2">
          <div>
            <SectionLabel>Shop</SectionLabel>
            <h2 className="font-display text-2xl sm:text-3xl mt-2">
              {deals.length > 0 ? "Products & deals" : "All products"}
            </h2>
          </div>
        </div>
        {shopProducts.length === 0 ? (
          <p className="font-body text-muted text-sm mt-4">No products listed yet. Check back soon.</p>
        ) : (
          <ProductBrowser products={shopProducts} categories={categories} whatsapp={s?.whatsapp} />
        )}
      </section>

      <Footer settings={s} />
      <CartDrawer settings={s} />
    </>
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

function ServiceCard({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="border border-line rounded-2xl bg-surface p-5 hover:border-copper/30 transition-colors">
      <p className="font-mono text-[11px] text-copper-bright mb-3">{n}</p>
      <p className="font-display text-base text-paper mb-1.5">{title}</p>
      <p className="font-body text-sm text-muted leading-relaxed">{body}</p>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[11px] tracking-[0.25em] uppercase text-copper-bright flex items-center gap-3">
      <span className="w-6 h-px bg-copper" />
      {children}
    </p>
  );
}
