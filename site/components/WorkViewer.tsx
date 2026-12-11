"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { setMode, useMode } from "@/lib/mode";
import { buildLayout, type Work } from "@/lib/works";
import { LightPanel, PaintingPanel } from "./Scene";

const FOV = 35;
/** How far the canvas reaches past the work on each side, as a share of the work's own size. */
const SPILL_X = 0.75;
const SPILL_Y = 0.3;

type Pointer = { current: { x: number; y: number } };

/**
 * One work on its own, drawn the same way as on the wall: the canvas wraps around its edges and
 * the light works light up and glow. The canvas reaches well past the work so the glow is never
 * clipped, and its edges fade into the page.
 */
export default function WorkViewer({ work }: { work: Work }) {
  const mode = useMode();
  const dark = mode === "dark";
  const pointer = useRef({ x: 0, y: 0 });

  // Show each work in the light it lives in on the wall: light works in the dark, paintings lit.
  // Not persisted, the same as the wall's own lighting changes.
  useEffect(() => {
    setMode(work.kind === "light" ? "dark" : "light", false);
  }, [work.kind]);

  // Track the pointer across the whole page, so the work shifts gently as the visitor moves.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const aspect = work.w / work.h;
  const fade = (spill: number) => `${((spill * 0.8) / (1 + 2 * spill)) * 100}%`;
  const mask = `linear-gradient(to right, transparent, #000 ${fade(SPILL_X)}, #000 calc(100% - ${fade(SPILL_X)}), transparent), linear-gradient(to bottom, transparent, #000 ${fade(SPILL_Y)}, #000 calc(100% - ${fade(SPILL_Y)}), transparent)`;
  const canvasStyle: CSSProperties = {
    left: `${-SPILL_X * 100}%`,
    right: `${-SPILL_X * 100}%`,
    top: `${-SPILL_Y * 100}%`,
    bottom: `${-SPILL_Y * 100}%`,
    maskImage: mask,
    WebkitMaskImage: mask,
    maskComposite: "intersect",
    WebkitMaskComposite: "source-in",
  };

  return (
    <div
      className="relative mx-auto"
      style={{ aspectRatio: `${work.w} / ${work.h}`, width: `min(100%, calc(72dvh * ${aspect}))` }}
    >
      {/* Shown until the 3D view is ready, and to anything that does not run WebGL. */}
      <img
        src={`/works/${work.slug}-art.jpg`}
        alt={work.title}
        width={work.w}
        height={work.h}
        className="absolute inset-0 h-full w-full object-contain"
        style={{ opacity: 0 }}
      />
      <div className="pointer-events-none absolute" style={canvasStyle} aria-hidden="true">
        <Canvas
          flat
          dpr={[1, 2]}
          camera={{ fov: FOV, position: [0, 0, 6] }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        >
          <Suspense fallback={null}>
            <Solo work={work} dark={dark} pointer={pointer} />
          </Suspense>
        </Canvas>
      </div>
    </div>
  );
}

function Solo({ work, dark, pointer }: { work: Work; dark: boolean; pointer: Pointer }) {
  // Use the wall's own sizing, so the work and its glow keep the same proportions as there.
  const piece = useMemo(() => {
    const placed = buildLayout().placed.find((p) => p.slug === work.slug)!;
    return { ...placed, index: 0, x: 0 };
  }, [work.slug]);
  const seqStart = useRef(performance.now());

  useLayoutEffect(() => {
    if (dark) seqStart.current = performance.now();
  }, [dark]);

  // Frame the work so it fills its box, which is the middle of the (larger) canvas.
  const distance = (piece.height * (1 + 2 * SPILL_Y)) / (2 * Math.tan(((FOV / 2) * Math.PI) / 180));
  const look = useRef({ x: 0, y: 0 });

  useFrame((state, dt) => {
    const k = 1 - Math.pow(0.02, dt);
    look.current.x += (pointer.current.x - look.current.x) * k;
    look.current.y += (pointer.current.y - look.current.y) * k;
    state.camera.position.set(look.current.x * distance * 0.04, look.current.y * distance * 0.025, distance);
    state.camera.lookAt(0, 0, 0);
  });

  return piece.kind === "light" ? (
    <LightPanel piece={piece} x={0} dark={dark} seqStart={seqStart} glowAt={1.2} />
  ) : (
    <PaintingPanel piece={piece} x={0} dark={dark} />
  );
}
