"use client";

import { Canvas } from "@react-three/fiber";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { getMode, setMode, useMode, type Mode } from "@/lib/mode";
import {
  buildLayout,
  dimensionsLabel,
  MOBILE_GAP,
  priceLabel,
  type Layout,
  type Pos,
} from "@/lib/works";
import Scene from "./Scene";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function nearestIndex(layout: Layout, x: number) {
  return layout.placed.reduce(
    (best, piece, i) => (Math.abs(piece.x - x) < Math.abs(layout.placed[best].x - x) ? i : best),
    0,
  );
}

export default function GalleryClient() {
  const router = useRouter();
  const mode = useMode();
  const dark = mode === "dark";
  const layout = useMemo(() => {
    const narrow =
      typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
    return buildLayout(narrow ? MOBILE_GAP : undefined);
  }, []);
  const startMode = useRef<Mode>(getMode());
  const startX = startMode.current === "dark" ? layout.firstLightX : layout.minX;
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

  // A manual light change walks to the start of that half of the wall. If the wall itself flipped
  // the lights while walking through the doorway, leave the camera where it is.
  useEffect(() => {
    const p = pos.current;
    if (p.auto) {
      p.auto = false;
      return;
    }
    p.target = mode === "dark" ? layout.firstLightX : layout.minX;
    p.gliding = true;
    if (firstMode.current) firstMode.current = false;
    else setInteracted(true);
  }, [mode, layout]);

  // Scroll, drag and keyboard input move the camera target.
  useEffect(() => {
    const p = pos.current;

    const onWheel = (e: WheelEvent) => {
      if (document.querySelector("[data-modal-open]")) return;
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      p.target = clamp(p.target + d * 0.003, layout.minX, layout.maxX);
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
        p.target = clamp(drag.startTarget - dx * sensitivity, layout.minX, layout.maxX);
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

      const i = nearestIndex(layout, p.target);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        p.target = layout.placed[Math.min(layout.placed.length - 1, i + 1)].x;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        p.target = layout.placed[Math.max(0, i - 1)].x;
      } else {
        return;
      }
      e.preventDefault();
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

  // Keep the overlay and the lights in sync with the camera, and flip the lights at the doorway.
  useEffect(() => {
    const p = pos.current;
    const intro = document.querySelector<HTMLElement>(".gallery-intro");
    let raf = 0;
    let lastIndex = -1;
    let introHidden = false;

    const tick = () => {
      const t = layout.maxX > layout.minX ? (p.x - layout.minX) / (layout.maxX - layout.minX) : 1;
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${Math.max(0.01, Math.min(1, t)).toFixed(4)})`;
      }

      // The intro is a first-page note. Once the visitor starts walking, fade it away so it
      // never sits on top of a painting, then bring it back at the first work.
      const hidden = interacted && (introHidden ? p.x > layout.minX + 0.2 : p.x > layout.minX + 0.35);
      if (intro && hidden !== introHidden) {
        introHidden = hidden;
        intro.classList.toggle("is-dismissed", hidden);
      }

      const index = nearestIndex(layout, p.x);
      if (index !== lastIndex) {
        lastIndex = index;
        setActive(index);
      }

      // Walking past the last painting turns the room's lights off; walking back turns them on.
      // A switch-driven walk is exempt, so turning the lights on in the dark half doesn't flip back.
      if (p.gliding && Math.abs(p.x - p.target) < 0.05) p.gliding = false;
      if (!p.auto && !p.gliding) {
        if (!darkRef.current && p.x > layout.door + 0.35) {
          p.auto = true;
          setMode("dark");
        } else if (darkRef.current && p.x < layout.door - 0.35) {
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
