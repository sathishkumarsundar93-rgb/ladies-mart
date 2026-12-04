"use client";
import "./home.css";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./components/CartContext";
import { useProducts, type Product } from "./components/useProducts";
import { imageUrl } from "../lib/image";
import { needsOptions } from "../lib/catalog";

const CATS: string[] = ["Sarees", "Kurtis", "Dresses", "Tops", "Jeans", "Ethnic Wear", "Nightwear", "Dress Material"];
const CAT_ICON: Record<string, string> = {
  Sarees: "🥻", Kurtis: "👗", Dresses: "💃", Tops: "👚", Jeans: "👖", "Ethnic Wear": "✨", Nightwear: "🌙", "Dress Material": "🧵",
};
const THEMES: { id: string; name: string; dot: string }[] = [
  { id: "orange", name: "Orange", dot: "#ff6a00" },
  { id: "mint", name: "Mint", dot: "#0d9488" },
  { id: "gold", name: "Gold", dot: "#b45309" },
  { id: "rose", name: "Rose", dot: "#be185d" },
  { id: "dark", name: "Dark", dot: "#f97316" },
];
const SORTS: [string, string][] = [["rec", "Recommended"], ["new", "New"], ["lo", "Price: low to high"], ["hi", "Price: high to low"], ["disc", "Discount"]];
const PRICE_PRESETS: [string, number, number][] = [["Under ₹299", 0, 299], ["₹299 – ₹499", 299, 499], ["₹499 – ₹799", 499, 799], ["₹799 – ₹999", 799, 999], ["Above ₹999", 999, 100000]];
const PAGE = 24;
const WISH_KEY = "ladies-mart-wish-v1";
const THEME_KEY = "ladies-mart-theme";
const WA = process.env.NEXT_PUBLIC_WHATSAPP ?? "";

