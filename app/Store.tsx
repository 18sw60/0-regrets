"use client";
import ClothingRail from "../components/ClothingRail";
import CartDrawer from "../components/CartDrawer";
import AnnouncementTicker from "../components/AnnouncementTicker";
import {productSizes} from "../lib/product-sizes";
import { railProducts } from "../data/rail";
import { products as legacyProducts, type Product } from "../data/products";
import "./home.css";
import "./product.css";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import { Heart, Search, ShoppingBag, X, ArrowRight, Menu, Headset, Package, Sparkles } from "lucide-react";
const money = (v: number) => "Rs. " + v.toLocaleString("en-US");
const categoryOrder: Record<Product["category"], number> = {Hoodies:0,Tracksuits:1,Jackets:2,Trousers:3,Tees:4};
function pic(id: number, alt: string, hero = false) {
  return (
    <Image
      src={"/images/gallery/" + id + ".jpg"}
      style={[7205,7206].includes(id)?{objectFit:"contain",objectPosition:"center",background:"#fff"}:undefined}
      alt={alt}
      width={1200}
      height={1800}
      priority={hero}
      sizes={hero ? "50vw" : "(max-width:700px) 50vw,25vw"}
    />
  );
}
export default function Store({ productIndex = null, catalog }: { productIndex?: number | null;catalog:Product[] }) {
  const products=[...catalog].sort((a,b)=>categoryOrder[a.category]-categoryOrder[b.category]);
  const items:[string,number,number,number][]=products.map(p=>[`${p.name} · ${p.color}`,p.gallery[0].id,p.gallery[1]?.id??p.gallery[0].id,p.price]);
  const product = productIndex !== null;
  const current = product ? products[productIndex] : null;
  const [active, A] = useState(-1),
    [qty, U] = useState(1),
    [zoom, J] = useState(0);
  const [slide, S] = useState(0),
    [type, T] = useState("All"),
    [panel, P] = useState(""),
    [index, I] = useState(0),
    [back, B] = useState(false),
    [size, Z] = useState("S"),
    [query, Q] = useState(""),
    [saved, F] = useState<string[]>([]),
    [bag, C] = useState<string[]>([]),
    [stock, setStock] = useState<Record<string, number>>({}),
    [ready, R] = useState(false),
    [cartOpen, setCartOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    T(new URLSearchParams(location.search).get("category") || "All");
    let data;try{data=JSON.parse(localStorage.regrets || "[[],[]]")}catch{data=[[],[]]}
    F((data[0] || []).map((v:number|string)=>typeof v==="number"?legacyProducts[v]?.slug||"":v).filter(Boolean));
    C((data[1] || []).map((v:string)=>{const [key,size]=v.split(" ");return /^\d+$/.test(key)?`${legacyProducts[Number(key)]?.slug||""} ${size}`:v}).filter(Boolean));
    R(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.regrets = JSON.stringify([saved, bag]);
  }, [ready, bag, saved]);
  useEffect(() => {
    fetch("/api/inventory").then(r => r.json()).then((rows: {slug:string;size:string;stock:number}[]) =>
      setStock(Object.fromEntries(rows.map(row => [row.slug + " " + row.size, row.stock])))).catch(() => {});
  }, []);
  function open(name: string) {
    P(name);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  function view(i: number) {
    I(i);
    Z("S");
    U(1);
    B(false);
    open("Quick shop");
  }
  function fav(i: number) {
    const key=products[i].slug;
    return (
      <button
        aria-label={"Save " + items[i][0]}
        aria-pressed={saved.includes(key)}
        onClick={() =>
          F(saved.includes(key) ? saved.filter((x) => x !== key) : [...saved, key])
        }
      >
        <Heart fill={saved.includes(key) ? "currentColor" : "none"} />
      </button>
    );
  }
  const [name, front, rear, price] = items[index]||["",0,0,0];
  const cats = ["All", "Hoodie", "Tracksuit", "Jacket", "Trousers", "Tee"];
  const links = cats.map((c, i) => (
    <a
      key={c}
      href={product ? (i === 0 ? "/#shop" : "/collections/" + ["", "hoodies", "tracksuits", "jackets", "trousers", "tees"][i]) : "#shop"}
      onClick={() => {
        T(c);
        dialog.current?.close();
      }}
    >
      {["Shop all", "Hoodies", "Tracksuits", "Jackets", "Trousers", "T-shirts"][i]}
    </a>
  ));
  return (
    <div className="store" id="top">
      <AnnouncementTicker/>
      <nav>
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => open("Menu")}
        >
          <Menu />
        </button>
        <div>{links}</div>
        <a className="logo" href="/" aria-label="0 Regrets home"><Image src="/brand/inverse.png" alt="" width={46} height={42}/><span>0 REGRETS</span></a>
        <aside>
          <button
            aria-label="Search"
            onClick={() => {
              Q("");
              open("Search");
            }}
          >
            <Search />
          </button>
          <button aria-label={`Wishlist ${saved.length} items`} onClick={() => open("Wishlist")}>
            <Heart />
            {saved.length}
          </button>
          <button aria-label={`Bag ${bag.length} items`} onClick={() => setCartOpen(true)}>
            <ShoppingBag />
            {bag.length}
          </button>
        </aside>
      </nav>
      <main><h1 className="rail-sr-only">0 Regrets streetwear in Pakistan</h1>
        {product ? (
          <div className="detail">
            <div className="photos" aria-label={`${current!.name} photo gallery`}>
              {current!.gallery.map(({ id, label }, i) => (
                <button key={`${id}-${i}`} aria-label={`Enlarge ${current!.name} ${label.toLowerCase()} photo`} onClick={() => { J(id); open("Zoom"); }}>
                  <Image src={`/images/gallery/${id}.jpg`} alt={`${current!.name} in ${current!.color}, ${label.toLowerCase()}`} width={1200} height={1800} priority={i === 0} sizes="(max-width: 760px) 100vw, 30vw" />
                  <span>{String(i + 1).padStart(2,"0")} / {label}</span>
                </button>
              ))}
            </div>
            <div className="buybox">
              <div className="crumb"><a href="/">Home</a><span>/</span><a href={`/collections/${current!.category.toLowerCase()}`}>{current!.category}</a><span>/</span>{current!.name}</div>
              <small>0 REGRETS / COLLECTION 01</small>
              <h1>{current!.name}</h1>
              <p className="product-color">{current!.color} <span>{money(current!.price)}</span></p>
              <p className="product-unisex-note"><span className="product-unisex-tag">Unisex</span> Made for everyone. Choose your preferred fit.</p><p className="product-description">{current!.description}</p>
              <div className="buy-controls">
                <div className="label-row"><strong>Size</strong><span aria-live="polite">{size || "Select your size"}</span></div>
                <div className="size-list">{productSizes(current!.slug).map((s) => <button key={s} disabled={stock[current!.slug + " " + s] === 0} aria-label={`${s}${stock[current!.slug + " " + s] === 0 ? " out of stock" : ""}`} aria-pressed={size === s} onClick={() => Z(s)}>{s}</button>)}</div>
                <div className="label-row"><strong>Quantity</strong><div className="quantity"><button aria-label="Decrease quantity" onClick={() => U(Math.max(1, qty - 1))}>−</button><span>{qty}</span><button aria-label="Increase quantity" onClick={() => U(qty + 1)}>+</button></div></div>
                <div className="purchase-row"><button className="buy" disabled={!size} onClick={() => { C([...bag, ...Array(qty).fill(`${current!.slug} ${size}`)]); setCartOpen(true); }}>{size ? `Add to cart — ${money(current!.price * qty)}` : "Select a size"}</button>{fav(productIndex!)}</div>
              </div>
              <p className="trust">Secure checkout · Shipping calculated at checkout</p>
              <details><summary>Fit and styling</summary>Relaxed fit. Choose your usual size for the intended shape. See the model photos for styling ideas.</details>
              <details><summary>Care</summary>Follow the sewn-in care label. Turn printed garments inside out before washing.</details>
              <details><summary>Delivery and returns</summary>Delivery times and return eligibility are confirmed at checkout.</details>
              <a className="back-shop" href="/#shop">Explore the collection <ArrowRight /></a>
            </div>
          </div>
        ) : (
          <ClothingRail products={railProducts.filter(r=>products.some(p=>p.slug===r.slug)).sort((a,b)=>categoryOrder[products.find(p=>p.slug===a.slug)!.category]-categoryOrder[products.find(p=>p.slug===b.slug)!.category]).map(r=>{const p=products.find(p=>p.slug===r.slug)!;return {...r,name:`${p.name} · ${p.color}`,price:p.price}})} />
        )}
        <section id="shop">
          <small>01　 /　 SOMEWEAR COLLECTION</small>
          <h2>Somewear Collection</h2>
          <p className="somewear-story">Some wear it for the fit. Some wear it for the feeling. We wear it our way, with 0 Regrets.</p>
          <div className="tabs">
            {cats.map((c, i) => (
              <button key={c} aria-pressed={type === c} onClick={() => T(c)}>
                {["All", "Hoodies", "Tracksuits", "Jackets", "Trousers", "T-shirts"][i]}
              </button>
            ))}
          </div>
          <div className="grid">
            {items.map(
              ([n, a, b, p], i) =>
                (type === "All" || n.includes(type)) && (
                  <article key={n}>
                    <a href={`/products/${products[i].slug}`}
                      className="card"
                      onPointerMove={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        e.currentTarget.style.setProperty(
                          "--tilt",
                          ((e.clientX - r.left) / r.width - 0.5) * 16 + "deg",
                        );
                      }}
                    >
                      {pic(a, n)}
                      {a !== b && pic(b, n + " alternate view")}
                      <strong>{n}</strong>
                      <span className="product-unisex-tag">Unisex</span>
                      {money(p)}
                    </a>
                    {fav(i)}
                  </article>
                ),
            )}
          </div>
        </section>
        <section className="studio-feature" aria-labelledby="studio-heading">
          <header className="studio-heading"><small>THE HOME OF 0 REGRETS</small><h2 id="studio-heading">Inside the 0 Regrets Studio</h2></header>
          <Image src="/images/studio/0-regrets-showroom.jpg" alt="Inside the 0 Regrets studio, with a maroon logo wall, Ferrari racing jacket and a rail of streetwear" width={1536} height={1024} sizes="100vw" quality={90} />
          <div className="studio-story">
            <div className="studio-copy">
              <p className="studio-intro">Real people. Real products. Real passion.</p>
              <p>Welcome to the home of 0 Regrets, where our passion for streetwear comes to life. More than just an online clothing brand, it’s a lifestyle. We’re building a space for creativity, individuality and self-expression.</p>
              <p className="studio-signoff">Wear what defines you. Live with 0 Regrets.</p>
              <a className="cta" href="#shop" onClick={()=>T("All")}>Explore Our Collection <ArrowRight aria-hidden="true" /></a>
            </div>
          </div>
        </section>
        <section>
          <small>02　 /　 STYLING</small>
          <h2>Shop the look</h2>
          {[
            {title:"Sand tones",id:6227,alt:"Sand Core hoodie and trousers styled on model",slugs:["core-sand","sweatpants-sand"]},
            {title:"After dark",id:6229,alt:"Two women styling black and sand Core sets, with the black hoodie and trousers in the foreground",slugs:["core-black","sweatpants-black"]},
          ].map((look,j) => (
            <div className={`look${j?" look-after-dark":""}`} key={look.title}>
              <Image src={j?"/images/styling/after-dark-women-duo.jpg":`/images/gallery/${look.id}.jpg`} alt={look.alt} quality={90} width={j?2400:1200} height={j?3600:1800} sizes="(max-width:700px) 92vw, 46vw" />
              <div>
                <h2>{look.title}</h2>
                {look.slugs.map(slug=>products.find(p=>p.slug===slug)).filter((p):p is Product=>!!p).map(p => (
                  <a href={`/products/${p.slug}`} className="line" key={p.slug}>
                    {p.name} · {p.color} <ArrowRight />
                  </a>
                ))}
              </div>
            </div>
          ))}
        </section>
        <section className="service-highlights" aria-label="Why shop 0 Regrets">
          <div className="service-highlights-grid">
            <div className="service-highlight">
              <Headset aria-hidden="true"/>
              <div><h2>Here to help</h2><p>Questions about your order? <a href="mailto:hello@0-regrets.com">Email us</a> or <a href="https://wa.me/923282244004">chat on WhatsApp</a>.</p></div>
            </div>
            <div className="service-highlight">
              <Package aria-hidden="true"/>
              <div><h2>Free delivery</h2><p>On orders of Rs. 5,000 or more after discounts, across Pakistan. <a href="/policies">Shipping details</a>.</p></div>
            </div>
            <div className="service-highlight">
              <Sparkles aria-hidden="true"/>
              <div><h2>Premium streetwear</h2><p>Considered fits, standout details, and pieces made to wear your way.</p></div>
            </div>
          </div>
        </section>
      </main>
      <dialog
        className={panel === "Zoom" ? "zoom" : panel === "Menu" ? "brand-menu" : ""}
        ref={dialog}
        aria-label={panel}
      >
        <div className="line">
          {panel === "Menu" ? <span className="brand-menu-identity"><Image src="/brand/inverse.png" alt="" width={38} height={36}/><span><strong>0 REGRETS</strong><small>WEAR IT YOUR WAY</small></span></span> : panel}
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        {panel === "Menu" && links}
        {panel === "Zoom" ? (
          <Image src={`/images/gallery/${zoom}.jpg`} alt="Enlarged product photo" width={1200} height={1800} sizes="100vw" />
        ) : panel === "Quick shop" ? (
          <>
            {pic(back ? rear : front, name)}
            <a href={`/products/${products[index].slug}`}>Full product details ↗</a>
            <div className="line">
              {name}
              {fav(index)}
            </div>
            <span className="product-unisex-tag">Unisex</span> {money(price)}{" "}
            {front !== rear && (
              <button onClick={() => B(!back)}>
                {back ? "Original" : "Alternate"} view ↻
              </button>
            )}
            <p>Choose a size</p>
            {["S", "M", "L", "XL"].map((s) => (
              <button key={s} disabled={!stock[products[index].slug + " " + s]} aria-pressed={size === s} onClick={() => Z(s)}>
                {s}
              </button>
            ))}
            <button
              className="buy"
              disabled={!size||!stock[products[index].slug+" "+size]}
              onClick={() => {
                const key=products[index].slug+" "+size;if((stock[key]||0)<=bag.filter(v=>v===key).length)return;
                C([...bag,key]);
                dialog.current?.close();
                setCartOpen(true);
              }}
            >
              Add to cart
            </button>
          </>
        ) : panel === "Checkout" ? (
          <p>Checkout is coming soon. Your bag is saved on this device.</p>
        ) : (
          panel !== "Menu" && (
            <>
              {panel === "Search" && (
                <input
                  placeholder="Search the collection"
                  aria-label="Search products"
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                />
              )}
              <div className="results">
                {items.map(
                  ([n, a], i) =>
                    (panel === "Wishlist"
                      ? saved.includes(products[i].slug)
                      : n.toLowerCase().includes(query.toLowerCase())) && (
                      <a href={`/products/${products[i].slug}`}
                        className="line"
                        key={n}
                      >
                        {pic(a, n)}
                        {n}
                        <ArrowRight />
                      </a>
                    ),
                )}
              </div>
            </>
          )
        )}
      </dialog>
      <CartDrawer open={cartOpen} onClose={()=>setCartOpen(false)} bag={bag} setBag={C} products={products}/>
    </div>
  );
}
