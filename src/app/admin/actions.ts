"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function parsePrice(value: FormDataEntryValue | null): number {
  const n = parseFloat(String(value ?? "0"));
  return Number.isFinite(n) ? n : 0;
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/admin/login?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

const BUCKET = "product-images";
const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Every admin action checks the person is logged in before doing anything. */
async function requireUser(supabase: Supa) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  return user;
}

function revalidateProducts() {
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/products");
}

function storagePathFromUrl(url: string | null): string | null {
  if (!url) return null;
  const marker = `/${BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : url.slice(i + marker.length);
}

async function deleteStorageImages(supabase: Supa, urls: (string | null)[]) {
  const paths = urls.map(storagePathFromUrl).filter((p): p is string => !!p);
  if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
}

async function uploadPhoto(supabase: Supa, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Only image files can be uploaded.");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("A photo is too large (max 10 MB).");
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

type PhotoPlanEntry = { kind: "existing"; url: string } | { kind: "new"; key: string };

/**
 * The product form sends a "photos" list in the order the admin arranged
 * them (first = cover). Existing photos are kept by URL, new ones are
 * uploaded. Any old photo missing from the list gets deleted from storage.
 */
async function resolvePhotos(
  supabase: Supa,
  formData: FormData,
  existing: string[]
): Promise<{ final: string[]; removed: string[] }> {
  let plan: PhotoPlanEntry[] = [];
  try {
    plan = JSON.parse(String(formData.get("photos") ?? "[]"));
  } catch {
    plan = [];
  }
  if (!Array.isArray(plan)) plan = [];

  const final: string[] = [];
  for (const entry of plan.slice(0, MAX_PHOTOS)) {
    if (entry?.kind === "existing" && existing.includes(entry.url) && !final.includes(entry.url)) {
      final.push(entry.url);
    } else if (entry?.kind === "new" && /^[a-z0-9_-]{1,40}$/i.test(entry.key)) {
      const file = formData.get(`photo_${entry.key}`);
      if (file instanceof File && file.size > 0) final.push(await uploadPhoto(supabase, file));
    }
  }
  return { final, removed: existing.filter((u) => !final.includes(u)) };
}

function readText(formData: FormData, key: string, max = 2000) {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function readMoney(formData: FormData, key: string): number | null {
  const raw = String(formData.get(key) ?? "").trim();
  if (!raw) return null;
  const n = parseFloat(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

function readInt(formData: FormData, key: string): number | null {
  const raw = String(formData.get(key) ?? "").trim();
  if (!raw) return null;
  const n = Math.round(parseFloat(raw));
  return Number.isFinite(n) ? Math.max(0, n) : null;
}

/** "2026-12-31" -> end of that day, Maldives time (UTC+5). */
function endOfDayMaldives(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return new Date(`${date}T23:59:59+05:00`).toISOString();
}

function startOfDayMaldives(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return new Date(`${date}T00:00:00+05:00`).toISOString();
}

function productFields(formData: FormData) {
  const price = readMoney(formData, "price") ?? 0;
  let salePrice = readMoney(formData, "sale_price");
  if (salePrice != null && salePrice >= price) salePrice = null; // a "sale" must be cheaper
  return {
    base: {
      name: readText(formData, "name", 200),
      code: readText(formData, "code", 60) || null,
      caption: readText(formData, "caption", 4000) || null,
      price,
      cost_price: readMoney(formData, "cost_price"),
      stock_qty: readInt(formData, "stock_qty"),
      category_id: readText(formData, "category_id", 60) || null,
      featured: formData.get("featured") === "on",
      in_stock: formData.get("in_stock") === "on",
    },
    sale: {
      sale_price: salePrice,
      sale_ends_at: salePrice != null ? endOfDayMaldives(readText(formData, "sale_ends_at", 20)) : null,
    },
  };
}

function isMissingSaleColumn(message?: string) {
  return !!message && /sale_(price|ends_at)/.test(message);
}

export async function createProduct(formData: FormData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const { base, sale } = productFields(formData);
  if (!base.name) throw new Error("Please add the item name.");
  const { final } = await resolvePhotos(supabase, formData, []);
  const row = { ...base, image_url: final[0] ?? null, images: final.slice(1) };

  let { error } = await supabase.from("products").insert({ ...row, ...sale });
  if (error && isMissingSaleColumn(error.message)) {
    ({ error } = await supabase.from("products").insert(row));
  }
  if (error) {
    await deleteStorageImages(supabase, final);
    throw new Error(error.message);
  }

  revalidateProducts();
  redirect("/admin/products?saved=1");
}

export async function updateProduct(id: string, formData: FormData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const { data: existing, error: readError } = await supabase
    .from("products")
    .select("image_url, images")
    .eq("id", id)
    .single();
  if (readError || !existing) throw new Error("Product not found.");

  const existingUrls = [existing.image_url, ...(existing.images ?? [])].filter(
    (u: string | null): u is string => !!u
  );
  const { base, sale } = productFields(formData);
  if (!base.name) throw new Error("Please add the item name.");
  const { final, removed } = await resolvePhotos(supabase, formData, existingUrls);

  const row = {
    ...base,
    image_url: final[0] ?? null,
    images: final.slice(1),
    updated_at: new Date().toISOString(),
  };

  let { error } = await supabase.from("products").update({ ...row, ...sale }).eq("id", id);
  if (error && isMissingSaleColumn(error.message)) {
    ({ error } = await supabase.from("products").update(row).eq("id", id));
  }
  if (error) {
    // don't leave freshly uploaded photos orphaned
    await deleteStorageImages(supabase, final.filter((u) => !existingUrls.includes(u)));
    throw new Error(error.message);
  }

  // only now that the product is saved, delete the photos that were removed
  await deleteStorageImages(supabase, removed);

  revalidateProducts();
  redirect("/admin/products?saved=1");
}

/** Inline edits from the products list: price, sale price, stock. */
export async function quickUpdateProduct(
  id: string,
  values: { price: number | null; sale_price: number | null; stock_qty: number | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireUser(supabase);

  const price = values.price;
  if (price == null || !Number.isFinite(price) || price < 0) {
    return { ok: false, error: "Enter a valid price." };
  }
  let sale = values.sale_price;
  if (sale != null && (!Number.isFinite(sale) || sale < 0)) sale = null;
  if (sale != null && sale >= price) {
    return { ok: false, error: "Sale price must be lower than the normal price." };
  }
  const stock =
    values.stock_qty == null || !Number.isFinite(values.stock_qty)
      ? null
      : Math.max(0, Math.round(values.stock_qty));

  const update: Record<string, unknown> = {
    price: Math.round(price * 100) / 100,
    stock_qty: stock,
    sale_price: sale == null ? null : Math.round(sale * 100) / 100,
    updated_at: new Date().toISOString(),
  };
  if (sale == null) update.sale_ends_at = null;

  const { error } = await supabase.from("products").update(update).eq("id", id);
  if (error) {
    return {
      ok: false,
      error: isMissingSaleColumn(error.message)
        ? "Run the December 2026 database upgrade first (see README)."
        : error.message,
    };
  }
  revalidateProducts();
  return { ok: true };
}

export async function deleteProduct(id: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { data: existing } = await supabase
    .from("products")
    .select("image_url, images")
    .eq("id", id)
    .single();

  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw new Error(error.message);

  await deleteStorageImages(supabase, [existing?.image_url ?? null, ...(existing?.images ?? [])]);
  revalidateProducts();
}

export async function toggleFeatured(id: string, next: boolean) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("products").update({ featured: next }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidateProducts();
}

export async function toggleInStock(id: string, next: boolean) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("products").update({ in_stock: next }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidateProducts();
}

/* ---------------- Promotions ---------------- */

export async function createPromotion(formData: FormData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const title = readText(formData, "title", 80);
  const percent = parseFloat(String(formData.get("percent_off") ?? ""));
  if (!title || !Number.isFinite(percent) || percent <= 0 || percent >= 100) {
    redirect("/admin/promotions?error=" + encodeURIComponent("Give the promotion a name and a % between 1 and 99."));
  }

  const { error } = await supabase.from("promotions").insert({
    title,
    description: readText(formData, "description", 160) || null,
    percent_off: Math.round(percent * 100) / 100,
    category_id: readText(formData, "category_id", 60) || null,
    starts_at: startOfDayMaldives(readText(formData, "starts_at", 20)),
    ends_at: endOfDayMaldives(readText(formData, "ends_at", 20)),
    show_banner: formData.get("show_banner") === "on",
    active: true,
  });
  if (error) redirect("/admin/promotions?error=" + encodeURIComponent(error.message));

  revalidatePath("/");
  revalidatePath("/admin/promotions");
  redirect("/admin/promotions?saved=1");
}

export async function togglePromotion(id: string, next: boolean) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("promotions").update({ active: next }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/admin/promotions");
}

export async function deletePromotion(id: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("promotions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/admin/promotions");
}

/* ---------------- Orders ---------------- */

const ORDER_STATUSES = ["pending", "confirmed", "invoiced", "completed", "cancelled"] as const;

export async function setOrderStatus(id: string, status: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) throw new Error("Unknown status");
  let { error } = await supabase
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error && /updated_at/.test(error.message)) {
    ({ error } = await supabase.from("orders").update({ status }).eq("id", id));
  }
  if (error) {
    throw new Error(
      /check constraint/i.test(error.message)
        ? "Run the December 2026 database upgrade first to use this status."
        : error.message
    );
  }
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
}

export async function saveOrderNote(id: string, note: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase
    .from("orders")
    .update({ notes: note.trim().slice(0, 1000) || null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/orders");
}

export async function markOrderInvoiced(orderId: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  await supabase.from("orders").update({ status: "invoiced" }).eq("id", orderId);
  revalidatePath("/admin/orders");
}

export async function deleteOrder(id: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("orders").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/orders");
}

export async function createInvoiceFromOrder(orderId: string) {
  const supabase = await createClient();
  await requireUser(supabase);

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .single();

  if (orderError || !order) throw new Error(orderError?.message ?? "Order not found");

  const productIds = (order.items as { product_id: string }[]).map(
    (i) => i.product_id
  );
  const { data: products } = await supabase
    .from("products")
    .select("id, cost_price")
    .in("id", productIds);

  const costByProduct = new Map(
    (products ?? []).map((p) => [p.id, p.cost_price as number | null])
  );

  const items = (
    order.items as { product_id: string; name: string; price: number; qty: number }[]
  ).map((i) => ({
    product_id: i.product_id,
    name: i.name,
    price: i.price,
    qty: i.qty,
    cost_price: costByProduct.get(i.product_id) ?? null,
  }));

  const { data: invoice, error } = await supabase
    .from("invoices")
    .insert({
      order_id: order.id,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      customer_address: order.customer_address,
      items,
      subtotal: order.subtotal,
      total: order.subtotal,
    })
    .select()
    .single();

  if (error || !invoice) throw new Error(error?.message ?? "Could not create invoice");

  await supabase.from("orders").update({ status: "invoiced" }).eq("id", orderId);

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/invoices");
  redirect(`/admin/invoices/${invoice.id}`);
}

export async function createInvoice(formData: FormData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const itemsRaw = String(formData.get("items") ?? "[]");
  let items: { product_id: string | null; name: string; price: number; cost_price: number | null; qty: number }[] = [];
  try {
    items = JSON.parse(itemsRaw);
  } catch {
    items = [];
  }

  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  const discountType = String(formData.get("discount_type") ?? "none");
  const discountValue = parseFloat(String(formData.get("discount_value") ?? "0")) || 0;
  const validDiscountType = ["none", "percent", "fixed"].includes(discountType)
    ? discountType
    : "none";
  const discountAmount =
    validDiscountType === "percent"
      ? (subtotal * discountValue) / 100
      : validDiscountType === "fixed"
      ? discountValue
      : 0;
  const total = Math.max(0, subtotal - discountAmount);

  const { data: invoice, error } = await supabase
    .from("invoices")
    .insert({
      customer_name: String(formData.get("customer_name") ?? "").trim(),
      customer_phone: String(formData.get("customer_phone") ?? "").trim() || null,
      customer_address: String(formData.get("customer_address") ?? "").trim() || null,
      customer_tin: String(formData.get("customer_tin") ?? "").trim() || null,
      items,
      subtotal,
      discount_type: validDiscountType,
      discount_value: validDiscountType === "none" ? 0 : discountValue,
      total,
    })
    .select()
    .single();

  if (error || !invoice) throw new Error(error?.message ?? "Could not create invoice");

  revalidatePath("/admin/invoices");
  redirect(`/admin/invoices/${invoice.id}`);
}

export async function toggleInvoicePaid(id: string, next: boolean) {
  const supabase = await createClient();
  await requireUser(supabase);

  const { data: invoice } = await supabase
    .from("invoices")
    .select("items")
    .eq("id", id)
    .single();

  const { error } = await supabase
    .from("invoices")
    .update({ status: next ? "paid" : "unpaid", paid_at: next ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);

  const items = (invoice?.items ?? []) as { product_id?: string | null; qty: number }[];
  const productIds = items.map((i) => i.product_id).filter((id): id is string => !!id);

  if (productIds.length > 0) {
    const { data: products } = await supabase
      .from("products")
      .select("id, stock_qty")
      .in("id", productIds);

    for (const item of items) {
      if (!item.product_id) continue;
      const product = products?.find((p) => p.id === item.product_id);
      if (!product || product.stock_qty == null) continue;
      const delta = next ? -item.qty : item.qty;
      const newQty = Math.max(0, product.stock_qty + delta);
      await supabase.from("products").update({ stock_qty: newQty }).eq("id", item.product_id);
    }
    revalidateProducts();
  }

  revalidatePath("/admin");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/invoices/${id}`);
  revalidatePath("/admin/analytics");
}

