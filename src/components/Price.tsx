import { formatMVR, type PriceInfo } from "@/lib/pricing";

export default function Price({ pricing, size = "sm" }: { pricing: PriceInfo; size?: "sm" | "lg" }) {
  const big = size === "lg";
  return (
    <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
      <span className={`font-mono font-medium ${big ? "text-2xl sm:text-3xl" : "text-sm"} ${pricing.original ? "text-copper-bright" : "text-paper"}`}>
        {formatMVR(pricing.price)}
      </span>
      {pricing.original != null && (
        <span className={`font-mono text-muted line-through ${big ? "text-base" : "text-[11px]"}`}>
          {formatMVR(pricing.original)}
        </span>
      )}
    </div>
  );
}

export function DiscountBadge({ pricing, className = "" }: { pricing: PriceInfo; className?: string }) {
  if (!pricing.original || !pricing.percentOff) return null;
  return (
    <span
      className={`inline-flex items-center font-mono text-[10px] font-semibold tracking-wide uppercase bg-copper text-ink px-2 py-1 rounded-full shadow ${className}`}
    >
      −{pricing.percentOff}%
    </span>
  );
}
