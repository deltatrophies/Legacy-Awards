"use client";

import Link from "next/link";

export function StarMark({ className = "h-4 w-4" }) {
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path d="M12 0c.9 6.9 4.9 10.9 12 12-7.1 1.1-11.1 5.1-12 12-.9-6.9-4.9-10.9-12-12C7.1 10.9 11.1 6.9 12 0Z" fill="currentColor" /></svg>;
}

export function BrandLockup({ tagline = true }) {
  const image = tagline ? "/brand/award-arts-logo" : "/brand/award-arts-navbar";
  return (
    <span className="aa-brand">
      <img className="aa-brand__logo" src={`${image}-640.png`} srcSet={`${image}-320.png 320w, ${image}-640.png 640w`} sizes="(max-width: 640px) 145px, 200px" alt={tagline ? "Award Arts — Trophies, Awards, Mementos" : "Award Arts"} width="2699" height={tagline ? "1228" : "1076"} />
    </span>
  );
}

export default function BrandMark() {
  return (
    <Link href="/" aria-label="Award Arts home" className="aa-brand-link">
      <BrandLockup />
    </Link>
  );
}
