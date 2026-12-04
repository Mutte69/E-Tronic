"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart-context";
import { isInStock } from "@/lib/stock";
import type { ShopProduct } from "@/lib/pricing";

export default function AddToCartButton({
  product,
  qty = 1,
  variant = "full",
}: {
  product: ShopProduct;
  qty?: number;
  variant?: "full" | "icon";
}) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  if (!isInStock(product)) {
    if (variant === "icon") return null;
    return (
      <span className="block w-full text-center rounded-xl border border-line text-muted font-body text-sm py-3">
        Out of stock
      </span>
    );
  }

  function add(e: React.MouseEvent) {
    e.stopPropagation();
    addItem(
      {
        product_id: product.id,
        name: product.name,
        price: product.pricing.price,
        original_price: product.pricing.original,
      },
      qty
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={add}
        className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-90 ${
          added ? "bg-paper text-ink" : "bg-copper text-ink hover:bg-copper-bright"
        }`}
        aria-label={`Add ${product.name} to cart`}
      >
        {added ? (
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="m5 12 5 5 9-10" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={add}
      className={`w-full rounded-xl font-body text-sm font-semibold py-3 transition-all active:scale-[0.98] ${
        added ? "bg-paper text-ink" : "bg-copper text-ink hover:bg-copper-bright"
      }`}
    >
      {added ? "Added to cart ✓" : "Add to cart"}
    </button>
  );
}
