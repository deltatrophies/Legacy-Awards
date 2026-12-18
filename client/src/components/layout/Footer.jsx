"use client";
import { BUSINESS_ADDRESS, BUSINESS_MAP_URL, BUSINESS_EMAIL, BUSINESS_PHONE } from "../../config/business.js";

import Link from "next/link";
import BrandMark, { StarMark } from "./BrandMark.jsx";
import { policyLinks } from "../../data/navigation.js";

const explore = [
  ["Home", "/"], ["Awards", "/products"], ["Our Story", "/about"], ["Custom Studio", "/custom"], ["Journal", "/blogs"], ["Talk to Us", "/contact"],
];

export default function Footer() {
  return <footer className="aa-footer">
    <div className="container-aa aa-footer-grid">
      <div className="aa-footer-brand"><BrandMark /><p>Premium trophies, medals, plaques and mementos thoughtfully crafted to honour achievement across India.</p><span><StarMark className="h-3 w-3" /> Premium Trophy Makers · Since 2001</span></div>
      <nav><h3 className="eyebrow">Explore</h3><ul>{explore.map(([label, path]) => <li key={path}><Link href={path}>{label}</Link></li>)}</ul></nav>
      <nav><h3 className="eyebrow">Order Confidence</h3><ul>{policyLinks.map((item) => <li key={item.path}><Link href={item.path}>{item.label}</Link></li>)}<li><Link href="/account/enquiries">Track Enquiry</Link></li></ul></nav>
      <div><h3 className="eyebrow">Contact</h3><ul><li><a href={"mailto:" + BUSINESS_EMAIL}>{BUSINESS_EMAIL}</a></li><li><a href={"tel:" + BUSINESS_PHONE.replace(/\s/g, "")}>{BUSINESS_PHONE}</a></li><li><a href={BUSINESS_MAP_URL} target="_blank" rel="noreferrer">{BUSINESS_ADDRESS}</a></li></ul><Link className="link-arrow" href="/contact#enquiry-form">Make an enquiry</Link></div>
    </div>
    <div className="aa-footer-bottom"><div className="container-aa"><p>© {new Date().getFullYear()} Award Arts. All rights reserved.</p><p><StarMark className="h-3 w-3" /> Crafted to honour what matters</p></div></div>
  </footer>;
}
