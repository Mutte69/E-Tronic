"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Adds a search box + status tabs above a server-rendered list. Each row
 * must carry data-search="text to match" and (optionally) data-status.
 */
export default function ListSearch({
  placeholder,
  statuses = [],
  children,
}: {
  placeholder: string;
  statuses?: { value: string; label: string }[];
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    const rows = ref.current?.querySelectorAll<HTMLElement>("[data-search]") ?? [];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    rows.forEach((row) => {
      const hay = (row.dataset.search ?? "").toLowerCase();
      const ok =
        (status === "all" || row.dataset.status === status) && words.every((w) => hay.includes(w));
      row.hidden = !ok;
      if (ok) n++;
    });
    setShown(n);
  }, [q, status, children]);

  return (
    <div>
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          className="flex-1 rounded-xl bg-surface border border-line px-4 py-2.5 font-body text-sm text-paper placeholder:text-muted/60 focus:border-copper outline-none"
        />
        {statuses.length > 0 && (
          <div className="flex gap-1.5">
            {[{ value: "all", label: "All" }, ...statuses].map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setStatus(s.value)}
                className={`font-body text-xs px-3 py-2 rounded-full border ${
                  status === s.value ? "bg-copper text-ink border-copper" : "border-line text-muted hover:text-paper"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={ref}>{children}</div>
      {shown === 0 && (
        <p className="font-body text-sm text-muted text-center border border-dashed border-line rounded-2xl p-8 mt-2">
          Nothing matches.
        </p>
      )}
    </div>
  );
}
