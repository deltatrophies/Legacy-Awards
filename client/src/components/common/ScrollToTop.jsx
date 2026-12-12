"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { takePreservedScroll } from "../../utils/scrollIntent.js";

export default function ScrollToTop() {
  const pathname = usePathname();
  const lastIntent = useRef({ pathname: null, top: null });

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useLayoutEffect(() => {
    let frame = 0;
    let cancelled = false;
    const setScrollPosition = (top) => {
      window.__lenis?.scrollTo(top, { immediate: true, force: true });
      window.scrollTo({ top, left: 0, behavior: "auto" });
      document.documentElement.scrollTop = top;
      document.body.scrollTop = top;
    };

    const preservedTop = lastIntent.current.pathname === pathname ? lastIntent.current.top : takePreservedScroll(pathname);
    lastIntent.current = { pathname, top: preservedTop };
    const hash = window.location.hash;
    if (preservedTop !== null) {
      setScrollPosition(preservedTop);
      frame = window.requestAnimationFrame(() => setScrollPosition(preservedTop));
    } else if (hash) {
      let attempts = 0;
      const scrollToAnchor = () => {
        if (cancelled) return;
        const target = document.getElementById(decodeURIComponent(hash.slice(1)));
        if (!target && attempts < 60) {
          attempts += 1;
          frame = window.requestAnimationFrame(scrollToAnchor);
          return;
        }
        if (!target) return;
        const navOffset = document.querySelector(".site-nav")?.getBoundingClientRect().height || 0;
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - navOffset - 20);
        setScrollPosition(top);
      };
      frame = window.requestAnimationFrame(scrollToAnchor);
    } else {
      // Reset before paint, then once more after the lazy route has committed.
      // The second pass prevents late layout work from restoring the old offset.
      setScrollPosition(0);
      frame = window.requestAnimationFrame(() => setScrollPosition(0));
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [pathname]);
  return null;
}
