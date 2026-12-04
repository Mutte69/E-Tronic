"use client";

import { useState } from "react";
import AddToCartButton from "@/components/AddToCartButton";
import ProductDetailOverlay from "@/components/ProductDetailOverlay";
import PhotoCarousel from "@/components/PhotoCarousel";
import Price, { DiscountBadge } from "@/components/Price";
import { isInStock, lowStockLabel } from "@/lib/stock";
import type { ShopProduct } from "@/lib/pricing";

export default function ProductCard({
  product,
  whatsapp,
  priority = false,
}: {
  product: ShopProduct;
  whatsapp?: string | null;
  priority?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const inStock = isInStock(product);
  const lowStock = lowStockLabel(product);

  return (
    <>
      <article className="group relative flex flex-col h-full rounded-2xl border border-line bg-surface overflow-hidden transition-all duration-300 hover:border-copper/40 hover:-translate-y-0.5 hover:shadow-[0_12px_40px_-18px_rgba(198,121,61,0.45)]">
        <div className="relative">
          <PhotoCarousel
            urls={product.gallery}
            alt={product.name}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            onTap={() => setOpen(true)}
            priority={priority}
          />
          <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col items-start gap-1.5">
            <DiscountBadge pricing={product.pricing} />
            {product.featured && (
              <span className="font-mono text-[10px] tracking-wide uppercase bg-ink/75 backdrop-blur text-copper-bright px-2 py-1 rounded-full border border-copper/30">
                Featured
              </span>
            )}
          </div>
          {!inStock && (
            <div className="pointer-events-none absolute inset-0 bg-ink/65 flex items-center justify-center">
              <span className="font-mono text-[11px] tracking-widest uppercase text-paper bg-ink/80 px-3 py-1.5 rounded-full">
                Sold out
              </span>
            </div>
          )}
          {inStock && lowStock && (
            <span className="pointer-events-none absolute top-2.5 right-2.5 font-mono text-[10px] tracking-wide uppercase bg-ink/80 text-copper-bright px-2 py-1 rounded-full">
              {lowStock}
            </span>
          )}
        </div>

        <div className="flex flex-col flex-1 p-3 sm:p-4">
          {product.category_name && (
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1 truncate">
              {product.category_name}
            </p>
          )}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-left font-body text-paper text-sm font-medium leading-snug line-clamp-2 hover:text-copper-bright transition-colors"
          >
            {product.name}
          </button>
          <div className="mt-auto pt-3 flex items-end justify-between gap-2">
            <Price pricing={product.pricing} />
            <AddToCartButton product={product} variant="icon" />
          </div>
        </div>
      </article>

      <ProductDetailOverlay
        product={product}
        open={open}
        onClose={() => setOpen(false)}
        whatsapp={whatsapp}
      />
    </>
  );
}
