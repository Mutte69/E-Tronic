"use client";

import { createContext, useContext, useState } from "react";

type ShopSearch = { query: string; setQuery: (q: string) => void };

const Ctx = createContext<ShopSearch | null>(null);

export function ShopSearchProvider({ children }: { children: React.ReactNode }) {
  const [query, setQuery] = useState("");
  return <Ctx.Provider value={{ query, setQuery }}>{children}</Ctx.Provider>;
}

/** Shared search text between the header search box and the product list. */
export function useShopSearch() {
  return useContext(Ctx);
}
