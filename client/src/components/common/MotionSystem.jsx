"use client";

import { useEffect } from "react";
import Lenis from "lenis";

export default function MotionSystem() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const lenis = new Lenis({ duration: 1.1, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    window.__lenis = lenis;
    let frame;
    const loop = (time) => { lenis.raf(time); frame = window.requestAnimationFrame(loop); };
    frame = window.requestAnimationFrame(loop);
    return () => { window.cancelAnimationFrame(frame); lenis.destroy(); window.__lenis = null; };
  }, []);
  return null;
}
