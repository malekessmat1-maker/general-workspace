"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export type StudioVariant = "objects" | "sculpture";

const BG: Record<StudioVariant, string> = { objects: "#e9e7e3", sculpture: "#0b0b0d" };

/** Keeps the set framed for any card shape and adds a slow, hand-held-free camera drift + pointer parallax. */
function Rig({ width, height, target }: { width: number; height: number; target: [number, number, number] }) {
  const { camera, size, pointer } = useThree();
  const look = useMemo(() => new THREE.Vector3(...target), [target]);
  const p = useRef({ x: 0, y: 0 });
  useFrame((state, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const half = THREE.MathUtils.degToRad(cam.fov / 2);
    // distance that fits both the set's width and height, with breathing room
    const dist = Math.max(height / 2 / Math.tan(half), width / 2 / (Math.tan(half) * aspect)) * 1.12;
    const k = 1 - Math.pow(0.001, dt);
    p.current.x += (pointer.x - p.current.x) * k;
    p.current.y += (pointer.y - p.current.y) * k;
    const t = state.clock.elapsedTime;
    const yaw = Math.sin(t * 0.18) * 0.22 + p.current.x * 0.25;
    const pitch = 0.2 + p.current.y * 0.06;
    cam.position.set(look.x + Math.sin(yaw) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * dist);
    cam.lookAt(look);
  });
  return null;
}

function Floor({ color }: { color: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.08}>
      <planeGeometry args={[60, 60]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}

function ObjectsSet() {
  const ring = useRef<THREE.Mesh>(null);
  const hero = useRef<THREE.Group>(null);
  const small = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ring.current) ring.current.rotation.z = t * 0.35;
    if (hero.current) hero.current.position.y = Math.sin(t * 0.9) * 0.05;
    if (small.current) small.current.position.y = 1.95 + Math.sin(t * 1.3 + 1) * 0.08;
  });
  return (
    <>
      <group ref={hero}>
        <mesh position={[-0.45, 0.95, 0]}>
          <sphereGeometry args={[0.95, 96, 96]} />
          <meshPhysicalMaterial color="#b3122b" roughness={0.16} metalness={0.05} clearcoat={1} clearcoatRoughness={0.04} />
        </mesh>
        <group position={[-0.45, 0.95, 0]} rotation={[Math.PI / 2 - 0.38, 0.18, 0]}>
          <mesh ref={ring}>
            <torusGeometry args={[1.32, 0.045, 32, 200]} />
            <meshStandardMaterial color="#e8e8ec" metalness={1} roughness={0.06} />
          </mesh>
        </group>
      </group>
      <mesh ref={small} position={[0.95, 1.95, -0.7]}>
        <sphereGeometry args={[0.32, 64, 64]} />
        <meshPhysicalMaterial color="#0d0d10" roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
      <mesh position={[1.05, 0.62, 0.55]}>
        <sphereGeometry args={[0.62, 96, 96]} />
        <meshStandardMaterial color="#c9c9cf" metalness={1} roughness={0.28} />
      </mesh>
      <RoundedBox args={[0.78, 0.78, 0.78]} radius={0.1} smoothness={6} position={[-1.85, 0.39, 0.85]} rotation={[0, 0.55, 0]}>
        <meshPhysicalMaterial color="#f4f2ee" roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.3} />
      </RoundedBox>
      <ContactShadows position={[0, 0, 0]} scale={9} blur={2.6} far={3.2} opacity={0.55} resolution={512} color="#2a1c1e" frames={1} />
    </>
  );
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(227,23,55,0.55)");
  g.addColorStop(0.45, "rgba(227,23,55,0.14)");
  g.addColorStop(1, "rgba(227,23,55,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function SculptureSet() {
  const knot = useRef<THREE.Mesh>(null);
  const orbit = useRef<THREE.Group>(null);
  const glow = useMemo(glowTexture, []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (knot.current) {
      knot.current.rotation.y = t * 0.32;
      knot.current.rotation.x = 0.35 + Math.sin(t * 0.4) * 0.12;
      knot.current.position.y = 1.75 + Math.sin(t * 0.8) * 0.07;
    }
    if (orbit.current) orbit.current.rotation.y = -t * 0.6;
  });
  return (
    <>
      <mesh ref={knot} position={[0, 1.75, 0]}>
        <torusKnotGeometry args={[0.78, 0.27, 360, 64, 2, 3]} />
        <meshPhysicalMaterial color="#b10f2a" roughness={0.2} metalness={0.15} clearcoat={1} clearcoatRoughness={0.06} />
      </mesh>
      <group ref={orbit} position={[0, 1.75, 0]}>
        <mesh position={[1.45, 0.35, 0]}>
          <sphereGeometry args={[0.2, 48, 48]} />
          <meshStandardMaterial color="#f0f0f4" metalness={1} roughness={0.05} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
        <planeGeometry args={[4.2, 4.2]} />
        <meshBasicMaterial map={glow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <ContactShadows position={[0, 0.003, 0]} scale={6} blur={2.2} far={3} opacity={0.85} resolution={512} color="#000000" frames={1} />
    </>
  );
}

