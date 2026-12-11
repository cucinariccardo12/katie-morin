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

/** Staggered fade-in that makes the three glows light up one after another. */
function ignite(elapsed: number, index: number) {
  const start = 0.4 + index * 0.5;
  const t = elapsed - start;
  if (t <= 0) return 0;
  const p = Math.min(1, t / 0.5);
  // A quick bloom as the panel catches, settling at full brightness.
  return p + Math.sin(p * Math.PI) * 0.55;
}

/**
 * When the room lights come up, each painting catches like a fitting that has just been given
 * power: two short flashes, a beat of darkness, then it settles to full brightness. The values
 * above 1 are the flashes; 1 is the steady-on state.
 */
function ignitePainting(elapsed: number, order: number) {
  const t = elapsed - (0.3 + order * 0.52);
  if (t <= 0) return 0;
  const flash = (delay: number, duration: number, peak: number) => {
    const p = (t - delay) / duration;
    return p > 0 && p < 1 ? Math.sin(p * Math.PI) * peak : 0;
  };
  const first = flash(0, 0.16, 1.7);
  const second = flash(0.3, 0.16, 1.55);
  const settle = t < 0.62 ? 0 : Math.min(1, (t - 0.62) / 0.4);
  return Math.max(first, second, settle);
}

/**
 * A soft radial glow used around a painting while it ignites. The texture is black at the edges
 * and white at the centre, so additive blending fades it out cleanly without an alpha channel.
 */
let GLOW_TEXTURE: THREE.Texture | null = null;
function glowTexture() {
  if (!GLOW_TEXTURE && typeof document !== "undefined") {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, size, size);
      const gradient = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.4, "rgba(255,255,255,0.55)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
      GLOW_TEXTURE = new THREE.CanvasTexture(canvas);
    }
  }
  return GLOW_TEXTURE;
}

export default function Scene({ layout, pos, dark, onSelect }: SceneProps) {
  const seqStart = useRef(performance.now());
  const lightStart = useRef(performance.now());
  const wasGlow = useRef(false);
  const darkRef = useRef(dark);
  darkRef.current = dark;
  // How much of the last painting (Pools) is visible as the wall folds back into the glow room.
  // It starts hidden because the wall opens on the glows.
  const seamFade = useRef(0);

  useEffect(() => () => setGalleryCursor(""), []);

  // Replay the ignition whenever the room changes: the glows catch when it darkens, and the
  // paintings catch one after another when the lights come up. This runs before paint, so the
  // panels never flash fully lit for a frame before the sequence starts.
  useLayoutEffect(() => {
    if (dark) seqStart.current = performance.now();
    else lightStart.current = performance.now();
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
              order={piece.index - layout.firstPainting}
              lightStart={lightStart}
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
  /** Position among the paintings, so the ignition travels along the wall. */
  order: number;
  lightStart: { current: number };
  /** Set on the last work only; fades it out where the loop folds into the glow room. */
  seamFade?: { current: number };
};

function PaintingPanel({ piece, x, dark, order, lightStart, seamFade, onSelect }: PaintingProps) {
  const map = useTexture(`/works/${piece.slug}-art.jpg`);
  const glowMap = useMemo(glowTexture, []);
  const group = useRef<THREE.Group>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);
  const frame = useRef<THREE.MeshStandardMaterial>(null);
  const rabbet = useRef<THREE.MeshStandardMaterial>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const haloMesh = useRef<THREE.Mesh>(null);

  useLayoutEffect(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;
  }, [map]);

  useFrame((_, dt) => {
    const kRoom = 1 - Math.pow(0.001, dt);
    // The flashes need to snap on and off; the room itself fades at a calmer pace.
    const k = dark ? kRoom : 1 - Math.pow(0.00000001, dt);
    const elapsed = (performance.now() - lightStart.current) / 1000;
    const lit = dark ? 0 : ignitePainting(elapsed, order);

    if (material.current) {
      if (dark) {
        material.current.color.lerp(PAINTING_DARK, k);
      } else {
        // Flashes briefly overshoot white; the steady-on value is exactly 1.
        const brightness = 0.06 + 0.94 * Math.min(1, lit) + Math.max(0, lit - 1) * 0.9;
        TMP.setRGB(brightness, brightness, brightness);
        material.current.color.lerp(TMP, k);
      }
    }
    if (frame.current) frame.current.color.lerp(dark ? FRAME_DARK : FRAME_LIGHT, kRoom);

    // Fade the last painting away as the camera passes into the glow end of the loop, so the
    // opening only shows the glows (and walking left brings Pools back).
    const seam = seamFade ? seamFade.current : 1;

    if (halo.current && haloMesh.current) {
      const target = (dark ? 0 : Math.max(0, lit - 0.95) * 1.15) * seam;
      halo.current.opacity += (target - halo.current.opacity) * k;
      haloMesh.current.visible = halo.current.opacity > 0.01;
    }

    if (seamFade) {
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
      {/* A warm bloom around the frame while the work catches. */}
      <mesh ref={haloMesh} position={[0, 0, -0.12]} visible={false}>
        <planeGeometry args={[piece.width * 1.7, piece.height * 1.5]} />
        <meshBasicMaterial
          ref={halo}
          map={glowMap}
          color="#ffe3d3"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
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

  const panel = useRef<THREE.MeshBasicMaterial>(null);
  const frame = useRef<THREE.MeshStandardMaterial>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const wash = useRef<THREE.MeshBasicMaterial>(null);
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
    if (light.current) light.current.intensity = 0;
  }, [dark]);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.002, dt);
    const elapsed = (performance.now() - seqStart.current) / 1000;
    const glow = dark ? Math.min(1.2, ignite(elapsed, piece.index)) : 0;

    if (panel.current) {
      if (dark) {
        TMP.copy(LIGHT_DARK).lerp(LIGHT_ON, glow);
        panel.current.color.lerp(TMP, k);
      } else {
        panel.current.color.lerp(LIGHT_OFF, k);
      }
    }
    if (frame.current) frame.current.color.lerp(dark ? FRAME_DARK : FRAME_LIGHT, k);
    if (halo.current) halo.current.opacity += ((dark ? 0.95 : 0) * glow - halo.current.opacity) * k;
    if (wash.current) wash.current.opacity += ((dark ? 0.5 : 0) * glow - wash.current.opacity) * k;
    if (light.current) light.current.intensity += (2.2 * glow - light.current.intensity) * k;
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
