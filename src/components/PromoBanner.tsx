import type { Promotion } from "@/lib/types";

export default function PromoBanner({
  promotions,
  categoryNames,
}: {
  promotions: Promotion[];
  categoryNames: Map<string, string>;
}) {
  const shown = promotions.filter((p) => p.show_banner);
  if (shown.length === 0) return null;
  return (
    <div className="bg-gradient-to-r from-copper-dim via-copper to-copper-dim text-ink">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-2.5 flex items-center justify-center gap-x-6 gap-y-1 flex-wrap text-center">
        {shown.slice(0, 3).map((p) => (
          <a key={p.id} href="#products" className="font-body text-xs sm:text-sm font-medium hover:underline">
            <span className="font-semibold">{p.title}</span>
            {" — "}
            {Math.round(p.percent_off)}% off{" "}
            {p.category_id ? categoryNames.get(p.category_id) ?? "selected items" : "everything"}
            {p.ends_at &&
              ` · until ${new Date(p.ends_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
            {p.description ? ` · ${p.description}` : ""}
          </a>
        ))}
      </div>
    </div>
  );
}
