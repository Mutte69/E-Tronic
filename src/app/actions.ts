"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { buildOrderMessage, buildWhatsAppLink } from "@/lib/whatsapp";
import { getLivePromotions, getPublicProducts } from "@/lib/catalog";
import { getPriceInfo } from "@/lib/pricing";
import type { CartLineItem, Quotation } from "@/lib/types";

const MAX_QTY = 999;
const MAX_LINES = 50;

function parseCartItems(raw: unknown): { product_id: string; qty: number }[] {
  if (!Array.isArray(raw)) return [];
  const merged = new Map<string, number>();
  for (const entry of raw.slice(0, MAX_LINES)) {
    const id = typeof entry?.product_id === "string" ? entry.product_id : "";
    const qty = Math.floor(Number(entry?.qty));
    if (!id || !Number.isFinite(qty) || qty < 1) continue;
    merged.set(id, Math.min(MAX_QTY, (merged.get(id) ?? 0) + qty));
  }
  return Array.from(merged, ([product_id, qty]) => ({ product_id, qty }));
}

/**
 * Rebuilds the cart from the database: real names, real prices, current
 * sale/promotion discounts. Anything the browser sends about prices is
 * ignored, and items that no longer exist are dropped.
 */
async function priceCart(
  supabase: Awaited<ReturnType<typeof createClient>>,
  raw: unknown
): Promise<CartLineItem[]> {
  const wanted = parseCartItems(raw);
  if (wanted.length === 0) return [];
  const [products, promotions] = await Promise.all([
    getPublicProducts(supabase, wanted.map((w) => w.product_id)),
    getLivePromotions(supabase),
  ]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines: CartLineItem[] = [];
  for (const w of wanted) {
    const p = byId.get(w.product_id);
    if (!p) continue;
    const info = getPriceInfo(p, promotions);
    lines.push({
      product_id: p.id,
      name: p.name,
      price: info.price,
      qty: w.qty,
      original_price: info.original,
    });
  }
  return lines;
}

function clean(value: FormDataEntryValue | null | undefined, max = 300) {
  return String(value ?? "").trim().slice(0, max);
}

export async function createOrder(formData: FormData) {
  const customerName = clean(formData.get("customer_name"), 120);
  const customerPhone = clean(formData.get("customer_phone"), 40);
  const customerAddress = clean(formData.get("customer_address"), 300);

  // honeypot — a hidden field real customers never see or fill
  if (clean(formData.get("website"))) redirect("/?order_saved=1#products");

  // reject submissions that happen implausibly fast (bots)
  const renderedAt = Number(formData.get("form_rendered_at") ?? 0);
  if (renderedAt && Date.now() - renderedAt < 2000) redirect("/?order_saved=1#products");

  let rawItems: unknown = [];
  try {
    rawItems = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    rawItems = [];
  }

  if (!customerName || !customerPhone || !customerAddress) redirect("/?order_error=1#products");

  const supabase = await createClient();
  const items = await priceCart(supabase, rawItems);
  if (items.length === 0) redirect("/?order_error=1#products");

  const subtotal = Math.round(items.reduce((sum, i) => sum + i.price * i.qty, 0) * 100) / 100;

  const [{ error }, { data: settings }] = await Promise.all([
    supabase.from("orders").insert({
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_address: customerAddress,
      items,
      subtotal,
    }),
    supabase.from("settings").select("whatsapp").eq("id", 1).single(),
  ]);

  if (error) {
    console.error("order insert failed:", error.message);
    redirect("/?order_error=1#products");
  }

  const message = buildOrderMessage({ items, subtotal, customerName, customerPhone, customerAddress });

  const waNumber = settings?.whatsapp ?? "";
  if (!waNumber) redirect("/?order_saved=1#products");

  redirect(buildWhatsAppLink(waNumber, message));
}

export async function createPublicQuotation({
  items,
  customerName,
  customerPhone,
  customerTin,
  formRenderedAt,
  honeypot,
}: {
  items: CartLineItem[];
  customerName: string;
  customerPhone: string;
  customerTin: string;
  formRenderedAt: number;
  honeypot: string;
}): Promise<{ ok: true; quotation: Quotation } | { ok: false; error: string }> {
  if (honeypot?.trim()) return { ok: false, error: "Could not create quotation." };
  if (formRenderedAt && Date.now() - formRenderedAt < 2000) {
    return { ok: false, error: "Could not create quotation." };
  }

  const name = clean(customerName, 120);
  const phone = clean(customerPhone, 40);
  const tin = clean(customerTin, 40);
  if (!name || !phone) return { ok: false, error: "Please fill in your name and contact number." };

  const supabase = await createClient();
  const priced = await priceCart(supabase, items);
  if (priced.length === 0) {
    return { ok: false, error: "Your cart is empty or the items are no longer available." };
  }

  const verifiedItems = priced.map((i) => ({
    product_id: i.product_id,
    name: i.name,
    price: i.price,
    cost_price: null,
    qty: i.qty,
  }));
  const subtotal = Math.round(verifiedItems.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100;

  const { data, error } = await supabase.rpc("create_customer_quotation", {
    p_customer_name: name,
    p_customer_phone: phone,
    p_items: verifiedItems,
    p_subtotal: subtotal,
    p_customer_tin: tin || null,
  });

  if (error) {
    console.error("create_customer_quotation failed:", error.message);
    return { ok: false, error: "Could not create the quotation. Please try again or message us." };
  }
  if (!data || data.length === 0) {
    return { ok: false, error: "Something went wrong creating your quotation. Please try again." };
  }

  return { ok: true, quotation: data[0] as Quotation };
}
