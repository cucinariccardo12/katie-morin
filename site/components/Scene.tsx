"use client";

import { useTexture } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  lastPieceOpacity,
  loopPhase,
  wrapX,
  type Layout,
  type PlacedWork,
  type Pos,
} from "@/lib/works";

type PosRef = { current: Pos };

type SceneProps = {
  layout: Layout;
  pos: PosRef;
  dark: boolean;
  onSelect: (slug: string) => void;
};

const setGalleryCursor = (cursor: string) => {
  const gallery = document.querySelector<HTMLElement>(".gallery");
  if (gallery) gallery.style.cursor = cursor;
};

const WALL_LIGHT = new THREE.Color("#f6e9e6");
const WALL_DARK = new THREE.Color("#0b0709");

const PAINTING_LIGHT = new THREE.Color(1, 1, 1);
const PAINTING_DARK = new THREE.Color(0.08, 0.07, 0.08);

const FRAME_LIGHT = new THREE.Color("#38232a");
const FRAME_DARK = new THREE.Color("#0b0809");

const LIGHT_ON = new THREE.Color(1.25, 1.18, 1.2);
const LIGHT_OFF = new THREE.Color(0.6, 0.58, 0.6);
/** An unlit glow panel at the start of the ignition sequence. */
const LIGHT_DARK = new THREE.Color(0.07, 0.055, 0.065);

const TMP = new THREE.Color();

/** The glow works live at the start of the loop. */
const COPIES = [-1, 0, 1];

/**
 * The glow works come on in order: each one flickers twice in quick succession and then stays
 * on. There is no halo yet — the panels just settle to full brightness.
 */
function ignite(elapsed: number, index: number) {
  const flash = (delay: number, duration: number, peak: number) => {
    const p = (elapsed - delay) / duration;
    return p > 0 && p < 1 ? Math.sin(p * Math.PI) * peak : 0;
  };

  // Two quick flashes per glow, moving right.
  const flashStart = 0.35 + index * 0.55;
  const first = flash(flashStart, 0.16, 1.55);
  const second = flash(flashStart + 0.2, 0.16, 1.35);

  // After the second flash the work stays on at full brightness.
  const onStart = flashStart + 0.34;
  const on = elapsed <= onStart ? 0 : Math.min(1, (elapsed - onStart) / 0.4);

  return Math.max(first, second, on);
}

/**
 * Once all three panels are lit, their halos bloom on one after another. This is the soft light
 * around the work, not the panel itself.
 */
function igniteGlow(elapsed: number, index: number) {
  const start = 2.3 + index * 0.4;
  if (elapsed <= start) return 0;
  const p = Math.min(1, (elapsed - start) / 0.45);
  return p * p * (3 - 2 * p);
}

/**
 * A soft glow that sits under each work like a reverse drop shadow: light instead of darkness.
 * The texture is brightest at the top centre so it reads as light spilling down from the frame.
 */
let BOTTOM_GLOW: THREE.Texture | null = null;
function bottomGlowTexture() {
  if (!BOTTOM_GLOW && typeof document !== "undefined") {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, size, size);
      const gradient = ctx.createRadialGradient(size / 2, 0, 4, size / 2, 0, size);
      gradient.addColorStop(0, "rgba(255,255,255,0.9)");
      gradient.addColorStop(0.4, "rgba(255,255,255,0.4)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
      BOTTOM_GLOW = new THREE.CanvasTexture(canvas);
    }
  }
  return BOTTOM_GLOW;
}

export default function Scene({ layout, pos, dark, onSelect }: SceneProps) {
  const seqStart = useRef(performance.now());
  const wasGlow = useRef(false);
  const darkRef = useRef(dark);
  darkRef.current = dark;
  // How much of the last painting (Pools) is visible as the wall folds back into the glow room.
  // It starts hidden because the wall opens on the glows.
  const seamFade = useRef(0);

  useEffect(() => () => setGalleryCursor(""), []);

  // Replay the glow ignition whenever the room goes dark.
  useLayoutEffect(() => {
    if (dark) seqStart.current = performance.now();
  }, [dark]);

  // Replay the glow sequence whenever the walk re-enters the glow span (for example after a loop).
  // Keep the seam fade in sync with the camera so Pools leaves the frame at the wrap.
  useFrame(() => {
    const phase = loopPhase(pos.current.x, layout);
    const inGlow =
      phase < layout.dawn - layout.minX || phase >= layout.dusk - layout.minX;
    if (inGlow && !wasGlow.current && darkRef.current) {
      seqStart.current = performance.now();
    }
    wasGlow.current = inGlow;
    seamFade.current = lastPieceOpacity(phase, layout);
  });

  return (
    <>
      <Lights dark={dark} />
      <BottomLight x={layout.glowX} dark={dark} seqStart={seqStart} />
      <Wall dark={dark} />
      {COPIES.map((copy) =>
        layout.placed.map((piece) => {
          const x = piece.x + copy * layout.period;
          return piece.kind === "light" ? (
            <LightPanel
              key={`${piece.slug}-${copy}`}
              piece={piece}
              x={x}
              dark={dark}
              seqStart={seqStart}
              onSelect={onSelect}
            />
          ) : (
            <PaintingPanel
              key={`${piece.slug}-${copy}`}
              piece={piece}
              x={x}
              dark={dark}
              seamFade={piece.index === layout.placed.length - 1 ? seamFade : undefined}
              onSelect={onSelect}
            />
          );
        }),
      )}
      <CameraRig pos={pos} layout={layout} />
    </>
  );
}

