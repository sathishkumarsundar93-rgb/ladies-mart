"use client";
import "./home.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./components/CartContext";
import { useProducts, type Product } from "./components/useProducts";
import { imageUrl } from "../lib/image";
import { needsOptions } from "../lib/catalog";

const THEMES: { id: string; name: string; dot: string }[] = [
  { id: "light", name: "Light", dot: "#c2185b" },
  { id: "dark", name: "Dark", dot: "#e91e63" },
  { id: "mint", name: "Mint", dot: "#0d9488" },
  { id: "gold", name: "Gold", dot: "#92400e" },
  { id: "rose", name: "Rose", dot: "#be185d" },
];
const CATS: string[] = ["Sarees", "Kurtis", "Dresses", "Tops", "Jeans", "Ethnic Wear", "Nightwear", "Dress Material"];
const CAT_ICON: Record<string, string> = {
  Sarees: "🥻", Kurtis: "👗", Dresses: "💃", Tops: "👚", Jeans: "👖", "Ethnic Wear": "✨", Nightwear: "🌙", "Dress Material": "🧵",
};
const PRICE_TIERS: [string, number][] = [["Under ₹299", 299], ["Under ₹499", 499], ["Under ₹799", 799], ["Under ₹999", 999]];
const OCCASIONS: { k: string; n: string; icon: string; cats: string[] }[] = [
  { k: "daily", n: "Daily wear", icon: "☀️", cats: ["Kurtis", "Tops", "Jeans", "Dresses", "Dress Material"] },
  { k: "office", n: "Office", icon: "💼", cats: ["Tops", "Jeans", "Kurtis"] },
  { k: "festive", n: "Festive", icon: "🪔", cats: ["Sarees", "Ethnic Wear"] },
  { k: "wedding", n: "Wedding", icon: "💍", cats: ["Sarees", "Ethnic Wear"] },
  { k: "party", n: "Party", icon: "🎉", cats: ["Dresses", "Tops"] },
  { k: "night", n: "Night wear", icon: "🌙", cats: ["Nightwear"] },
];
const SORTS: [string, string][] = [["new", "Newest"], ["lo", "Price: low to high"], ["hi", "Price: high to low"], ["disc", "Biggest discount"]];
const PAGE = 12;
const WISH_KEY = "ladies-mart-wish-v1";
const THEME_KEY = "ladies-mart-theme";
const WA = process.env.NEXT_PUBLIC_WHATSAPP ?? "";

// Festival campaigns (dates approximate, check every year). Add #pongal, #deepavali etc. to the URL to test.
const FESTS: { id: string; name: string; ta: string; theme: string; from: string; to: string; offer: string }[] = [
  { id: "pongal", name: "Pongal", ta: "பொங்கல்", theme: "gold", from: "01-12", to: "01-17", offer: "Pongal special prices on sarees and kurtis" },
  { id: "puthandu", name: "Tamil Puthandu", ta: "புத்தாண்டு", theme: "mint", from: "04-12", to: "04-16", offer: "Puthandu collection is here" },
  { id: "aadi", name: "Aadi Sale", ta: "ஆடி தள்ளுபடி", theme: "mint", from: "07-16", to: "08-17", offer: "Aadi special offers across all categories" },
  { id: "deepavali", name: "Deepavali", ta: "தீபாவளி", theme: "rose", from: "10-25", to: "11-12", offer: "Deepavali festive collection and offers" },
];

const off = (p: Product) => Math.round((1 - p.price / p.old) * 100);
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const f2 = (n: number) => String(n).padStart(2, "0");
const inStock = (p: Product) => !(p.stock !== undefined && p.stock <= 0);
const endOfDay = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d; };

function activeFest(): (typeof FESTS)[number] | null {
  if (typeof window !== "undefined") {
    const forced = FESTS.find((f) => f.id === window.location.hash.replace("#", ""));
    if (forced) return forced;
  }
  const d = new Date();
  const md = `${f2(d.getMonth() + 1)}-${f2(d.getDate())}`;
  return FESTS.find((f) => md >= f.from && md <= f.to) ?? null;
}

