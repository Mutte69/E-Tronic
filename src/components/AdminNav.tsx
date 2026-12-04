import Link from "next/link";
import Image from "next/image";
import { signOut } from "@/app/admin/actions";
import { createClient } from "@/lib/supabase/server";
import AdminMoreMenu from "@/components/AdminMoreMenu";

type Item = { href: string; label: string; short?: string; hint?: string; icon: keyof typeof ICONS };

const MAIN: Item[] = [
  { href: "/admin", label: "Home", icon: "home" },
  { href: "/admin/products", label: "Products", icon: "box" },
  { href: "/admin/orders", label: "Orders", icon: "bag" },
  { href: "/admin/promotions", label: "Offers", icon: "tag" },
];
const MORE: Item[] = [
  { href: "/admin/invoices", label: "Invoices", hint: "Bills for customers, mark as paid", icon: "receipt" },
  { href: "/admin/quotations", label: "Quotations", hint: "Price quotes before buying", icon: "doc" },
  { href: "/admin/analytics", label: "Reports", hint: "Sales and profit, download PDF/Excel", icon: "chart" },
  { href: "/admin/delivery-notes", label: "Delivery", hint: "Delivery notes for handed-over goods", icon: "truck" },
  { href: "/admin/categories", label: "Categories", hint: "Groups like Meters, Tools", icon: "grid" },
  { href: "/admin/settings", label: "Settings", hint: "Shop name, phone, bank details", icon: "cog" },
];

export default async function AdminNav({ active }: { active: string }) {
  // small badge with the number of new orders
  let newOrders = 0;
  try {
    const supabase = await createClient();
    const { count } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    newOrders = count ?? 0;
  } catch {
    newOrders = 0;
  }

  const isActive = (href: string) => active === href;
  const moreActive = MORE.some((m) => isActive(m.href));

  return (
    <>
      <style>{`body{padding-bottom:6rem}@media(min-width:1024px){body{padding-bottom:0}}`}</style>
      <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-14 flex items-center justify-between gap-4">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="relative w-24 h-6">
              <Image src="/etronic-logo.png" alt="E Tronic" fill sizes="96px" className="object-contain object-left" />
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted border border-line rounded-full px-2 py-0.5">
              Admin
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <Link
              href="/admin/products/new"
              className="hidden sm:inline-flex rounded-lg bg-copper hover:bg-copper-bright text-ink font-body text-xs font-semibold px-3 py-2 transition-colors"
            >
              + Add product
            </Link>
            <Link href="/" target="_blank" className="hidden lg:inline font-body text-xs text-muted hover:text-paper px-3 py-2">
              View site ↗
            </Link>
            <form action={signOut} className="hidden lg:block">
              <button className="font-body text-xs text-muted hover:text-copper-bright px-2 py-2">Sign out</button>
            </form>
            <Link href="/" target="_blank" className="lg:hidden rounded-full border border-line font-body text-xs text-paper px-3 py-2">
              View shop ↗
            </Link>
          </div>
        </div>

        {/* desktop / tablet tabs */}
        <nav className="hidden lg:block border-t border-line/60">
          <div className="mx-auto max-w-6xl px-5 sm:px-8 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {[...MAIN, ...MORE].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`relative flex items-center gap-2 whitespace-nowrap font-body text-sm px-3 py-3 transition-colors ${
                  isActive(l.href) ? "text-paper" : "text-muted hover:text-paper"
                }`}
              >
                <Icon name={l.icon} />
                {l.label}
                {l.href === "/admin/orders" && newOrders > 0 && <Badge n={newOrders} />}
                {isActive(l.href) && <span className="absolute inset-x-3 -bottom-px h-0.5 bg-copper rounded-full" />}
              </Link>
            ))}
          </div>
        </nav>
      </header>

      {/* phone bottom bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 border-t border-line bg-surface/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5">
          {MAIN.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`relative flex flex-col items-center gap-1 py-2.5 font-body text-[11px] ${
                isActive(l.href) ? "text-copper-bright" : "text-muted"
              }`}
            >
              <Icon name={l.icon} className="w-6 h-6" />
              {l.label}
              {l.href === "/admin/orders" && newOrders > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-2">
                  <Badge n={newOrders} />
                </span>
              )}
            </Link>
          ))}
          <AdminMoreMenu
            active={moreActive}
            icon={<Icon name="menu" className="w-6 h-6" />}
            items={MORE.map((l) => ({
              href: l.href,
              label: l.label,
              hint: l.hint ?? "",
              icon: <Icon name={l.icon} className="w-5 h-5" />,
            }))}
            signOut={
              <form action={signOut}>
                <button className="w-full rounded-2xl border border-line font-body text-sm text-muted py-3.5">Sign out</button>
              </form>
            }
          />
        </div>
      </nav>
    </>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-copper text-ink font-mono text-[10px] font-semibold inline-flex items-center justify-center">
      {n > 99 ? "99+" : n}
    </span>
  );
}

const ICONS = {
  home: "M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z",
  box: "M21 8 12 3 3 8m18 0v8l-9 5m9-13-9 5m0 8-9-5V8m9 13v-8M3 8l9 5",
  bag: "M6 7h12l-1 13H7L6 7Zm3 0a3 3 0 0 1 6 0",
  tag: "M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Zm5-4.5a1 1 0 1 0 0 .01",
  doc: "M7 3h7l5 5v13H7V3Zm7 0v5h5M10 13h6m-6 4h6",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h3",
  truck: "M3 6h11v10H3V6Zm11 4h4l3 3v3h-7m-9 2a2 2 0 1 0 0-.01M17 18a2 2 0 1 0 0-.01",
  chart: "M4 20V10m6 10V4m6 16v-7m4 7H3",
  grid: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
  cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.3 7.3 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.3 7.3 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  menu: "M4 6h16M4 12h16M4 18h16",
} as const;

function Icon({ name, className = "w-4 h-4" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}
