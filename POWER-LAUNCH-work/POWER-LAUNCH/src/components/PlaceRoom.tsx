import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useVideoConfig, useCurrentFrame, Img, staticFile } from 'remotion';
import { useThree } from '@react-three/fiber';
import { useTex } from './useTex';
import { rand } from '../lib';

export type PlaceKind = 'garage' | 'office' | 'dorm' | 'warehouse';

/* ───────────── volumetric light cone (additive, soft falloff) ───────────── */
const coneVert = `varying vec3 vPos; varying vec3 vN; varying vec3 vView;
void main(){ vPos = position; vN = normalize(normalMatrix*normal);
vec4 mv = modelViewMatrix*vec4(position,1.0); vView = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const coneFrag = `uniform float uLen; uniform float uI; uniform vec3 uCol; varying vec3 vPos; varying vec3 vN; varying vec3 vView;
void main(){ float t = clamp((uLen*0.5 - vPos.y)/uLen, 0.0, 1.0);
float edge = pow(abs(dot(vN, vView)), 1.6);
float a = (1.0 - t) * (1.0 - t) * edge * uI; gl_FragColor = vec4(uCol*a, a); }`;

const LightCone: React.FC<{ pos: [number, number, number]; len: number; radius: number; intensity: number; rot?: [number, number, number] }> = ({ pos, len, radius, intensity, rot = [0, 0, 0] }) => {
  const mat = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: coneVert, fragmentShader: coneFrag, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uLen: { value: len }, uI: { value: intensity }, uCol: { value: new THREE.Color('#ffe2b0') } },
    }), [len]);
  mat.uniforms.uI.value = intensity;
  return (
    <group position={pos} rotation={rot}>
      <mesh position={[0, -len / 2, 0]} material={mat}>
        <coneGeometry args={[radius, len, 64, 1, true]} />
      </mesh>
    </group>
  );
};

/* ───────────── dust motes: only visible inside the light (seeded, deterministic) ───────────── */
let _sprite: THREE.Texture | null = null;
const sprite = () => {
  if (_sprite) return _sprite;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _sprite = new THREE.CanvasTexture(c); return _sprite;
};
const Dust: React.FC<{ f: number; center: [number, number, number]; spread: [number, number, number]; n?: number; size?: number; light?: [number, number, number]; axis?: [number, number, number]; beam?: number }> = ({ f, center, spread, n = 500, size = 0.028, light, axis = [0, -1, 0], beam = 0.6 }) => {
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const pos = new Float32Array(n * 3); const col = new Float32Array(n * 3);
  const L = light ? new THREE.Vector3(...light) : null; const A = new THREE.Vector3(...axis).normalize();
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = f / 30;
    const px = (rand(i * 3) - 0.5) * spread[0] + Math.sin(t * 0.3 + i) * 0.06;
    const py = (rand(i * 3 + 1) - 0.5) * spread[1] + Math.sin(t * 0.17 + i * 0.7) * 0.05 - t * 0.008 * (0.5 + rand(i + 9));
    const pz = (rand(i * 3 + 2) - 0.5) * spread[2] + Math.cos(t * 0.25 + i * 1.3) * 0.06;
    pos[i * 3] = center[0] + px; pos[i * 3 + 1] = center[1] + py; pos[i * 3 + 2] = center[2] + pz;
    let b = 0.35 + 0.65 * rand(i * 5 + 4);
    if (L) { // brightness falls off with angle from the beam axis
      v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).sub(L);
      const ang = Math.acos(Math.min(1, Math.max(-1, v.clone().normalize().dot(A))));
      b *= Math.max(0, 1 - ang / beam) ** 1.5;
    }
    b *= 0.6 + 0.4 * Math.sin(t * 2 + i); // glints as they tumble
    col[i * 3] = b; col[i * 3 + 1] = b * 0.96; col[i * 3 + 2] = b * 0.9;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return (
    <points geometry={geo}>
      <pointsMaterial size={size} map={sprite()} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} sizeAttenuation />
    </points>
  );
};

/* spot light with its target actually in the scene graph (R3F doesn't add it) */
const Spot: React.FC<{ position: [number, number, number]; target: [number, number, number]; intensity: number; angle: number; penumbra: number; distance?: number; decay?: number; color?: string; castShadow?: boolean }> = ({ position, target, castShadow, ...rest }) => {
  const t = useMemo(() => new THREE.Object3D(), []);
  t.position.set(...target);
  return (<>
    <primitive object={t} />
    <spotLight position={position} target={t} castShadow={castShadow} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} {...rest} />
  </>);
};

const M = {
  concrete: <meshStandardMaterial color="#6d6a66" roughness={0.95} />,
  wall: <meshStandardMaterial color="#58554f" roughness={1} />,
  wood: <meshStandardMaterial color="#6b5a45" roughness={0.8} />,
  metal: <meshStandardMaterial color="#8a8a8a" roughness={0.35} metalness={0.8} />,
  dark: <meshStandardMaterial color="#1c1c1c" roughness={0.6} />,
};

const DeskLamp: React.FC<{ p: [number, number, number]; r?: number }> = ({ p, r = 0 }) => {
  // anglepoise: base → lower arm (to elbow) → upper arm (to head) → shade pointing down/forward
  const elbow = new THREE.Vector3(0.08, 0.42, 0), head = new THREE.Vector3(0.36, 0.56, 0);
  const seg = (a: THREE.Vector3, b: THREE.Vector3, key: string) => {
    const mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b);
    const ang = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    return <mesh key={key} position={mid.toArray()} rotation={[0, 0, ang]}><cylinderGeometry args={[0.011, 0.011, len, 8]} />{M.metal}</mesh>;
  };
  return (
    <group position={p} rotation={[0, r, 0]}>
      <mesh position={[0, 0.02, 0]} castShadow><cylinderGeometry args={[0.11, 0.13, 0.04, 32]} />{M.dark}</mesh>
      {seg(new THREE.Vector3(0, 0.04, 0), elbow, 'a')}
      {seg(elbow, head, 'b')}
      <mesh position={elbow.toArray()}><sphereGeometry args={[0.02, 12, 12]} />{M.metal}</mesh>
      <group position={head.toArray()} rotation={[0, 0, 0.55]}>
        <mesh position={[0, -0.06, 0]}><coneGeometry args={[0.1, 0.16, 32, 1, true]} /><meshStandardMaterial color="#5a5a5a" side={THREE.DoubleSide} roughness={0.35} metalness={0.6} /></mesh>
        <mesh position={[0, -0.1, 0]}><sphereGeometry args={[0.035, 16, 16]} /><meshBasicMaterial color="#fffaf0" /></mesh>
      </group>
    </group>
  );
};

/* ───────────── a floating aged print (founder photo) inside the room ───────────── */
export const FloatingPrint: React.FC<{ tex: THREE.Texture; f: number; opacity: number; pos: [number, number, number]; h?: number; aspect: number; rotY?: number }> = ({ tex, f, opacity, pos, h = 1.1, aspect, rotY = -0.12 }) => {
  const w = h * aspect;
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, 24, 24);
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setZ(i, 0.04 * Math.pow(x / (w / 2), 2)); } // paper curl
    g.computeVertexNormals();
    return g;
  }, [w, h]);
  const t = f / 30;
  return (
    <group position={[pos[0], pos[1] + Math.sin(t * 0.8) * 0.015, pos[2]]} rotation={[Math.sin(t * 0.5) * 0.02, rotY + Math.sin(t * 0.4) * 0.03, Math.sin(t * 0.6) * 0.01]}>
      {/* paper border */}
      <mesh position={[0, 0, -0.004]}><planeGeometry args={[w + 0.08, h + 0.08]} /><meshStandardMaterial color="#d9d2c4" roughness={0.9} transparent opacity={opacity} /></mesh>
      <mesh geometry={geo}><meshStandardMaterial map={tex} roughness={0.75} transparent opacity={opacity} /></mesh>
    </group>
  );
};

/* ───────────── the rooms ───────────── */
const Garage: React.FC<{ f: number; lamp: number }> = ({ f, lamp }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[14, 14]} />{M.concrete}</mesh>
    <mesh position={[0, 2.5, -3.2]} receiveShadow><planeGeometry args={[14, 5]} />{M.wall}</mesh>
    {/* roller garage door behind the bench: ribbed slats catch the raking light */}
    {Array.from({ length: 14 }).map((_, i) => (
      <mesh key={i} position={[0.4, 0.13 + i * 0.205, -3.05]} rotation={[-0.06, 0, 0]} receiveShadow castShadow>
        <boxGeometry args={[4.6, 0.19, 0.05]} /><meshStandardMaterial color="#8a857c" roughness={0.55} metalness={0.35} />
      </mesh>
    ))}
    {[-1.95, 2.75].map((x) => (<mesh key={x} position={[x, 1.5, -3.0]} castShadow><boxGeometry args={[0.18, 3.0, 0.18]} /><meshStandardMaterial color="#4b4844" roughness={0.9} /></mesh>))}
    <mesh position={[0.4, 3.05, -3.0]}><boxGeometry args={[4.9, 0.2, 0.25]} /><meshStandardMaterial color="#4b4844" roughness={0.9} /></mesh>
    {/* raking light under the door, like streetlight leaking in */}
    <Spot position={[-3.2, 0.5, -2.2]} target={[1.5, 1.4, -3.1]} angle={0.5} penumbra={1} intensity={lamp * 10} distance={8} color="#cfd6e0" />
    {/* workbench */}
    <group position={[0.4, 0, -2.4]}>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow><boxGeometry args={[2.6, 0.08, 0.9]} />{M.wood}</mesh>
      {[-1.2, 1.2].map((x) => [-0.38, 0.38].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.45, z]} castShadow><boxGeometry args={[0.07, 0.9, 0.07]} />{M.wood}</mesh>
      )))}
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow><boxGeometry args={[2.5, 0.04, 0.8]} />{M.wood}</mesh>
      {/* generic objects only: a circuit-board-like plank, wires, a toolbox */}
      <mesh position={[-0.5, 0.96, 0.05]} rotation={[0, 0.2, 0]} castShadow><boxGeometry args={[0.5, 0.03, 0.35]} /><meshStandardMaterial color="#3b4a3b" roughness={0.5} /></mesh>
      <mesh position={[0.75, 1.02, -0.1]} castShadow><boxGeometry args={[0.45, 0.16, 0.28]} />{M.dark}</mesh>
      <mesh position={[0.1, 0.95, 0.2]} rotation={[Math.PI / 2, 0, 0.6]}><torusGeometry args={[0.12, 0.008, 8, 40]} />{M.dark}</mesh>
      <DeskLamp p={[-1.05, 0.94, -0.15]} r={0.35} />
    </group>
    {/* shelf on the side */}
    <mesh position={[2.0, 2.1, -2.75]} castShadow><boxGeometry args={[1.6, 0.05, 0.3]} />{M.wood}</mesh>
    {[0, 1, 2].map((i) => (<mesh key={i} position={[1.5 + i * 0.45, 2.27, -2.75]} castShadow><boxGeometry args={[0.3, 0.3, 0.25]} /><meshStandardMaterial color="#6e655a" roughness={0.9} /></mesh>))}
    <Spot position={[-0.3, 1.5, -2.66]} target={[0.35, 0.9, -2.15]} angle={0.75} penumbra={0.7} intensity={lamp * 40} distance={9} decay={1.3} color="#ffe2b8" castShadow />
    <Dust f={f} center={[0.0, 1.15, -2.2]} spread={[1.8, 1.0, 1.4]} n={900} light={[-0.3, 1.5, -2.66]} axis={[0.65, -0.6, 0.5]} beam={0.7} />
    <Spot position={[2.5, 3.6, 0.5]} target={[0.5, 1.2, -3.2]} angle={0.6} penumbra={1} intensity={lamp * 3} distance={10} color="#d8d2c8" />
  </group>
);

const Office: React.FC<{ f: number; lamp: number }> = ({ f, lamp }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[12, 12]} /><meshStandardMaterial color="#4a4744" roughness={1} /></mesh>
    <mesh position={[0, 2.5, -2.8]} receiveShadow><planeGeometry args={[12, 5]} />{M.wall}</mesh>
    {/* night window with blinds */}
    <group position={[1.9, 1.8, -2.78]}>
      <mesh><planeGeometry args={[1.5, 1.2]} /><meshBasicMaterial color="#20262c" /></mesh>
      {Array.from({ length: 14 }).map((_, i) => (<mesh key={i} position={[0, -0.55 + i * 0.085, 0.02]}><boxGeometry args={[1.5, 0.03, 0.01]} /><meshStandardMaterial color="#8d8a85" /></mesh>))}
    </group>
    <group position={[-0.2, 0, -2.0]}>
      <mesh position={[0, 0.76, 0]} castShadow receiveShadow><boxGeometry args={[1.8, 0.06, 0.8]} /><meshStandardMaterial color="#5a5048" roughness={0.7} /></mesh>
      {[-0.8, 0.8].map((x) => (<mesh key={x} position={[x, 0.38, 0]}><boxGeometry args={[0.06, 0.76, 0.7]} /><meshStandardMaterial color="#5a5048" /></mesh>))}
      {/* generic CRT terminal */}
      <mesh position={[0, 1.05, -0.1]} castShadow><boxGeometry args={[0.6, 0.48, 0.5]} /><meshStandardMaterial color="#4a4843" roughness={0.6} /></mesh>
      <mesh position={[0, 1.06, 0.152]}><planeGeometry args={[0.44, 0.33]} /><meshBasicMaterial color={new THREE.Color(0.35 * lamp, 0.5 * lamp, 0.4 * lamp)} /></mesh>
      <mesh position={[0, 0.81, 0.25]} castShadow><boxGeometry args={[0.5, 0.04, 0.18]} /><meshStandardMaterial color="#8b867d" /></mesh>
      <pointLight position={[0, 1.0, 0.6]} intensity={lamp * 2.5} distance={3} color="#cfe8d4" />
    </group>
    <Spot position={[0.5, 3.2, -1.2]} target={[-0.2, 0.7, -2]} angle={0.5} penumbra={0.9} intensity={lamp * 18} distance={9} color="#e8e4dc" castShadow />
    <Dust f={f} center={[-0.1, 1.5, -1.7]} spread={[2.0, 2.0, 1.4]} n={600} light={[0.5, 3.2, -1.2]} axis={[-0.7, -2.5, -0.8]} beam={0.55} />
  </group>
);

const Dorm: React.FC<{ f: number; lamp: number }> = ({ f, lamp }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[10, 10]} /><meshStandardMaterial color="#5b5148" roughness={0.9} /></mesh>
    <mesh position={[0, 2.5, -2.4]} receiveShadow><planeGeometry args={[10, 5]} />{M.wall}</mesh>
    <mesh position={[2.4, 2.5, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[10, 5]} />{M.wall}</mesh>
    {/* narrow desk + open laptop (generic, no logo) */}
    <group position={[-0.4, 0, -1.9]}>
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow><boxGeometry args={[1.3, 0.05, 0.6]} />{M.wood}</mesh>
      <mesh position={[0, 0.37, -0.25]}><boxGeometry args={[1.25, 0.72, 0.04]} />{M.wood}</mesh>
      <mesh position={[0, 0.775, 0.05]} castShadow><boxGeometry args={[0.46, 0.02, 0.32]} /><meshStandardMaterial color="#a9a9a9" metalness={0.6} roughness={0.35} /></mesh>
      <group position={[0, 0.78, -0.11]} rotation={[-0.3, 0, 0]}>
        <mesh position={[0, 0.15, 0]} castShadow><boxGeometry args={[0.46, 0.3, 0.012]} /><meshStandardMaterial color="#a9a9a9" metalness={0.6} roughness={0.35} /></mesh>
        <mesh position={[0, 0.155, 0.008]}><planeGeometry args={[0.42, 0.26]} /><meshBasicMaterial color={new THREE.Color(0.85 * lamp, 0.9 * lamp, 1 * lamp)} /></mesh>
      </group>
      <pointLight position={[0, 1.0, 0.25]} intensity={lamp * 5} distance={2.6} color="#dfe8ff" castShadow />
      {/* books, a mug */}
      <mesh position={[0.5, 0.82, -0.05]} castShadow><boxGeometry args={[0.2, 0.12, 0.28]} /><meshStandardMaterial color="#5d4f45" /></mesh>
      <mesh position={[-0.45, 0.82, 0.08]} castShadow><cylinderGeometry args={[0.04, 0.04, 0.1, 20]} /><meshStandardMaterial color="#cfcac0" /></mesh>
    </group>
    {/* messy bed */}
    <group position={[1.4, 0, -0.4]}>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow><boxGeometry args={[1.0, 0.5, 2.1]} /><meshStandardMaterial color="#4b4741" /></mesh>
      <mesh position={[0, 0.56, 0.1]} rotation={[0.05, 0.1, 0.03]} castShadow><boxGeometry args={[1.05, 0.14, 1.6]} /><meshStandardMaterial color="#8b857b" roughness={1} /></mesh>
      <mesh position={[0.05, 0.6, -0.8]} rotation={[0.3, 0, 0.1]} castShadow><boxGeometry args={[0.6, 0.14, 0.35]} /><meshStandardMaterial color="#b4ada2" roughness={1} /></mesh>
    </group>
    <ambientLight intensity={0.03} />
    <Dust f={f} center={[-0.4, 1.1, -1.5]} spread={[1.2, 0.8, 0.8]} n={400} light={[-0.4, 0.95, -1.95]} axis={[0, 0.2, 1]} beam={0.9} />
  </group>
);

const Warehouse: React.FC<{ f: number; lamp: number }> = ({ f, lamp }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[60, 60]} /><meshStandardMaterial color="#5f5d5a" roughness={0.6} metalness={0.1} /></mesh>
    <mesh position={[0, 6, -14]} receiveShadow><planeGeometry args={[60, 12]} />{M.wall}</mesh>
    {/* steel columns and roof trusses receding */}
    {Array.from({ length: 6 }).map((_, i) => (
      <group key={i}>
        {[-6, 6].map((x) => (<mesh key={x} position={[x, 4, -2 - i * 2.4]} castShadow><boxGeometry args={[0.25, 8, 0.25]} /><meshStandardMaterial color="#5c5c5c" metalness={0.6} roughness={0.5} /></mesh>))}
        <mesh position={[0, 7.9, -2 - i * 2.4]}><boxGeometry args={[12.5, 0.2, 0.2]} /><meshStandardMaterial color="#5c5c5c" metalness={0.6} roughness={0.5} /></mesh>
      </group>
    ))}
    {/* one workbench, a sketch pinned on the wall */}
    <group position={[0.6, 0, -9]}>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow><boxGeometry args={[2.4, 0.08, 0.9]} />{M.metal}</mesh>
      {[-1.1, 1.1].map((x) => (<mesh key={x} position={[x, 0.45, 0]} castShadow><boxGeometry args={[0.07, 0.9, 0.8]} />{M.metal}</mesh>))}
      <mesh position={[0.3, 0.97, 0]} castShadow><cylinderGeometry args={[0.18, 0.18, 0.06, 32]} /><meshStandardMaterial color="#888" metalness={0.8} roughness={0.3} /></mesh>
    </group>
    <group position={[0.6, 2.4, -13.9]}>
      <mesh><planeGeometry args={[1.6, 1.1]} /><meshStandardMaterial color="#d6d1c6" roughness={1} /></mesh>
      {/* hand-drawn-style lines: a generic vertical tube sketch */}
      <mesh position={[0, 0, 0.01]}><planeGeometry args={[0.08, 0.8]} /><meshBasicMaterial color="#333" /></mesh>
      <mesh position={[0, 0.42, 0.01]} rotation={[0, 0, Math.PI / 4]}><planeGeometry args={[0.1, 0.1]} /><meshBasicMaterial color="#333" /></mesh>
      <mesh position={[0.4, -0.2, 0.01]}><planeGeometry args={[0.5, 0.01]} /><meshBasicMaterial color="#555" /></mesh>
      <mesh position={[0.4, -0.05, 0.01]}><planeGeometry args={[0.5, 0.01]} /><meshBasicMaterial color="#555" /></mesh>
    </group>
    <Spot position={[0.6, 7.5, -8]} target={[0.6, 0, -9]} angle={0.32} penumbra={0.6} intensity={lamp * 220} distance={16} decay={1.3} color="#fff1dc" castShadow />
    <LightCone pos={[0.6, 7.6, -9]} len={7.6} radius={2.6} intensity={0.3 * lamp} />
    <Spot position={[0.6, 6, -12]} target={[0.6, 2.4, -13.9]} angle={0.25} penumbra={0.8} intensity={lamp * 60} distance={10} color="#fff1dc" />
    <Dust f={f} center={[0.6, 3.6, -9]} spread={[5, 7, 4]} n={1400} size={0.06} light={[0.6, 7.5, -8]} axis={[0, -7.5, -1]} beam={0.36} />
  </group>
);

const CAMS: Record<PlaceKind, { from: [number, number, number]; to: [number, number, number]; look: [number, number, number]; fov: number }> = {
  garage: { from: [1.5, 1.6, 1.6], to: [0.9, 1.4, 0.0], look: [0.25, 1.05, -2.5], fov: 38 },
  office: { from: [1.0, 1.5, 1.6], to: [0.4, 1.3, 0.2], look: [0, 1.0, -2.0], fov: 40 },
  dorm: { from: [0.8, 1.5, 1.4], to: [0.3, 1.25, 0.1], look: [-0.4, 0.95, -1.9], fov: 42 },
  warehouse: { from: [0.2, 1.8, 6], to: [0.4, 1.7, 1.5], look: [0.6, 1.8, -10], fov: 34 },
};

const Rig: React.FC<{ kind: PlaceKind; progress: number }> = ({ kind, progress }) => {
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const c = CAMS[kind];
  const p = progress;
  cam.position.set(c.from[0] + (c.to[0] - c.from[0]) * p, c.from[1] + (c.to[1] - c.from[1]) * p, c.from[2] + (c.to[2] - c.from[2]) * p);
  cam.fov = c.fov; cam.updateProjectionMatrix();
  cam.lookAt(...c.look);
  return null;
};

export type PrintSpec = { src: string; aspect: number; opacity: number; pos?: [number, number, number]; h?: number };
const PRINT_POS: Record<PlaceKind, [number, number, number]> = {
  garage: [0.15, 1.45, -1.6], office: [-0.15, 1.35, -1.3], dorm: [-0.35, 1.3, -1.25], warehouse: [0.6, 2.0, -7.6],
};

/** A Places room, rendered to its own WebGL canvas. `progress` drives the camera dolly (0→1). */
export const PlaceRoom: React.FC<{ kind: PlaceKind; progress: number; lamp?: number; print?: PrintSpec | null; frame?: number; exposure?: number }> = ({ kind, progress, lamp = 1, print, frame, exposure = 1.25 }) => {
  const { width, height } = useVideoConfig();
  const cf = useCurrentFrame();
  const f = frame ?? cf;
  const ptx = useTex(print ? [print.src] : []);
  if (print && !ptx) return null;
  return (
    <ThreeCanvas width={width} height={height} shadows gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: exposure }}>
      <color attach="background" args={['#030303']} />
      <fog attach="fog" args={['#030303', 4, kind === 'warehouse' ? 26 : 9]} />
      <ambientLight intensity={0.05} />
      <hemisphereLight args={['#c9c4bb', '#080808', 0.12]} />
      <Rig kind={kind} progress={progress} />
      {kind === 'garage' && <Garage f={f} lamp={lamp} />}
      {kind === 'office' && <Office f={f} lamp={lamp} />}
      {kind === 'dorm' && <Dorm f={f} lamp={lamp} />}
      {kind === 'warehouse' && <Warehouse f={f} lamp={lamp} />}
      {print && print.opacity > 0.001 && (
        <FloatingPrint tex={ptx![0]} f={f} opacity={print.opacity} pos={print.pos ?? PRINT_POS[kind]} aspect={print.aspect} h={print.h ?? (kind === 'warehouse' ? 1.6 : 0.8)} />
      )}
    </ThreeCanvas>
  );
};