export async function deleteInvoice(id: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("invoices").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/invoices");
  revalidatePath("/admin/analytics");
  redirect("/admin/invoices");
}

function computeDiscount(
  subtotal: number,
  discountType: string,
  discountValue: number
) {
  const validType = ["none", "percent", "fixed"].includes(discountType)
    ? discountType
    : "none";
  const amount =
    validType === "percent"
      ? (subtotal * discountValue) / 100
      : validType === "fixed"
      ? discountValue
      : 0;
  return { validType, total: Math.max(0, subtotal - amount) };
}

export async function createQuotation(formData: FormData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const itemsRaw = String(formData.get("items") ?? "[]");
  let items: { product_id: string | null; name: string; price: number; cost_price: number | null; qty: number }[] = [];
  try {
    items = JSON.parse(itemsRaw);
  } catch {
    items = [];
  }

  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const discountType = String(formData.get("discount_type") ?? "none");
  const discountValue = parseFloat(String(formData.get("discount_value") ?? "0")) || 0;
  const { validType, total } = computeDiscount(subtotal, discountType, discountValue);

  const { data: quotation, error } = await supabase
    .from("quotations")
    .insert({
      customer_name: String(formData.get("customer_name") ?? "").trim(),
      customer_phone: String(formData.get("customer_phone") ?? "").trim() || null,
      customer_address: String(formData.get("customer_address") ?? "").trim() || null,
      customer_tin: String(formData.get("customer_tin") ?? "").trim() || null,
      items,
      subtotal,
      discount_type: validType,
      discount_value: validType === "none" ? 0 : discountValue,
      total,
      delivery_terms: String(formData.get("delivery_terms") ?? "").trim() || null,
      payment_terms: String(formData.get("payment_terms") ?? "").trim() || null,
    })
    .select()
    .single();

  if (error || !quotation) throw new Error(error?.message ?? "Could not create quotation");

  revalidatePath("/admin/quotations");
  redirect(`/admin/quotations/${quotation.id}`);
}