export default function Home() {
  const router = useRouter();
  const { count, add } = useCart();
  const { products, loading } = useProducts();

  const [theme, setTheme] = useState("light");
  const [themeOpen, setThemeOpen] = useState(false);
  const [fest, setFest] = useState<(typeof FESTS)[number] | null>(null);
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const [cat, setCat] = useState("All");
  const [sort, setSort] = useState("new");
  const [shown, setShown] = useState(PAGE);
  const [priceCap, setPriceCap] = useState<number | null>(null);
  const [occ, setOcc] = useState<string | null>(null);
  const [wish, setWish] = useState<number[]>([]);
  const [wishReady, setWishReady] = useState(false);
  const [qv, setQv] = useState<Product | null>(null);
  const [qvSize, setQvSize] = useState("");
  const [qvColor, setQvColor] = useState("");
  const [toast, setToast] = useState("");
  const [left, setLeft] = useState<number[]>([0, 0, 0]);
  const [slide, setSlide] = useState(0);
  const sliderRef = useRef<HTMLDivElement>(null);

  // load saved theme and wishlist (client only)
  useEffect(() => {
    try {
      const t = localStorage.getItem(THEME_KEY);
      if (t && THEMES.some((x) => x.id === t)) setTheme(t);
      const raw = localStorage.getItem(WISH_KEY);
      if (raw) setWish(JSON.parse(raw) as number[]);
    } catch {}
    setWishReady(true);
    const f = activeFest();
    setFest(f);
    if (f && !localStorage.getItem(THEME_KEY)) setTheme(f.theme);
    const onHash = () => setFest(activeFest());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, theme); } catch {}
  }, [theme]);
  useEffect(() => {
    if (!wishReady) return;
    try { localStorage.setItem(WISH_KEY, JSON.stringify(wish)); } catch {}
  }, [wish, wishReady]);

  // countdown to midnight for the deal of the day
  useEffect(() => {
    const tick = () => {
      const s = Math.max(0, Math.floor((endOfDay().getTime() - Date.now()) / 1000));
      setLeft([Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setQv(null); setThemeOpen(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 1800);
  };

  // ---- derived lists ----
  const suggestions = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return products.filter((p) => (p.name + " " + p.cat).toLowerCase().includes(t)).slice(0, 6);
  }, [products, q]);

  const featured = useMemo(() => [...products].sort((a, b) => b.id - a.id).slice(0, 4), [products]);
  const fresh12 = useMemo(() => [...products].sort((a, b) => b.id - a.id).slice(0, 12), [products]);
  const deals = useMemo(() => [...products].filter(inStock).sort((a, b) => off(b) - off(a)).slice(0, 8), [products]);

  const grid = useMemo(() => {
    let list = products.filter((p) => cat === "All" || p.cat === cat);
    if (occ) {
      const o = OCCASIONS.find((x) => x.k === occ);
      if (o) list = list.filter((p) => o.cats.includes(p.cat));
    }
    if (priceCap !== null) list = list.filter((p) => p.price <= priceCap);
    const sorters: Record<string, (a: Product, b: Product) => number> = {
      new: (a, b) => b.id - a.id,
      lo: (a, b) => a.price - b.price,
      hi: (a, b) => b.price - a.price,
      disc: (a, b) => off(b) - off(a),
    };
    return [...list].sort(sorters[sort] ?? sorters.new);
  }, [products, cat, sort, occ, priceCap]);

  // ---- actions ----
  const toggleWish = (id: number) => setWish((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
  const quickAdd = (p: Product) => {
    if (needsOptions(p)) { setQv(p); return; }
    add({ id: p.id, name: p.name, cat: p.cat, price: p.price, old: p.old, image: p.image }, p.sizes?.[0] ?? "M", p.colors?.[0] ?? "");
    say(`${p.name} added to bag`);
  };
  const goShop = () => document.getElementById("new")?.scrollIntoView({ behavior: "smooth" });
  const pickCat = (c: string) => { setCat(c); setOcc(null); setPriceCap(null); setShown(PAGE); goShop(); };
  const pickOcc = (k: string) => { setOcc(k); setCat("All"); setPriceCap(null); setShown(PAGE); goShop(); };
  const pickPrice = (cap: number) => { setPriceCap(cap); setCat("All"); setOcc(null); setShown(PAGE); goShop(); };
  const goSlide = (i: number) => {
    const el = sliderRef.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };
  const onSliderScroll = () => {
    const el = sliderRef.current;
    if (el && el.clientWidth) setSlide(Math.round(el.scrollLeft / el.clientWidth));
  };

  // ---- product card ----
  const card = (p: Product) => {
    const out = !inStock(p);
    const saved = wish.includes(p.id);
    const isNew = fresh12.some((f) => f.id === p.id);
    const low = inStock(p) && p.stock !== undefined && p.stock <= 3;
    return (
      <article className="lm-card glass" key={p.id}>
        <div className="lm-img">
          <Link href={`/products/${p.id}`}><img loading="lazy" src={imageUrl(p.image, 400)} alt={p.name} /></Link>
          <span className="lm-off">{out ? "Sold out" : `${off(p)}% off`}</span>
          {isNew && !out && <span className="lm-new">NEW</span>}
          {low && <span className="lm-low">Only {p.stock}</span>}
          <button className={`lm-heart ${saved ? "on" : ""}`} onClick={() => toggleWish(p.id)} aria-label="Save to wishlist" aria-pressed={saved}>{saved ? "♥" : "♡"}</button>
          <button className="lm-qvhover" onClick={() => setQv(p)}>Quick view</button>
        </div>
        <div className="lm-info">
          <span className="lm-nm">{p.name}</span>
          <div className="lm-meta"><b>{inr(p.price)}</b><del>{inr(p.old)}</del></div>
          <button className="lm-add2" disabled={out} onClick={() => quickAdd(p)}>{out ? "Sold out" : needsOptions(p) ? "Select size" : "Add"}</button>
        </div>
      </article>
    );
  };

  // Compact card (variation 1): small photo, % OFF ribbon, 2-line name, price + ADD
  const miniCard = (p: Product) => (
    <article key={p.id} className="lm-c1">
      <div className="lm-c1-im">
        <Link href={`/products/${p.id}`}><img loading="lazy" src={imageUrl(p.image, 300)} alt={p.name} /></Link>
        <span className="lm-c1-rb">{off(p)}% OFF</span>
      </div>
      <span className="lm-c1-nm">{p.name}</span>
      <div className="lm-c1-rw">
        <div className="lm-c1-pr"><b>{inr(p.price)}</b><del>{inr(p.old)}</del></div>
        <button className="lm-c1-ad" disabled={!inStock(p)} onClick={() => (needsOptions(p) ? setQv(p) : quickAdd(p))}>
          {!inStock(p) ? "Sold" : needsOptions(p) ? "Select" : "ADD"}
        </button>
      </div>
    </article>
  );

  const skeletons = Array.from({ length: 4 }, (_, i) => <div key={i} className="lm-skel glass" />);

  return (
    <div className={`lm lm-${theme}`}>
      <div className="lm-bg" aria-hidden="true"><i className="lm-blob b1" /><i className="lm-blob b2" /><i className="lm-blob b3" /><i className="lm-blob b4" /></div>

      <div className="lm-strip">Free shipping above <b>₹999</b> · Cash on delivery · Easy 7-day returns</div>

      <header className="lm-bar">
        <Link className="lm-logo" href="/">Ladies<i>Mart</i></Link>
        <div className="lm-search-wrap">
          <label className="lm-srch glass">
            <span aria-hidden="true">🔍</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => setFocus(true)}
              onBlur={() => setTimeout(() => setFocus(false), 150)}
              onKeyDown={(e) => e.key === "Enter" && q.trim() && router.push(`/products?q=${encodeURIComponent(q.trim())}`)}
              placeholder="Search sarees, kurtis, nightwear"
              aria-label="Search products"
            />
          </label>
          {focus && suggestions.length > 0 && (
            <div className="lm-suggest glass-strong">
              {suggestions.map((p) => (
                <Link key={p.id} href={`/products/${p.id}`}>
                  <img src={imageUrl(p.image, 80)} alt="" />
                  <span><b>{p.name}</b><small>{p.cat} · {inr(p.price)}</small></span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="lm-theme-wrap">
          <button className="lm-round glass" onClick={() => setThemeOpen((o) => !o)} aria-label="Choose theme" aria-expanded={themeOpen}>🎨</button>
          {themeOpen && (
            <div className="lm-pop glass-strong">
              <div className="lm-pop-title">Theme</div>
              <div className="lm-theme-grid">
                {THEMES.map((t) => (
                  <button key={t.id} className={`lm-sw ${theme === t.id ? "on" : ""}`} onClick={() => { setTheme(t.id); setThemeOpen(false); }}>
                    <span className="dot" style={{ background: t.dot }} />{t.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <Link className="lm-round glass lm-bagbtn" href="/cart" aria-label="Bag">🛍<b>{count}</b></Link>
      </header>

      <nav className="lm-cats" aria-label="Categories">
        <button className={`lm-cat glass ${cat === "All" ? "on" : ""}`} onClick={() => pickCat("All")}>
          <span className="ico">🛍</span>All
        </button>
        {CATS.map((c) => (
          <button key={c} className={`lm-cat glass ${cat === c ? "on" : ""}`} onClick={() => pickCat(c)}>
            <span className="ico">{CAT_ICON[c] ?? "•"}</span>{c}
          </button>
        ))}
      </nav>

      <main className="lm-wrap">
        {fest && (
          <div className="lm-fest glass">
            <span><b>{fest.name}</b> <em className="tm">{fest.ta}</em><small>{fest.offer}</small></span>
            <button onClick={goShop}>Shop festive</button>
          </div>
        )}

        {featured.length > 0 && (
          <>
            <div className="lm-slider" ref={sliderRef} onScroll={onSliderScroll}>
              {featured.map((p) => (
                <Link key={p.id} href={`/products/${p.id}`} className="lm-slide" style={{ backgroundImage: `url(${imageUrl(p.image, 900)})` }}>
                  <div className="lm-slide-txt">
                    <h2>{p.name}</h2>
                    <p>{inr(p.price)} <s>{inr(p.old)}</s> · {off(p)}% off</p>
                    <span className="lm-slide-btn">Shop now</span>
                  </div>
                </Link>
              ))}
            </div>
            <div className="lm-dots">
              {featured.map((_, i) => (
                <button key={i} className={slide === i ? "on" : ""} onClick={() => goSlide(i)} aria-label={`Slide ${i + 1}`} />
              ))}
            </div>
          </>
        )}

        <h3 className="lm-h">Shop by price</h3>
        <div className="lm-tiles">
          {PRICE_TIERS.map(([label, cap]) => (
            <button key={cap} className={`lm-tile glass ${priceCap === cap ? "on" : ""}`} onClick={() => pickPrice(cap)}>
              <span>Under</span><b>{"₹" + cap}</b>
            </button>
          ))}
        </div>

        <h3 className="lm-h">Shop by occasion <small>Pick a mood</small></h3>
        <div className="lm-occ">
          {OCCASIONS.map((o) => (
            <button key={o.k} className={`lm-oc glass ${occ === o.k ? "on" : ""}`} onClick={() => pickOcc(o.k)}>
              <span>{o.icon}</span>{o.n}
            </button>
          ))}
        </div>

        {deals.length > 0 && (
          <section className="lm-deal">
            <div className="lm-deal-hd">
              <h3>Deal of the day</h3>
              <div className="lm-timer" aria-label="Time left today">
                <b>{f2(left[0])}</b>:<b>{f2(left[1])}</b>:<b>{f2(left[2])}</b>
              </div>
            </div>
            <div className="lm-row">
              {deals.map(miniCard)}
            </div>
          </section>
        )}

        <h3 className="lm-h">Fresh picks</h3>
        <div className="lm-row lm-row-c1">{fresh12.map(miniCard)}</div>

        {CATS.map((c) => {
          const items = products.filter((p) => p.cat === c && inStock(p)).slice(0, 12);
          if (items.length === 0) return null;
          return (
            <section key={c} className="lm-catrow">
              <div className="lm-catrow-hd">
                <h3 className="lm-h">{CAT_ICON[c] ?? ""} {c}</h3>
                <button className="lm-catrow-all" onClick={() => pickCat(c)}>See all →</button>
              </div>
              <div className="lm-row lm-row-c1 lm-row-tiny">{items.map(miniCard)}</div>
            </section>
          );
        })}

        <h3 className="lm-h" id="new">
          New arrivals <small>{loading ? "Loading..." : `${grid.length} styles`}</small>
        </h3>
        <div className="lm-pills">
          <button className={`lm-pill glass ${cat === "All" && !occ && priceCap === null ? "on" : ""}`} onClick={() => pickCat("All")}>All</button>
          {CATS.map((c) => (
            <button key={c} className={`lm-pill glass ${cat === c ? "on" : ""}`} onClick={() => pickCat(c)}>{c}</button>
          ))}
        </div>
        <div className="lm-tb">
          <span>Filter what you see</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="lm-grid">
          {loading ? skeletons : grid.slice(0, shown).map(card)}
          {!loading && grid.length === 0 && <p className="lm-empty glass">Nothing matches this filter. Try another category or price.</p>}
        </div>
        {!loading && shown < grid.length && (
          <button className="lm-more glass" onClick={() => setShown((s) => s + PAGE)}>Load more</button>
        )}

        <div className="lm-trust">
          <div className="glass"><i>💵</i><span><b>Cash on delivery</b>Pay when it arrives</span></div>
          <div className="glass"><i>↩️</i><span><b>Easy returns</b>7-day policy</span></div>
          <div className="glass"><i>🚚</i><span><b>Free shipping</b>Orders above ₹999</span></div>
          <div className="glass"><i>🔒</i><span><b>Safe checkout</b>Details stay private</span></div>
        </div>

        <div className="lm-seller glass-strong">
          <div>
            <h3>Sell your clothes on Ladies Mart</h3>
            <p>Add your products, get orders. We handle the website, payments and logistics.</p>
          </div>
          <Link href="/seller" className="lm-seller-btn">Become a seller</Link>
        </div>
      </main>

      <footer className="lm-foot">
        © {new Date().getFullYear()} <b>Ladies Mart</b> · Fashion for every you · Made in Tamil Nadu
        <div><Link href="/shipping">Shipping</Link> · <Link href="/returns">Returns</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link></div>
      </footer>

      <nav className="lm-dock glass-strong" aria-label="Quick actions">
        <Link href="/" className="active"><span>🏠</span>Home</Link>
        <a href="#new"><span>🔍</span>Shop</a>
        <a className="p" href={`https://wa.me/${WA}`} target="_blank" rel="noopener"><span>💬</span>Chat</a>
        <Link href="/cart"><span>🛍</span>Bag</Link>
      </nav>

      {qv && (
        <div className="lm-modal" onClick={(e) => e.target === e.currentTarget && setQv(null)} role="dialog" aria-modal="true" aria-label={`Quick view: ${qv.name}`}>
          <div className="lm-box glass-strong">
            <button className="lm-x" onClick={() => setQv(null)} aria-label="Close">×</button>
            <div className="lm-qv-img"><img src={imageUrl(qv.image, 600)} alt={qv.name} /></div>
            <div className="lm-qv-info">
              <span className="lm-cat-tag">{qv.cat}</span>
              <h3>{qv.name}</h3>
              <div className="lm-pr"><b>{inr(qv.price)}</b><del>{inr(qv.old)}</del></div>
              {qv.sizes && qv.sizes.length > 0 && (
                <>
                  <p className="lm-muted">Size</p>
                  <div className="lm-chips">
                    {qv.sizes.map((s) => <button key={s} aria-pressed={(qvSize || qv.sizes?.[0]) === s} onClick={() => setQvSize(s)}>{s}</button>)}
                  </div>
                </>
              )}
              {qv.colors && qv.colors.length > 1 && (
                <>
                  <p className="lm-muted">Colour</p>
                  <div className="lm-chips">
                    {qv.colors.map((c) => <button key={c} aria-pressed={(qvColor || qv.colors?.[0]) === c} onClick={() => setQvColor(c)}>{c}</button>)}
                  </div>
                </>
              )}
              <button
                className="lm-add big"
                disabled={!inStock(qv)}
                onClick={() => {
                  add({ id: qv.id, name: qv.name, cat: qv.cat, price: qv.price, old: qv.old, image: qv.image }, qvSize || qv.sizes?.[0] || "M", qvColor || qv.colors?.[0] || "");
                  say(`${qv.name} added to bag`);
                  setQv(null);
                }}
              >
                {inStock(qv) ? "Add to bag" : "Sold out"}
              </button>
              <Link href={`/products/${qv.id}`} className="lm-link" onClick={() => setQv(null)}>View full details →</Link>
            </div>
          </div>
        </div>
      )}

      <div className={`lm-toast glass-strong ${toast ? "show" : ""}`} role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