// Festival banner (dates approximate). Add #pongal, #deepavali etc. to the URL to test.
const FESTS: { id: string; name: string; ta: string; from: string; to: string; offer: string }[] = [
  { id: "pongal", name: "Pongal", ta: "பொங்கல்", from: "01-12", to: "01-17", offer: "Pongal special prices on sarees and kurtis" },
  { id: "puthandu", name: "Tamil Puthandu", ta: "புத்தாண்டு", from: "04-12", to: "04-16", offer: "Puthandu collection is here" },
  { id: "aadi", name: "Aadi Sale", ta: "ஆடி தள்ளுபடி", from: "07-16", to: "08-17", offer: "Aadi special offers across all categories" },
  { id: "deepavali", name: "Deepavali", ta: "தீபாவளி", from: "10-25", to: "11-12", offer: "Deepavali festive collection and offers" },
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

  const [theme, setTheme] = useState("orange");
  const [themeOpen, setThemeOpen] = useState(false);
  const [fest, setFest] = useState<(typeof FESTS)[number] | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [sort, setSort] = useState("rec");
  const [priceRange, setPriceRange] = useState<[number, number] | null>(null);
  const [minIn, setMinIn] = useState("");
  const [maxIn, setMaxIn] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [wish, setWish] = useState<number[]>([]);
  const [wishReady, setWishReady] = useState(false);
  const [qv, setQv] = useState<Product | null>(null);
  const [qvSize, setQvSize] = useState("");
  const [qvColor, setQvColor] = useState("");
  const [toast, setToast] = useState("");
  const [left, setLeft] = useState<number[]>([0, 0, 0]);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [ce, setCe] = useState<string>("Sarees");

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
    const onHash = () => setFest(activeFest());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => { try { localStorage.setItem(THEME_KEY, theme); } catch {} }, [theme]);
  useEffect(() => {
    if (!wishReady) return;
    try { localStorage.setItem(WISH_KEY, JSON.stringify(wish)); } catch {}
  }, [wish, wishReady]);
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
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setQv(null); setThemeOpen(false); setMobileFilters(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 1800);
  };

  const suggestions = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return products.filter((p) => (p.name + " " + p.cat).toLowerCase().includes(t)).slice(0, 6);
  }, [products, q]);

  const catCounts = useMemo(() => {
    const m: Record<string, number> = {};
    products.forEach((p) => { m[p.cat] = (m[p.cat] ?? 0) + 1; });
    return m;
  }, [products]);

  const newest = useMemo(() => [...products].sort((a, b) => b.id - a.id), [products]);
  const flash = useMemo(() => [...products].filter(inStock).sort((a, b) => off(b) - off(a)).slice(0, 10), [products]);
  const newIds = useMemo(() => new Set([...products].sort((a, b) => b.id - a.id).slice(0, 12).map((p) => p.id)), [products]);

  const list = useMemo(() => {
    let l = products.filter((p) => (cat === "All" || p.cat === cat) && (!priceRange || (p.price >= priceRange[0] && p.price <= priceRange[1])));
    const sorters: Record<string, (a: Product, b: Product) => number> = {
      rec: (a, b) => Number(inStock(b)) - Number(inStock(a)) || off(b) - off(a),
      new: (a, b) => b.id - a.id,
      lo: (a, b) => a.price - b.price,
      hi: (a, b) => b.price - a.price,
      disc: (a, b) => off(b) - off(a),
    };
    return [...l].sort(sorters[sort] ?? sorters.rec);
  }, [products, cat, sort, priceRange]);

  const pickCat = (c: string) => { setCat(c); setShown(PAGE); document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const applyPrice = (lo: number, hi: number) => { setPriceRange([lo, hi]); setMinIn(String(lo)); setMaxIn(hi >= 100000 ? "" : String(hi)); setShown(PAGE); };
  const applyCustom = () => {
    const lo = Number(minIn) || 0;
    const hi = Number(maxIn) || 100000;
    setPriceRange([lo, hi]);
    setShown(PAGE);
  };
  const clearAll = () => { setCat("All"); setPriceRange(null); setMinIn(""); setMaxIn(""); setSort("rec"); setShown(PAGE); };

  const toggleWish = (id: number) => setWish((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
  const quickAdd = (p: Product) => {
    if (needsOptions(p)) { setQv(p); return; }
    add({ id: p.id, name: p.name, cat: p.cat, price: p.price, old: p.old, image: p.image }, p.sizes?.[0] ?? "M", p.colors?.[0] ?? "");
    say(`${p.name} added to bag`);
  };

  const card = (p: Product) => {
    const out = !inStock(p);
    const saved = wish.includes(p.id);
    const low = inStock(p) && p.stock !== undefined && p.stock <= 10;
    return (
      <article className="pc" key={p.id}>
        <div className="pc-img">
          <button className="pc-link" onClick={() => setQv(p)} aria-label={`Quick view ${p.name}`}><img loading="lazy" src={imageUrl(p.image, 420)} alt={p.name} /></button>
          <span className="pc-off">{out ? "Sold out" : `${off(p)}% OFF`}</span>
          {newIds.has(p.id) && !out && <span className="pc-new">NEW</span>}
          <button className={`pc-wish ${saved ? "on" : ""}`} onClick={() => toggleWish(p.id)} aria-label="Save to wishlist" aria-pressed={saved}>{saved ? "♥" : "♡"}</button>
          {low && (
            <div className="pc-stock"><span>{(p.stock ?? 0) <= 3 ? `Only ${p.stock} left` : "Selling fast"}</span><i><b style={{ width: `${Math.max(10, 100 - (p.stock ?? 0) * 8)}%` }} /></i></div>
          )}
          <button className="pc-plus" disabled={out} onClick={() => quickAdd(p)} aria-label="Add to bag">+</button>
        </div>
        <div className="pc-body">
          <span className="pc-cat">{p.cat}</span>
          <Link href={`/products/${p.id}`} className="pc-nm">{p.name}</Link>
          <div className="pc-pr"><b>{inr(p.price)}</b><del>{inr(p.old)}</del></div>
          <div className="pc-row">
            <button className="pc-qv" onClick={() => setQv(p)}>Quick view</button>
            <button className="pc-add" disabled={out} onClick={() => quickAdd(p)}>{out ? "Sold out" : needsOptions(p) ? "Select" : "Add"}</button>
          </div>
        </div>
      </article>
    );
  };

  const skeleton = Array.from({ length: 8 }, (_, i) => <div key={i} className="pc skel" />);

  return (
    <div className={`lm lm-${theme}`}>
      <div className="lm-top">Free shipping above ₹999 · Cash on delivery · Easy 7-day returns</div>

      <header className="hdr">
        <div className="hdr-in">
          <Link className="logo" href="/">Ladies<i>Mart</i><small>Fashion for every you</small></Link>
          <div className="srch">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && q.trim() && router.push(`/products?q=${encodeURIComponent(q.trim())}`)}
              placeholder="Search for sarees, kurtis, nightwear…"
              aria-label="Search products"
            />
            <button aria-label="Search" onClick={() => q.trim() && router.push(`/products?q=${encodeURIComponent(q.trim())}`)}>🔍</button>
            {suggestions.length > 0 && (
              <div className="suggest">
                {suggestions.map((p) => (
                  <Link key={p.id} href={`/products/${p.id}`}>
                    <img src={imageUrl(p.image, 80)} alt="" />
                    <span><b>{p.name}</b><small>{p.cat} · {inr(p.price)}</small></span>
                  </Link>
                ))}
              </div>
            )}
          </div>
          <nav className="hdr-acts">
            <div className="theme-wrap">
              <button className="hbtn" onClick={() => setThemeOpen((o) => !o)} aria-label="Choose theme" aria-expanded={themeOpen}><span className="ic">🎨</span><span className="lbl">Theme</span></button>
              {themeOpen && (
                <div className="theme-pop">
                  <div className="tp-title">Choose a theme</div>
                  <div className="theme-grid">
                    {THEMES.map((t) => (
                      <button key={t.id} className={`theme-sw ${theme === t.id ? "on" : ""}`} onClick={() => { setTheme(t.id); setThemeOpen(false); }}>
                        <span className="dot" style={{ background: t.dot }} />{t.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <Link className="hbtn" href="/profile"><span className="ic">👤</span><span className="lbl">Account</span></Link>
            <Link className="hbtn" href="/wishlist"><span className="ic">♡</span><span className="lbl">Wishlist</span></Link>
            <Link className="hbtn" href="/cart"><span className="ic">🛍</span><span className="lbl">Bag</span>{count > 0 && <span className="badge">{count}</span>}</Link>
          </nav>
        </div>
      </header>

      <nav className="catbar" aria-label="Categories">
        <div className="catbar-in">
          <button className={cat === "All" ? "on" : ""} onClick={() => pickCat("All")}>All</button>
          {CATS.map((c) => (
            <button key={c} className={cat === c ? "on" : ""} onClick={() => pickCat(c)}>{c}</button>
          ))}
        </div>
      </nav>

      <main className="wrap">
        <section className="hero">
          <div className="hero-copy">
            <span className="hero-kicker">{fest ? "Festival week" : "New this week"}</span>
            <h1>
              {fest ? <>{fest.name} <em className="tm">{fest.ta}</em></> : <>Fresh styles, <em>every week</em></>}
            </h1>
            <p>{fest ? fest.offer : "Sarees, kurtis and more, delivered to your door. Cash on delivery."}</p>
            <button className="hero-btn" onClick={() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" })}>Shop now</button>
          </div>
          <div
            className="hero-art"
            aria-hidden="true"
            style={flash[0] ? { backgroundImage: `url(${imageUrl(flash[0].image, 800)})` } : undefined}
          />
        </section>

        {fest && (
          <div className="fest">
            <span><b>{fest.name}</b> <em className="tm">{fest.ta}</em> · {fest.offer}</span>
            <button onClick={() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" })}>Shop now</button>
          </div>
        )}

        <section className="qnav">
          <div className="sect-head"><h2>Shop by <em>category</em></h2></div>
          <div className="qnav-scroll">
            {CATS.map((c) => {
              const img = products.find((p) => p.cat === c);
              return (
                <button key={c} className="qnav-item" onClick={() => pickCat(c)}>
                  <span className="qnav-thumb">{img ? <img loading="lazy" src={imageUrl(img.image, 160)} alt="" /> : CAT_ICON[c]}</span>
                  <span>{c}</span>
                  <small>{catCounts[c] ?? 0} items</small>
                </button>
              );
            })}
          </div>
        </section>

        <section className="trust-row">
          <div><b>Cash on delivery</b><span>Pay when it arrives</span></div>
          <div><b>Free shipping</b><span>On orders above ₹999</span></div>
          <div><b>Easy returns</b><span>7-day return policy</span></div>
          <div><b>Safe checkout</b><span>Your details stay private</span></div>
        </section>

        {flash.length > 0 && (
          <section className="flash">
            <div className="flash-h">
              <div className="fh-l">
                <span className="f-ico">⚡</span>
                <h2>Flash sale <em>biggest discounts</em><small>Updated every day</small></h2>
              </div>
              <div className="flash-timer">
                <span className="ft-lbl">Ends in</span>
                <b>{f2(left[0])}</b>:<b>{f2(left[1])}</b>:<b>{f2(left[2])}</b>
              </div>
            </div>
            <div className="flash-row">{flash.map(card)}</div>
          </section>
        )}

        {CATS.map((c) => {
          const items = products.filter((p) => p.cat === c && inStock(p)).slice(0, 10);
          if (items.length === 0) return null;
          return (
            <section key={c} className="crow-sec">
              <div className="crow-h">
                <h3>{CAT_ICON[c] ?? ""} {c}</h3>
                <button onClick={() => pickCat(c)}>See all →</button>
              </div>
              <div className="crow">{items.map(card)}</div>
            </section>
          );
        })}

        <section className="banners" aria-label="Offers">
          {[0, 1, 2].map((i) => {
            const pr = flash[i];
            if (!pr) return null;
            return (
              <Link key={i} href={`/products/${pr.id}`} className={`banner b${i}`} style={{ backgroundImage: `url(${imageUrl(pr.image, 800)})` }}>
                <div className="banner-txt"><span>{off(pr)}% off</span><b>{pr.name}</b><em>Shop now →</em></div>
              </Link>
            );
          })}
        </section>

        <section className="explorer">
          <div className="sect-head"><h2>Explore <em>by category</em></h2></div>
          <div className="ce-tabs" role="tablist">
            {CATS.map((c) => (
              <button key={c} role="tab" aria-selected={ce === c} className={ce === c ? "on" : ""} onClick={() => setCe(c)}>{c}</button>
            ))}
          </div>
          <div className="crow ce-row">
            {products.filter((p) => p.cat === ce && inStock(p)).slice(0, 12).map(card)}
          </div>
        </section>

        <section className="style-edit">
          <div className="sect-head"><h2>Style <em>edit</em></h2></div>
          <div className="se-grid">
            {newest.slice(0, 4).map((p) => (
              <Link key={p.id} href={`/products/${p.id}`} className="se-card">
                <img loading="lazy" src={imageUrl(p.image, 500)} alt={p.name} />
                <span>{p.name}</span>
              </Link>
            ))}
          </div>
        </section>

        <div className="layout" id="results">
          <aside className="sidebar">
            <div className="side-in">
              <div className="side-h"><b>Filters</b>{(cat !== "All" || priceRange) && <button onClick={clearAll}>Clear all</button>}</div>

              <div className="side-g">
                <h4>Category</h4>
                {["All", ...CATS].map((c) => (
                  <label key={c} className="chk">
                    <input type="radio" name="cat" checked={cat === c} onChange={() => pickCat(c)} />
                    <span>{c}</span>
                    <small>{c === "All" ? products.length : catCounts[c] ?? 0}</small>
                  </label>
                ))}
              </div>

              <div className="side-g">
                <h4>Price</h4>
                {PRICE_PRESETS.map(([label, lo, hi]) => (
                  <label key={label} className="chk">
                    <input type="radio" name="price" checked={!!priceRange && priceRange[0] === lo && priceRange[1] === hi} onChange={() => applyPrice(lo, hi)} />
                    <span>{label}</span>
                  </label>
                ))}
                <div className="price-in">
                  <input inputMode="numeric" placeholder="Min" value={minIn} onChange={(e) => setMinIn(e.target.value.replace(/\D/g, ""))} />
                  <span>to</span>
                  <input inputMode="numeric" placeholder="Max" value={maxIn} onChange={(e) => setMaxIn(e.target.value.replace(/\D/g, ""))} />
                  <button onClick={applyCustom}>Go</button>
                </div>
              </div>
            </div>
          </aside>

          <section className="results">
            <div className="toolbar">
              <div className="t-info"><b>{list.length}</b> products{cat !== "All" && <> in <b>{cat}</b></>}</div>
              <div className="top-filters" aria-label="Price filter">
                {PRICE_PRESETS.map(([label, lo, hi]) => (
                  <button key={label} className={priceRange && priceRange[0] === lo && priceRange[1] === hi ? "on" : ""} onClick={() => applyPrice(lo, hi)}>{label}</button>
                ))}
              </div>
              <div className="sort-tabs" role="tablist" aria-label="Sort">
                {SORTS.map(([v, l]) => (
                  <button key={v} role="tab" aria-selected={sort === v} className={`sort-tab ${sort === v ? "on" : ""}`} onClick={() => setSort(v)}>{l}</button>
                ))}
              </div>
              <button className="mob-filter" onClick={() => setMobileFilters(true)}>Filters</button>
            </div>

            <div className="grid">
              {loading ? skeleton : list.slice(0, shown).map(card)}
            </div>
            {!loading && list.length === 0 && (
              <div className="empty"><div>🔍</div><p>No products match</p><small>Try clearing filters</small></div>
            )}
            {!loading && shown < list.length && (
              <button className="more" onClick={() => setShown((s) => s + PAGE)}>Load more ({list.length - shown} left)</button>
            )}
          </section>
        </div>

        <footer className="foot">
          <div className="foot-grid">
            <div>
              <span className="logo">Ladies<i>Mart</i></span>
              <p>Trendy styles for the modern girl. Delivered with care.</p>
            </div>
            <div><b>Shop</b><Link href="/products">All products</Link><Link href="/wishlist">Wishlist</Link><Link href="/cart">Bag</Link></div>
            <div><b>Help</b><Link href="/shipping">Shipping</Link><Link href="/returns">Returns</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
            <div><b>Company</b><Link href="/login">Log in</Link><Link href="/seller">Sell with us</Link>{WA && <a href={`https://wa.me/${WA}`} target="_blank" rel="noopener">WhatsApp us</a>}</div>
          </div>
          <div className="foot-bottom">© {new Date().getFullYear()} Ladies Mart · Made in Tamil Nadu</div>
        </footer>
      </main>

      <nav className="dock" aria-label="Quick actions">
        <Link href="/" className="active"><span>⌂</span>Home</Link>
        <a href="#results"><span>⌕</span>Shop</a>
        <Link href="/wishlist"><span>♡</span>Wishlist</Link>
        <Link href="/cart"><span>🛍</span>Bag{count > 0 && <i className="dock-badge">{count}</i>}</Link>
        <Link href="/profile"><span>👤</span>Account</Link>
      </nav>

      {mobileFilters && (
        <div className="mf-wrap" onClick={(e) => e.target === e.currentTarget && setMobileFilters(false)}>
          <div className="mf">
            <div className="mf-h"><b>Filters</b><button onClick={() => setMobileFilters(false)} aria-label="Close">×</button></div>
            <h4>Category</h4>
            <div className="mf-chips">
              {["All", ...CATS].map((c) => <button key={c} className={cat === c ? "on" : ""} onClick={() => pickCat(c)}>{c}</button>)}
            </div>
            <h4>Price</h4>
            <div className="mf-chips">
              {PRICE_PRESETS.map(([label, lo, hi]) => (
                <button key={label} className={priceRange && priceRange[0] === lo && priceRange[1] === hi ? "on" : ""} onClick={() => applyPrice(lo, hi)}>{label}</button>
              ))}
            </div>
            <button className="mf-apply" onClick={() => setMobileFilters(false)}>Show {list.length} products</button>
          </div>
        </div>
      )}

      {qv && (
        <div className="qv-wrap" onClick={(e) => e.target === e.currentTarget && setQv(null)} role="dialog" aria-modal="true" aria-label={`Quick view: ${qv.name}`}>
          <div className="qv-box">
            <button className="qv-x" onClick={() => setQv(null)} aria-label="Close">×</button>
            <div className="qv-img"><img src={imageUrl(qv.image, 600)} alt={qv.name} /></div>
            <div className="qv-info">
              <span className="pc-cat">{qv.cat}</span>
              <h3>{qv.name}</h3>
              <div className="pc-pr"><b>{inr(qv.price)}</b><del>{inr(qv.old)}</del><em>{off(qv)}% off</em></div>
              {qv.sizes && qv.sizes.length > 0 && (
                <>
                  <p className="muted">Size</p>
                  <div className="chips">{qv.sizes.map((s) => <button key={s} aria-pressed={(qvSize || qv.sizes?.[0]) === s} onClick={() => setQvSize(s)}>{s}</button>)}</div>
                </>
              )}
              {qv.colors && qv.colors.length > 1 && (
                <>
                  <p className="muted">Colour</p>
                  <div className="chips">{qv.colors.map((c) => <button key={c} aria-pressed={(qvColor || qv.colors?.[0]) === c} onClick={() => setQvColor(c)}>{c}</button>)}</div>
                </>
              )}
              <button className="qv-add" disabled={!inStock(qv)} onClick={() => {
                add({ id: qv.id, name: qv.name, cat: qv.cat, price: qv.price, old: qv.old, image: qv.image }, qvSize || qv.sizes?.[0] || "M", qvColor || qv.colors?.[0] || "");
                say(`${qv.name} added to bag`);
                setQv(null);
              }}>{inStock(qv) ? "Add to bag" : "Sold out"}</button>
              <Link href={`/products/${qv.id}`} className="qv-link" onClick={() => setQv(null)}>View full details →</Link>
            </div>
          </div>
        </div>
      )}

      <div className={`toast ${toast ? "show" : ""}`} role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
