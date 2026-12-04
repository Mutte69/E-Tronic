-- E TRONIC UPGRADE — December 2026
-- Run this ONCE in Supabase: SQL Editor > New query > paste all > Run.
-- Safe to run again: it only adds what's missing. It does NOT delete any
-- products, orders, invoices or photos.

-- 1. SALE PRICES on products ------------------------------------------------
alter table products add column if not exists sale_price numeric(10,2);
alter table products add column if not exists sale_ends_at timestamptz;

-- 2. HIDE COST PRICES FROM THE PUBLIC ---------------------------------------
-- Visitors (the "anon" role) can read every product column EXCEPT
-- cost_price. Logged-in admin still sees everything.
revoke select on table public.products from anon;
grant select (
  id, name, code, caption, price, sale_price, sale_ends_at, stock_qty,
  category_id, image_url, images, featured, sort_order, in_stock,
  created_at, updated_at
) on public.products to anon;

-- 3. PROMOTIONS (store-wide or per-category % off) --------------------------
create table if not exists promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  percent_off numeric(5,2) not null check (percent_off > 0 and percent_off < 100),
  category_id uuid references categories(id) on delete cascade, -- empty = every product
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  show_banner boolean not null default true,
  created_at timestamptz not null default now()
);

alter table promotions enable row level security;

drop policy if exists "Public can view active promotions" on promotions;
create policy "Public can view active promotions"
  on promotions for select
  to anon, authenticated
  using (active);

drop policy if exists "Authenticated can manage promotions" on promotions;
create policy "Authenticated can manage promotions"
  on promotions for all
  to authenticated
  using (true)
  with check (true);

-- 4. BETTER ORDER TRACKING ---------------------------------------------------
-- New statuses: pending (new) > confirmed > invoiced > completed, or cancelled
alter table orders add column if not exists notes text;
alter table orders add column if not exists updated_at timestamptz not null default now();
alter table orders drop constraint if exists orders_status_check;
alter table orders add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'invoiced', 'completed', 'cancelled'));
