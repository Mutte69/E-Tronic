"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Product, Category } from "@/lib/types";
import { generateProductCard } from "@/lib/card-generator";
import { compressImage } from "@/lib/compress-image";

const MAX_PHOTOS = 5;

type Photo =
  | { id: string; kind: "existing"; url: string }
  | { id: string; kind: "new"; file: File; preview: string; branded: boolean };

const inputCls =
  "w-full rounded-xl bg-surface-raised border border-line px-3.5 py-3 sm:py-2.5 font-body text-sm text-paper placeholder:text-muted/50 focus:border-copper outline-none transition-colors";
const labelCls = "block font-body text-xs font-medium text-muted mb-1.5";

function toDateInput(iso: string | null | undefined) {
  if (!iso) return "";
  // show the date in Maldives time (UTC+5)
  return new Date(new Date(iso).getTime() + 5 * 3600 * 1000).toISOString().slice(0, 10);
}

export default function ProductForm({
  product,
  action,
  categories = [],
}: {
  product?: Product;
  action: (formData: FormData) => Promise<void> | void;
  categories?: Category[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [busyPhoto, setBusyPhoto] = useState<string | null>(null);

  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product?.price != null ? String(product.price) : "");
  const [salePrice, setSalePrice] = useState(product?.sale_price != null ? String(product.sale_price) : "");
  const [saleEnds, setSaleEnds] = useState(toDateInput(product?.sale_ends_at));
  const [cost, setCost] = useState(product?.cost_price != null ? String(product.cost_price) : "");

  const [photos, setPhotos] = useState<Photo[]>(() =>
    [product?.image_url, ...(product?.images ?? [])]
      .filter((u): u is string => !!u)
      .slice(0, MAX_PHOTOS)
      .map((url, i) => ({ id: `e${i}`, kind: "existing" as const, url }))
  );
  const removedCount = useMemo(() => {
    const original = [product?.image_url, ...(product?.images ?? [])].filter(Boolean) as string[];
    const kept = new Set(photos.filter((p) => p.kind === "existing").map((p) => (p as { url: string }).url));
    return original.filter((u) => !kept.has(u)).length;
  }, [photos, product]);

  // free preview URLs when the form goes away
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(
    () => () => photosRef.current.forEach((p) => p.kind === "new" && URL.revokeObjectURL(p.preview)),
    []
  );

  const priceN = parseFloat(price);
  const saleN = parseFloat(salePrice);
  const costN = parseFloat(cost);
  const hasSale = salePrice.trim() !== "" && Number.isFinite(saleN);
  const saleInvalid = hasSale && Number.isFinite(priceN) && saleN >= priceN;
  const sellingAt = hasSale && !saleInvalid ? saleN : priceN;
  const profit = Number.isFinite(costN) && Number.isFinite(sellingAt) ? sellingAt - costN : null;

  async function addFiles(list: FileList | null) {
    if (!list) return;
    const room = MAX_PHOTOS - photos.length;
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/")).slice(0, room);
    if (Array.from(list).length > room) setError(`Only ${MAX_PHOTOS} photos per product — extra ones were skipped.`);
    setBusyPhoto("adding");
    const prepared = await Promise.all(picked.map((f) => compressImage(f)));
    setBusyPhoto(null);
    setPhotos((prev) => [
      ...prev,
      ...prepared.map((file) => ({
        id: `n${crypto.randomUUID().slice(0, 8)}`,
        kind: "new" as const,
        file,
        preview: URL.createObjectURL(file),
        branded: false,
      })),
    ]);
    if (pickerRef.current) pickerRef.current.value = "";
  }

  function remove(id: string) {
    setPhotos((prev) => {
      const p = prev.find((x) => x.id === id);
      if (p?.kind === "new") URL.revokeObjectURL(p.preview);
      return prev.filter((x) => x.id !== id);
    });
  }

  function move(id: string, dir: -1 | 1) {
    setPhotos((prev) => {
      const i = prev.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function makeCover(id: string) {
    setPhotos((prev) => {
      const p = prev.find((x) => x.id === id);
      return p ? [p, ...prev.filter((x) => x.id !== id)] : prev;
    });
  }

  async function brand(id: string) {
    const p = photos.find((x) => x.id === id);
    if (!p || p.kind !== "new") return;
    if (!name.trim()) {
      setError("Add the item name first, then make the branded card.");
      return;
    }
    setError(null);
    setBusyPhoto(id);
    try {
      const shownPrice = hasSale && !saleInvalid ? salePrice : price || "0";
      const blob = await generateProductCard({ file: p.file, name: name.trim(), price: shownPrice });
      const file = new File([blob], "product-card.jpg", { type: "image/jpeg" });
      URL.revokeObjectURL(p.preview);
      setPhotos((prev) =>
        prev.map((x) => (x.id === id ? { ...x, file, preview: URL.createObjectURL(file), branded: true } : x))
      );
    } catch {
      setError("Couldn't make the branded card — try a different photo.");
    } finally {
      setBusyPhoto(null);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saleInvalid) {
      setError("The sale price must be lower than the normal price.");
      return;
    }
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.delete("photo_picker");
    const plan = photos.map((p) =>
      p.kind === "existing" ? { kind: "existing", url: p.url } : { kind: "new", key: p.id }
    );
    fd.set("photos", JSON.stringify(plan));
    photos.forEach((p) => p.kind === "new" && fd.set(`photo_${p.id}`, p.file));
    startTransition(async () => {
      try {
        await action(fd);
      } catch (err) {
        // a redirect after saving is not an error
        if (err && typeof err === "object" && "digest" in err && String((err as { digest: string }).digest).startsWith("NEXT_REDIRECT")) return;
        setError(err instanceof Error ? err.message : "Couldn't save. Check your connection and try again.");
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 lg:gap-6 items-start pb-24 lg:pb-0">
      <div className="contents lg:block lg:space-y-6">
        {/* Photos */}
        <Card order="order-1" title="Photos" hint={`${photos.length} of ${MAX_PHOTOS}`}>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {photos.map((p, i) => (
              <div key={p.id} className="relative group">
                <div
                  className={`relative aspect-square rounded-xl overflow-hidden border-2 ${
                    i === 0 ? "border-copper" : "border-line"
                  }`}
                >
                  <Image
                    src={p.kind === "existing" ? p.url : p.preview}
                    alt={`Photo ${i + 1}`}
                    fill
                    sizes="160px"
                    className="object-cover"
                    unoptimized={p.kind === "new"}
                  />
                  {busyPhoto === p.id && (
                    <div className="absolute inset-0 bg-ink/70 flex items-center justify-center">
                      <span className="w-5 h-5 rounded-full border-2 border-copper border-t-transparent animate-spin" />
                    </div>
                  )}
                  <span className="absolute top-1.5 left-1.5 font-mono text-[9px] uppercase tracking-wide bg-ink/80 text-paper px-1.5 py-0.5 rounded">
                    {i === 0 ? "Cover" : i + 1}
                  </span>
                  {p.kind === "new" && (
                    <span className="absolute bottom-1.5 left-1.5 font-mono text-[9px] uppercase tracking-wide bg-copper text-ink px-1.5 py-0.5 rounded">
                      {p.branded ? "Branded" : "New"}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(p.id)}
                    className="absolute top-1.5 right-1.5 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-ink/85 text-paper hover:bg-red-600 transition-colors flex items-center justify-center"
                    aria-label={`Delete photo ${i + 1}`}
                    title="Delete this photo"
                  >
                    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
                {i !== 0 && (
                  <button
                    type="button"
                    onClick={() => makeCover(p.id)}
                    className="sm:hidden w-full mt-1.5 rounded-lg border border-line text-paper font-body text-[11px] py-2"
                  >
                    Make cover
                  </button>
                )}
                <div className="hidden sm:flex items-center justify-between gap-1 mt-1.5">
                  <button
                    type="button"
                    onClick={() => move(p.id, -1)}
                    disabled={i === 0}
                    className="w-7 h-7 rounded-lg border border-line text-muted hover:text-paper disabled:opacity-30 text-xs"
                    aria-label="Move left"
                  >
                    ←
                  </button>
                  {i !== 0 ? (
                    <button
                      type="button"
                      onClick={() => makeCover(p.id)}
                      className="flex-1 font-body text-[10px] text-muted hover:text-copper-bright"
                    >
                      Make cover
                    </button>
                  ) : (
                    <span className="flex-1" />
                  )}
                  <button
                    type="button"
                    onClick={() => move(p.id, 1)}
                    disabled={i === photos.length - 1}
                    className="w-7 h-7 rounded-lg border border-line text-muted hover:text-paper disabled:opacity-30 text-xs"
                    aria-label="Move right"
                  >
                    →
                  </button>
                </div>
                {p.kind === "new" && (
                  <button
                    type="button"
                    onClick={() => brand(p.id)}
                    disabled={!!busyPhoto}
                    className="w-full mt-1 rounded-lg border border-copper/50 text-copper-bright hover:bg-copper hover:text-ink transition-colors font-body text-[11px] sm:text-[10px] font-medium py-2 sm:py-1.5 disabled:opacity-50"
                  >
                    {p.branded ? "Re-brand" : "Brand it"}
                  </button>
                )}
              </div>
            ))}

            {photos.length < MAX_PHOTOS && (
              <label
                className="aspect-square rounded-xl border-2 border-dashed border-line hover:border-copper/60 transition-colors flex flex-col items-center justify-center gap-1 cursor-pointer text-muted hover:text-paper"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  addFiles(e.dataTransfer.files);
                }}
              >
                {busyPhoto === "adding" ? (
                  <span className="w-5 h-5 rounded-full border-2 border-copper border-t-transparent animate-spin" />
                ) : (
                  <>
                    <span className="text-2xl leading-none">+</span>
                    <span className="font-body text-xs">Add photos</span>
                  </>
                )}
                <input
                  ref={pickerRef}
                  name="photo_picker"
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => addFiles(e.target.files)}
                />
              </label>
            )}
          </div>
          <p className="font-body text-[11px] text-muted mt-3 leading-relaxed">
            Up to {MAX_PHOTOS} photos · first is the cover · &ldquo;Brand it&rdquo; adds the logo, name and price.
            {removedCount > 0 && (
              <span className="block text-copper-bright mt-1">
                {removedCount} photo{removedCount > 1 ? "s" : ""} will be deleted when you save.
              </span>
            )}
          </p>
        </Card>

        {/* Details */}
        <Card order="order-2" title="Name">
          <input
            id="name"
            name="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
                        aria-label="Item name"
            className={inputCls}
          />
        </Card>

        <Card order="order-4" title="Details">
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls} htmlFor="code">
                  Item code <span className="font-normal">(optional)</span>
                </label>
                <input id="code" name="code" defaultValue={product?.code ?? ""} placeholder="e.g. MTR-01" className={`${inputCls} font-mono`} />
              </div>
              <div>
                <label className={labelCls} htmlFor="category_id">
                  Category
                </label>
                <select id="category_id" name="category_id" defaultValue={product?.category_id ?? ""} className={inputCls}>
                  <option value="">No category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {categories.length === 0 && (
                  <Link href="/admin/categories" className="font-body text-[11px] text-copper-bright mt-1 inline-block">
                    + Create categories
                  </Link>
                )}
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="caption">
                Description <span className="font-normal">(optional)</span>
              </label>
              <textarea id="caption" name="caption" rows={4} defaultValue={product?.caption ?? ""} className={inputCls} />
            </div>
          </div>
        </Card>
      </div>

      <div className="contents lg:block lg:space-y-6 lg:sticky lg:top-24">
        {/* Pricing */}
        <Card order="order-3" title="Price">
          <div className="space-y-4">
            <div>
              <label className={labelCls} htmlFor="price">
                Normal price (MVR)
              </label>
              <input id="price" name="price" type="number" step="0.01" min="0" required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputCls} font-mono text-base`} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="sale_price">
                  Sale price
                </label>
                <input
                  id="sale_price"
                  name="sale_price"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="—"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  className={`${inputCls} font-mono ${saleInvalid ? "border-red-500" : ""}`}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="sale_ends_at">
                  Sale ends
                </label>
                <input
                  id="sale_ends_at"
                  name="sale_ends_at"
                  type="date"
                  value={saleEnds}
                  onChange={(e) => setSaleEnds(e.target.value)}
                  disabled={!hasSale}
                  className={`${inputCls} disabled:opacity-40`}
                />
              </div>
            </div>
            {hasSale && Number.isFinite(priceN) && priceN > 0 && !saleInvalid && (
              <div className="flex flex-wrap gap-1.5">
                <span className="font-body text-[11px] text-copper-bright">
                  −{Math.round(((priceN - saleN) / priceN) * 100)}% off
                </span>
                <span className="font-body text-[11px] text-muted">{saleEnds ? "" : "· no end date"}</span>
              </div>
            )}
            {saleInvalid && <p className="font-body text-[11px] text-red-400">Must be lower than the normal price.</p>}
            <div className="flex flex-wrap gap-1.5">
              {[5, 10, 15, 20, 25].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  disabled={!Number.isFinite(priceN) || priceN <= 0}
                  onClick={() => setSalePrice((Math.round(priceN * (1 - pct / 100) * 100) / 100).toFixed(2))}
                  className="font-mono text-[10px] px-2 py-1 rounded-full border border-line text-muted hover:text-paper hover:border-copper/50 disabled:opacity-30"
                >
                  −{pct}%
                </button>
              ))}
              {hasSale && (
                <button
                  type="button"
                  onClick={() => {
                    setSalePrice("");
                    setSaleEnds("");
                  }}
                  className="font-mono text-[10px] px-2 py-1 rounded-full text-muted hover:text-red-400"
                >
                  Remove sale
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-line">
              <label className={labelCls} htmlFor="cost_price">
                Your cost price <span className="font-normal">(private)</span>
              </label>
              <input id="cost_price" name="cost_price" type="number" step="0.01" min="0" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} className={`${inputCls} font-mono`} />
              {profit != null && (
                <p className={`font-mono text-[11px] mt-1.5 ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                  Profit per item: MVR {profit.toFixed(2)}
                  {sellingAt > 0 && ` (${((profit / sellingAt) * 100).toFixed(0)}%)`}
                </p>
              )}
              <p className="font-body text-[11px] text-muted mt-1">Never shown to customers.</p>
            </div>
          </div>
        </Card>

        {/* Stock & visibility */}
        <Card order="order-5" title="Stock & visibility">
          <div className="space-y-4">
            <div>
              <label className={labelCls} htmlFor="stock_qty">
                Stock on hand <span className="font-normal">(optional)</span>
              </label>
              <input id="stock_qty" name="stock_qty" type="number" step="1" min="0" inputMode="numeric" defaultValue={product?.stock_qty ?? ""} placeholder="Not tracked" className={`${inputCls} font-mono`} />
              <p className="font-body text-[11px] text-muted mt-1">
                Goes down automatically when an invoice is marked paid. Shows &ldquo;sold out&rdquo; at 0.
              </p>
            </div>
            <Toggle name="in_stock" defaultChecked={product?.in_stock ?? true} label="Available to buy" />
            <Toggle name="featured" defaultChecked={product?.featured ?? false} label="Featured on homepage" />
          </div>
        </Card>

        {error && (
          <p className="order-6 font-body text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">{error}</p>
        )}

        <div className="order-7 fixed lg:static inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 flex gap-3 px-4 py-3 lg:p-0 bg-ink/95 lg:bg-transparent backdrop-blur border-t border-line lg:border-0">
          <button
            type="submit"
            disabled={pending || !!busyPhoto}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-copper hover:bg-copper-bright transition-colors text-ink font-body text-base lg:text-sm font-semibold px-5 py-3.5 lg:py-3 disabled:opacity-60"
          >
            {pending && <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />}
            {pending ? "Saving…" : product ? "Save changes" : "Add product"}
          </button>
          <Link
            href="/admin/products"
            className="rounded-xl border border-line text-muted hover:text-paper font-body text-sm px-5 py-3 transition-colors"
          >
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}

function Card({
  title,
  hint,
  order = "",
  children,
}: {
  title: string;
  hint?: string;
  order?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`${order} lg:order-none rounded-2xl border border-line bg-surface p-4 sm:p-5`}>
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="font-display text-base text-paper">{title}</h2>
        {hint && <span className="font-mono text-[10px] text-muted">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Toggle({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-center justify-between gap-3 cursor-pointer">
      <span className="font-body text-sm text-paper">{label}</span>
      <span className="relative inline-flex">
        <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
        <span className="w-10 h-6 rounded-full bg-line peer-checked:bg-copper transition-colors" />
        <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-paper transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}
