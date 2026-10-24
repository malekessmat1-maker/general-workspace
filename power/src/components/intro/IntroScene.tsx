"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { drawCard, drawMark, CARD_TEX_W, CARD_TEX_H, type CardKind } from "@/lib/artwork";
import { CARD_W, cardGeometries, folderGeometries, radialTexture, sheenTexture } from "./geometry";

export type Quality = "high" | "low";

export interface IntroSceneHandle {
  play: () => void;
  skip: () => void;
}

export interface IntroSceneProps {
  quality: Quality;
  handleRef: Ref<IntroSceneHandle>;
  onReady: () => void;
  onHover: (hovered: boolean) => void;
  onOpen: () => void;
  onMaterialize: () => void;
  onComplete: () => void;
}

const KINDS: CardKind[] = ["editing", "motion", "growth"];

// Card resting poses inside the folder (folder-local space).
const CARD_IN_FOLDER: { pos: [number, number, number]; rotZ: number }[] = [
  { pos: [-0.66, -0.02, 0.13], rotZ: 0.17 },
  { pos: [0.02, 0.2, 0.23], rotZ: -0.02 },
  { pos: [0.68, -0.04, 0.18], rotZ: -0.15 },
];
// Order in which the cards leave the folder (centre first, then the sides).
const FLIGHT_ORDER = [1, 0, 2];
// Lateral spread direction for each card's flight curve.
const SPREAD = [-1, 0.15, 1];

interface CameraRig {
  px: number;
  py: number;
  pz: number;
  tx: number;
  ty: number;
  tz: number;
  fov: number;
}

function cameraPresets(aspect: number): { idle: CameraRig; final: CameraRig } {
  const portrait = aspect < 0.85;
  const fov = portrait ? 40 : 32;
  // Portrait screens need more distance so the folder keeps its 3/4 silhouette at full width.
  const dist = portrait ? Math.max(8.4, 6.5 / Math.min(1, aspect * 1.25)) : aspect < 1.25 ? 9 : 8.1;
  const idle = { px: 0, py: 1.3, pz: dist, tx: 0, ty: 0.3, tz: 0, fov };
  const final = { px: 0, py: 8, pz: dist - 0.6, tx: 0, ty: 8, tz: 0, fov };
  return { idle, final };
}

function makeTexture(draw: (ctx: CanvasRenderingContext2D, c: HTMLCanvasElement) => void, w: number, h: number, gl: THREE.WebGLRenderer) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  draw(ctx, c);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const cubic = (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, t: number, out: THREE.Vector3) => {
  const u = 1 - t;
  return out
    .copy(p0)
    .multiplyScalar(u * u * u)
    .addScaledVector(p1, 3 * u * u * t)
    .addScaledVector(p2, 3 * u * t * t)
    .addScaledVector(p3, t * t * t);
};

