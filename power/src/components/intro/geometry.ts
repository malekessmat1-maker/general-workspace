import * as THREE from "three";
import { CARD_ASPECT } from "@/lib/artwork";

export const CARD_W = 1;
export const CARD_H = CARD_W / CARD_ASPECT;
/** Corner radius as a fraction of card width — mirrored by the DOM card's border-radius. */
export const CARD_RADIUS_FRAC = 0.06;

type Pt = [x: number, y: number, r: number];

/** Polygon with individually rounded corners (quadratic fillets). Points counter-clockwise. */
export function roundedShape(points: Pt[]) {
  const shape = new THREE.Shape();
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = points[(i - 1 + n) % n];
    const [cx, cy, r] = points[i];
    const [nx, ny] = points[(i + 1) % n];
    const d1 = Math.hypot(px - cx, py - cy);
    const d2 = Math.hypot(nx - cx, ny - cy);
    const rr = Math.min(r, d1 / 2, d2 / 2);
    const ax = cx + ((px - cx) / d1) * rr;
    const ay = cy + ((py - cy) / d1) * rr;
    const bx = cx + ((nx - cx) / d2) * rr;
    const by = cy + ((ny - cy) / d2) * rr;
    if (i === 0) shape.moveTo(ax, ay);
    else shape.lineTo(ax, ay);
    shape.quadraticCurveTo(cx, cy, bx, by);
  }
  shape.closePath();
  return shape;
}

/** Rounded rectangle via true circular arcs (used where DOM parity matters). */
export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Shape geometry with UVs normalised to the shape's bounding box (0..1). */
export function planarShapeGeometry(shape: THREE.Shape, segments = 24) {
  const g = new THREE.ShapeGeometry(shape, segments);
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  }
  uv.needsUpdate = true;
  return g;
}

// Folder silhouettes (units: world metres at scale 1). Origin = bottom centre.
export const FRONT_PANEL: Pt[] = [
  [-1.4, 0, 0.22],
  [1.4, 0, 0.22],
  [1.4, 1.2, 0.17],
  [-0.02, 1.2, 0.24],
  [-0.36, 1.44, 0.24],
  [-1.4, 1.44, 0.17],
];

export const BACK_PANEL: Pt[] = [
  [-1.32, 0, 0.2],
  [1.32, 0, 0.2],
  [1.32, 2.14, 0.17],
  [0.36, 2.14, 0.15],
  [0.12, 1.95, 0.15],
  [-1.32, 1.95, 0.17],
];

export function folderGeometries() {
  const back = new THREE.ExtrudeGeometry(roundedShape(BACK_PANEL), {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 5,
    curveSegments: 16,
  });
  const front = new THREE.ExtrudeGeometry(roundedShape(FRONT_PANEL), {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 5,
    curveSegments: 16,
  });
  // Curved spine joining the panels along the bottom edge.
  const spine = new THREE.CylinderGeometry(0.2, 0.2, 2.6, 32, 1, true, Math.PI, Math.PI);
  spine.rotateZ(Math.PI / 2);
  return { back, front, spine };
}

export function cardGeometries() {
  const r = CARD_W * CARD_RADIUS_FRAC;
  const shape = roundedRect(CARD_W, CARD_H, r);
  const face = planarShapeGeometry(shape, 12);
  const body = new THREE.ExtrudeGeometry(roundedRect(CARD_W * 0.995, CARD_H * 0.995, r * 0.99), {
    depth: 0.016,
    bevelEnabled: false,
    curveSegments: 12,
  });
  body.translate(0, 0, -0.008);
  return { face, body };
}

/** Soft radial gradient texture (glow + sheen sprites). */
export function radialTexture(inner: string, outer: string, size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Diagonal light streak used as a glossy sheen on cards in flight. */
export function sheenTexture(size = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.42, "rgba(255,255,255,0)");
  g.addColorStop(0.5, "rgba(255,255,255,0.9)");
  g.addColorStop(0.56, "rgba(255,255,255,0.15)");
  g.addColorStop(0.64, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