function Lights({ dark }: { dark: boolean }) {
  const ambient = useRef<THREE.AmbientLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  // Freeze the starting look so the first frame matches the room (and later fades stay smooth).
  const initialDark = useRef(dark);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.001, dt);
    if (ambient.current) ambient.current.intensity += ((dark ? 0.14 : 1.05) - ambient.current.intensity) * k;
    if (key.current) key.current.intensity += ((dark ? 0.05 : 1.35) - key.current.intensity) * k;
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={initialDark.current ? 0.14 : 1.05} />
      <directionalLight
        ref={key}
        position={[3, 5, 4]}
        intensity={initialDark.current ? 0.05 : 1.35}
      />
    </>
  );
}

/**
 * A soft uplight beneath the glow trio. It catches the frames from below as they flash, so the
 * dark borders and background read with some depth instead of looking flat.
 */
function BottomLight({
  x,
  dark,
  seqStart,
}: {
  x: number;
  dark: boolean;
  seqStart: { current: number };
}) {
  const light = useRef<THREE.PointLight>(null);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.002, dt);
    const elapsed = (performance.now() - seqStart.current) / 1000;
    let settled = 0;
    let flash = 0;
    for (let i = 0; i < 3; i++) {
      const level = ignite(elapsed, i);
      settled = Math.max(settled, Math.min(1, level));
      flash = Math.max(flash, Math.max(0, level - 1));
    }
    // A low base once the works are on, brightening with each flash.
    const target = dark ? settled * 0.6 + flash * 1.5 : 0;
    if (light.current) light.current.intensity += (target - light.current.intensity) * k;
  });

  return (
    <pointLight
      ref={light}
      position={[x, -1.9, 1.4]}
      color="#ffd8c8"
      intensity={0}
      distance={8}
      decay={2}
    />
  );
}

function Wall({ dark }: { dark: boolean }) {
  const material = useRef<THREE.MeshBasicMaterial>(null);
  const initialDark = useRef(dark);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.001, dt);
    material.current?.color.lerp(dark ? WALL_DARK : WALL_LIGHT, k);
  });

  return (
    <mesh position={[0, 0, -1.6]}>
      <planeGeometry args={[80, 40]} />
      <meshBasicMaterial
        ref={material}
        color={initialDark.current ? "#0b0709" : "#f6e9e6"}
      />
    </mesh>
  );
}

type PanelProps = {
  piece: PlacedWork;
  x: number;
  dark: boolean;
  onSelect: (slug: string) => void;
};

type PaintingProps = PanelProps & {
  /** Set on the last work only; fades it out where the loop folds into the glow room. */
  seamFade?: { current: number };
};

function PaintingPanel({ piece, x, dark, seamFade, onSelect }: PaintingProps) {
  const map = useTexture(`/works/${piece.slug}-art.jpg`);
  const group = useRef<THREE.Group>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);
  const frame = useRef<THREE.MeshStandardMaterial>(null);
  const rabbet = useRef<THREE.MeshStandardMaterial>(null);

  useLayoutEffect(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;
  }, [map]);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.001, dt);
    if (material.current) material.current.color.lerp(dark ? PAINTING_DARK : PAINTING_LIGHT, k);
    if (frame.current) frame.current.color.lerp(dark ? FRAME_DARK : FRAME_LIGHT, k);

    // Fade the last painting away as the camera passes into the glow end of the loop, so the
    // opening only shows the glows (and walking left brings Pools back).
    if (seamFade) {
      const seam = seamFade.current;
      if (group.current) group.current.visible = seam > 0.01;
      for (const m of [material.current, frame.current, rabbet.current]) {
        if (!m) continue;
        m.transparent = seam < 0.999;
        m.opacity = seam;
      }
    }
  });

  const revealed = () => !seamFade || seamFade.current > 0.4;

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (revealed()) onSelect(piece.slug);
  };

  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (revealed()) setGalleryCursor("pointer");
  };

  const onPointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setGalleryCursor("");
  };

  return (
    <group
      ref={group}
      position={[x, 0, 0]}
      onClick={onClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      <mesh position={[0, 0, -0.045]}>
        <boxGeometry args={[piece.width + 0.07, piece.height + 0.07, 0.1]} />
        <meshStandardMaterial ref={frame} color="#38232a" roughness={0.82} metalness={0.04} />
      </mesh>
      {/* A dark rabbet line where the canvas meets the frame, so it reads as a real frame. */}
      <mesh position={[0, 0, 0.008]}>
        <boxGeometry args={[piece.width + 0.02, piece.height + 0.02, 0.012]} />
        <meshStandardMaterial ref={rabbet} color="#1c1114" roughness={0.95} metalness={0} />
      </mesh>
      <mesh position={[0, 0, 0.016]}>
        <planeGeometry args={[piece.width, piece.height]} />
        <meshBasicMaterial ref={material} map={map} toneMapped={false} />
      </mesh>
    </group>
  );
}

