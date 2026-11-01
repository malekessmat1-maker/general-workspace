import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useTex } from './useTex';
import { staticFile, useCurrentFrame } from 'remotion';
import { rand } from '../lib';

/* ───────────── Tennis ball: procedural felt + seam texture, bump fibres, sheen "fuzz" ───────────── */
export const BALL_TEX = [staticFile('vfx/ball_felt.jpg'), staticFile('vfx/ball_bump.jpg')];
export const BallMesh: React.FC<{ tx: THREE.Texture[]; pos?: [number, number, number]; rot?: [number, number, number]; r?: number; opacity?: number }> = ({ tx, pos = [0, 0, 0], rot = [0, 0, 0], r = 1, opacity = 1 }) => {
  const [map, bump] = tx;
  return (
    <mesh position={pos} rotation={rot} castShadow>
      <sphereGeometry args={[r, 96, 64]} />
      <meshPhysicalMaterial map={map} bumpMap={bump} bumpScale={0.6} roughness={0.92} sheen={1} sheenRoughness={0.6} sheenColor={new THREE.Color('#f5ffb0')} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
};

/** A stand-alone canvas with one lit ball. x/y in px of the canvas, rotation in radians. */
export const TennisBall: React.FC<{ w: number; h: number; x: number; y: number; z?: number; rot: [number, number, number]; r?: number; trail?: { x: number; y: number }[]; style?: React.CSSProperties; shadowY?: number; key?: string }> = ({ w, h, x, y, z = 0, rot, r = 1, trail, style, shadowY }) => {
  // orthographic-ish: map px to world with a fixed perspective camera
  const fov = 30, dist = 20;
  const tx = useTex(BALL_TEX, [true, false]);
  const worldH = 2 * dist * Math.tan((fov * Math.PI) / 360), k = worldH / h;
  const wx = (x - w / 2) * k, wy = -(y - h / 2) * k;
  return (
    <div style={{ position: 'absolute', inset: 0, ...style }}>
      {trail && trail.length > 1 && (
        <svg width={w} height={h} style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen' }}>
          {trail.slice(1).map((p, i) => (
            <line key={i} x1={trail[i].x} y1={trail[i].y} x2={p.x} y2={p.y} stroke={`rgba(230,255,120,${(i / trail.length) * 0.55})`} strokeWidth={(r / k) * 1.4 * (i / trail.length)} strokeLinecap="round" style={{ filter: 'blur(6px)' }} />
          ))}
        </svg>
      )}
      {tx && <ThreeCanvas width={w} height={h} camera={{ position: [0, 0, dist], fov }} shadows gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.2 }} style={{ position: 'absolute', inset: 0 }}>
        <ambientLight intensity={0.15} />
        <directionalLight position={[-4, 6, 8]} intensity={3.2} color="#fff4e2" castShadow />
        <directionalLight position={[6, -2, -4]} intensity={1.2} color="#aac8ff" />
        <BallMesh tx={tx} pos={[wx, wy, z]} rot={rot} r={r} />
        {shadowY !== undefined && (
          <mesh position={[wx, -(shadowY - h / 2) * k, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[40, 40]} /><shadowMaterial opacity={0.55} />
          </mesh>
        )}
      </ThreeCanvas>}
    </div>
  );
};

