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
      <article className="group relative flex flex-col h-full">
        <div className="relative rounded-2xl overflow-hidden bg-surface transition-shadow duration-300 group-hover:shadow-[0_10px_30px_-12px_rgba(0,0,0,0.18)]">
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
              <span className="font-body text-[11px] font-medium bg-ink/90 backdrop-blur text-paper px-2 py-0.5 rounded-md shadow-sm">
                Featured
              </span>
            )}
          </div>
          {!inStock && (
            <div className="pointer-events-none absolute inset-0 bg-ink/65 flex items-center justify-center">
              <span className="font-body text-xs font-semibold text-paper bg-ink px-3 py-1.5 rounded-full shadow-sm">
                Sold out
              </span>
            </div>
          )}
          {inStock && lowStock && (
            <span className="pointer-events-none absolute top-2.5 right-2.5 font-body text-[11px] font-medium bg-ink/90 text-copper-bright px-2 py-0.5 rounded-md shadow-sm">
              {lowStock}
            </span>
          )}
        </div>

        <div className="flex flex-col flex-1 pt-2.5 px-0.5">
          {product.category_name && (
            <p className="font-body text-[11px] text-muted mb-0.5 truncate">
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
          <div className="mt-auto pt-2 flex items-center justify-between gap-2">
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
