// BTB trailer copy of POWER-LAUNCH-FILM/src/v8/glass.js (original untouched). Added: opts.live (0/1) = after the first light sweep,
// a softer sweep repeats every opts.loop seconds and the warm glow under the glass breathes, so the settled mark never sits still.
// POWER v8.4 liquid-glass P-mark (WebGL1 fragment shader; deterministic: drawn from timeline time only).
// The P-mark is an analytic SDF of the official vector: rounded square (0..100, r30) minus the P
// (polygon 34,22 30,80 40,80 47,60 58,60 58,22 + bowl circle (58,41) r19.5), with the red dot (82,82) r9 as a red glass bead.
// Liquid formation: 6 droplets fly in and smooth-merge into the slab while it grows; a decaying wobble settles it.
// Look: refraction + magnification of the backdrop, chromatic dispersion, fresnel rim, specular, light sweep,
// soft drop shadow, warm caustic glow under the glass. Backdrop: the previous shot's last frame (sharp -> blurred) -> ink + red blooms.
window.POWERGlass = function (canvas, opts) {
  const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
  const FS = `precision highp float;
  uniform vec2 uRes; uniform float uT; uniform sampler2D uA; uniform sampler2D uB;
  uniform float uForm0, uForm1, uSet1, uSw0, uSw1, uBgFade0, uBgFade1, uLive, uLoop; uniform vec3 uBox; // box: cx, cy (px, top-left origin), size px
  float sdRoundBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
  float cross_(vec2 p, vec2 a, vec2 b){ return ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) ? -1.0 : 1.0; }
  float sdPoly(vec2 p){
    vec2 v0 = vec2(34.,22.), v1 = vec2(30.,80.), v2 = vec2(40.,80.), v3 = vec2(47.,60.), v4 = vec2(58.,60.), v5 = vec2(58.,22.);
    float d = sdSeg(p, v0, v1); d = min(d, sdSeg(p, v1, v2)); d = min(d, sdSeg(p, v2, v3)); d = min(d, sdSeg(p, v3, v4)); d = min(d, sdSeg(p, v4, v5)); d = min(d, sdSeg(p, v5, v0));
    // inside test (even-odd crossings)
    float s = 1.0;
    s *= cross_(p, v0, v1); s *= cross_(p, v1, v2); s *= cross_(p, v2, v3); s *= cross_(p, v3, v4); s *= cross_(p, v4, v5); s *= cross_(p, v5, v0);
    return s * d; }
  float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
  float ease(float x){ x = clamp(x, 0.0, 1.0); return 1.0 - pow(1.0 - x, 3.0); }
  float slab(vec2 q){ float dBox = sdRoundBox(q - 50.0, vec2(50.0), 30.0); float dP = min(sdPoly(q), length(q - vec2(58.0, 41.0)) - 19.5); return max(dBox, -dP); }
  float field(vec2 q){
    float f = clamp((uT - uForm0) / (uForm1 - uForm0), 0.0, 1.0);
    // decaying liquid wobble while settling
    float w = uT > uForm0 ? exp(-4.5 * max(0.0, uT - uForm1 + 0.25)) * 2.6 * smoothstep(0.0, 0.5, f) : 0.0;
    vec2 qw = q + w * vec2(sin(q.y * 0.11 + uT * 13.0), cos(q.x * 0.12 + uT * 11.0));
    float d = slab(qw) + mix(40.0, 0.0, ease(f * 1.15));
    for (int i = 0; i < 6; i++) { float a = float(i) * 1.047 + 0.4; float r0 = 125.0 - 10.0 * float(i - 3 * (i / 3));
      float k = ease(f * 1.6 - float(i) * 0.06); vec2 tgt = vec2(50.0) + vec2(cos(a * 2.3), sin(a * 1.7)) * 22.0;
      vec2 c = mix(vec2(50.0) + vec2(cos(a), sin(a)) * r0, tgt, k);
      float rad = mix(7.0 + 3.0 * mod(float(i), 2.0), 0.0, smoothstep(0.55, 1.0, f));
      d = smin(d, length(qw - c) - rad + smoothstep(0.85, 1.0, f) * 200.0, 9.0); }
    return d; }
  float dotD(vec2 q){ float f = clamp((uT - uForm1 + 0.15) / 0.35, 0.0, 1.0); float r = 9.0 * (f < 1.0 ? ease(f) * (1.0 + 0.25 * sin(f * 9.0) * (1.0 - f)) : 1.0); return length(q - vec2(82.0, 82.0)) - r; }
  vec3 inkBg(vec2 uv, float t){
    vec3 c = vec3(0.043, 0.043, 0.051);
    vec2 b1 = vec2(0.30 + 0.06 * sin(t * 0.7), 0.42 + 0.05 * cos(t * 0.5)), b2 = vec2(0.74 + 0.05 * cos(t * 0.6), 0.62 + 0.06 * sin(t * 0.8)), b3 = vec2(0.52, 0.18 + 0.03 * sin(t));
    c += vec3(0.89, 0.09, 0.22) * 0.85 * exp(-dot(uv - b1, uv - b1) / 0.035);
    c += vec3(1.0, 0.25, 0.20) * 0.55 * exp(-dot(uv - b2, uv - b2) / 0.025);
    c += vec3(1.0, 0.72, 0.45) * 0.28 * exp(-dot(uv - b3, uv - b3) / 0.02);
    c += 0.012 * vec3(1.0, 0.7, 0.7) * smoothstep(0.2, 1.0, sin((uv.x * 1.7 + uv.y) * 9.0 + t * 1.2)); c += vec3(0.25, 0.32, 0.55) * 0.18 * exp(-dot(uv - vec2(0.15, 0.85), uv - vec2(0.15, 0.85)) / 0.05);   // faint light streaks (gives the glass something to bend)
    return c; }
  vec3 bg(vec2 uv){
    float t = uT; vec2 u = clamp(uv, 0.0, 1.0);
    vec2 uz = (u - 0.5) * (1.0 - 0.05 * clamp((t - uBgFade0) / 2.0, 0.0, 1.0)) + 0.5;      // slow push-in of the footage behind the glass
    vec3 a = texture2D(uA, uz).rgb, b = texture2D(uB, uz).rgb;   // image row 0 = top = uv.y 0 (UNPACK_FLIP_Y false)
    float sb = smoothstep(uBgFade0 - 0.6, uBgFade0, t), fi = smoothstep(uBgFade0, uBgFade1, t);
    vec3 foot = mix(a, b * 0.75, sb);
    return mix(foot, inkBg(u, t) + b * 0.18, fi); }
  void main(){
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); vec2 uv = px / uRes;
    vec2 q = (px - (uBox.xy - uBox.z * 0.5)) / uBox.z * 100.0; float u2px = uBox.z / 100.0;
    float F = min(field(q), dotD(q));
    vec3 col = bg(uv);
    // soft drop shadow + warm caustic under the glass
    float Fs = min(field(q - vec2(0.0, 7.0)), dotD(q - vec2(0.0, 7.0)));
    col *= 1.0 - 0.45 * exp(-max(Fs, 0.0) / 7.0) * step(0.0, F) * smoothstep(uForm0, uForm1, uT);
    float Fc = field(q - vec2(-3.0, 13.0));
    col += vec3(1.0, 0.42, 0.38) * 0.22 * (1.0 + uLive * 0.45 * sin((uT - uSet1) * 2.3) * smoothstep(uSet1, uSet1 + 0.6, uT)) * exp(-max(Fc, 0.0) / 9.0) * step(0.0, F) * smoothstep(uForm1 - 0.2, uSet1, uT);
    if (F < 1.0) {
      float e = 0.6; float B = 15.0;
      float s0 = clamp(-F / B, 0.0, 1.0);
      float hx = clamp(-min(field(q + vec2(e, 0.0)), dotD(q + vec2(e, 0.0))) / B, 0.0, 1.0) - clamp(-min(field(q - vec2(e, 0.0)), dotD(q - vec2(e, 0.0))) / B, 0.0, 1.0);
      float hy = clamp(-min(field(q + vec2(0.0, e)), dotD(q + vec2(0.0, e))) / B, 0.0, 1.0) - clamp(-min(field(q - vec2(0.0, e)), dotD(q - vec2(0.0, e))) / B, 0.0, 1.0);
      float prof = sqrt(max(0.0, 1.0 - (1.0 - s0) * (1.0 - s0)));
      float dp = (1.0 - s0) / max(prof, 0.08);                                  // slope of the rounded bevel
      vec3 n = normalize(vec3(-hx * dp * 4.0, -hy * dp * 4.0, 1.0));
      vec2 toC = (uBox.xy - px) / uRes;
      vec2 off = n.xy * 0.16 + toC * 0.16 * prof;                               // edge refraction + central magnification
      vec3 g;
      g.r = bg(uv - off * 1.00).r; g.g = bg(uv - off * 1.08).g; g.b = bg(uv - off * 1.17).b;   // chromatic dispersion
      g = g * 1.06 + 0.035;
      float fres = pow(1.0 - n.z, 2.2);
      vec3 L = normalize(vec3(-0.55, -0.65, 0.55)); vec3 R = reflect(vec3(0.0, 0.0, -1.0), n);
      float spec = pow(max(dot(R, L), 0.0), 40.0) * 1.4 + pow(max(dot(R, normalize(vec3(0.6, 0.5, 0.7))), 0.0), 18.0) * 0.35;
      g += vec3(1.0) * (fres * 0.85 + spec);
      g *= 1.0 - 0.18 * (1.0 - prof) * (1.0 - fres);                            // soft inner shadow just inside the rim
      float rim = smoothstep(1.4, 0.0, abs(F + 0.7)) * 0.55; g += rim;            // bright specular rim line
      float sw = clamp((uT - uSw0) / (uSw1 - uSw0), 0.0, 1.0);
      float band = (q.x + q.y) - mix(-60.0, 260.0, sw); g += vec3(1.0, 0.97, 0.92) * 0.55 * exp(-band * band / 140.0) * step(0.001, sw) * step(sw, 0.999);
      if (uLive > 0.5 && uT > uSw1) { float s2 = fract((uT - uSw1) / uLoop); float b2 = (q.x + q.y) - mix(-70.0, 270.0, s2 * 1.6); g += vec3(1.0, 0.95, 0.9) * 0.30 * exp(-b2 * b2 / 220.0) * step(s2 * 1.6, 1.0); g += vec3(1.0, 0.5, 0.45) * 0.035 * sin((uT - uSw1) * 2.9 + q.x * 0.05); }
      float dd = dotD(q); if (dd < 0.0) { float sd = clamp(-dd / 9.0, 0.0, 1.0); vec3 rr = bg(uv - off * 1.4) * vec3(1.0, 0.18, 0.25) * 1.6 + vec3(0.89, 0.09, 0.22) * 0.55; g = mix(g, rr + vec3(1.0) * (pow(1.0 - sd, 3.0) * 0.6 + pow(max(dot(R, L), 0.0), 30.0) * 1.2), 0.9); }
      float a = clamp(0.5 - F * u2px / 1.2, 0.0, 1.0);
      col = mix(col, g, a);
    }
    gl_FragColor = vec4(col, 1.0); }`;
  function sh(t, src) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const lp = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n);
  function tex(img, unit) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); }
  tex(opts.imgA, 0); tex(opts.imgB, 1);
  gl.uniform1i(U("uA"), 0); gl.uniform1i(U("uB"), 1); gl.uniform2f(U("uRes"), canvas.width, canvas.height);
  gl.uniform3f(U("uBox"), opts.box[0], opts.box[1], opts.box[2]);
  gl.uniform1f(U("uLive"), opts.live ? 1.0 : 0.0); gl.uniform1f(U("uLoop"), opts.loop || 1.6);
  ["Form0", "Form1", "Set1", "Sw0", "Sw1", "BgFade0", "BgFade1"].forEach((k) => gl.uniform1f(U("u" + k), opts[k[0].toLowerCase() + k.slice(1)]));
  gl.viewport(0, 0, canvas.width, canvas.height);
  return { draw(t) { gl.uniform1f(U("uT"), t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
};
