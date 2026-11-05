"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export type StudioVariant = "intro" | "intro-dark";

const BG: Record<StudioVariant, string> = { intro: "#e9e7e3", "intro-dark": "#0b0b0d" };

/** Keeps the set framed for any card shape and adds a slow, hand-held-free camera drift + pointer parallax. */
function Rig({ width, height, target, pitch: basePitch = 0.2 }: { width: number; height: number; target: [number, number, number]; pitch?: number }) {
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
    const pitch = basePitch + p.current.y * 0.06;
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

/** A rounded 2D shape extruded into a soft, beveled solid, centred on its own origin. */
function softSolid(shape: THREE.Shape, depth: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 8, curveSegments: 48 });
  g.center();
  return g;
}

/** The creator's engagement set as a 3D channel intro: play button, notification bell, like and comment. */
function CreatorIconsSet({ dark }: { dark: boolean }) {
  const play = useRef<THREE.Group>(null);
  const bell = useRef<THREE.Group>(null);
  const heart = useRef<THREE.Group>(null);
  const bubble = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const tri = new THREE.Shape();
    tri.moveTo(-0.26, -0.34);
    tri.lineTo(0.4, 0);
    tri.lineTo(-0.26, 0.34);
    tri.closePath();
    const h = new THREE.Shape();
    h.moveTo(0, 0.35);
    h.bezierCurveTo(0, 0.62, -0.5, 0.88, -0.86, 0.56);
    h.bezierCurveTo(-1.26, 0.2, -0.86, -0.36, 0, -0.96);
    h.bezierCurveTo(0.86, -0.36, 1.26, 0.2, 0.86, 0.56);
    h.bezierCurveTo(0.5, 0.88, 0, 0.62, 0, 0.35);
    const bellProfile = [
      [0.0, 1.02], [0.1, 1.02], [0.17, 0.97], [0.3, 0.86], [0.4, 0.62], [0.46, 0.34],
      [0.53, 0.12], [0.68, 0.03], [0.72, -0.02], [0.66, -0.05], [0.0, -0.05],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return {
      disc: new THREE.CylinderGeometry(0.98, 0.98, 0.34, 96, 1),
      rim: new THREE.TorusGeometry(0.98, 0.17, 32, 160),
      tri: softSolid(tri, 0.05, 0.035),
      heart: softSolid(h, 0.26, 0.12),
      bell: new THREE.LatheGeometry(bellProfile, 96),
    };
  }, []);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (play.current) {
      play.current.rotation.y = Math.sin(t * 0.55) * 0.32;
      play.current.position.y = 1.36 + Math.sin(t * 0.9) * 0.05;
    }
    if (bell.current) bell.current.rotation.z = Math.sin(t * 5.2) * 0.26 * Math.max(0, Math.sin(t * 0.85));
    if (heart.current) {
      heart.current.rotation.y = -0.35 + Math.sin(t * 0.7 + 1) * 0.3;
      heart.current.position.y = 0.82 + Math.sin(t * 1.1 + 2) * 0.06;
      const beat = 1 + Math.max(0, Math.sin(t * 2.4)) ** 8 * 0.08;
      heart.current.scale.setScalar(0.52 * beat);
    }
    if (bubble.current) bubble.current.position.y = 2.25 + Math.sin(t * 1.0 + 4) * 0.06;
  });

  const red = <meshPhysicalMaterial color="#c3112d" roughness={0.18} metalness={0.05} clearcoat={1} clearcoatRoughness={0.05} />;
  return (
    <>
      {/* play button */}
      <group ref={play} position={[0, 1.36, 0]}>
        <mesh geometry={geo.disc} rotation-x={Math.PI / 2}>
          {red}
        </mesh>
        <mesh geometry={geo.rim}>{red}</mesh>
        <mesh geometry={geo.tri} position={[0.04, 0, 0.2]}>
          <meshPhysicalMaterial color="#ffffff" roughness={0.25} clearcoat={0.6} clearcoatRoughness={0.2} />
        </mesh>
      </group>
      {/* notification bell (pivots from its crown) */}
      <group position={[1.78, 2.4, -0.45]}>
        <group ref={bell}>
          <group position={[0, -0.66, 0]} scale={0.64}>
            <mesh geometry={geo.bell}>
              <meshStandardMaterial color="#ececf0" metalness={1} roughness={0.12} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 1.08, 0]}>
              <torusGeometry args={[0.09, 0.035, 16, 48]} />
              <meshStandardMaterial color="#ececf0" metalness={1} roughness={0.12} />
            </mesh>
            <mesh position={[0, -0.14, 0]}>
              <sphereGeometry args={[0.13, 32, 32]} />
              <meshStandardMaterial color="#d9d9de" metalness={1} roughness={0.18} />
            </mesh>
          </group>
        </group>
      </group>
      {/* like */}
      <group ref={heart} position={[-1.8, 0.82, 0.35]} scale={0.52}>
        <mesh geometry={geo.heart}>
          <meshPhysicalMaterial color="#ff3a57" roughness={0.16} clearcoat={1} clearcoatRoughness={0.04} />
        </mesh>
      </group>
      {/* comment */}
      <group ref={bubble} position={[-1.15, 2.25, -0.75]} rotation={[0, 0.35, 0.05]} scale={0.72}>
        <RoundedBox args={[0.98, 0.66, 0.24]} radius={0.14} smoothness={6}>
          <meshPhysicalMaterial color={dark ? "#f2f2f4" : "#ffffff"} roughness={0.3} clearcoat={0.5} clearcoatRoughness={0.2} />
        </RoundedBox>
        <mesh position={[-0.24, -0.4, 0]} rotation-z={0.5}>
          <coneGeometry args={[0.12, 0.26, 24]} />
          <meshPhysicalMaterial color={dark ? "#f2f2f4" : "#ffffff"} roughness={0.3} />
        </mesh>
        {[-0.24, 0, 0.24].map((x) => (
          <mesh key={x} position={[x, 0, 0.13]}>
            <sphereGeometry args={[0.065, 24, 24]} />
            <meshStandardMaterial color="#c3112d" roughness={0.3} />
          </mesh>
        ))}
      </group>
      {dark && <FloorGlow />}
      {/* baked soft shadows under the floating objects (no per-frame shadow pass) */}
      <BlobShadow position={[0, 0.004, 0.05]} size={[3.1, 1.15]} opacity={dark ? 0.75 : 0.42} />
      <BlobShadow position={[-1.8, 0.005, 0.35]} size={[1.25, 0.55]} opacity={dark ? 0.6 : 0.3} />
    </>
  );
}

function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(20,8,10,1)");
  g.addColorStop(0.45, "rgba(20,8,10,0.45)");
  g.addColorStop(1, "rgba(20,8,10,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function BlobShadow({ position, size, opacity }: { position: [number, number, number]; size: [number, number]; opacity: number }) {
  const tex = useMemo(blobTexture, []);
  return (
    <mesh rotation-x={-Math.PI / 2} position={position}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function FloorGlow() {
  const glow = useMemo(glowTexture, []);
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
      <planeGeometry args={[5, 5]} />
      <meshBasicMaterial map={glow} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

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
  const objects = variant === "intro";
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
      <CreatorIconsSet dark={!objects} />
      <Rig width={4.9} height={3.3} target={[0, 1.2, 0]} pitch={0.4} />
    </Canvas>
  );
}
