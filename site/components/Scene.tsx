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
function igniteGlow(elapsed: number, index: number, start = 2.3 + index * 0.4) {
  if (elapsed <= start) return 0;
  const p = Math.min(1, (elapsed - start) / 0.45);
  return p * p * (3 - 2 * p);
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
  /** Left out where the work is shown on its own (its page), so it is not clickable. */
  onSelect?: (slug: string) => void;
};

/**
 * A shallow box whose side faces sample the edge lines of the artwork, so the image appears to
 * wrap around the canvas instead of sitting inside a dark frame. The sides are tinted slightly
 * darker toward the wall, which is what gives the work its depth as the camera moves off-centre.
 */
function canvasGeometry(width: number, height: number, depth = 0.09) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z, with four vertices each.
  for (let i = 0; i < 4; i++) {
    uv.setX(i, 1); // right side keeps the right edge colours
    uv.setX(4 + i, 0); // left side keeps the left edge colours
    uv.setY(8 + i, 1); // top side keeps the top edge colours
    uv.setY(12 + i, 0); // bottom side keeps the bottom edge colours
  }
  uv.needsUpdate = true;

  // Vertex colours shade the wrapped sides: full strength at the front edge, dimmer at the wall.
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(position.count * 3);
  const half = depth / 2;
  for (let i = 0; i < position.count; i++) {
    const front = (position.getZ(i) + half) / depth; // 1 at the front face, 0 at the back
    const shade = 0.58 + 0.42 * front;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

type PaintingProps = PanelProps & {
  /** Set on the last work only; fades it out where the loop folds into the glow room. */
  seamFade?: { current: number };
};

export function PaintingPanel({ piece, x, dark, seamFade, onSelect }: PaintingProps) {
  const map = useTexture(`/works/${piece.slug}-art.jpg`);
  const geometry = useMemo(() => canvasGeometry(piece.width, piece.height), [piece.width, piece.height]);
  const group = useRef<THREE.Group>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);

  useLayoutEffect(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;
  }, [map]);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.001, dt);
    if (material.current) material.current.color.lerp(dark ? PAINTING_DARK : PAINTING_LIGHT, k);

    // Fade the last painting away as the camera passes into the glow end of the loop, so the
    // opening only shows the glows (and walking left brings Pools back).
    if (seamFade) {
      const seam = seamFade.current;
      if (group.current) group.current.visible = seam > 0.01;
      if (material.current) {
        material.current.transparent = seam < 0.999;
        material.current.opacity = seam;
      }
    }
  });

  const revealed = () => !seamFade || seamFade.current > 0.4;

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (onSelect && revealed()) onSelect(piece.slug);
  };

  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (onSelect && revealed()) setGalleryCursor("pointer");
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
      <mesh geometry={geometry}>
        <meshBasicMaterial ref={material} map={map} toneMapped={false} vertexColors />
      </mesh>
    </group>
  );
}

type LightProps = PanelProps & {
  seqStart: { current: number };
  /** Seconds into the sequence when the halo blooms. Defaults to the wall's staggered timing. */
  glowAt?: number;
};

const WORLD = new THREE.Vector3();

/**
 * How full the halo's oval is toward its corners: 2 keeps the oval baked into the halo image,
 * a little above that plumps it out along the diagonals while leaving its top, bottom and sides
 * alone. Keep it gentle: around 4 the oval turns boxy and grows feet at the corners.
 */
const HALO_SQUARENESS = 2.5;

/** Sample the halo image closer to its centre along the diagonals, so the oval fills its corners. */
const squareHalo = (shader: THREE.WebGLProgramParametersWithUniforms) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `vec2 haloP = vMapUv * 2.0 - 1.0;
    float haloRound = length( haloP );
    float haloSquare = pow( pow( abs( haloP.x ), ${HALO_SQUARENESS.toFixed(1)} ) + pow( abs( haloP.y ), ${HALO_SQUARENESS.toFixed(1)} ), ${(1 / HALO_SQUARENESS).toFixed(4)} );
    vec2 haloUv = haloRound > 1e-4 ? haloP * ( haloSquare / haloRound ) : haloP;
    diffuseColor *= texture2D( map, haloUv * 0.5 + 0.5 );`,
  );
};

export function LightPanel({ piece, x, dark, seqStart, glowAt, onSelect }: LightProps) {
  const map = useTexture(`/works/${piece.slug}-art.jpg`);
  const haloMap = useTexture(`/works/${piece.slug}-halo.webp`);
  const washMap = useTexture(`/works/${piece.slug}-wash.webp`);
  const geometry = useMemo(() => canvasGeometry(piece.width, piece.height), [piece.width, piece.height]);

  const panel = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const wash = useRef<THREE.MeshBasicMaterial>(null);
  const group = useRef<THREE.Group>(null);
  const haloMesh = useRef<THREE.Mesh>(null);
  const washMesh = useRef<THREE.Mesh>(null);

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
  }, [dark]);

  useFrame((state, dt) => {
    // The glow layers sit behind the panel, so perspective would slide them toward the camera.
    // Shift each one so it projects dead centre behind the panel from wherever the camera is.
    if (group.current) {
      group.current.getWorldPosition(WORLD);
      const cam = state.camera.position;
      for (const mesh of [haloMesh.current, washMesh.current]) {
        if (!mesh) continue;
        const depth = -mesh.position.z / cam.z;
        mesh.position.x = (WORLD.x - cam.x) * depth;
        mesh.position.y = (WORLD.y - cam.y) * depth;
      }
    }

    // Smooth enough to read as a real bulb catching, quick enough for the double blink.
    const k = 1 - Math.pow(0.000002, dt);
    const elapsed = (performance.now() - seqStart.current) / 1000;
    const lit = dark ? ignite(elapsed, piece.index) : 0;
    const aura = dark ? igniteGlow(elapsed, piece.index, glowAt) : 0;

    if (panel.current) {
      if (dark) {
        TMP.copy(LIGHT_DARK).lerp(LIGHT_ON, lit);
        panel.current.color.lerp(TMP, k);
      } else {
        panel.current.color.lerp(LIGHT_OFF, k);
      }
    }
    if (halo.current) halo.current.opacity += ((dark ? 0.33 : 0) * aura - halo.current.opacity) * k;
    if (wash.current) wash.current.opacity += ((dark ? 0.5 : 0) * aura - wash.current.opacity) * k;
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect?.(piece.slug);
  };

  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (onSelect) setGalleryCursor("pointer");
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
      <mesh ref={washMesh} position={[0, 0, -0.55]}>
        <planeGeometry args={[piece.width * 3.6, piece.height * 2.45]} />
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
      <mesh ref={haloMesh} position={[0, 0, -0.22]}>
        <planeGeometry args={[piece.width * 1.5, piece.height * 1.6]} />
        <meshBasicMaterial
          ref={halo}
          map={haloMap}
          onBeforeCompile={squareHalo}
          customProgramCacheKey={() => "square-halo"}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={geometry}>
        <meshBasicMaterial ref={panel} map={map} toneMapped={false} vertexColors />
      </mesh>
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
