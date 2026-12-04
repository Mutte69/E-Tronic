"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type MoreItem = { href: string; label: string; hint: string; icon: React.ReactNode };

export default function AdminMoreMenu({
  items,
  active,
  icon,
  signOut,
}: {
  items: MoreItem[];
  active: boolean;
  icon: React.ReactNode;
  signOut: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex flex-col items-center gap-1 py-2.5 font-body text-[11px] ${active || open ? "text-copper-bright" : "text-muted"}`}
        aria-expanded={open}
      >
        {icon}
        More
      </button>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-label="More">
          <button className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} aria-label="Close menu" />
          <div className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-sheet-up">
            <div className="flex justify-center mb-3">
              <span className="w-10 h-1 rounded-full bg-line" />
            </div>
            <div className="space-y-1">
              {items.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`flex items-center gap-4 rounded-2xl px-3 py-2.5 ${
                    pathname === l.href ? "bg-copper/15" : "active:bg-surface-raised"
                  }`}
                >
                  <span className="w-10 h-10 rounded-xl bg-surface-raised flex items-center justify-center text-copper-bright shrink-0">
                    {l.icon}
                  </span>
                  <span className="font-body text-base text-paper">{l.label}</span>
                </Link>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <Link href="/" target="_blank" className="rounded-2xl border border-line text-center font-body text-sm text-paper py-3.5">
                View shop ↗
              </Link>
              {signOut}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
