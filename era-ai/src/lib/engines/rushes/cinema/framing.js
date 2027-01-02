// 7.3: exact framing for 16:9, 9:16 and 1:1. Three's PerspectiveCamera.setFocalLength(f) works on a 35 mm film gauge
// across the longer side, so for a portrait frame the vertical field is the narrow one's partner: both bounds are
// solved, and the camera stands at the larger of the two distances, so a 9:16 close-up never slices shoulders or hands.
//   filmHeight = filmGauge / max(aspect, 1)      vFOV = 2·atan(0.5·filmHeight / f)      hFOV = 2·atan(tan(vFOV/2)·aspect)
//   d_req = max(H_sub / (2·φ·tan(vFOV/2)), W_sub / (2·φ·tan(hFOV/2)))
// Eyes go on the upper third (RP_y = 33.3 %, tolerance 30–36 %).

export const FILM_GAUGE = 35;
export const RP_Y = 1 / 3;

/** Vertical and horizontal fields of view (radians) for a focal length (mm) and aspect (w / h). */
export function fovs(focalMm, aspect, filmGauge = FILM_GAUGE) {
  const filmHeight = filmGauge / Math.max(aspect, 1);
  const v = 2 * Math.atan((0.5 * filmHeight) / focalMm);
  const h = 2 * Math.atan(Math.tan(v / 2) * aspect);
  return { v, h, filmHeight };
}

/** The distance at which a subject H × W (m) fills φ of the frame in both directions; { d, dV, dH, limiting }. */
export function requiredDistance({ H, W, phi = 0.85, focalMm, aspect }) {
  const f = fovs(focalMm, aspect);
  const dV = H / (2 * phi * Math.tan(f.v / 2)), dH = W / (2 * phi * Math.tan(f.h / 2));
  return { d: Math.max(dV, dH), dV, dH, limiting: dH > dV ? 'width' : 'height', ...f };
}

/**
 * Shot sizes as the part of a standing person that must be in the frame, in metres for a 1.75 m adult (scaled by
 * height): H from the bottom of the frame to the top of the head (with headroom), W across (shoulders, elbows).
 */
export const SHOT_SIZES = {
  ECU: { H: 0.2, W: 0.22, bottom: 0.1, focal: 85 },
  CU: { H: 0.42, W: 0.5, bottom: 0.3, focal: 70 },
  MCU: { H: 0.68, W: 0.62, bottom: 0.56, focal: 50 },
  MS: { H: 1.0, W: 0.78, bottom: 0.86, focal: 40 },
  MLS: { H: 1.38, W: 0.9, bottom: 1.24, focal: 35 },
  WS: { H: 2.2, W: 1.4, bottom: 1.9, focal: 28 },
  EWS: { H: 5.5, W: 7, bottom: 2.6, focal: 24 },
};
export const SIZE_ORDER = ['ECU', 'CU', 'MCU', 'MS', 'MLS', 'WS', 'EWS'];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Where a world point lands on screen for a camera { position, target, focalMm } and aspect: { x, y } in 0..1 (y down). */
export function projectToScreen(cam, p, aspect) {
  const f = fovs(cam.focalMm || cam.focalLengthMm, aspect);
  const fwd = norm(sub(cam.target, cam.position));
  const right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
  const v = sub(p, cam.position), z = dot(v, fwd);
  if (z <= 1e-6) return { x: NaN, y: NaN, behind: true };
  const x = dot(v, right) / z / Math.tan(f.h / 2), y = dot(v, up) / z / Math.tan(f.v / 2);
  return { x: 0.5 + x / 2, y: 0.5 - y / 2, depth: z };
}

/**
 * Frame a subject: `eye` (world eye point), `heightM` (the person's height), `facing` (unit vector the subject faces in
 * the floor plane), size, focal (mm), aspect, `angleDeg` (camera around the subject from straight-on, + toward the
 * subject's left), `side` (the 180° half-plane, ±1, used by over-the-shoulder), `phi`. The camera sits at the required
 * distance, at eye height, and aims so the eyes sit on the upper third. Returns { position, target, focalLengthMm, d }.
 */
export function frameSubject({ eye, heightM = 1.75, facing = [0, 0, 1], size = 'MCU', focalMm = null, aspect = 16 / 9, angleDeg = 0, phi = 0.9, heightBias = 0 }) {
  const S = SHOT_SIZES[size] || SHOT_SIZES.MCU, k = heightM / 1.75;
  const f = focalMm || S.focal;
  const r = requiredDistance({ H: S.H * k, W: S.W * k, phi, focalMm: f, aspect });
  const a = (angleDeg * Math.PI) / 180;
  const fx = facing[0], fz = facing[2] != null ? facing[2] : facing[1];
  const dir = norm([fx * Math.cos(a) + fz * Math.sin(a), 0, -fx * Math.sin(a) + fz * Math.cos(a)]);
  // the frame's vertical centre is between the top of the head and the frame's bottom; the eyes then go to RP_y
  const headTop = eye[1] + 0.12 * k;
  const centreY = headTop - (S.H * k) / 2;
  const camY = Math.max(0.35, Math.min(eye[1] + heightBias, centreY + (size === 'WS' || size === 'EWS' ? 0.25 : 0.05)));
  const position = [eye[0] + dir[0] * r.d, camY, eye[2] + dir[2] * r.d];
  // aim: rotate the line to the eye down so the eye lands at RP_y (a third from the top)
  const fv = fovs(f, aspect).v;
  const off = Math.atan((0.5 - RP_Y) * 2 * Math.tan(fv / 2));
  const toEye = sub(eye, position), horiz = Math.hypot(toEye[0], toEye[2]);
  const pitchEye = Math.atan2(toEye[1], horiz), pitch = pitchEye - off;
  const target = [position[0] + (toEye[0] / horiz) * Math.cos(pitch) * 10, position[1] + Math.sin(pitch) * 10, position[2] + (toEye[2] / horiz) * Math.cos(pitch) * 10];
  return { position, target, focalLengthMm: f, d: r.d, limiting: r.limiting };
}

/** Which side of the line of action A→B a point is on (+1 / −1): the sign of ((B − A) × (P − A)).y. */
export function sideOf(a, b, p) { const L = sub(b, a), v = sub(p, a); const c = L[2] * v[0] - L[0] * v[2]; return c >= 0 ? 1 : -1; }
/** A point mirrored across the line of action (in the floor plane), for the 180° fix. */
export function mirrorAcross(a, b, p) {
  const L = norm([b[0] - a[0], 0, b[2] - a[2]]), v = [p[0] - a[0], 0, p[2] - a[2]], t = dot(v, L);
  const foot = [a[0] + L[0] * t, 0, a[2] + L[2] * t];
  return [2 * foot[0] - p[0], p[1], 2 * foot[2] - p[2]];
}
export { sub as vsub, add as vadd, mul as vmul, norm as vnorm, len as vlen, dot as vdot, cross as vcross };
