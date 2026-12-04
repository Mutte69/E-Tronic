import type { Product, Promotion } from "@/lib/types";

export type PriceInfo = {
  /** what the customer pays now */
  price: number;
  /** regular price, only set when a discount applies */
  original: number | null;
  /** e.g. 15 for "-15%" */
  percentOff: number | null;
  /** "Sale" or the promotion's title */
  label: string | null;
  endsAt: string | null;
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function isPromotionLive(p: Promotion, now = new Date()): boolean {
  if (!p.active) return false;
  if (p.starts_at && new Date(p.starts_at) > now) return false;
  if (p.ends_at && new Date(p.ends_at) < now) return false;
  return true;
}

export function isSaleLive(product: Pick<Product, "price" | "sale_price" | "sale_ends_at">, now = new Date()) {
  if (product.sale_price == null) return false;
  if (!(product.sale_price >= 0 && product.sale_price < product.price)) return false;
  if (product.sale_ends_at && new Date(product.sale_ends_at) < now) return false;
  return true;
}

/**
 * Works out the price a customer pays. A product's own sale price and any
 * live promotion (store-wide or for its category) are compared, and the
 * customer gets whichever is cheapest — discounts never stack.
 */
export function getPriceInfo(
  product: Pick<Product, "price" | "sale_price" | "sale_ends_at" | "category_id">,
  promotions: Promotion[] = [],
  now = new Date()
): PriceInfo {
  const base = Number(product.price) || 0;
  let best: PriceInfo = { price: base, original: null, percentOff: null, label: null, endsAt: null };

  if (isSaleLive(product, now)) {
    const sale = Number(product.sale_price);
    best = {
      price: round2(sale),
      original: base,
      percentOff: base > 0 ? Math.round(((base - sale) / base) * 100) : null,
      label: "Sale",
      endsAt: product.sale_ends_at ?? null,
    };
  }

  for (const promo of promotions) {
    if (!isPromotionLive(promo, now)) continue;
    if (promo.category_id && promo.category_id !== product.category_id) continue;
    const discounted = round2(base * (1 - Number(promo.percent_off) / 100));
    if (discounted < best.price) {
      best = {
        price: discounted,
        original: base,
        percentOff: Math.round(Number(promo.percent_off)),
        label: promo.title,
        endsAt: promo.ends_at,
      };
    }
  }

  return best;
}

export function formatMVR(n: number) {
  return `MVR ${Number(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** A product prepared for the shop: final price worked out, photos in order. */
export type ShopProduct = Product & {
  pricing: PriceInfo;
  category_name: string | null;
  gallery: string[];
};

export function toShopProduct(
  p: Product,
  promotions: Promotion[],
  categoryNames: Map<string, string>,
  now = new Date()
): ShopProduct {
  return {
    ...p,
    pricing: getPriceInfo(p, promotions, now),
    category_name: p.category_id ? categoryNames.get(p.category_id) ?? null : null,
    gallery: [p.image_url, ...(p.images ?? [])].filter((u): u is string => !!u).slice(0, 5),
  };
}
