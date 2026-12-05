"use client";

import { useState } from "react";
import Image from "next/image";
import ProductDetailOverlay from "@/components/ProductDetailOverlay";
import Price, { DiscountBadge } from "@/components/Price";
import type { ShopProduct } from "@/lib/pricing";

export default function FeaturedRail({
  products,
  whatsapp,
}: {
  products: ShopProduct[];
  whatsapp?: string | null;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (products.length === 0) return null;
  const openProduct = products.find((p) => p.id === openId) ?? null;

  return (
    <section className="mx-auto max-w-6xl pt-5 sm:pt-8" aria-label="Featured products">
      <h2 className="px-4 sm:px-8 font-display text-xl sm:text-2xl mb-3">Featured</h2>
      <div className="flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar px-4 sm:px-8 pb-1 scroll-px-4 sm:scroll-px-8">
        {products.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOpenId(p.id)}
            className="group snap-start shrink-0 w-[68%] sm:w-[260px] text-left"
            aria-label={`View ${p.name}`}
          >
            <div className="relative aspect-square rounded-2xl overflow-hidden bg-surface transition-shadow duration-300 group-hover:shadow-[0_10px_30px_-12px_rgba(0,0,0,0.18)]">
              {p.gallery[0] && (
                <Image
                  src={p.gallery[0]}
                  alt={p.name}
                  fill
                  sizes="(max-width: 640px) 70vw, 260px"
                  className="object-cover"
                  priority={i < 2}
                />
              )}
              <div className="pointer-events-none absolute bottom-2.5 left-2.5">
                <DiscountBadge pricing={p.pricing} />
              </div>
            </div>
            <p className="mt-2.5 px-0.5 font-body text-sm font-medium text-paper leading-snug line-clamp-1">{p.name}</p>
            <div className="px-0.5 mt-0.5">
              <Price pricing={p.pricing} />
            </div>
          </button>
        ))}
      </div>

      {openProduct && (
        <ProductDetailOverlay
          product={openProduct}
          open={!!openProduct}
          onClose={() => setOpenId(null)}
          whatsapp={whatsapp}
        />
      )}
    </section>
  );
}