type LightProps = PanelProps & {
  seqStart: { current: number };
};

function LightPanel({ piece, x, dark, seqStart, onSelect }: LightProps) {
  const map = useTexture(`/works/${piece.slug}-art.jpg`);
  const haloMap = useTexture(`/works/${piece.slug}-halo.webp`);
  const washMap = useTexture(`/works/${piece.slug}-wash.webp`);
  const bottomMap = useMemo(bottomGlowTexture, []);

  const panel = useRef<THREE.MeshBasicMaterial>(null);
  const frame = useRef<THREE.MeshStandardMaterial>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const wash = useRef<THREE.MeshBasicMaterial>(null);
  const bottom = useRef<THREE.MeshBasicMaterial>(null);
  const light = useRef<THREE.PointLight>(null);

  useLayoutEffect(() => {
    for (const texture of [map, haloMap, washMap]) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
    }
  }, [map, haloMap, washMap]);

  // Start from an unlit panel when the room goes dark, so the sequence reads as an ignition.
  useLayoutEffect(() => {
    if (!dark) return;
    panel.current?.color.copy(LIGHT_DARK);
    if (halo.current) halo.current.opacity = 0;
    if (wash.current) wash.current.opacity = 0;
    if (bottom.current) bottom.current.opacity = 0;
    if (light.current) light.current.intensity = 0;
  }, [dark]);

  useFrame((_, dt) => {
    // Smooth enough to read as a real bulb catching, quick enough for the double blink.
    const k = 1 - Math.pow(0.000002, dt);
    const elapsed = (performance.now() - seqStart.current) / 1000;
    const lit = dark ? ignite(elapsed, piece.index) : 0;
    const aura = dark ? igniteGlow(elapsed, piece.index) : 0;

    if (panel.current) {
      if (dark) {
        TMP.copy(LIGHT_DARK).lerp(LIGHT_ON, lit);
        panel.current.color.lerp(TMP, k);
      } else {
        panel.current.color.lerp(LIGHT_OFF, k);
      }
    }
    if (frame.current) frame.current.color.lerp(dark ? FRAME_DARK : FRAME_LIGHT, k);
    if (halo.current) halo.current.opacity += ((dark ? 0.81 : 0) * aura - halo.current.opacity) * k;
    if (wash.current) wash.current.opacity += ((dark ? 0.5 : 0) * aura - wash.current.opacity) * k;
    if (bottom.current) {
      const under = dark ? Math.min(1.1, lit) * 0.22 + aura * 0.24 : 0;
      bottom.current.opacity += (under - bottom.current.opacity) * k;
    }
    if (light.current) light.current.intensity += (2.2 * aura - light.current.intensity) * k;
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(piece.slug);
  };

  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setGalleryCursor("pointer");
  };

  const onPointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setGalleryCursor("");
  };

  return (
    <group
      position={[x, 0, 0]}
      onClick={onClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      <mesh position={[0, 0, -0.55]}>
        <planeGeometry args={[piece.width * 5, piece.height * 3.4]} />
        <meshBasicMaterial
          ref={wash}
          map={washMap}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* A soft pool of light beneath the work — a glow instead of a drop shadow. */}
      <mesh position={[0, -piece.height * 0.85, -0.28]}>
        <planeGeometry args={[piece.width * 2.4, piece.height * 0.7]} />
        <meshBasicMaterial
          ref={bottom}
          map={bottomMap}
          color="#ffd8c8"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0, -0.22]}>
        <planeGeometry args={[piece.width * 1.95, piece.height * 1.75]} />
        <meshBasicMaterial
          ref={halo}
          map={haloMap}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0, -0.045]}>
        <boxGeometry args={[piece.width + 0.05, piece.height + 0.05, 0.07]} />
        <meshStandardMaterial ref={frame} color="#1a1015" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[piece.width, piece.height]} />
        <meshBasicMaterial ref={panel} map={map} toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, 0, 1]} intensity={0} distance={4.5} decay={2} color="#ffd9e2" />
    </group>
  );
}

function CameraRig({ pos, layout }: { pos: PosRef; layout: Layout }) {
  useFrame((state, dt) => {
    const p = pos.current;
    p.x += (p.target - p.x) * (1 - Math.pow(0.0008, dt));
    if (Math.abs(p.target - p.x) < 0.0005) p.x = p.target;

    // The row is identical every `period`, so folding the camera back into one copy is seamless.
    const x = wrapX(p.x, layout);

    const aspect = state.size.width / Math.max(1, state.size.height);
    const z = aspect < 0.85 ? 8.8 : aspect < 1.2 ? 6.6 : 5.0;
    const px = state.pointer.x;
    const py = state.pointer.y;

    state.camera.position.set(x + px * 0.12, py * 0.08, z);
    state.camera.lookAt(x, 0, 0);
  });

  return null;
}