export async function deleteQuotation(id: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("quotations").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/quotations");
  redirect("/admin/quotations");
}

export async function convertQuotationToInvoice(quotationId: string) {
  const supabase = await createClient();
  await requireUser(supabase);

  const { data: quotation, error: qError } = await supabase
    .from("quotations")
    .select("*")
    .eq("id", quotationId)
    .single();

  if (qError || !quotation) throw new Error(qError?.message ?? "Quotation not found");

  const { data: invoice, error } = await supabase
    .from("invoices")
    .insert({
      quotation_id: quotation.id,
      customer_name: quotation.customer_name,
      customer_phone: quotation.customer_phone,
      customer_address: quotation.customer_address,
      customer_tin: quotation.customer_tin,
      items: quotation.items,
      subtotal: quotation.subtotal,
      discount_type: quotation.discount_type,
      discount_value: quotation.discount_value,
      total: quotation.total,
    })
    .select()
    .single();

  if (error || !invoice) throw new Error(error?.message ?? "Could not create invoice");

  await supabase
    .from("quotations")
    .update({ status: "converted", converted_invoice_id: invoice.id })
    .eq("id", quotationId);

  revalidatePath("/admin/quotations");
  revalidatePath("/admin/invoices");
  redirect(`/admin/invoices/${invoice.id}`);
}

