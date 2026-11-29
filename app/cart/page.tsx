"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import PageShell from "../components/PageShell";
import { useCart, FREE_SHIPPING_MIN } from "../components/CartContext";
import { imageUrl } from "../../lib/image";

type Line = { id: number; size: string; color: string; limit: number; avail: number; price: number; old: number; gone: boolean };
const keyOf = (i: { id: number; size: string; color: string }) => `${i.id}|${i.size}|${i.color}`;

export default function CartPage(){
 const { items, subtotal, shipping, total, setQty, remove, applyPrices } = useCart();
 const [chk, setChk] = useState<Record<string, Line>>({});
 const [note, setNote] = useState("");
 const sig = JSON.stringify(items.map(i => [i.id, i.size, i.color, i.qty]));

 // ask the server how much stock is really available, then fix the bag
 useEffect(() => {
  if (!items.length) return;
  let alive = true;
  fetch("/api/cart/check", { method: "POST", headers: { "Content-Type": "application/json" },
   body: JSON.stringify({ items: items.map(i => ({ id: i.id, size: i.size, color: i.color, qty: i.qty })) }) })
   .then(r => (r.ok ? r.json() : Promise.reject()))
   .then((d: { lines: Line[] }) => {
    if (!alive) return;
    const m: Record<string, Line> = {};
    d.lines.forEach(l => { m[keyOf(l)] = l; });
    setChk(m);
    applyPrices(d.lines.filter(l => !l.gone).map(l => ({ id: l.id, price: l.price, old: l.old })));
    d.lines.forEach(l => {
     const it = items.find(i => keyOf(i) === keyOf(l));
     if (it && !l.gone && l.limit > 0 && it.qty > l.limit) {
      setQty(it.id, it.size, it.color, l.limit);
      setNote(`Quantity of ${it.name} reduced to ${l.limit} because only that much is available.`);
     }
    });
   })
   .catch(() => {});
  return () => { alive = false; };
 }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

 if (items.length === 0) return <PageShell title="Shopping bag"><section className="form-card"><h2>Your bag is empty</h2><p className="muted">Add something lovely and it will show up here.</p><Link className="solid-action" href="/products">Start shopping</Link></section></PageShell>;

 const blocked = items.some(i => { const c = chk[keyOf(i)]; return !!c && (c.gone || c.limit <= 0); });
 return <PageShell title="Shopping bag"><div className="checkout-layout">
  <section className="form-card"><h2>Your bag <small>({items.length} {items.length===1?"item":"items"})</small></h2>
   {note && <p style={{ color: "#b45309", fontWeight: 600 }}>{note}</p>}
   {items.map(i => { const c = chk[keyOf(i)]; const bad = !!c && (c.gone || c.limit <= 0); const atMax = !!c && i.qty >= c.limit;
    return <div className="cart-line" key={keyOf(i)} style={bad ? { opacity: 0.7 } : undefined}>
    <img src={imageUrl(i.image,300)} alt={i.name}/>
    <div><b>{i.name}</b><p>Size: {i.size}{i.color?` · ${i.color}`:""}</p><strong>₹{i.price*i.qty}</strong>
     {bad && <p style={{ color: "#c60058", fontWeight: 700 }}>{c?.gone ? "No longer available." : "Sold out in this size."} Please remove it to continue.</p>}
     {!bad && c && c.limit <= 3 && <p style={{ color: "#b45309", fontWeight: 600 }}>Only {c.limit} left</p>}
     <div className="quantity"><button onClick={()=>setQty(i.id,i.size,i.color,i.qty-1)}>−</button>{i.qty}<button disabled={bad || atMax} style={bad || atMax ? { opacity: 0.4, cursor: "not-allowed" } : undefined} onClick={()=>setQty(i.id,i.size,i.color,i.qty+1)}>+</button></div>
     <button className="remove-btn" onClick={()=>remove(i.id,i.size,i.color)}>Remove</button></div>
   </div>; })}
  </section>
  <aside className="summary-card"><h2>Price details</h2>
   <p>Subtotal <b>₹{subtotal}</b></p>
   <p>Shipping <b>{shipping===0?"Free":`₹${shipping}`}</b></p>
   {shipping>0&&<small className="muted">Add ₹{FREE_SHIPPING_MIN-subtotal} more for free shipping</small>}
   <hr/><h3>Total <strong>₹{total}</strong></h3>
   {blocked ? <><button className="solid-action full-action" disabled style={{ opacity: 0.5, cursor: "not-allowed" }}>Continue to checkout</button><small style={{ color: "#c60058", fontWeight: 600 }}>Remove sold-out items to continue.</small></>
    : <Link className="solid-action full-action" href="/checkout">Continue to checkout</Link>}
  </aside></div></PageShell>;
}
