"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import AddToCartButton from "@/components/AddToCartButton";
import PhotoCarousel from "@/components/PhotoCarousel";
import Price, { DiscountBadge } from "@/components/Price";
import { isInStock, lowStockLabel } from "@/lib/stock";
import type { ShopProduct } from "@/lib/pricing";

export default function ProductDetailOverlay({
  product,
  open,
  onClose,
  whatsapp,
}: {
  product: ShopProduct | null;
  open: boolean;
  onClose: () => void;
  whatsapp?: string | null;
}) {
  const [mounted, setMounted] = useState(false);
  const [qty, setQty] = useState(1);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (open) setQty(1);
  }, [open, product?.id]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted || !product || !open) return null;

  const inStock = isInStock(product);
  const lowStock = lowStockLabel(product);
  const waLink = whatsapp
    ? `https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
        `Hi, I'm interested in: ${product.name}${product.code ? ` (${product.code})` : ""}`
      )}`
    : null;
  const endsAt = product.pricing.endsAt ? new Date(product.pricing.endsAt) : null;

  const view = (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={product.name}>
      <button className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-label="Close" />

      <div className="relative w-full sm:max-w-4xl max-h-[94vh] overflow-y-auto bg-surface border border-line rounded-t-3xl sm:rounded-3xl animate-sheet-up">
        <div className="sm:hidden sticky top-0 z-20 flex justify-center pt-2 pb-1 bg-surface/90 backdrop-blur">
          <span className="w-10 h-1 rounded-full bg-line" />
        </div>
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-ink/80 backdrop-blur text-paper flex items-center justify-center hover:bg-ink transition-colors"
          aria-label="Close"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>

        <div className="grid sm:grid-cols-2">
          <div className="sm:p-5">
            <div className="sm:rounded-2xl overflow-hidden relative">
              <PhotoCarousel
                urls={product.gallery}
                alt={product.name}
                sizes="(max-width: 640px) 100vw, 450px"
                className="aspect-square"
                fit="contain"
                thumbnails
                keyboard
                priority
              />
              <div className="pointer-events-none absolute top-3 left-3">
                <DiscountBadge pricing={product.pricing} />
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-8 sm:pl-3 flex flex-col">
            {product.category_name && (
              <p className="font-mono text-[11px] uppercase tracking-widest text-copper-bright mb-2">
                {product.category_name}
              </p>
            )}
            <h2 className="font-display text-2xl sm:text-3xl text-paper leading-tight mb-1">{product.name}</h2>
            {product.code && <p className="font-mono text-xs text-muted mb-4">Code: {product.code}</p>}

            <div className="mb-2">
              <Price pricing={product.pricing} size="lg" />
            </div>
            {product.pricing.label && (
              <p className="font-body text-xs text-copper-bright mb-4">
                {product.pricing.label}
                {endsAt && ` · ends ${endsAt.toLocaleDateString(undefined, { day: "numeric", month: "short" })}`}
              </p>
            )}

            {product.caption && (
              <p className="font-body text-muted text-sm leading-relaxed whitespace-pre-line mb-6">{product.caption}</p>
            )}

            <div className="mt-auto space-y-3">
              {!inStock ? (
                <p className="font-mono text-xs uppercase tracking-wide text-muted">Currently out of stock</p>
              ) : (
                <>
                  {lowStock && (
                    <p className="font-mono text-xs uppercase tracking-wide text-copper-bright">{lowStock}</p>
                  )}
                  <div className="flex items-center gap-3">
                    <div className="flex items-center rounded-xl border border-line">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="w-10 h-11 text-paper text-lg"
                        aria-label="Less"
                      >
                        −
                      </button>
                      <span className="w-8 text-center font-mono text-sm">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(product.stock_qty ?? 999, q + 1))}
                        className="w-10 h-11 text-paper text-lg"
                        aria-label="More"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex-1">
                      <AddToCartButton product={product} qty={qty} />
                    </div>
                  </div>
                </>
              )}
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full rounded-xl border border-line text-paper hover:border-copper/50 transition-colors font-body text-sm py-3"
                >
                  <WhatsAppIcon /> Ask about this item
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(view, document.body);
}

export function WhatsAppIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.56-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.2 4.24-9.44 9.45-9.44a9.38 9.38 0 0 1 6.68 2.77 9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.45 9.44m8.04-17.48A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.7l6.1-1.6a11.33 11.33 0 0 0 5.37 1.36h.01c6.27 0 11.37-5.1 11.37-11.36 0-3.04-1.18-5.89-3.33-8.04" />
    </svg>
  );
}