export async function createDeliveryNoteFromInvoice(invoiceId: string, formData: FormData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const { data: invoice, error: invError } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", invoiceId)
    .single();

  if (invError || !invoice) throw new Error(invError?.message ?? "Invoice not found");

  const items = (invoice.items as { name: string; qty: number }[]).map((i) => ({
    name: i.name,
    qty: i.qty,
  }));

  const { data: note, error } = await supabase
    .from("delivery_notes")
    .insert({
      invoice_id: invoice.id,
      customer_name: invoice.customer_name,
      customer_phone: invoice.customer_phone,
      customer_address: invoice.customer_address,
      items,
      received_by: String(formData.get("received_by") ?? "").trim() || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
    })
    .select()
    .single();

  if (error || !note) throw new Error(error?.message ?? "Could not create delivery note");

  revalidatePath("/admin/delivery-notes");
  redirect(`/admin/delivery-notes/${note.id}`);
}

export async function deleteDeliveryNote(id: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("delivery_notes").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/delivery-notes");
  redirect("/admin/delivery-notes");
}

export async function createCategory(formData: FormData) {
  const supabase = await createClient();
  await requireUser(supabase);
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;

  const { error } = await supabase.from("categories").insert({ name });
  if (error) throw new Error(error.message);

  revalidateProducts();
  revalidatePath("/admin/categories");
}

