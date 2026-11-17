import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { CartItem } from "./catalog";

type Ctx = { items: CartItem[]; add: (i: CartItem) => void; remove: (key: string) => void; setQty: (key: string, q: number) => void; clear: () => void };
const CartContext = createContext<Ctx | null>(null);
const KEY = "imprint-cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(KEY, JSON.stringify(items)); }, [items, loaded]);
  return (
    <CartContext.Provider value={{
      items,
      add: (i) => setItems((p) => [...p, i]),
      remove: (k) => setItems((p) => p.filter((x) => x.key !== k)),
      setQty: (k, q) => setItems((p) => p.map((x) => (x.key === k ? { ...x, quantity: Math.max(1, Math.min(99, q)) } : x))),
      clear: () => setItems([]),
    }}>{children}</CartContext.Provider>
  );
}
export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("CartProvider missing");
  return c;
}
