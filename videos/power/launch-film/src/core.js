// POWER launch film — core engine: canvases, post-processing, motion math, typography, photo treatment.
// Every frame is a pure function of time t (seconds), so the film renders deterministically and in parallel.
const RES = window.__RES__ || [1920, 1080];
const W = RES[0], H = RES[1], S = Math.min(W / 1920, H / 1080), VERT = H > W;   // S = scale vs. the 1080p design grid
const BRAND = { ink: '#0B0B0D', paper: '#F7F7F7', red: '#E31737', rose: '#FF4D63', grey: '#8B8A87', night: '#17171B', clay: '#B5562F', clayDeep: '#7A3218', warm: '#E9D9C2' };
const SANS = "'Geist'", MONO = "'Geist Mono'";
// ---------- math ----------
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, seg = (t, a, b) => cl((t - a) / (b - a));
const eOC = t => 1 - Math.pow(1 - t, 3), eIC = t => t * t * t, eIOC = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eIOS = t => -(Math.cos(Math.PI * t) - 1) / 2, eOE = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t), eIE = t => t <= 0 ? 0 : Math.pow(2, 10 * t - 10);
const hs = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const noise1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hs(i), hs(i + 1), u) * 2 - 1; };
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
const mk = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// ---------- canvases ----------
const out = document.getElementById('out'); out.width = W; out.height = H;
const comp = mk(), X = comp.getContext('2d');
const L1 = mk(), LX1 = L1.getContext('2d'), L2 = mk(), LX2 = L2.getContext('2d');
// ---------- post: grade, bloom, grain, vignette, flicker (WebGL2) ----------
const pg = out.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
const VS = `#version 300 es
in vec2 p; out vec2 vUV; void main(){ vUV = p*.5+.5; gl_Position = vec4(p,0,1); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D T; uniform vec2 R; uniform float time, grain, bloom, vig, sat, warm, flick, lift, contrast, fade, ca;
in vec2 vUV; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
vec3 bl(vec2 uv, float l){ vec2 e = vec2(1.)/R*pow(2.,l)*.7; vec3 s = textureLod(T,uv,l).rgb*.4;
  s += textureLod(T,uv+e,l).rgb*.15; s += textureLod(T,uv-e,l).rgb*.15; s += textureLod(T,uv+vec2(e.x,-e.y),l).rgb*.15; s += textureLod(T,uv+vec2(-e.x,e.y),l).rgb*.15; return s; }
void main(){
  vec2 uv = vUV, d = uv-.5; float r = dot(d,d);
  vec3 c; c.r = texture(T, uv - d*ca*r).r; c.g = texture(T, uv).g; c.b = texture(T, uv + d*ca*r).b;
  vec3 b = bl(uv,3.)*.3 + bl(uv,4.5)*.35 + bl(uv,6.)*.35; c += max(b-.45,0.)*bloom;
  float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, sat);                                   // saturation (0 = black & white)
  c = mix(c, c*vec3(1.08,1.0,.86), warm);                     // warm archival tint
  c = (c - .5)*contrast + .5;
  c = c*(1.-lift) + lift*vec3(.055,.05,.045);                 // lifted, slightly warm blacks
  c *= 1. - vig*r*1.9;
  c *= 1. - flick;                                            // projector flicker
  float n = h(gl_FragCoord.xy + fract(time*17.3)*vec2(91.,37.)) - .5; c += n*grain*(1.2 - l);
  c *= 1. - fade;
  o = vec4(clamp(c,0.,1.),1.);
}`;
function prog(g, vs, fs) {
  const mkS = (ty, src) => { const s = g.createShader(ty); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
  const p = g.createProgram(); g.attachShader(p, mkS(g.VERTEX_SHADER, vs)); g.attachShader(p, mkS(g.FRAGMENT_SHADER, fs)); g.linkProgram(p);
  const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  const loc = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0); return p;
}
const PP = prog(pg, VS, FS); pg.useProgram(PP);
const tex = pg.createTexture(); pg.bindTexture(pg.TEXTURE_2D, tex);
pg.texParameteri(pg.TEXTURE_2D, pg.TEXTURE_MIN_FILTER, pg.LINEAR_MIPMAP_LINEAR); pg.texParameteri(pg.TEXTURE_2D, pg.TEXTURE_MAG_FILTER, pg.LINEAR);
pg.texParameteri(pg.TEXTURE_2D, pg.TEXTURE_WRAP_S, pg.CLAMP_TO_EDGE); pg.texParameteri(pg.TEXTURE_2D, pg.TEXTURE_WRAP_T, pg.CLAMP_TO_EDGE); pg.pixelStorei(pg.UNPACK_FLIP_Y_WEBGL, true);
const PU = n => pg.getUniformLocation(PP, n);
function post(t, P) {
  pg.bindTexture(pg.TEXTURE_2D, tex); pg.texImage2D(pg.TEXTURE_2D, 0, pg.RGBA, pg.RGBA, pg.UNSIGNED_BYTE, comp); pg.generateMipmap(pg.TEXTURE_2D);
  pg.viewport(0, 0, W, H); pg.uniform1i(PU('T'), 0); pg.uniform2f(PU('R'), W, H); pg.uniform1f(PU('time'), t);
  for (const k of ['grain', 'bloom', 'vig', 'sat', 'warm', 'flick', 'lift', 'contrast', 'fade', 'ca']) pg.uniform1f(PU(k), P[k]);
  pg.drawArrays(pg.TRIANGLE_STRIP, 0, 4);
}
// ---------- typography ----------
function font(c, size, w = 400, fam = SANS) { c.font = `${w} ${size}px ${fam}`; }
function T(c, s, x, y, o = {}) {
  c.save(); font(c, o.size || 40, o.w || 400, o.fam || SANS); c.textAlign = o.align || 'center'; c.textBaseline = o.base || 'alphabetic';
  c.letterSpacing = (o.ls || 0) + 'px'; c.globalAlpha = o.a == null ? 1 : o.a; if (o.blur) c.filter = `blur(${o.blur}px)`;
  if (o.glow) { c.shadowColor = o.glowC || o.col; c.shadowBlur = o.glow; }
  c.fillStyle = o.col || BRAND.paper; c.fillText(s, x, y); c.restore();
}
// a line that fades and un-blurs in, then out — the film's quiet typographic language
function line(c, s, x, y, t, t0, t1, o = {}) {
  const a = seg(t, t0, t0 + (o.inDur || .9)) * (1 - seg(t, t1 - (o.outDur || .7), t1)); if (a <= 0) return;
  T(c, s, x, y + (1 - eOC(seg(t, t0, t0 + 1.2))) * (o.rise ?? 10) * S, { ...o, a: a * (o.a ?? 1), blur: (1 - a) * 6 * S });
}
// ---------- the POWER mark (vector, from the live site) ----------
const MARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
function powerLogo(c, cx, cy, size, o = {}) { // size = mark height in px; wordmark sits to the right
  c.save(); c.globalAlpha = o.a ?? 1; const col = o.col || BRAND.ink;
  font(c, size * .62, 700); c.letterSpacing = (-0.04 * size * .62) + 'px';
  const tw = c.measureText('POWER').width, gap = size * .28, total = size + gap + tw, x0 = cx - total / 2;
  c.translate(x0, cy - size / 2); c.scale(size / 100, size / 100); c.fillStyle = col; c.fill(MARK, 'evenodd'); c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = col; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('POWER', x0 + size + gap, cy + size * .03);
  c.restore();
}
// ---------- photo slots: real files when present, honest placeholders until then ----------
const IMG = {};  // slot id -> HTMLImageElement (or frames array for video)
function coverRect(iw, ih, w, h) { const s = Math.max(w / iw, h / ih); return [iw * s, ih * s]; }
// draw `img` (or a placeholder) into rect, animated from crop box A to crop box B (normalized [cx, cy, zoom]) with eased progress k
function photo(c, slot, k, A, B, o = {}) {
  const x = o.x ?? 0, y = o.y ?? 0, w = o.w ?? W, h = o.h ?? H, img = IMG[slot.id];
  const cx = lerp(A[0], B[0], k), cy = lerp(A[1], B[1], k), z = lerp(A[2], B[2], k);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (img && img.width) {
    const [cw, ch] = coverRect(img.width, img.height, w, h), sw = cw * z, sh = ch * z;
    const dx = x + w / 2 - (cx - .5) * sw - sw / 2, dy = y + h / 2 - (cy - .5) * sh - sh / 2;
    c.filter = o.filter || 'none'; c.drawImage(img, dx, dy, sw, sh);
  } else placeholder(c, slot, x, y, w, h, cx, cy, z, o);
  c.restore();
}
function placeholder(c, slot, x, y, w, h, cx, cy, z, o) {
  // a deliberately designed stand-in: the crop/move still plays so pacing can be judged
  const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, o.tone?.[0] || '#2a2420'); g.addColorStop(1, o.tone?.[1] || '#120f0d');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.save(); c.translate(x + w / 2 - (cx - .5) * w * z, y + h / 2 - (cy - .5) * h * z); c.scale(z, z);
  c.strokeStyle = 'rgba(233,217,194,0.10)'; c.lineWidth = 1 / z; const gs = 120 * S;
  for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(i * gs, -h); c.lineTo(i * gs, h); c.stroke(); c.beginPath(); c.moveTo(-w, i * gs); c.lineTo(w, i * gs); c.stroke(); }
  c.restore();
  const cxp = x + w / 2, cyp = y + h / 2;
  c.save(); c.strokeStyle = 'rgba(233,217,194,0.35)'; c.lineWidth = 1.5 * S; c.setLineDash([10 * S, 8 * S]); c.strokeRect(x + 40 * S, y + 40 * S, w - 80 * S, h - 80 * S); c.restore();
  T(c, slot.label, cxp, cyp - 6 * S, { fam: MONO, size: 30 * S, w: 500, ls: 3 * S, col: BRAND.warm, a: .9 });
  T(c, 'PLACEHOLDER · AWAITING ORIGINAL ' + (slot.video ? 'FOOTAGE' : 'PHOTOGRAPH'), cxp, cyp + 40 * S, { fam: MONO, size: 18 * S, w: 500, ls: 4 * S, col: BRAND.rose, a: .9 });
  T(c, slot.file, cxp, cyp + 74 * S, { fam: MONO, size: 15 * S, w: 400, ls: 1 * S, col: BRAND.warm, a: .5 });
}
// film texture overlays
function dust(c, t, n = 40, a = .5) {
  const f = Math.floor(t * 24); c.save(); c.fillStyle = `rgba(240,232,220,${a})`;
  for (let i = 0; i < n; i++) { if (hs(i + f * 7) > .55) continue; c.beginPath(); c.arc(hs(i * 3 + f) * W, hs(i * 5 + f * 2) * H, (.6 + hs(i + f) * 2.2) * S, 0, 7); c.fill(); }
  if (hs(f * 1.3) < .35) { c.fillStyle = `rgba(240,232,220,${a * .45})`; c.fillRect(hs(f + 9) * W, 0, 1.2 * S, H); }
  c.restore();
}
function vignette(c, k = .6) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
const bg = (c, col = '#000') => { c.fillStyle = col; c.fillRect(0, 0, W, H); };
// a gentle "lens" breath: every photo gets its own slow handheld float (never the same move twice)
function breathe(t, seed, amp = 3) { return [noise1(t * .35 + seed) * amp * S, noise1(t * .3 + seed + 40) * amp * S]; }
