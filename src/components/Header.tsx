"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart-context";

export default function Header() {
  const { count, openCart, lastAddedAt } = useCart();
  const [bump, setBump] = useState(false);

  useEffect(() => {
    if (!lastAddedAt) return;
    setBump(true);
    const t = setTimeout(() => setBump(false), 400);
    return () => clearTimeout(t);
  }, [lastAddedAt]);

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ink/95 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="relative w-28 sm:w-32 h-8 shrink-0" aria-label="E Tronic home">
          <Image src="/etronic-logo-black.png" alt="E Tronic" fill sizes="128px" className="object-contain object-left" priority />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2 font-body text-sm">
          <Link href="/#products" className="hidden sm:block px-3 py-2 rounded-lg text-muted hover:text-paper transition-colors">
            Shop
          </Link>
          <Link href="/#contact" className="px-3 py-2 rounded-lg text-muted hover:text-paper transition-colors">
            Contact
          </Link>
          <button
            type="button"
            onClick={openCart}
            className={`relative flex items-center gap-2 rounded-full bg-surface border border-line hover:border-copper/60 px-3.5 py-2 text-paper transition-colors ${bump ? "animate-pop" : ""}`}
            aria-label={`Open cart, ${count} items`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 7h12l-1 13H7L6 7Z" strokeLinejoin="round" />
              <path d="M9 7a3 3 0 0 1 6 0" />
            </svg>
            <span className="hidden sm:inline">Cart</span>
            {count > 0 && (
              <span className="min-w-[20px] h-5 px-1 rounded-full bg-copper text-ink font-body text-[11px] font-semibold flex items-center justify-center">
                {count}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
