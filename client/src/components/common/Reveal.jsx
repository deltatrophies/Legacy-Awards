"use client";

import { motion } from "framer-motion";

export const EASE = [0.22, 1, 0.36, 1];

export function Reveal({ children, delay = 0, y = 28, className = "", once = true }) {
  return <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once, amount: 0.15, margin: "-40px" }} transition={{ duration: 0.8, delay, ease: EASE }}>{children}</motion.div>;
}

export function MaskedLines({ lines, className = "", lineClass = "", delay = 0, stagger = 0.14 }) {
  return <span className={`block ${className}`}>{lines.map((line, index) => <span key={index} className="block overflow-hidden pb-[0.1em] -mb-[0.1em]"><motion.span className={`block will-change-transform ${lineClass}`} initial={{ y: "115%" }} animate={{ y: "0%" }} transition={{ duration: 1, delay: delay + index * stagger, ease: EASE }}>{line}</motion.span></span>)}</span>;
}
