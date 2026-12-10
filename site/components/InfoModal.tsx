"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import { site } from "@/lib/site";

export default function InfoModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="info"
          data-modal-open
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-[#1a0d13]/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="info-title"
            data-scrollable
            className="relative max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--wall)] p-8 shadow-2xl sm:p-10"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="kicker">about</p>
            <h2
              id="info-title"
              className="mt-4 max-w-[15ch] font-serif text-[clamp(36px,6vw,56px)] leading-[0.95] tracking-tight"
            >
              Paintings in color <em className="text-[var(--accent)]">and light.</em>
            </h2>
            <div className="mt-6 grid gap-4 text-[15px] leading-relaxed text-[var(--ink)]/80">
              {site.about.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {site.email ? (
                <a href={`mailto:${site.email}`} className="pill">
                  {site.email}
                </a>
              ) : null}
              {site.instagram ? (
                <a href={site.instagram} target="_blank" rel="noreferrer" className="pill">
                  instagram
                </a>
              ) : null}
              <button type="button" onClick={onClose} className="pill">
                close
              </button>
            </div>
            <p className="mt-6 font-serif text-[14px] italic text-[var(--muted)]">
              Use the switch, or press L, to turn the room&apos;s lights on and off.
            </p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
