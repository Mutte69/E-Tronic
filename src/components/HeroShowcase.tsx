"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import ProductDetailOverlay from "@/components/ProductDetailOverlay";
import Price, { DiscountBadge } from "@/components/Price";
import type { ShopProduct } from "@/lib/pricing";

const ROTATE_MS = 4500;

export default function HeroShowcase({
  products,
  whatsapp,
}: {
  products: ShopProduct[];
  whatsapp?: string | null;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (paused || detailOpen || products.length <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % products.length), ROTATE_MS);
    return () => clearInterval(t);
  }, [paused, detailOpen, products.length]);

  if (products.length === 0) return null;
  const current = products[index];
  const go = (d: number) => setIndex((i) => (i + d + products.length) % products.length);

  return (
    <div
      className="relative w-full h-full bg-surface"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        if (touchX.current != null) {
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        }
        touchX.current = null;
      }}
    >
      <button
        onClick={() => setDetailOpen(true)}
        className="absolute inset-x-0 top-0 bottom-16 block w-full text-left cursor-pointer"
        aria-label={`View ${current.name}`}
      >
        {products.map((p, i) => (
          <div
            key={p.id}
            className={`absolute inset-0 transition-all duration-700 ${i === index ? "opacity-100 scale-100" : "opacity-0 scale-[1.03]"}`}
          >
            {p.gallery[0] ? (
              <Image src={p.gallery[0]} alt={p.name} fill sizes="(max-width: 768px) 100vw, 45vw" className="object-contain p-4" priority={i === 0} />
            ) : (
              <div className="w-full h-full bg-surface-raised" />
            )}
          </div>
        ))}
      </button>

      <div className="pointer-events-none absolute top-4 left-4 flex gap-2">
        <span className="font-body text-[11px] font-semibold bg-ink/90 backdrop-blur text-paper px-2.5 py-1 rounded-md shadow-sm">
          Featured
        </span>
        <DiscountBadge pricing={current.pricing} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-ink border-t border-line" />
      <div className="pointer-events-none absolute bottom-0 left-4 right-24 h-16 flex flex-col justify-center">
        <p className="font-body text-sm text-paper font-semibold truncate">{current.name}</p>
        <Price pricing={current.pricing} />
      </div>

      {products.length > 1 && (
        <div className="absolute bottom-0 h-16 right-4 flex items-center gap-1.5">
          {products.map((p, i) => (
            <button
              key={p.id}
              onClick={() => setIndex(i)}
              aria-label={`Show ${p.name}`}
              className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-paper" : "w-1.5 bg-paper/25"}`}
            />
          ))}
        </div>
      )}

      <ProductDetailOverlay product={current} open={detailOpen} onClose={() => setDetailOpen(false)} whatsapp={whatsapp} />
    </div>
  );
}
