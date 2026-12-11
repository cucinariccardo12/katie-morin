"use client";

import { Canvas } from "@react-three/fiber";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { setMode, useMode } from "@/lib/mode";
import {
  buildLayout,
  dimensionsLabel,
  loopDelta,
  loopPhase,
  MOBILE_GAP,
  priceLabel,
  wrapX,
  type Layout,
  type Pos,
} from "@/lib/works";
import Scene from "./Scene";

function nearestIndex(layout: Layout, x: number) {
  const xw = wrapX(x, layout);
  return layout.placed.reduce((best, piece, i) => {
    const d = Math.abs(loopDelta(xw, piece.x, layout));
    const bestD = Math.abs(loopDelta(xw, layout.placed[best].x, layout));
    return d < bestD ? i : best;
  }, 0);
}

export default function GalleryClient() {
  const router = useRouter();
  const mode = useMode();
  const dark = mode === "dark";
  const narrow = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches,
    [],
  );
  const layout = useMemo(
    () => buildLayout(narrow ? MOBILE_GAP : undefined, narrow ? MOBILE_GAP : undefined),
    [narrow],
  );
  // The wall opens on the glowing trio, in the dark. On desktop the trio sits slightly left of
  // centre, leaving a little more room beside the intro text.
  const startX = layout.glowX + (narrow ? 0 : 0.3);
  const firstMode = useRef(true);

  const pos = useRef<Pos>({ x: startX, target: startX, auto: false, gliding: false, suppressUntil: 0 });
  const [active, setActive] = useState(() => nearestIndex(layout, startX));
  const [interacted, setInteracted] = useState(false);
  const progressRef = useRef<HTMLSpanElement>(null);
  const darkRef = useRef(dark);
  darkRef.current = dark;

  // Warm the work pages while the visitor walks the wall, so opening one is instant.
  useEffect(() => {
    for (const piece of layout.placed) router.prefetch(`/works/${piece.slug}`);
  }, [layout, router]);

  // Make sure the opening glow stage is dark, even if the last visit ended with the lights on.
  // Do not persist it: the first walk through the wall sets the visitor's actual preference.
  useEffect(() => {
    setMode("dark", false);
  }, []);

  // A manual light change walks to the start of that half of the wall. If the wall itself flipped
  // the lights while walking through a doorway, leave the camera where it is.
  useEffect(() => {
    const p = pos.current;
    if (p.auto) {
      p.auto = false;
      return;
    }
    const goal = mode === "dark" ? layout.glowX : layout.firstPaintingX;
    p.target += loopDelta(wrapX(p.target, layout), goal, layout);
    p.gliding = true;
    if (firstMode.current) firstMode.current = false;
    else setInteracted(true);
  }, [mode, layout]);

  // Scroll, drag and keyboard input move the camera target. The target itself is unbounded:
  // the wall repeats, so walking off one end simply arrives back at the other.
  useEffect(() => {
    const p = pos.current;

    const onWheel = (e: WheelEvent) => {
      if (document.querySelector("[data-modal-open]")) return;
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      p.target += d * 0.003;
      setInteracted(true);
    };

    let drag: { startX: number; startTarget: number; moved: number } | null = null;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button, a, [data-modal-open]")) return;
      drag = { startX: e.clientX, startTarget: p.target, moved: 0 };
    };

    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      drag.moved = Math.max(drag.moved, Math.abs(dx));
      if (drag.moved > 4) {
        // Set this immediately: R3F's click event fires before the window pointerup listener.
        p.suppressUntil = performance.now() + 250;
        // Touch drags need to cover more wall: there is no scrollbar and each swipe is short.
        const sensitivity = e.pointerType === "touch" ? 0.022 : 0.006;
        p.target = drag.startTarget - dx * sensitivity;
        setInteracted(true);
      }
    };

    const onUp = () => {
      if (drag && drag.moved > 4) p.suppressUntil = performance.now() + 250;
      drag = null;
    };

    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("[data-modal-open]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;

      const n = layout.placed.length;
      const xw = wrapX(p.target, layout);
      const i = nearestIndex(layout, xw);
      let next: number;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
      else return;

      e.preventDefault();
      p.target += loopDelta(xw, layout.placed[next].x, layout);
      setInteracted(true);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKey);
    };
  }, [layout]);

  // Keep the overlay and the lights in sync with the camera, and flip the lights when the walk
  // crosses between the glow works and the paintings.
  useEffect(() => {
    const p = pos.current;
    const intro = document.querySelector<HTMLElement>(".gallery-intro");
    const dawnPhase = layout.dawn - layout.minX;
    const duskPhase = layout.dusk - layout.minX;
    const openingPhase = layout.glowX - layout.minX;
    let raf = 0;
    let lastIndex = -1;
    let introHidden = false;

    const tick = () => {
      const phase = loopPhase(p.x, layout);
      const t = Math.min(1, phase / layout.period);
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${Math.max(0.01, t).toFixed(4)})`;
      }

      // The intro is a first-page note. Once the visitor starts walking, fade it away so it
      // never sits on top of a work, then bring it back when the loop returns to the opening.
      const fromOpening = Math.abs(phase - openingPhase);
      const openingDistance = Math.min(fromOpening, layout.period - fromOpening);
      const hidden = interacted && openingDistance > 1.5;
      if (intro && hidden !== introHidden) {
        introHidden = hidden;
        intro.classList.toggle("is-dismissed", hidden);
      }

      const index = nearestIndex(layout, p.x);
      if (index !== lastIndex) {
        lastIndex = index;
        setActive(index);
      }

      // The glow works live between dusk and dawn; the paintings fill the rest of the loop.
      const inGlow = phase < dawnPhase || phase >= duskPhase;
      if (p.gliding && Math.abs(p.x - p.target) < 0.05) p.gliding = false;
      if (!p.auto && !p.gliding) {
        if (!darkRef.current && inGlow) {
          p.auto = true;
          setMode("dark");
        } else if (darkRef.current && !inGlow) {
          p.auto = true;
          setMode("light");
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [interacted, layout]);

  const selectWork = (slug: string) => {
    if (performance.now() < pos.current.suppressUntil) return;
    router.push(`/works/${slug}`);
  };

  const current = layout.placed[active] ?? layout.placed[0];

  return (
    <div className="gallery absolute inset-0">
      <Canvas
        flat
        dpr={[1, 2]}
        camera={{ position: [startX, 0, 5.4], fov: 35 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <Suspense fallback={null}>
          <Scene layout={layout} pos={pos} dark={dark} onSelect={selectWork} />
        </Suspense>
      </Canvas>

      {/* A plain-text version of the wall for screen readers. */}
      <ul className="sr-only">
        {layout.placed.map((piece) => (
          <li key={piece.slug}>
            <Link href={`/works/${piece.slug}`}>
              {piece.title} — {piece.kind === "light" ? "light work" : "painting"},{" "}
              {priceLabel(piece)}
            </Link>
          </li>
        ))}
      </ul>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-[var(--page-x)] pb-9">
        <div className="flex items-end justify-between gap-8">
          <div className="min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.slug}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="kicker">{current.kind === "light" ? "light work" : "painting"}</p>
                <h2 className="mt-1 truncate font-serif text-[clamp(28px,3.4vw,44px)] leading-none">
                  {current.title}
                </h2>
                <p className="mt-2 text-[12px] tracking-wide text-[var(--muted)]">
                  {priceLabel(current)} · {dimensionsLabel(current)} (h × w)
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={current.slug}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="hidden max-w-[280px] text-right font-serif text-[16px] italic leading-snug text-[var(--muted)] sm:block"
            >
              {current.description}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 text-[10px] uppercase tracking-[0.22em] text-[var(--muted)]">
          <motion.span animate={{ opacity: interacted ? 0.45 : 1 }} transition={{ duration: 0.6 }}>
            scroll · drag · arrows
          </motion.span>
          <span className="hidden sm:block">
            {dark ? "lights off" : "lights on"} · L
          </span>
        </div>
      </div>

      <span className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] bg-[color-mix(in_oklab,var(--ink),transparent_92%)]">
        <span
          ref={progressRef}
          className="block h-full origin-left bg-[var(--accent)]"
          style={{ transform: "scaleX(0)" }}
        />
      </span>
    </div>
  );
}
