"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { deleteProduct, quickUpdateProduct, toggleFeatured, toggleInStock } from "@/app/admin/actions";
import { getPriceInfo, formatMVR } from "@/lib/pricing";
import type { Category, Product, Promotion } from "@/lib/types";

type Filter = "all" | "sale" | "low" | "out" | "featured" | "nophoto";

export default function ProductManager({
  products,
  categories,
  promotions,
}: {
  products: Product[];
  categories: Category[];
  promotions: Promotion[];
}) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [filter, setFilter] = useState<Filter>("all");
  const catNames = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const isOut = (p: Product) => (p.stock_qty != null ? p.stock_qty <= 0 : !p.in_stock);
  const isLow = (p: Product) => p.stock_qty != null && p.stock_qty > 0 && p.stock_qty <= 3;
  const onSale = (p: Product) => getPriceInfo(p, promotions).original != null;
  const noPhoto = (p: Product) => !p.image_url;

  const counts = {
    all: products.length,
    sale: products.filter(onSale).length,
    low: products.filter(isLow).length,
    out: products.filter(isOut).length,
    featured: products.filter((p) => p.featured).length,
    nophoto: products.filter(noPhoto).length,
  };

  const list = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return products.filter((p) => {
      if (cat !== "all" && (cat === "none" ? p.category_id : p.category_id !== cat)) return false;
      if (filter === "sale" && !onSale(p)) return false;
      if (filter === "low" && !isLow(p)) return false;
      if (filter === "out" && !isOut(p)) return false;
      if (filter === "featured" && !p.featured) return false;
      if (filter === "nophoto" && !noPhoto(p)) return false;
      if (!words.length) return true;
      const hay = `${p.name} ${p.code ?? ""} ${p.caption ?? ""} ${catNames.get(p.category_id ?? "") ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, query, cat, filter, catNames, promotions]);

  const tabs: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "sale", label: "On sale" },
    { key: "low", label: "Low stock" },
    { key: "out", label: "Out of stock" },
    { key: "featured", label: "Featured" },
    { key: "nophoto", label: "No photo" },
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row gap-2 mb-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or code…"
          className="flex-1 rounded-xl bg-surface border border-line px-4 py-2.5 font-body text-sm text-paper placeholder:text-muted/60 focus:border-copper outline-none"
        />
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="rounded-xl bg-surface border border-line px-3 py-2.5 font-body text-sm text-paper outline-none focus:border-copper"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="none">No category</option>
        </select>
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-4">
        {tabs.map((t) =>
          t.key !== "all" && counts[t.key] === 0 ? null : (
            <button
              key={t.key}
              onClick={() => setFilter(t.key)}
              className={`shrink-0 font-body text-xs px-3 py-1.5 rounded-full border transition-colors ${
                filter === t.key ? "bg-copper text-ink border-copper" : "border-line text-muted hover:text-paper"
              }`}
            >
              {t.label} <span className="opacity-70">{counts[t.key]}</span>
            </button>
          )
        )}
      </div>

      {list.length === 0 ? (
        <p className="font-body text-sm text-muted border border-dashed border-line rounded-2xl p-10 text-center">
          {products.length === 0 ? "No products yet — add your first one." : "No products match."}
        </p>
      ) : (
        <div className="space-y-2">
          {list.map((p) => (
            <Row key={p.id} product={p} promotions={promotions} categories={categories} category={catNames.get(p.category_id ?? "")} />
          ))}
        </div>
      )}
    </div>
  );
}

function Row({
  product: p,
  promotions,
  categories,
  category,
}: {
  product: Product;
  promotions: Promotion[];
  categories: Category[];
  category?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(p.price));
  const [sale, setSale] = useState(p.sale_price != null ? String(p.sale_price) : "");
  const [stock, setStock] = useState(p.stock_qty != null ? String(p.stock_qty) : "");
  const [cat, setCat] = useState(p.category_id ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const info = getPriceInfo(p, promotions);
  const photoCount = [p.image_url, ...(p.images ?? [])].filter(Boolean).length;
  const out = p.stock_qty != null ? p.stock_qty <= 0 : !p.in_stock;

  function save() {
    setMsg(null);
    start(async () => {
      const res = await quickUpdateProduct(p.id, {
        price: price.trim() === "" ? null : parseFloat(price),
        sale_price: sale.trim() === "" ? null : parseFloat(sale),
        stock_qty: stock.trim() === "" ? null : parseFloat(stock),
        category_id: cat || null,
      });
      if (res.ok) {
        setEditing(false);
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      } else setMsg(res.error);
    });
  }

  const field =
    "w-full rounded-xl bg-surface-raised border border-line px-3 py-3 sm:py-2 font-mono text-sm text-paper focus:border-copper outline-none";

  return (
    <div className={`rounded-2xl border bg-surface p-3 transition-colors ${editing ? "border-copper/50" : "border-line"}`}>
      <div className="flex items-center gap-3">
        <Link href={`/admin/products/${p.id}/edit`} className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-surface-raised shrink-0">
          {p.image_url ? (
            <Image src={p.image_url} alt={p.name} fill sizes="64px" className="object-cover" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] text-muted">no photo</span>
          )}
          {photoCount > 1 && (
            <span className="absolute bottom-0.5 right-0.5 font-mono text-[9px] bg-ink/80 text-paper px-1 rounded">{photoCount}</span>
          )}
        </Link>

        <div className="flex-1 min-w-0">
          <Link href={`/admin/products/${p.id}/edit`} className="block font-body text-sm text-paper truncate hover:text-copper-bright">
            {p.name}
          </Link>
          <p className="font-mono text-[10px] text-muted truncate">
            {[p.code, category].filter(Boolean).join(" · ") || "—"}
          </p>
          <div className="flex items-baseline flex-wrap gap-x-2 mt-0.5">
            <span className={`font-mono text-sm ${info.original ? "text-copper-bright" : "text-paper"}`}>{formatMVR(info.price)}</span>
            {info.original != null && (
              <>
                <span className="font-mono text-[11px] text-muted line-through">{formatMVR(info.original)}</span>
                <span className="font-mono text-[10px] text-copper-bright">
                  −{info.percentOff}% {info.label !== "Sale" ? `· ${info.label}` : ""}
                </span>
              </>
            )}
            {p.cost_price != null && (
              <span className="font-mono text-[10px] text-muted">cost {p.cost_price.toFixed(2)}</span>
            )}
          </div>
        </div>

        <div className="hidden sm:flex flex-col items-end gap-1 shrink-0">
          <span
            className={`font-mono text-[11px] ${
              out ? "text-red-400" : p.stock_qty != null && p.stock_qty <= 3 ? "text-copper-bright" : "text-muted"
            }`}
          >
            {out ? "Out of stock" : p.stock_qty != null ? `${p.stock_qty} in stock` : "In stock"}
          </span>
          {p.featured && <span className="font-mono text-[10px] text-copper-bright">★ Featured</span>}
          {saved && <span className="font-mono text-[10px] text-emerald-400">Saved ✓</span>}
        </div>

        <button
          onClick={() => setEditing((v) => !v)}
          className={`shrink-0 rounded-xl border px-4 py-2.5 font-body text-sm transition-colors ${
            editing ? "border-copper text-copper-bright" : "border-line text-paper hover:border-copper/50"
          }`}
        >
          {editing ? "Close" : "Edit"}
        </button>
      </div>

      {editing && (
        <div className="mt-3 pt-3 border-t border-line">
          {categories.length > 0 && (
            <label className="block mb-2">
              <span className="block font-body text-xs text-muted mb-1">Category</span>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                className="w-full rounded-xl bg-surface-raised border border-line px-3 py-3 sm:py-2 font-body text-sm text-paper focus:border-copper outline-none"
              >
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {categories.length === 0 && (
            <Link href="/admin/categories" className="inline-block mb-2 font-body text-xs text-copper-bright">
              Add categories →
            </Link>
          )}
          <div className="grid grid-cols-3 gap-2">
            <label>
              <span className="block font-body text-xs text-muted mb-1">Price</span>
              <input value={price} onChange={(e) => setPrice(e.target.value)} type="number" step="0.01" min="0" inputMode="decimal" className={field} />
            </label>
            <label>
              <span className="block font-body text-xs text-muted mb-1">Sale price</span>
              <input value={sale} onChange={(e) => setSale(e.target.value)} type="number" step="0.01" min="0" inputMode="decimal" placeholder="—" className={field} />
            </label>
            <label>
              <span className="block font-body text-xs text-muted mb-1">Stock</span>
              <input value={stock} onChange={(e) => setStock(e.target.value)} type="number" step="1" min="0" inputMode="numeric" placeholder="—" className={field} />
            </label>
          </div>
          {msg && <p className="font-body text-xs text-red-400 mt-2">{msg}</p>}
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button
              onClick={save}
              disabled={pending}
              className="rounded-xl bg-copper hover:bg-copper-bright text-ink font-body text-sm font-semibold px-6 py-2.5 disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save"}
            </button>
            <button
              onClick={() => start(() => toggleInStock(p.id, !p.in_stock))}
              disabled={pending}
              className="rounded-xl border border-line text-muted hover:text-paper font-body text-xs px-3 py-2.5"
            >
              {p.in_stock ? "Mark unavailable" : "Mark available"}
            </button>
            <button
              onClick={() => start(() => toggleFeatured(p.id, !p.featured))}
              disabled={pending}
              className="rounded-xl border border-line text-muted hover:text-paper font-body text-xs px-3 py-2.5"
            >
              {p.featured ? "Unfeature" : "★ Feature"}
            </button>
            <Link
              href={`/admin/products/${p.id}/edit`}
              className="rounded-xl border border-line text-muted hover:text-paper font-body text-xs px-3 py-2.5"
            >
              Photos & details
            </Link>
            <button
              onClick={() => {
                if (confirm(`Delete "${p.name}" and its photos? This can't be undone.`)) {
                  start(() => deleteProduct(p.id));
                }
              }}
              disabled={pending}
              className="ml-auto rounded-lg text-red-400 hover:bg-red-500/10 font-body text-xs px-3 py-2"
            >
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
