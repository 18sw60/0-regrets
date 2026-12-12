"use client";

import Image from "next/image";
import { flushSync } from "react-dom";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { RailProduct } from "../data/rail";
import "./rail.css";

export default function ClothingRail({ products, title = "The Rail" }: { products: RailProduct[]; title?: string }) {
  const [active, setActive] = useState(0);
  const [touch, setTouch] = useState(false);
  const [settling, setSettling] = useState(-1);
  const scroller = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useReducedMotion();
  const motionFrame = useRef<number | null>(null);
  const programmatic = useRef(false);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    setTouch(window.matchMedia("(hover: none)").matches);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
      if (motionFrame.current !== null) cancelAnimationFrame(motionFrame.current);
    };
  }, [products.length]);

  function stopMotion() {
    if (motionFrame.current !== null) cancelAnimationFrame(motionFrame.current);
    motionFrame.current = null;
    programmatic.current = false;
    setMoving(false);
    if (scroller.current) scroller.current.style.removeProperty("scroll-snap-type");
  }
  function choose(index: number, center = false) {
    if (index < 0 || index >= products.length) return;
    if (programmatic.current && index === active) return;
    if (timer.current) clearTimeout(timer.current);
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    const frame = scroller.current;
    const item = frame?.querySelectorAll<HTMLElement>("[data-rail-item]")[index];
    if (!center || !frame || !item) {
      setSettling(-1);
      setActive(index);
      return;
    }
    if (motionFrame.current !== null) cancelAnimationFrame(motionFrame.current);
    programmatic.current = true;
    frame.style.scrollSnapType = "none";
    const before = item.getBoundingClientRect();
    const oldCenter = before.left + before.width / 2;
    const oldScroll = frame.scrollLeft;
    // Commit the new widths before measuring, then compensate before the next paint.
    flushSync(() => { setSettling(-1); setActive(index); setMoving(true); });
    const after = item.getBoundingClientRect();
    frame.scrollTo({left: oldScroll + after.left + after.width / 2 - oldCenter, behavior: "instant"});
    const box = frame.getBoundingClientRect();
    const targetBox = item.getBoundingClientRect();
    const target = Math.max(0, Math.min(frame.scrollWidth - frame.clientWidth,
      frame.scrollLeft + targetBox.left + targetBox.width / 2 - box.left - frame.clientWidth / 2));
    const start = frame.scrollLeft;
    const startTime = performance.now();
    const finish = () => {
      frame.scrollLeft = target;
      motionFrame.current = requestAnimationFrame(() => {
        // Clear the programmatic scroll event before re-enabling swipe selection.
        motionFrame.current = requestAnimationFrame(() => stopMotion());
      });
    };
    if (reduceMotion || Math.abs(target - start) < 1) { finish(); return; }
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startTime) / 380);
      frame.scrollLeft = start + (target - start) * (1 - Math.pow(1 - progress, 3));
      if (progress < 1) motionFrame.current = requestAnimationFrame(animate);
      else finish();
    };
    motionFrame.current = requestAnimationFrame(animate);
  }
  function release() {
    if (programmatic.current || active < 0) return;
    setSettling(-1);
  }
  function step(direction: number) {
    if (programmatic.current || !products.length) return;
    choose(active < 0 ? (direction > 0 ? 0 : products.length - 1) : (active + direction + products.length) % products.length, true);
  }
  function followScroll() {
    if (programmatic.current || !scroller.current) return;
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      if (programmatic.current) return;
      const frame = scroller.current?.getBoundingClientRect();
      if (!frame || !scroller.current) return;
      const middle = (frame.left + frame.right) / 2;
      let nearest = 0;
      let distance = Infinity;
      scroller.current.querySelectorAll<HTMLElement>("[data-rail-item]").forEach((item, index) => {
        const box = item.getBoundingClientRect();
        const gap = Math.abs((box.left + box.right) / 2 - middle);
        if (gap < distance) { nearest = index; distance = gap; }
      });
      if (nearest !== active || distance > 1) choose(nearest, true);
    }, 140);
  }
  const selected = products[active];

  return <section className="clothing-rail" aria-label={title}>
    <h2 className="rail-sr-only">{title}</h2>
    <div className="rail-stage"
      onPointerLeave={e => { if (e.pointerType === "mouse") release(); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) release(); }}>
      <div className="rail-metal" aria-hidden="true" />
      {products.length ? <>
        <div className="rail-scroll" ref={scroller} onScroll={followScroll} onPointerDown={stopMotion} onWheel={stopMotion} aria-busy={moving}>
          <div className="rail-track">
            {products.map((product, index) => <div key={product.slug} data-rail-slug={product.slug} data-rail-item
              className={`rail-item${active === index ? " is-active" : ""}${settling === index ? " is-settling" : ""}`}>
              <a href={product.href} className="rail-piece"
                aria-label={`View ${product.name}, Rs. ${product.price.toLocaleString("en-US")}`}
                onPointerEnter={e => { if (e.pointerType === "mouse") choose(index); }}
                onFocus={e => { if (e.currentTarget.matches(":focus-visible")) choose(index, true); }}
                onClick={e => {
                  if (window.matchMedia("(hover: none)").matches && active !== index) {
                    e.preventDefault(); choose(index, true);
                  }
                }}
                onKeyDown={e => {
                  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                  e.preventDefault();
                  const next = (index + (e.key === "ArrowRight" ? 1 : -1) + products.length) % products.length;
                  choose(next, true);
                  scroller.current?.querySelectorAll<HTMLAnchorElement>(".rail-piece")[next]?.focus({preventScroll:true});
                }}>
                <span className="rail-swing"><span className="rail-turn">
                  <Image src={product.sideImg} fill sizes="(max-width: 700px) 240px, 270px" alt="" className="rail-side" priority={index === 0} />
                  <Image src={product.frontImg} fill sizes="(max-width: 700px) 300px, 320px" alt="" className="rail-front" />
                </span></span>
              </a>
            </div>)}
          </div>
        </div>
        <div className="rail-controls" aria-label="Browse the rail">
          <button type="button" disabled={moving} onClick={() => step(-1)} aria-label="Previous product">←</button>
          <span>{Math.max(active, 0) + 1} / {products.length}</span>
          <button type="button" disabled={moving} onClick={() => step(1)} aria-label="Next product">→</button>
        </div>
        <div className="rail-details" aria-live="polite">
          {selected ? <div className="rail-product-info" key={selected.slug}>
            <strong>{selected.name}</strong><small className="rail-unisex-tag">Unisex</small>
            <span>FROM RS. {selected.price.toLocaleString("en-US")}</span>
            <a href={selected.href}>SEE AVAILABILITY</a>
          </div> : <p>{touch ? "TAP A PIECE TO TURN IT ROUND" : "HOVER A PIECE TO TURN IT ROUND"}</p>}
        </div>
      </> : <p className="rail-empty">The collection is coming soon.</p>}
    </div>
  </section>;
}
