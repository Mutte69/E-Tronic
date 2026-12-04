"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";

/**
 * Swipeable photo gallery. Uses native scroll-snap, so on phones it moves
 * with the finger exactly like Instagram; on desktop there are arrows,
 * dots, and (optionally) thumbnails. Arrow keys work when `keyboard` is on.
 */
export default function PhotoCarousel({
  urls,
  alt,
  sizes,
  className = "aspect-square",
  fit = "cover",
  thumbnails = false,
  keyboard = false,
  priority = false,
  onTap,
}: {
  urls: string[];
  alt: string;
  sizes: string;
  className?: string;
  fit?: "cover" | "contain";
  thumbnails?: boolean;
  keyboard?: boolean;
  priority?: boolean;
  onTap?: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = urls.length;

  const goTo = useCallback(
    (i: number) => {
      const el = trackRef.current;
      if (!el || count === 0) return;
      const next = (i + count) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    },
    [count]
  );

  function handleScroll() {
    const el = trackRef.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    if (i !== index) setIndex(Math.max(0, Math.min(count - 1, i)));
  }

  useEffect(() => {
    if (!keyboard || count < 2) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") goTo(index + 1);
      if (e.key === "ArrowLeft") goTo(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, count, index, goTo]);

  if (count === 0) {
    return (
      <div className={`${className} w-full bg-surface-raised flex items-center justify-center`}>
        <svg viewBox="0 0 24 24" className="w-10 h-10 text-line" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="10" r="2" />
          <path d="m21 16-5-5-8 8" />
        </svg>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className={`group/carousel relative w-full ${className} bg-surface-raised overflow-hidden`}>
        <div
          ref={trackRef}
          onScroll={handleScroll}
          className="absolute inset-0 flex overflow-x-auto snap-x snap-mandatory no-scrollbar overscroll-x-contain"
        >
          {urls.map((url, i) => (
            <button
              type="button"
              key={url + i}
              onClick={onTap}
              tabIndex={onTap ? 0 : -1}
              className={`relative shrink-0 w-full h-full snap-center snap-always ${onTap ? "cursor-pointer" : "cursor-default"}`}
              aria-label={onTap ? `View ${alt}` : `${alt} photo ${i + 1}`}
            >
              <Image
                src={url}
                alt={i === 0 ? alt : `${alt} — photo ${i + 1}`}
                fill
                sizes={sizes}
                draggable={false}
                priority={priority && i === 0}
                className={`${fit === "cover" ? "object-cover" : "object-contain"} select-none`}
              />
            </button>
          ))}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goTo(index - 1);
              }}
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-ink/70 backdrop-blur text-paper items-center justify-center opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100 transition-opacity"
              aria-label="Previous photo"
            >
              <Chevron dir="left" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goTo(index + 1);
              }}
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-ink/70 backdrop-blur text-paper items-center justify-center opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100 transition-opacity"
              aria-label="Next photo"
            >
              <Chevron dir="right" />
            </button>
            <div className="pointer-events-none absolute bottom-2 inset-x-0 flex justify-center gap-1.5">
              {urls.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === index ? "w-4 bg-paper" : "w-1.5 bg-paper/45"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {thumbnails && count > 1 && (
        <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar px-1">
          {urls.map((url, i) => (
            <button
              type="button"
              key={url + i}
              onClick={() => goTo(i)}
              className={`relative w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition-colors ${
                i === index ? "border-copper" : "border-transparent opacity-60 hover:opacity-100"
              }`}
              aria-label={`Show photo ${i + 1}`}
            >
              <Image src={url} alt="" fill sizes="56px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
