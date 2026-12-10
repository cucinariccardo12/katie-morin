"use client";

import { useTexture } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { Layout, PlacedWork, Pos } from "@/lib/works";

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

export default function Scene({ layout, pos, dark, onSelect }: SceneProps) {
  useEffect(() => () => setGalleryCursor(""), []);

  return (
    <>
      <Lights dark={dark} />
      <Wall dark={dark} />
      {layout.placed.map((piece) =>
        piece.kind === "light" ? (
          <LightPanel key={piece.slug} piece={piece} dark={dark} onSelect={onSelect} />
        ) : (
          <PaintingPanel key={piece.slug} piece={piece} dark={dark} onSelect={onSelect} />
        ),
      )}
      <CameraRig pos={pos} />
    </>
  );
}

function Lights({ dark }: { dark: boolean }) {
  const ambient = useRef<THREE.AmbientLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.001, dt);
    if (ambient.current) ambient.current.intensity += ((dark ? 0.14 : 1.05) - ambient.current.intensity) * k;
    if (key.current) key.current.intensity += ((dark ? 0.05 : 1.35) - key.current.intensity) * k;
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={1.05} />
      <directionalLight ref={key} position={[3, 5, 4]} intensity={1.35} />
    </>
  );
}

function Wall({ dark }: { dark: boolean }) {
  const material = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.001, dt);
    material.current?.color.lerp(dark ? WALL_DARK : WALL_LIGHT, k);
  });

  return (
    <mesh position={[0, 0, -1.6]}>
      <planeGeometry args={[80, 40]} />
      <meshBasicMaterial ref={material} color="#f6e9e6" />
    </mesh>
  );
}

type PanelProps = {
  piece: PlacedWork;
  dark: boolean;
  onSelect: (slug: string) => void;
};

function PaintingPanel({ piece, dark, onSelect }: PanelProps) {
  const map = useTexture(`/works/${piece.slug}-art.jpg`);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const frame = useRef<THREE.MeshStandardMaterial>(null);

  useLayoutEffect(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;
  }, [map]);

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.001, dt);
    if (material.current) material.current.color.lerp(dark ? PAINTING_DARK : PAINTING_LIGHT, k);
    if (frame.current) frame.current.color.lerp(dark ? FRAME_DARK : FRAME_LIGHT, k);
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
      position={[piece.x, 0, 0]}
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
        <meshStandardMaterial color="#1c1114" roughness={0.95} metalness={0} />
      </mesh>
      <mesh position={[0, 0, 0.016]}>
        <planeGeometry args={[piece.width, piece.height]} />
        <meshStandardMaterial ref={material} map={map} roughness={0.92} metalness={0} />
      </mesh>
    </group>
  );
}

function LightPanel({ piece, dark, onSelect }: PanelProps) {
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

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.002, dt);
    if (panel.current) panel.current.color.lerp(dark ? LIGHT_ON : LIGHT_OFF, k);
    if (frame.current) frame.current.color.lerp(dark ? FRAME_DARK : FRAME_LIGHT, k);
    if (halo.current) halo.current.opacity += ((dark ? 0.95 : 0) - halo.current.opacity) * k;
    if (wash.current) wash.current.opacity += ((dark ? 0.5 : 0) - wash.current.opacity) * k;
    if (light.current) light.current.intensity += ((dark ? 2.2 : 0) - light.current.intensity) * k;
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
      position={[piece.x, 0, 0]}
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

function CameraRig({ pos }: { pos: PosRef }) {
  useFrame((state, dt) => {
    const p = pos.current;
    p.x += (p.target - p.x) * (1 - Math.pow(0.0008, dt));
    if (Math.abs(p.target - p.x) < 0.0005) p.x = p.target;

    const aspect = state.size.width / Math.max(1, state.size.height);
    const z = aspect < 0.85 ? 8.2 : aspect < 1.2 ? 6.6 : 5.0;
    const px = state.pointer.x;
    const py = state.pointer.y;

    state.camera.position.set(p.x + px * 0.12, py * 0.08, z);
    state.camera.lookAt(p.x, 0, 0);
  });

  return null;
}
