"use client";
import "./style.css"
import Image from "next/image";
import { Heart, ArrowRight } from "lucide-react";
import { useState } from "react";
const palette = {
  bg: "#F5F2EC",
  surface: "#FFFFFF",
  line: "#E2DDD3",
  muted: "#6B6760",
  ink: "#141414",
  dark: "#111111",
  accent: "#E8743B",
};
export default function Design() {
  const [saved, save] = useState(false),
    [back, flip] = useState(false),
    [size, pick] = useState("M"),
    [email, set] = useState("");
  return (
    <main>
      <header>
        <Image
          src="/brand/mark.png"
          width={48}
          height={43}
          alt="0 Regrets monogram"
          unoptimized
        />
        <b>0 REGRETS</b>
        <small>Design study　/　01</small>
      </header>
      <article>
        <div>
          <small>01　 /　 Typography</small>
          <h1>
            Wear It.
            <br />
            <em>No Regrets.</em>
          </h1>
          <p>Playfair Display　/　Manrope</p>
          <small>Display 72–120　 ·　 Body 15–17　 ·　 Label 11</small>
        </div>
        <figure>
          <Image
            src="/images/products/6269.jpg"
            fill
            priority
            unoptimized
            sizes="(max-width:700px) 100vw, 42vw"
            alt="Seated model in a slate blue hoodie"
          />
          <small>Fig. 01　 /　 Evolve</small>
        </figure>
      </article>
      <section>
        <small>02　 /　 Colour</small>
        <div className="palette">
          {Object.entries(palette).map(([k, v]) => (
            <div key={k}>
              <div style={{ background: v }} />
              {k}
              <br />
              {v}
            </div>
          ))}
        </div>
      </section>
      <section className="pair">
        <div>
          <small>03　 /　 Interaction</small>
          <h2>Choose your fit.</h2>
          <div className="row">
            {["S", "M", "L", "XL"].map((s) => (
              <button
                key={s}
                disabled={s === "XL"}
                aria-pressed={size === s}
                onClick={() => pick(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="row">
            <button className="solid" onClick={() => save(!saved)}>
              {saved ? "Remove from wishlist" : "Save to wishlist"}
            </button>
            <button onClick={() => flip(!back)}>
              View {back ? "front" : "back"}
            </button>
          </div>
          <a href="#grid">
            Layout details <ArrowRight size={17} />
          </a>
          <label>
            Email address
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => set(e.target.value)}
            />
            <span>Enter a complete email address.</span>
          </label>
        </div>
        <div>
          <figure>
            <Image
              src={"/images/products/" + (back ? 6233 : 6239) + ".jpg"}
              fill
              unoptimized
              sizes="(max-width:700px) 100vw, 42vw"
              alt={"Blue Evolve hoodie, " + (back ? "back" : "front")}
            />
            <small>New in</small>
            <button
              aria-label="Wishlist"
              aria-pressed={saved}
              onClick={() => save(!saved)}
            >
              <Heart fill={saved ? "currentColor" : "none"} />
            </button>
          </figure>
          <p>Evolve Hoodie　 /　 Blue　·　{size}</p>
        </div>
      </section>
      <section id="grid">
        <small>04　 /　 Layout</small>
        <h2>12 columns</h2>
        <p>
          1440px maximum　·　24 / 16px gutters　·　128 / 72px spacing　·　2px
          corners　·　1px rules　·　240ms transitions
        </p>
      </section>
    </main>
  );
}
