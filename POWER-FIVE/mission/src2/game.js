// MISSION PASSED v2, stage A: the original gameplay, rendered as frame sequences (pass, i) -> 1920x1080 JPEG. Stage B (film.js) composites them into the stream layout and onto the real monitor.
import * as W3 from './world.js';
import { gameHUD } from './hud.js';
const { W, H, cv } = W3; let C, b, out, ox;
const S_T = 1.667, T_AIR = .85;
export const PASSES = { stream: 118, clip: 68, cal: 68, drop: 35, aerial: 44 };
async function boot() { C = await (await fetch('cues.json')).json(); b = C.b; for (const f of ['400 40px An', '600 40px BC', '700 40px BC', '400 40px Bu']) await document.fonts.load(f); await document.fonts.ready; out = document.getElementById('c'); ox = out.getContext('2d'); await W3.init(C); }
async function gframe(pass, i, q) { let sc, hud = {}, t;
  if (pass == 'stream') { t = C.STREAM + i / 30; let s; if (t < C.JUMP) s = t - C.STREAM; else if (t < C.LAND) { const u = (t - C.JUMP) / (C.LAND - C.JUMP); s = S_T + T_AIR * (u + .6 * Math.sin(2 * Math.PI * u) / (2 * Math.PI)); } else s = S_T + T_AIR + (t - C.LAND); sc = { kind: 'jump', t, s }; hud = { v: t < C.JUMP ? .5 + .08 * Math.sin(t * 5) : .58 + .42 * Math.min(1, (t - C.JUMP) / .5), target: [-3, -300] }; }
  if (pass == 'clip') { t = C.MS[1] + i / 30; sc = { kind: 'jump', t, s: S_T - .06 + (i / 67) * (T_AIR + .4), clip: 1 }; hud = null; }
  if (pass == 'cal') { t = C.MS[4] + i / 30; sc = { kind: 'cal', t, u: i / 30 / b }; hud = { target: [0, -72] }; }
  if (pass == 'drop') { t = C.MS[5] + i / 30; sc = { kind: 'drop', t, u: i / 30 / b }; hud = { target: [-40, -74] }; }
  if (pass == 'aerial') { t = C.SIX + i / 30; sc = { kind: 'aerial', t, u: i / 30 / b }; hud = {}; }
  if (pass == 'cruise') { t = 0; sc = { kind: 'cruise', t: i / 30, u: i / 30 / b, tod: .38 }; hud = { stars: 0, v: .55 + .1 * Math.sin(i / 9), target: [0, -200] }; }
  const T0 = performance.now(); const r = await W3.render(sc); const T1 = performance.now(); ox.drawImage(W3.GLc, 0, 0); ox.getImageData(0, 0, 1, 1); const T2 = performance.now(); if (hud) gameHUD(ox, C, t, r.mm, hud); const T3 = performance.now();
  if (pass == 'drop') window.__chips = r.chips;
  const d = out.toDataURL('image/jpeg', q || .94); if (window.TIMING) console.error(`TIME ${pass} render ${(T1 - T0) | 0} readback ${(T2 - T1) | 0} hud ${(T3 - T2) | 0} jpeg ${(performance.now() - T3) | 0}`); return d; }
window.TIMING = location.hash.includes('lax'); window.boot = boot; window.gframe = gframe; window.chips = () => window.__chips;
