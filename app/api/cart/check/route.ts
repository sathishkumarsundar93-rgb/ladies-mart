import { NextResponse } from "next/server";
import { pool } from "../../../../lib/db";

export const dynamic = "force-dynamic";

type In = { id?: number; size?: string; color?: string; qty?: number };

// Tells the bag how many pieces of each line can really be bought (stock, order limit, availability)
export async function POST(req: Request) {
  let b: { items?: In[] } = {};
  try { b = await req.json(); } catch {}
  const raw = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
  const items = raw
    .map((i) => ({ id: Number(i.id), size: String(i.size ?? ""), color: String(i.color ?? ""), qty: Math.max(0, Math.floor(Number(i.qty) || 0)) }))
    .filter((i) => Number.isInteger(i.id));
  if (!items.length) return NextResponse.json({ lines: [] });

  const ids = [...new Set(items.map((i) => i.id))];
  try {
    const { rows } = await pool.query(
      "SELECT id, price, old_price, stock, stock_by_size, variant_stock, max_qty, active, approval FROM products WHERE id = ANY($1::int[])", [ids]);
    const by = new Map<number, (typeof rows)[number]>(rows.map((r) => [r.id, r]));
    const total = new Map<number, number>();
    items.forEach((i) => total.set(i.id, (total.get(i.id) ?? 0) + i.qty));

    const lines = items.map((i) => {
      const p = by.get(i.id);
      if (!p || !p.active || p.approval !== "approved") return { id: i.id, size: i.size, color: i.color, limit: 0, avail: 0, price: 0, old: 0, gone: true };
      const vs = (p.variant_stock || {}) as Record<string, Record<string, number>>;
      const sbs = (p.stock_by_size || {}) as Record<string, number>;
      const managed = Object.keys(vs).length > 0 || Object.keys(sbs).length > 0;
      const other = (total.get(i.id) ?? 0) - i.qty;
      let avail: number;
      if (Object.keys(vs).length) avail = Number(vs[i.color]?.[i.size] ?? 0);
      else if (Object.keys(sbs).length) avail = Number(sbs[i.size] ?? 0);
      else avail = Math.max(0, Number(p.stock) - other); // older products share one stock number
      const maxQ = Number(p.max_qty ?? 10);
      const limit = Math.max(0, Math.min(avail, maxQ - other));
      return { id: i.id, size: i.size, color: i.color, limit, avail: managed ? avail : avail, price: p.price, old: p.old_price, gone: false };
    });
    return NextResponse.json({ lines });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
