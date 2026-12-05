"use client";

import { useDeferredValue, useMemo, useState } from "react";
import ProductCard from "@/components/ProductCard";
import type { Category } from "@/lib/types";
import type { ShopProduct } from "@/lib/pricing";
import { isInStock } from "@/lib/stock";

type Sort = "featured" | "newest" | "price-asc" | "price-desc";

function normalize(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export default function ProductBrowser({
  products,
  categories,
  whatsapp,
}: {
  products: ShopProduct[];
  categories: Category[];
  whatsapp?: string | null;
}) {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string>("all");
  const [sort, setSort] = useState<Sort>("featured");
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [hideSoldOut, setHideSoldOut] = useState(false);
  const deferredQuery = useDeferredValue(query);

  const searchIndex = useMemo(
    () =>
      new Map(
        products.map((p) => [
          p.id,
          normalize([p.name, p.code, p.caption, p.category_name].filter(Boolean).join(" ")),
        ])
      ),
    [products]
  );

  const filtered = useMemo(() => {
    const words = normalize(deferredQuery).split(" ").filter(Boolean);
    let list = products.filter((p) => {
      if (activeId !== "all" && p.category_id !== activeId) return false;
      if (onlyDeals && !p.pricing.original) return false;
      if (hideSoldOut && !isInStock(p)) return false;
      if (words.length === 0) return true;
      const hay = searchIndex.get(p.id) ?? "";
      return words.every((w) => hay.includes(w));
    });
    list = [...list];
    if (sort === "price-asc") list.sort((a, b) => a.pricing.price - b.pricing.price);
    else if (sort === "price-desc") list.sort((a, b) => b.pricing.price - a.pricing.price);
    else if (sort === "newest") list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    else
      list.sort(
        (a, b) =>
          Number(isInStock(b)) - Number(isInStock(a)) ||
          Number(b.featured) - Number(a.featured) ||
          a.sort_order - b.sort_order ||
          b.created_at.localeCompare(a.created_at)
      );
    return list;
  }, [products, activeId, onlyDeals, hideSoldOut, deferredQuery, sort, searchIndex]);

  const usedCategoryIds = new Set(products.map((p) => p.category_id).filter(Boolean));
  const visibleCategories = categories.filter((c) => usedCategoryIds.has(c.id));
  const dealCount = products.filter((p) => p.pricing.original).length;
  const filtersOn = query || activeId !== "all" || onlyDeals || hideSoldOut;

  function reset() {
    setQuery("");
    setActiveId("all");
    setOnlyDeals(false);
    setHideSoldOut(false);
  }

  return (
    <div>
      {/* Search + sort */}
      <div className="sticky top-16 [[data-header=hidden]_&]:-translate-y-[calc(100%+4rem)] transition-transform duration-300 ease-out will-change-transform z-30 -mx-4 sm:mx-0 px-4 sm:px-0 py-3 bg-ink/70 backdrop-blur-2xl backdrop-saturate-[1.8]">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search products</span>
            <svg viewBox="0 0 24 24" className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, codes…"
              className="w-full rounded-xl bg-surface border border-line pl-10 pr-9 py-3 font-body text-sm text-paper placeholder:text-muted/70 focus:border-copper outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-muted hover:text-paper flex items-center justify-center"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </label>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="rounded-xl bg-surface border border-line px-3 font-body text-sm text-paper outline-none focus:border-copper w-[6.5rem] sm:w-auto"
            aria-label="Sort products"
          >
            <option value="featured">Popular</option>
            <option value="newest">Newest</option>
            <option value="price-asc">Price ↑</option>
            <option value="price-desc">Price ↓</option>
          </select>
        </div>

        <div className="flex items-center gap-2 mt-3 overflow-x-auto no-scrollbar">
          <Chip active={activeId === "all"} onClick={() => setActiveId("all")}>
            All
          </Chip>
          {dealCount > 0 && (
            <Chip active={onlyDeals} onClick={() => setOnlyDeals((v) => !v)} accent>
              Deals ({dealCount})
            </Chip>
          )}
          {visibleCategories.map((c) => (
            <Chip key={c.id} active={activeId === c.id} onClick={() => setActiveId(activeId === c.id ? "all" : c.id)}>
              {c.name}
            </Chip>
          ))}
          <Chip active={hideSoldOut} onClick={() => setHideSoldOut((v) => !v)}>
            In stock only
          </Chip>
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 mb-4 font-body text-xs text-muted">
        <span>
          {filtered.length} {filtered.length === 1 ? "product" : "products"}
        </span>
        {filtersOn && (
          <button onClick={reset} className="text-copper-bright hover:text-copper">
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center border border-dashed border-line rounded-2xl py-14 px-6">
          <p className="font-display text-lg text-paper mb-1">Nothing found</p>
          <p className="font-body text-sm text-muted mb-4">
            Try another word, or message us — we may have it in the shop.
          </p>
          <button onClick={reset} className="font-body text-sm text-copper-bright hover:text-copper">
            Show all products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8">
          {filtered.map((p, i) => (
            <div key={p.id} className="animate-fade-in-up" style={{ animationDelay: `${Math.min(i * 40, 320)}ms` }}>
              <ProductCard product={p} whatsapp={whatsapp} priority={i < 4} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
  accent = false,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 font-body text-[13px] font-medium px-4 py-2 rounded-full border transition-colors ${
        active
          ? accent
            ? "bg-copper text-ink border-copper"
            : "bg-paper text-ink border-paper"
          : accent
          ? "border-copper/40 bg-copper/5 text-copper-bright hover:bg-copper/10"
          : "border-line bg-ink text-paper hover:border-paper/40"
      }`}
    >
      {children}
    </button>
  );
}
