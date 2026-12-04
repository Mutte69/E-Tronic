import type { Category, Product, Promotion, Settings } from "@/lib/types";

type Client = {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

// Public product columns. cost_price is deliberately NOT here — it is
// private and blocked for visitors at the database level too.
const PUBLIC_COLUMNS =
  "id,name,code,caption,price,sale_price,sale_ends_at,stock_qty,category_id,image_url,images,featured,sort_order,in_stock,created_at,updated_at";
// Used if the December 2026 database upgrade hasn't been run yet.
const LEGACY_COLUMNS =
  "id,name,code,caption,price,stock_qty,category_id,image_url,images,featured,sort_order,in_stock,created_at,updated_at";

function withDefaults(rows: Partial<Product>[]): Product[] {
  return rows.map((p) => ({
    ...(p as Product),
    cost_price: null,
    sale_price: p.sale_price ?? null,
    sale_ends_at: p.sale_ends_at ?? null,
    images: p.images ?? [],
  }));
}

export async function getPublicProducts(supabase: Client, ids?: string[]): Promise<Product[]> {
  const run = (cols: string) => {
    let q = supabase.from("products").select(cols);
    if (ids) q = q.in("id", ids);
    return q.order("sort_order", { ascending: true }).order("created_at", { ascending: false });
  };
  let { data, error } = await run(PUBLIC_COLUMNS);
  if (error) ({ data, error } = await run(LEGACY_COLUMNS));
  if (error) console.error("products query failed:", error.message);
  return withDefaults((data ?? []) as Partial<Product>[]);
}

export async function getLivePromotions(supabase: Client): Promise<Promotion[]> {
  const { data, error } = await supabase
    .from("promotions")
    .select("*")
    .eq("active", true)
    .order("created_at", { ascending: false });
  if (error) return []; // table not created yet — no promotions
  return (data ?? []) as Promotion[];
}

export async function getCategories(supabase: Client): Promise<Category[]> {
  const { data } = await supabase.from("categories").select("*").order("sort_order").order("created_at");
  return (data ?? []) as Category[];
}

export async function getSettings(supabase: Client): Promise<Settings | null> {
  const { data } = await supabase.from("settings").select("*").eq("id", 1).single();
  return (data as Settings) ?? null;
}
