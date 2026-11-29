"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type CartItem = { id: number; name: string; cat: string; price: number; old: number; image: string; size: string; color: string; qty: number };
type NewItem = Omit<CartItem, "size" | "color" | "qty">;
type Cart = {
  items: CartItem[]; count: number; subtotal: number; shipping: number; total: number;
  add: (p: NewItem, size?: string, color?: string, limit?: number) => boolean;
  applyPrices: (list: { id: number; price: number; old: number }[]) => void;
  setQty: (id: number, size: string, color: string, qty: number) => void;
  remove: (id: number, size: string, color: string) => void;
  clear: () => void;
};

export const FREE_SHIPPING_MIN = 999;
export const SHIPPING_FEE = 60; // placeholder, replace with courier rate later
const KEY = "ladies-mart-cart-v1";
const Ctx = createContext<Cart | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems((JSON.parse(raw) as CartItem[]).map((i) => ({ ...i, color: i.color ?? "" })));
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch {}
  }, [items, ready]);

  const same = (a: CartItem, id: number, size: string, color: string) => a.id === id && a.size === size && a.color === color;
  // returns false when the bag already holds all the stock that is available (limit)
  const add: Cart["add"] = (p, size = "M", color = "", limit) => {
    const have = items.find((i) => same(i, p.id, size, color))?.qty ?? 0;
    if (limit !== undefined && have + 1 > limit) return false;
    setItems((old) => old.some((i) => same(i, p.id, size, color))
      ? old.map((i) => same(i, p.id, size, color) ? { ...i, qty: i.qty + 1 } : i)
      : [...old, { ...p, size, color, qty: 1 }]);
    return true;
  };
  const applyPrices: Cart["applyPrices"] = (list) =>
    setItems((old) => {
      let changed = false;
      const next = old.map((i) => {
        const u = list.find((x) => x.id === i.id);
        if (u && (u.price !== i.price || u.old !== i.old)) { changed = true; return { ...i, price: u.price, old: u.old }; }
        return i;
      });
      return changed ? next : old;
    });
  const setQty: Cart["setQty"] = (id, size, color, qty) =>
    setItems((old) => qty < 1 ? old.filter((i) => !same(i, id, size, color)) : old.map((i) => same(i, id, size, color) ? { ...i, qty } : i));
  const remove: Cart["remove"] = (id, size, color) => setItems((old) => old.filter((i) => !same(i, id, size, color)));
  const clear = () => setItems([]);

  const count = items.reduce((n, i) => n + i.qty, 0);
  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE;
  return <Ctx.Provider value={{ items, count, subtotal, shipping, total: subtotal + shipping, add, applyPrices, setQty, remove, clear }}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used inside <CartProvider>");
  return c;
    }
