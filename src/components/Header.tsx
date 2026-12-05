"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart-context";
import { useShopSearch } from "@/lib/shop-search";

export default function Header() {
  const { count, openCart, lastAddedAt } = useCart();
  const [bump, setBump] = useState(false);
  const search = useShopSearch();

  // Hide on scroll down, slide back on a small scroll up.
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let upBy = 0;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (y < 80) {
        upBy = 0;
        setHidden(false);
      } else if (dy > 0) {
        upBy = 0;
        // keep everything in view while someone is typing a search
        const typing = (document.activeElement as HTMLElement | null)?.tagName === "INPUT";
        if (y > 140 && !typing) setHidden(true);
      } else if (dy < 0) {
        upBy -= dy;
        if (upBy > 24) setHidden(false);
      }
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.header = hidden ? "hidden" : "shown";
  }, [hidden]);

  useEffect(() => {
    if (!lastAddedAt) return;
    setBump(true);
    const t = setTimeout(() => setBump(false), 400);
    return () => clearTimeout(t);
  }, [lastAddedAt]);

  return (
    <header
      className={`sticky top-0 z-40 border-b border-white/40 bg-ink/55 backdrop-blur-2xl backdrop-saturate-[1.8] shadow-[0_1px_0_rgba(0,0,0,0.04),0_8px_24px_-16px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-out will-change-transform ${
        hidden ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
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
            className={`relative flex items-center gap-2 rounded-full bg-ink/60 border border-line/80 hover:border-copper/60 px-3.5 py-2 text-paper transition-colors ${bump ? "animate-pop" : ""}`}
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
      {search && (
        <div className="mx-auto max-w-6xl px-4 sm:px-8 pb-3">
          <label className="relative block">
            <span className="sr-only">Search products</span>
            <svg viewBox="0 0 24 24" className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={search.query}
              onChange={(e) => {
                const wasEmpty = !search.query;
                search.setQuery(e.target.value);
                if (wasEmpty && e.target.value) {
                  const el = document.getElementById("products");
                  if (el && el.getBoundingClientRect().top > 140) el.scrollIntoView({ behavior: "smooth" });
                }
              }}
              enterKeyHint="search"
              placeholder="Search products, codes…"
              className="w-full rounded-xl bg-surface/80 border border-line pl-10 pr-10 py-2.5 font-body text-sm text-paper placeholder:text-muted/80 focus:border-paper/40 focus:bg-ink outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {search.query && (
              <button
                type="button"
                onClick={() => search.setQuery("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full text-muted hover:text-paper flex items-center justify-center"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </label>
        </div>
      )}
    </header>
  );
}