export async function deleteCategory(id: string) {
  const supabase = await createClient();
  await requireUser(supabase);
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidateProducts();
  revalidatePath("/admin/categories");
}

export async function updateSettings(formData: FormData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const { error } = await supabase
    .from("settings")
    .update({
      business_name: String(formData.get("business_name") ?? "").trim() || "E Tronic",
      registration_number: String(formData.get("registration_number") ?? "").trim() || null,
      invoice_prepared_by: String(formData.get("invoice_prepared_by") ?? "").trim() || "E Tronic Sales Team",
      hero_eyebrow: String(formData.get("hero_eyebrow") ?? "").trim() || "Male', Maldives",
      hero_heading: String(formData.get("hero_heading") ?? "").trim() || "Electronics, sold and serviced right.",
      hero_subtext:
        String(formData.get("hero_subtext") ?? "").trim() ||
        "Devices, parts, and repairs from E Tronic. Reach out below for stock, pricing, or a service booking.",
      service_1_title: String(formData.get("service_1_title") ?? "").trim() || "Sales",
      service_1_body:
        String(formData.get("service_1_body") ?? "").trim() ||
        "New and quality electronics, priced fairly, with stock updated here as it comes in.",
      service_2_title: String(formData.get("service_2_title") ?? "").trim() || "Repair & service",
      service_2_body:
        String(formData.get("service_2_body") ?? "").trim() ||
        "Diagnostics and repairs on the devices we sell and beyond — bring it in or message us the issue.",
      service_3_title: String(formData.get("service_3_title") ?? "").trim() || "Support",
      service_3_body:
        String(formData.get("service_3_body") ?? "").trim() ||
        "Questions about a part, a price, or what fits your setup — reach out on WhatsApp any time.",
      phone: String(formData.get("phone") ?? "").trim() || null,
      whatsapp: String(formData.get("whatsapp") ?? "").trim() || null,
      address: String(formData.get("address") ?? "").trim() || null,
      bml_account_name: String(formData.get("bml_account_name") ?? "").trim() || null,
      bml_account_number: String(formData.get("bml_account_number") ?? "").trim() || null,
      mib_account_name: String(formData.get("mib_account_name") ?? "").trim() || null,
      mib_account_number: String(formData.get("mib_account_number") ?? "").trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  if (error) throw new Error(error.message);

  revalidatePath("/");
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=1");
}
