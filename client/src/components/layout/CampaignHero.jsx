"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
import { HERO_INTERVAL, heroSlides } from "../../data/heroSlides.js";
import { cdnAsset } from "../../../../shared/media/assets.js";

export default function CampaignHero() {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState(null);
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [mountedImages, setMountedImages] = useState(() => new Set([0]));
  const hero = useRef(null);
  const request = useRef(0);
  const activeIndex = useRef(0);
  const cache = useRef(new Map());
  const slide = heroSlides[active];
  const playing = !paused && !focused && visible && !reducedMotion;

  const prepare = useCallback((index) => {
    if (cache.current.has(index)) return cache.current.get(index);
    const item = heroSlides[index];
    const image = new window.Image();
    const promise = new Promise((resolve) => {
      image.onload = () => { image.decode().catch(() => {}).then(() => resolve(true)); };
      image.onerror = () => { cache.current.delete(index); resolve(false); };
      image.src = cdnAsset(window.matchMedia("(max-width: 640px)").matches ? item.mobile : `${item.image}-1536.webp`);
    });
    cache.current.set(index, promise);
    return promise;
  }, []);

  const show = useCallback(async (index) => {
    const next = (index + heroSlides.length) % heroSlides.length;
    const token = ++request.current;
    if (!await prepare(next) || token !== request.current) return;
    if (next === activeIndex.current) return;
    setMountedImages((current) => new Set([...current, next]));
    setPrevious(activeIndex.current);
    activeIndex.current = next;
    setActive(next);
  }, [prepare]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(media.matches);
    updateMotion();
    media.addEventListener("change", updateMotion);
    let inView = true;
    const updateVisibility = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; updateVisibility(); }, { threshold: .15 });
    observer.observe(hero.current);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => { request.current += 1; observer.disconnect(); media.removeEventListener("change", updateMotion); document.removeEventListener("visibilitychange", updateVisibility); };
  }, []);

  useEffect(() => {
    const next = (active + 1) % heroSlides.length;
    let cancelled = false;
    let timer;
    // Let the visible hero finish downloading before the next scene competes
    // for bandwidth. Still decode ahead of the five-second dissolve.
    const queue = () => {
      timer = window.setTimeout(() => {
        if (!cancelled) prepare(next).then((ready) => { if (ready && !cancelled) setMountedImages((current) => new Set([...current, next])); });
      }, 120);
    };
    const current = hero.current?.querySelector(".campaign-scene.is-active img");
    if (!current || current.complete) queue();
    else { current.addEventListener("load", queue, { once: true }); current.addEventListener("error", queue, { once: true }); }
    return () => { cancelled = true; window.clearTimeout(timer); current?.removeEventListener("load", queue); current?.removeEventListener("error", queue); };
  }, [active, prepare]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => show(active + 1), HERO_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [active, playing, show]);

  return <section ref={hero} className="aa-campaign aa-campaign-carousel" data-theme={slide.theme} data-slide={active + 1} data-transitioned={previous !== null} data-playing={playing} aria-roledescription="carousel" aria-label="Award Arts signature collections" style={{ "--campaign-bg": slide.background }} onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="campaign-scenes" aria-hidden="true">
      {heroSlides.map((item, index) => <div key={item.id} className={`campaign-scene${active === index ? " is-active" : previous === index ? " is-previous" : ""}`} style={{ "--scene-bg": item.background }}>
        {mountedImages.has(index) && <div className={`aa-campaign-art${index === 0 ? " campaign-original-art" : ""}`}><picture><source media="(max-width: 640px)" srcSet={cdnAsset(item.mobile)} /><img src={cdnAsset(`${item.image}-1536.webp`)} width="1536" height="1024" fetchPriority={index === 0 ? "high" : "auto"} loading="eager" decoding="async" alt="" /></picture></div>}
      </div>)}
    </div>
    <div className="container-aa aa-campaign-inner">
      <div className="aa-campaign-copy">
        <p className="aa-campaign-label">Award Arts <span aria-hidden="true">/</span> Est. 2001</p>
        <div className="campaign-editorial-copy" key={slide.id}>
          <h1 id="campaign-title">{slide.title}<br /><em>{slide.emphasis}</em></h1>
          <p className="aa-campaign-lead">{slide.description}</p>
        </div>
        <div className="aa-campaign-actions"><Link href="/products">Explore the collection <ArrowRight size={16} aria-hidden="true" /></Link><Link href="/contact#enquiry-form">Enquire with us <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
      </div>
    </div>
    <div className="campaign-footer container-aa">
      <div className="campaign-caption"><span>{String(active + 1).padStart(2, "0")} <i>/ 10</i></span><span key={slide.id}>{slide.label}</span></div>
      <div className="campaign-controls" aria-label="Hero slideshow controls">
        <button type="button" aria-label="Previous hero image" onClick={() => show(active - 1)}><ArrowLeft size={17} aria-hidden="true" /></button>
        <button type="button" aria-label={paused || reducedMotion ? "Play hero slideshow" : "Pause hero slideshow"} aria-pressed={paused || reducedMotion} onClick={() => { const resume = paused || reducedMotion; setPaused(!resume); if (resume) { setReducedMotion(false); setFocused(false); } }}>{paused || reducedMotion ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}</button>
        <button type="button" aria-label="Next hero image" onClick={() => show(active + 1)}><ArrowRight size={17} aria-hidden="true" /></button>
      </div>
    </div>
    <p className="campaign-screenreader" aria-live={playing ? "off" : "polite"} aria-atomic="true">Slide {active + 1} of 10. {slide.alt}</p>
  </section>;
}
