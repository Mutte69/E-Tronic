"use client";

import { useDeferredValue, useMemo, useState } from "react";
import ProductCard from "@/components/ProductCard";
import { useShopSearch } from "@/lib/shop-search";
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
  const shared = useShopSearch();
  const [localQuery, setLocalQuery] = useState("");
  const query = shared ? shared.query : localQuery;
  const setQuery = shared ? shared.setQuery : setLocalQuery;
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
      {/* Filters + sort (search lives in the header) */}
      <div className="flex items-center gap-2 mt-3">
        <div className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto no-scrollbar">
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
        <div className="flex items-center gap-3">
          {filtersOn && (
            <button onClick={reset} className="text-copper-bright hover:text-copper">
              Clear
            </button>
          )}
          <label className="relative">
            <span className="sr-only">Sort products</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="appearance-none rounded-full bg-ink border border-line pl-3 pr-7 py-1.5 font-body text-xs font-medium text-paper outline-none focus:border-paper/40"
            >
              <option value="featured">Popular</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Lowest price</option>
              <option value="price-desc">Highest price</option>
            </select>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </label>
        </div>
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
