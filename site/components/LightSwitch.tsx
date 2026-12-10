"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import { toggleMode, useMode } from "@/lib/mode";

export default function LightSwitch() {
  const mode = useMode();
  const reduce = useReducedMotion();
  const on = mode === "light";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "l" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      if (document.querySelector("[data-modal-open]")) return;
      toggleMode();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <button
      type="button"
      onClick={toggleMode}
      aria-pressed={!on}
      aria-label={on ? "Turn the lights off to see the light works" : "Turn the lights on to see the paintings"}
      title={on ? "Lights off (L)" : "Lights on (L)"}
      className="group inline-flex items-center gap-3"
    >
      <span className="hidden text-[10px] uppercase tracking-[0.22em] text-[var(--muted)] sm:block">
        lights {on ? "on" : "off"}
      </span>
      <span
        className={`relative h-7 w-12 rounded-full border transition-colors duration-500 ${
          on
            ? "border-[#ee8aa8] bg-gradient-to-br from-[#ffc9d7] to-[#f59ab4]"
            : "border-white/20 bg-[#2a1720] shadow-[0_0_18px_-2px_rgba(255,111,156,0.6)]"
        }`}
      >
        <motion.span
          className={`absolute left-1 top-1 h-5 w-5 rounded-full ${
            on ? "bg-white shadow" : "bg-[#ff6f9c] shadow-[0_0_10px_2px_rgba(255,111,156,0.7)]"
          }`}
          animate={{ x: on ? 0 : 20 }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 32 }}
        />
      </span>
    </button>
  );
}