/* ───────────── Glass project windows → shatter → shards pulled magnetically into the POWER mark ───────────── */
// sample target points inside the POWER mark (rounded square with a P cut-out), in a 100x100 box
const markTargets = (n: number) => {
  const pts: [number, number][] = [];
  const c = document.createElement('canvas'); c.width = c.height = 100;
  const g = c.getContext('2d')!; g.fillStyle = '#fff';
  g.fill(new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z'), 'evenodd');
  const d = g.getImageData(0, 0, 100, 100).data;
  let i = 0, guard = 0;
  while (pts.length < n && guard < 200000) {
    const x = rand(i * 2 + 1) * 100, y = rand(i * 2 + 2) * 100; i++; guard++;
    if (d[(Math.floor(y) * 100 + Math.floor(x)) * 4 + 3] > 128) pts.push([x, y]);
  }
  return pts;
};

type Shard = { ox: number; oy: number; panel: number; size: number; tx: number; ty: number; vx: number; vy: number; vz: number; spin: [number, number, number]; u: number; v: number };

const ShardField: React.FC<{ f: number; tex: THREE.Texture[]; panels: { x: number; y: number; w: number; h: number; ry: number }[]; impact: number; assemble: [number, number]; settle: number }> = ({ f, tex, panels, impact, assemble, settle }) => {
  const N = 18; // shards per panel row (grid N x 11)
  const shards = useMemo(() => {
    const out: Shard[] = [];
    const targets = markTargets(panels.length * N * 11);
    let ti = 0;
    panels.forEach((p, pi) => {
      const cols = N, rows = 11;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const u = (c + 0.5) / cols, v = (r + 0.5) / rows;
        const ox = p.x + (u - 0.5) * p.w, oy = p.y + (0.5 - v) * p.h;
        const tg = targets[ti++ % targets.length];
        const k = out.length;
        out.push({ ox, oy, panel: pi, size: p.w / cols, tx: (tg[0] - 50) * 0.045, ty: (50 - tg[1]) * 0.045, vx: ox * 0.6 + (rand(k * 3) - 0.5) * 3, vy: oy * 0.6 + (rand(k * 3 + 1) - 0.5) * 3, vz: 2 + rand(k * 5) * 6, spin: [rand(k) * 8, rand(k + 1) * 8, rand(k + 2) * 8], u, v });
      }
    });
    return out;
  }, [panels.length]);
  const geos = useMemo(() => shards.map((s) => {
    const g = new THREE.PlaneGeometry(s.size * 1.02, (panels[s.panel].h / 11) * 1.02);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const cols = N, rows = 11;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, s.u - 0.5 / cols + uv.getX(i) / cols, 1 - (s.v + 0.5 / rows) + uv.getY(i) / rows);
    return g;
  }), [shards]);
  const mats = useMemo(() => tex.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.2, metalness: 0.3, transparent: true, side: THREE.DoubleSide, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.55 })), [tex]);
  const crimson = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e31737', roughness: 0.35, metalness: 0.5, emissive: new THREE.Color('#690e22'), emissiveIntensity: 0.6, side: THREE.DoubleSide }), []);
  return (
    <group>
      {shards.map((s, i) => {
        const t = Math.max(0, f - impact) / 30; // seconds after the click
        const a0 = assemble[0], a1 = assemble[1];
        const pull = Math.min(1, Math.max(0, (f - a0) / (a1 - a0)));
        const pe = pull < 1 ? 1 - Math.pow(1 - pull, 3) : 1; // magnetic ease-out
        const delay = rand(i * 9) * 0.15;
        const te = Math.max(0, t - delay);
        // burst outward (decelerating), then magnetic pull to the mark
        const bx = s.ox + s.vx * (1 - Math.exp(-te * 2.2)) * 0.5, by = s.oy + s.vy * (1 - Math.exp(-te * 2.2)) * 0.5, bz = s.vz * (1 - Math.exp(-te * 2.2));
        const x = bx + (s.tx - bx) * pe, y = by + (s.ty - by) * pe, z = bz * (1 - pe);
        const spin = (1 - pe) * te;
        const flatten = f > settle ? 1 : 0;
        const sc = f < impact ? 1 : 1 - 0.55 * pe;
        const mat = pe > 0.92 ? crimson : mats[s.panel];
        return <mesh key={i} geometry={geos[i]} material={mat} position={f < impact ? [s.ox, s.oy, 0] : [x, y, z]} rotation={f < impact ? [0, panels[s.panel].ry, 0] : [s.spin[0] * spin * (1 - flatten), s.spin[1] * spin * (1 - flatten), s.spin[2] * spin * (1 - flatten)]} scale={sc} />;
      })}
    </group>
  );
};

const ShatterInner: React.FC<{ f: number; tex: THREE.Texture[]; impact: number; assemble: [number, number]; settle: number }> = ({ f, tex, impact, assemble, settle }) => {
  const panels = [
    { x: -3.6, y: 0.6, w: 4.6, h: 2.9, ry: 0.25 },
    { x: 0.2, y: -0.2, w: 5.2, h: 3.25, ry: 0 },
    { x: 3.9, y: 0.8, w: 4.4, h: 2.75, ry: -0.25 },
  ];
  return <ShardField f={f} tex={tex} panels={panels.slice(0, tex.length)} impact={impact} assemble={assemble} settle={settle} />;
};

export const ShatterToLogo: React.FC<{ w: number; h: number; srcs: string[]; impact: number; assemble: [number, number]; settle: number; camZ?: number }> = ({ w, h, srcs, impact, assemble, settle, camZ = 13 }) => {
  const f = useCurrentFrame();
  const shake = f >= impact && f < impact + 6 ? (rand(f) - 0.5) * 0.12 : 0;
  const tex = useTex(srcs.map((s) => staticFile(s)));
  if (!tex) return null;
  return (
    <ThreeCanvas width={w} height={h} camera={{ position: [shake, shake * 0.6, camZ], fov: 40 }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}>
      <color attach="background" args={['#000']} />
      <ambientLight intensity={0.6} />
      <pointLight position={[0, 0, 6]} intensity={f >= impact ? 60 * Math.exp(-(f - impact) / 10) + 8 : 8} color="#ffffff" />
      <directionalLight position={[-5, 5, 6]} intensity={1.6} />
      <ShatterInner f={f} tex={tex} impact={impact} assemble={assemble} settle={settle} />
    </ThreeCanvas>
  );
};
