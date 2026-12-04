import { formatMVR, type PriceInfo } from "@/lib/pricing";

export default function Price({ pricing, size = "sm" }: { pricing: PriceInfo; size?: "sm" | "lg" }) {
  const big = size === "lg";
  return (
    <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
      <span className={`font-mono font-semibold ${big ? "text-2xl sm:text-3xl" : "text-[15px]"} ${pricing.original ? "text-copper-bright" : "text-paper"}`}>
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
      className={`inline-flex items-center font-body text-[11px] font-semibold bg-copper text-ink px-2 py-0.5 rounded-md ${className}`}
    >
      −{pricing.percentOff}%
    </span>
  );
}