function Scene({ quality, handleRef, onReady, onHover, onOpen, onMaterialize, onComplete }: IntroSceneProps) {
  const { gl, scene, camera, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;

  const outer = useRef<THREE.Group>(null!);
  const inner = useRef<THREE.Group>(null!);
  const hinge = useRef<THREE.Group>(null!);
  const cardRefs = useRef<(THREE.Group | null)[]>([]);
  const sheenRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  const geo = useMemo(() => ({ ...folderGeometries(), ...cardGeometries() }), []);
  const textures = useMemo(() => {
    const cards = KINDS.map((k) => makeTexture((ctx) => drawCard(ctx, k, CARD_TEX_W, CARD_TEX_H), CARD_TEX_W, CARD_TEX_H, gl));
    const back = makeTexture(
      (ctx, c) => {
        const g = ctx.createLinearGradient(0, 0, c.width, c.height);
        g.addColorStop(0, "#1b1b20");
        g.addColorStop(1, "#08080a");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.save();
        ctx.translate(c.width * 0.36, c.height * 0.46);
        ctx.globalAlpha = 0.9;
        const mark = document.createElement("canvas");
        mark.width = 240;
        mark.height = 240;
        drawMark(mark.getContext("2d")!, 240, "#e31737", false);
        ctx.drawImage(mark, 0, 0, c.width * 0.28, c.width * 0.28);
        ctx.restore();
      },
      432,
      600,
      gl,
    );
    const mark = makeTexture((ctx) => drawMark(ctx, 120, "#ffffff", true), 640, 140, gl);
    const glow = radialTexture("rgba(227,23,55,0.14)", "rgba(227,23,55,0)");
    const shadow = radialTexture("rgba(40,6,12,0.55)", "rgba(40,6,12,0)");
    const sheens = KINDS.map(() => sheenTexture());
    return { cards, back, mark, glow, shadow, sheens };
  }, [gl]);

  const mats = useMemo(() => {
    const front =
      quality === "high"
        ? new THREE.MeshPhysicalMaterial({
            color: "#ff9aa9",
            transmission: 1,
            roughness: 0.34,
            thickness: 0.45,
            ior: 1.38,
            attenuationColor: new THREE.Color("#e31737"),
            attenuationDistance: 0.75,
            clearcoat: 1,
            clearcoatRoughness: 0.12,
            specularIntensity: 1,
            envMapIntensity: 1.3,
          })
        : new THREE.MeshPhysicalMaterial({
            color: "#ef3a56",
            transparent: true,
            opacity: 0.72,
            roughness: 0.22,
            clearcoat: 1,
            clearcoatRoughness: 0.15,
            envMapIntensity: 1.3,
            depthWrite: false,
          });
    const back = new THREE.MeshPhysicalMaterial({
      color: "#b80f2b",
      roughness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.18,
      sheen: 0.6,
      sheenColor: new THREE.Color("#ff6b81"),
      envMapIntensity: 1.1,
    });
    const spine = back.clone();
    spine.side = THREE.DoubleSide;
    spine.color = new THREE.Color("#9e0c25");
    const body = new THREE.MeshStandardMaterial({ color: "#101013", roughness: 0.35, metalness: 0.2 });
    return { front, back, spine, body };
  }, [quality]);

  const hoverRef = useRef(false);
  // Mutable animation state — tweened by GSAP, applied every frame.
  const st = useRef({
    phase: "idle" as "idle" | "playing" | "done",
    t0: 0,
    mouse: new THREE.Vector2(),
    mouseSmooth: new THREE.Vector2(),
    drag: { yaw: 0, pitch: 0, active: false, lastX: 0, lastY: 0 },
    parallax: 1,
    hover: 0,
    cam: { ...cameraPresets(size.width / size.height).idle },
    folder: { y: 0, tilt: 0, scale: 1, open: 0, press: 0 },
    cards: KINDS.map(() => ({ rise: 0, fly: 0, sheen: 0 })),
    start: KINDS.map(() => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: 1 })),
    tl: null as gsap.core.Timeline | null,
    materialized: false,
  });

  // Keep idle framing responsive until the sequence starts.
  useEffect(() => {
    if (st.current.phase === "idle") Object.assign(st.current.cam, cameraPresets(size.width / size.height).idle);
  }, [size.width, size.height]);

  useEffect(() => {
    scene.background = new THREE.Color("#f7f7f7");
    const onMove = (e: PointerEvent) => {
      st.current.mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      const d = st.current.drag;
      if (d.active && st.current.phase === "idle") {
        d.yaw = THREE.MathUtils.clamp(d.yaw + (e.clientX - d.lastX) * 0.006, -0.7, 0.7);
        d.pitch = THREE.MathUtils.clamp(d.pitch + (e.clientY - d.lastY) * 0.003, -0.25, 0.3);
        d.lastX = e.clientX;
        d.lastY = e.clientY;
      }
    };
    const onUp = () => {
      const d = st.current.drag;
      if (!d.active) return;
      d.active = false;
      gsap.to(d, { yaw: 0, pitch: 0, duration: 1.4, ease: "elastic.out(1, 0.55)" });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    onReady();
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      st.current.tl?.kill();
      scene.background = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geo).forEach((g) => g.dispose());
      textures.cards.forEach((t) => t.dispose());
      [textures.back, textures.mark, textures.glow, textures.shadow, ...textures.sheens].forEach((t) => t.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [geo, textures, mats]);

  /** World-space pose for each card so its projection matches its DOM slot exactly at the final camera. */
  const finalTargets = () => {
    const { final } = cameraPresets(size.width / size.height);
    const depth = final.pz - final.tz;
    const halfH = Math.tan(THREE.MathUtils.degToRad(final.fov / 2)) * depth;
    const halfW = halfH * (size.width / size.height);
    return KINDS.map((k) => {
      const el = document.querySelector<HTMLElement>(`[data-card-slot="${k}"]`);
      const r = el?.getBoundingClientRect() ?? new DOMRect(size.width / 2 - 100, size.height / 2 - 140, 200, 278);
      const rot = parseFloat(el?.dataset.restRot ?? "0");
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const pos = new THREE.Vector3(final.px + ((cx / size.width) * 2 - 1) * halfW, final.py + (-(cy / size.height) * 2 + 1) * halfH, final.tz);
      const scale = ((r.width / size.width) * 2 * halfW) / CARD_W;
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, THREE.MathUtils.degToRad(-rot)));
      return { pos, scale, quat };
    });
  };

  const play = () => {
    const s = st.current;
    if (s.phase !== "idle") return;
    s.phase = "playing";
    onOpen();
    // Detach cards from the folder, preserving their world transforms.
    outer.current.updateWorldMatrix(true, true);
    cardRefs.current.forEach((g, i) => {
      if (!g) return;
      scene.attach(g);
      s.start[i].pos.copy(g.position);
      s.start[i].quat.copy(g.quaternion);
      s.start[i].scale = g.scale.x;
    });
    const { idle, final } = cameraPresets(size.width / size.height);
    const tl = gsap.timeline({
      onComplete: () => {
        s.phase = "done";
        onComplete();
      },
    });
    s.tl = tl;
    // Test hook: lets automated visual QA scrub the timeline deterministically.
    if ((window as unknown as { __POWER_INTRO_DEBUG?: boolean }).__POWER_INTRO_DEBUG) {
      (window as unknown as { __introTl?: gsap.core.Timeline }).__introTl = tl;
      tl.pause();
    }
    // Stage 1 — physical response + push-in
    tl.to(s, { parallax: 0, duration: 0.8, ease: "power2.out" }, 0);
    tl.to(s.drag, { yaw: 0, pitch: 0, duration: 0.8, ease: "power3.out" }, 0);
    tl.to(s.folder, { press: 1, duration: 0.14, ease: "power2.out" }, 0);
    tl.to(s.folder, { press: 0, duration: 0.9, ease: "elastic.out(1, 0.45)" }, 0.14);
    tl.to(s.folder, { open: 1, duration: 1.1, ease: "power3.inOut" }, 0.05);
    tl.to(s.cam, { pz: idle.pz - 1.1, py: idle.py + 0.2, ty: idle.ty + 0.35, duration: 1.15, ease: "power2.inOut" }, 0);
    // Stage 2 — cards rise out of the folder
    FLIGHT_ORDER.forEach((ci, n) => {
      tl.to(s.cards[ci], { rise: 1, duration: 1.2, ease: "power2.out" }, 0.28 + n * 0.13);
      tl.to(s.cards[ci], { sheen: 1, duration: 2.4, ease: "sine.inOut" }, 0.5 + n * 0.13);
    });
    // Stage 3 — the camera travels up through the scene; the folder falls away below
    tl.to(s.cam, { px: final.px, py: final.py, pz: final.pz, tx: final.tx, ty: final.ty, tz: final.tz, duration: 2.9, ease: "power2.inOut" }, 1.05);
    tl.to(s.folder, { y: -2.6, tilt: 0.55, scale: 0.84, duration: 2.6, ease: "power2.in" }, 1.0);
    // Stage 4 — cards separate along independent curves and settle into their DOM slots
    FLIGHT_ORDER.forEach((ci, n) => {
      tl.to(s.cards[ci], { fly: 1, duration: 3.05 - n * 0.08, ease: "power3.inOut" }, 1.1 + n * 0.16);
    });
    // Stage 5 — once the folder is out of frame the canvas turns transparent and the page materialises behind the cards
    tl.call(
      () => {
        outer.current.visible = false;
        scene.background = null;
        s.materialized = true;
        onMaterialize();
      },
      [],
      3.15,
    );
  };

  const skip = () => {
    const s = st.current;
    if (s.phase === "done") return;
    if (s.phase === "idle") play();
    s.tl?.progress(1);
  };

  useImperativeHandle(handleRef, () => ({ play, skip }));

  const tmp = useMemo(
    () => ({
      p0: new THREE.Vector3(),
      p1: new THREE.Vector3(),
      p2: new THREE.Vector3(),
      p3: new THREE.Vector3(),
      out: new THREE.Vector3(),
      qMid: new THREE.Quaternion(),
      qa: new THREE.Quaternion(),
      qb: new THREE.Quaternion(),
      e: new THREE.Euler(),
      look: new THREE.Vector3(),
    }),
    [],
  );

  useFrame((state, dt) => {
    const s = st.current;
    const t = state.clock.elapsedTime;
    s.mouseSmooth.lerp(s.mouse, 1 - Math.pow(0.0015, dt));
    const m = s.mouseSmooth;
    const par = s.parallax;

    // Camera
    if (cam.fov !== s.cam.fov) {
      cam.fov = s.cam.fov;
      cam.updateProjectionMatrix();
    }
    cam.position.set(s.cam.px + m.x * 0.32 * par, s.cam.py + m.y * 0.16 * par, s.cam.pz);
    tmp.look.set(s.cam.tx, s.cam.ty, s.cam.tz);
    cam.lookAt(tmp.look);

    // Environment reflections follow the pointer; hover brightens them.
    s.hover = THREE.MathUtils.damp(s.hover, hoverRef.current ? 1 : 0, 6, dt);
    scene.environmentRotation.set(m.y * 0.35, m.x * 0.9 + s.hover * 0.4, 0);
    scene.environmentIntensity = 1 + s.hover * 0.45;

    // Folder
    if (outer.current.visible) {
      const press = s.folder.press;
      outer.current.position.y = Math.sin(t * 0.9) * 0.07 * par + s.folder.y;
      const sc = s.folder.scale * (1 - press * 0.035);
      outer.current.scale.set(sc * (1 + press * 0.015), sc, sc);
      inner.current.rotation.set(
        // Near-frontal, level presentation; the pointer adds a gentle, premium sway.
        0.05 + m.y * -0.06 * par + s.drag.pitch + s.folder.tilt,
        -0.16 + m.x * 0.14 * par + s.drag.yaw + s.folder.open * 0.12,
        Math.sin(t * 0.6) * 0.01 * par,
      );
      hinge.current.rotation.x = 0.13 + s.folder.open * 0.36 + press * 0.05;
    }

    // Cards
    const targets = s.phase === "playing" || s.phase === "done" ? finalTargets() : null;
    cardRefs.current.forEach((g, i) => {
      if (!g) return;
      const c = s.cards[i];
      const sheen = sheenRefs.current[i];
      if (s.phase === "idle") {
        const base = CARD_IN_FOLDER[i];
        g.position.set(base.pos[0], base.pos[1] + Math.sin(t * 1.3 + i * 1.7) * 0.018 + s.hover * 0.06 * (i === 1 ? 1.4 : 1), base.pos[2]);
        g.rotation.set(0, 0, base.rotZ + Math.sin(t * 0.8 + i) * 0.012);
        if (sheen) {
          sheen.opacity = 0.18 + s.hover * 0.25;
          sheen.map!.offset.x = -m.x * 0.35 - 0.1;
        }
        return;
      }
      if (!targets) return;
      const start = s.start[i];
      const tgt = targets[i];
      // Rise: straight up out of the folder, with a slight lean back
      tmp.p0.copy(start.pos);
      tmp.p0.y += c.rise * 1.45;
      tmp.p0.z += c.rise * 0.25;
      // Flight curve: spread outward and toward the camera, then glide into the slot.
      tmp.p1.copy(start.pos).add(new THREE.Vector3(SPREAD[i] * 1.6, 2.9, 1.1));
      tmp.p2.copy(tgt.pos).add(new THREE.Vector3(SPREAD[i] * 0.35, -1.5, 1.4));
      tmp.p3.copy(tgt.pos);
      cubic(tmp.p0, tmp.p1, tmp.p2, tmp.p3, c.fly, tmp.out);
      g.position.copy(tmp.out);
      // Orientation: start → expressive mid-flight pose → camera-facing slot pose (quaternion de Casteljau)
      tmp.qa.copy(start.quat);
      tmp.e.set(-0.25 - c.rise * 0.15, SPREAD[i] * 0.75, SPREAD[i] * -0.35);
      tmp.qMid.setFromEuler(tmp.e);
      tmp.qa.slerp(tmp.qMid, c.fly);
      tmp.qb.copy(tmp.qMid).slerp(tgt.quat, c.fly);
      tmp.qa.slerp(tmp.qb, c.fly);
      // During the rise only, lean the card back slightly
      if (c.fly < 0.001) {
        tmp.qa.copy(start.quat);
        tmp.e.set(-c.rise * 0.18, 0, 0);
        tmp.qb.setFromEuler(tmp.e);
        tmp.qa.multiply(tmp.qb);
      }
      g.quaternion.copy(tmp.qa);
      const scale = THREE.MathUtils.lerp(start.scale, tgt.scale, THREE.MathUtils.smootherstep(c.fly, 0, 1));
      g.scale.setScalar(scale);
      if (sheen) {
        sheen.opacity = Math.sin(Math.PI * c.fly) * 0.55 + (1 - c.rise) * 0.15 * (1 - c.fly);
        sheen.map!.offset.x = THREE.MathUtils.lerp(-0.9, 0.9, c.sheen);
      }
    });
  });

  const setHover = (h: boolean) => {
    if (st.current.phase !== "idle") h = false;
    if (hoverRef.current === h) return;
    hoverRef.current = h;
    onHover(h);
  };

  const onFolderDown = (e: ThreeEvent<PointerEvent>) => {
    if (st.current.phase !== "idle") return;
    e.stopPropagation();
    const d = st.current.drag;
    d.active = true;
    d.lastX = e.nativeEvent.clientX;
    d.lastY = e.nativeEvent.clientY;
  };
  const onFolderClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8) return; // it was a drag-to-inspect, not a click
    e.stopPropagation();
    play();
  };

  const backFace = useMemo(() => new THREE.MeshBasicMaterial({ map: textures.back, toneMapped: false }), [textures]);

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[-3, 5, 4]} intensity={1.6} />
      <pointLight position={[0, 0.6, -1.6]} intensity={1.4} distance={5} color="#ff3a55" />
      <Environment resolution={quality === "high" ? 256 : 128} frames={1}>
        <Lightformer form="rect" intensity={2.6} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1.8} position={[-5, 1, 1]} rotation-y={Math.PI / 2} scale={[3, 6, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[5, 2, -1]} rotation-y={-Math.PI / 2} scale={[2, 8, 1]} />
        <Lightformer form="ring" intensity={1.2} color="#ff4d63" position={[2, -2, 3]} scale={2} />
        <Lightformer form="rect" intensity={0.8} position={[0, 0, -6]} scale={[10, 10, 1]} color="#ffffff" />
      </Environment>

      <group ref={outer}>
        <mesh position={[0, 0.2, -1.1]} renderOrder={-1}>
          <planeGeometry args={[4.6, 3.8]} />
          <meshBasicMaterial map={textures.glow} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        {/* Baked soft ground shadow — a live ContactShadows pass re-rendered the scene every frame. */}
        <mesh position={[0, -1.17, 0.12]} rotation-x={-Math.PI / 2} renderOrder={-1}>
          <planeGeometry args={[4.4, 1.5]} />
          <meshBasicMaterial map={textures.shadow} transparent depthWrite={false} toneMapped={false} />
        </mesh>

        <group
          ref={inner}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(true);
          }}
          onPointerOut={() => setHover(false)}
          onPointerDown={onFolderDown}
          onClick={onFolderClick}
        >
          {/* Back panel */}
          <mesh geometry={geo.back} material={mats.back} position={[0, -1.05, -0.08]} />
          {/* Spine joining both panels */}
          <mesh geometry={geo.spine} material={mats.spine} position={[0, -0.85, 0.15]} rotation={[0, 0, 0]} scale={[1.02, 1, 1.1]} />

          {/* Cards (re-parented to the scene when the folder opens) */}
          {KINDS.map((k, i) => (
            <group
              key={k}
              ref={(g) => {
                cardRefs.current[i] = g;
              }}
              position={CARD_IN_FOLDER[i].pos}
              rotation={[0, 0, CARD_IN_FOLDER[i].rotZ]}
            >
              <mesh geometry={geo.body} material={mats.body} />
              <mesh geometry={geo.face} position={[0, 0, 0.0092]}>
                <meshBasicMaterial map={textures.cards[i]} toneMapped={false} />
              </mesh>
              <mesh geometry={geo.face} position={[0, 0, 0.0098]}>
                <meshBasicMaterial
                  ref={(m) => {
                    sheenRefs.current[i] = m;
                  }}
                  map={textures.sheens[i]}
                  transparent
                  opacity={0.18}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
              <mesh geometry={geo.face} position={[0, 0, -0.0092]} rotation={[0, Math.PI, 0]} material={backFace} />
            </group>
          ))}

          {/* Front panel, hinged at the bottom edge */}
          <group ref={hinge} position={[0, -1.05, 0.36]}>
            <mesh geometry={geo.front} material={mats.front} />
            <mesh position={[-0.86, 0.26, 0.07]}>
              <planeGeometry args={[0.92, 0.2]} />
              <meshBasicMaterial map={textures.mark} transparent opacity={0.92} toneMapped={false} depthWrite={false} />
            </mesh>
          </group>
        </group>
      </group>
    </>
  );
}

export default function IntroScene(props: IntroSceneProps) {
  return (
    <Canvas
      dpr={props.quality === "high" ? [1, 1.5] : [1, 1.25]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 32, near: 0.1, far: 60, position: [0, 1.45, 7.6] }}
      style={{ position: "absolute", inset: 0, touchAction: "none" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        // The frosted front panel samples a half-resolution copy of the scene: visually identical
        // (it's blurred anyway) and a large saving on high-DPI screens.
        gl.transmissionResolutionScale = 0.5;
      }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