/** Decorative scene: 30 fps is visually identical here and halves the GPU/CPU cost. */
function Ticker({ running }: { running: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => invalidate(), 1000 / 30);
    return () => window.clearInterval(id);
  }, [running, invalidate]);
  return null;
}

export default function Studio3DScene({ variant, running, onReady }: { variant: StudioVariant; running: boolean; onReady?: () => void }) {
  const bg = BG[variant];
  const objects = variant === "objects";
  return (
    <Canvas
      dpr={[1, 1.25]}
      frameloop="demand"
      camera={{ position: [0, 1.5, 7], fov: 30, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = objects ? 1.05 : 1.2;
        requestAnimationFrame(() => onReady?.());
      }}
    >
      <color attach="background" args={[bg]} />
      <Ticker running={running} />
      <ambientLight intensity={objects ? 0.25 : 0.05} />
      <Environment resolution={256} frames={1}>
        {objects ? (
          <>
            <color attach="background" args={["#a9a59f"]} />
            <Lightformer form="rect" intensity={2.6} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
            <Lightformer form="rect" intensity={2.2} color="#fff4ea" position={[-5, 2.5, 3]} rotation-y={Math.PI / 2.6} scale={[3, 5, 1]} />
            <Lightformer form="rect" intensity={3} position={[5, 1.6, -1]} rotation-y={-Math.PI / 2} scale={[1.2, 6, 1]} />
            <Lightformer form="ring" intensity={2} color="#e31737" position={[2.5, 2.5, -5]} scale={2.2} />
            <Lightformer form="rect" intensity={0.8} color="#e9e7e3" position={[0, -1, 6]} scale={[10, 2, 1]} />
          </>
        ) : (
          <>
            <Lightformer form="rect" intensity={1.6} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[5, 5, 1]} />
            <Lightformer form="rect" intensity={6} color="#ff2d4b" position={[-5, 1.5, -2]} rotation-y={Math.PI / 2} scale={[1, 7, 1]} />
            <Lightformer form="rect" intensity={4} position={[5, 2, 1]} rotation-y={-Math.PI / 2} scale={[1, 6, 1]} />
            <Lightformer form="ring" intensity={3} position={[0, 3, 5]} scale={1.6} />
          </>
        )}
      </Environment>
      <Floor color={bg} />
      {objects ? (
        <>
          <ObjectsSet />
          <Rig width={4.6} height={2.9} target={[-0.1, 0.95, 0]} />
        </>
      ) : (
        <>
          <SculptureSet />
          <Rig width={3.4} height={3.6} target={[0, 1.6, 0]} />
        </>
      )}
    </Canvas>
  );
}
