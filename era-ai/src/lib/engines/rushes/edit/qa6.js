// 6.0: the two-stage QA of the spec (section 8), pure. Each rule returns structured violations:
//   { ruleId, stage: 'A'|'B', severity: 'error'|'warning', message, at (seconds) | null, ids: [...], measured, threshold, autoFix }
// and every autoFix is a targeted change (fixStageA / fixStageB), never a re-edit of the whole video.
//   Stage A, before rendering, on the timeline: QA_EASE_01, QA_PACE_01, QA_SHAKE_01, QA_CAPT_01, QA_SFX_01, QA_BROLL_01.
//   Stage B, after rendering, on what the engine and FFmpeg measured: QA_VIS_01 (faces and safe zone, IoU 0),
//   QA_VIS_02 (WCAG 4.5:1), QA_VIS_03 (cropdetect active area >= 0.98), QA_VIS_04 (no unintended freeze or black),
//   QA_VIS_05 (no graphic hidden under another), QA_AUD_01 (post-AAC loudness and true peak), QA_AUD_02 (opening
//   silence, right padding at cuts, lip sync, vocal separation).
import { captionShape, captionStats, CAPTION_LIMITS } from '../engine/kit-base.js';
import { SFX_BUDGET } from './pass.js';
import { SILENCE } from './silence.js';
import { MIX_PROFILE } from '../audio/buses.js';
import { narrationWords, sceneStarts, voiceOf } from '../voice/track.js';

const normW = (w) => String(w || '').toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
/**
 * 6.1: the narration's own part of QA_AUD_02. captionSyncMs: the largest gap between a caption word made from the
 * narration and the word as the voice says it (+-15 ms at most); openingMs: when the video opens on the narration,
 * how long before its first word (150 ms at most). null when the take has no spoken narration.
 */
export function narrationChecks(tl) {
  const said = narrationWords(tl);
  if (!tl || !said.length) return null;
  const st = sceneStarts(tl);
  let worst = 0, matched = 0;
  (tl.scenes || []).forEach((s, i) => {
    for (const g of s.g || []) {
      if (g.kind !== 'caption' || !g.auto || !g.props || !String(g.props.src || '').startsWith('vo:')) continue;
      for (const w of g.props.words || []) {
        const t = st[i] + (Number(g.at) || 0) + (Number(w.t) || 0);
        let best = null;
        for (const x of said) { if (normW(x[2]) !== normW(w.w)) continue; const d = Math.abs(x[0] - t); if (d < 0.5 && (!best || d < best)) best = d; }
        if (best != null) { matched++; worst = Math.max(worst, best); }
      }
    }
  });
  // The video opens on the narration when its first line starts in the first half second and the first scene
  // carries no speaker of its own (the voice is then the first sound).
  const first = voiceOf(tl).lines.filter((l) => l.take).sort((a, b) => a.at - b.at)[0];
  // (a first line placed in the first half second is the video opening on the voice: lines only go where nobody speaks)
  const opens = !!first && first.at < 0.5;
  return { captionSyncMs: Math.round(worst * 1000), captionWords: matched, openingMs: opens ? Math.round(said[0][0] * 1000) : null, firstLine: first ? first.id : null };
}

export const QA_RULES = {
  QA_EASE_01: { stage: 'A', check: 'reject_linear_ui_easing', severity: 'error', autoFix: 'apply_preset_enter_exit' },
  QA_PACE_01: { stage: 'A', check: 'max_consecutive_metronome_zooms <= 3', severity: 'error', autoFix: 'flatten_alternating_scale' },
  QA_SHAKE_01: { stage: 'A', check: 'shake_only_when_requested && amplitude <= 3px && decays', severity: 'error', autoFix: 'remove_unrequested_shake' },
  QA_CAPT_01: { stage: 'A', check: 'caption_cps <= 20.0 && max_lines <= 2 && cpl <= ceiling', severity: 'warning', autoFix: 'condense_or_rewrap_clauses' },
  QA_SFX_01: { stage: 'A', check: 'sfx_density_per_sec <= 0.5 && no_back_to_back_identical_asset', severity: 'error', autoFix: 'prune_lowest_priority_or_swap_variant' },
  QA_BROLL_01: { stage: 'A', check: 'broll_shot_sec in [1.0, 6.0] && no_broll_in_first_0.5s_of_hook', severity: 'warning', autoFix: 'clamp_broll_shots' },
  QA_VIS_01: { stage: 'B', check: 'mediapipe_bbox_audit max_scale_text_overlap_face == 0 && text_inside_safe_zone', severity: 'error', autoFix: 'move_text_off_faces_into_safe_zone' },
  QA_VIS_02: { stage: 'B', check: 'wcag_luminance_sampler >= 4.5', severity: 'error', autoFix: 'enable_scrim_fallback' },
  QA_VIS_03: { stage: 'B', check: 'cropdetect=limit=24:round=16 active_area_ratio >= 0.98', severity: 'error', autoFix: 'remove_letterbox_fill_frame' },
  QA_VIS_04: { stage: 'B', check: 'freezedetect=n=-60dB:d=2 unintended_freeze_sec == 0 && blackdetect black_sec == 0', severity: 'error', autoFix: 'push_still_holds_close_black_gaps' },
  QA_VIS_05: { stage: 'B', check: 'no_z_occluded_graphics_or_watermarks', severity: 'warning', autoFix: 'rearrange_graphics' },
  QA_AUD_01: { stage: 'B', check: 'ebur128 post AAC integrated in [-15.5,-12.5] && TP <= -1.0 && LRA <= 9', severity: 'error', autoFix: 'remaster_six_buses' },
  QA_AUD_02: { stage: 'B', check: 'leading_silence_ms <= 150 && right_padding_ms >= 150 && abs(lip_sync_drift_ms) <= 15 && vocal_separation_db >= 12', severity: 'error', autoFix: 'trim_onset_pad_cuts_duck_music' },
};
const v = (ruleId, message, extra = {}) => ({ ruleId, stage: QA_RULES[ruleId].stage, severity: QA_RULES[ruleId].severity, autoFix: QA_RULES[ruleId].autoFix, message, at: null, ids: [], ...extra });
const r2 = (x) => Math.round(x * 100) / 100;

/** Where each scene starts on the timeline, in seconds. */
const startsOf = (tl) => { let t = 0; return (tl.scenes || []).map((s) => { const a = t; t += Number(s.len) || 0; return a; }); };

// ---- Stage A ------------------------------------------------------------------------------------------------
/** The timeline's own motion: zooms, graphics, transitions; any that asks for a linear curve (spec: banned). */
function linearOnes(tl) {
  const out = [];
  const st = startsOf(tl);
  (tl.scenes || []).forEach((s, i) => {
    for (const z of (s.a && s.a.zooms) || []) if (z.ease === 'linear') out.push({ kind: 'zoom', id: s.id, at: st[i] + (Number(z.at) || 0), ref: z });
    for (const g of s.g || []) {
      const p = g.props || {};
      if (g.kind === 'progress') continue; // a progress bar may run straight
      if (p.easing === 'linear' || p.ease === 'linear' || p.anim === 'linear') out.push({ kind: 'graphic', id: g.id, at: st[i] + (Number(g.at) || 0), ref: g });
    }
    for (const b of s.b || []) if (b.motion === 'linear' || (b.ease === 'linear' && b.motion !== 'kenburns')) out.push({ kind: 'broll', id: b.id, at: st[i] + (Number(b.at) || 0), ref: b });
  });
  // (Code in a motion module may run a progress bar or a steady drift straight, as the spec allows: it is not
  // judged by its source here; its moves are judged on the timeline.)
  return out;
}
/** Zoom moves that go in and out on a metronome: equal gaps (within 10 %) and alternating sizes, in a row. */
function metronomeRuns(tl) {
  const st = startsOf(tl);
  const zs = [];
  const cuts = [];
  (tl.scenes || []).forEach((s, i) => { for (const z of (s.a && s.a.zooms) || []) zs.push({ t: st[i] + (Number(z.at) || 0), scale: Number(z.scale) || 1, z, s }); if (s.a && s.a.autoScale) cuts.push({ t: st[i], scale: Number(s.a.scale) || 1, cut: true, s }); });
  // Eased zooms and changes of framing at cuts are each looked at as a run of their own.
  return [...runsOf(zs), ...runsOf(cuts)];
}
function runsOf(zs) {
  zs.sort((a, b) => a.t - b.t);
  const runs = [];
  let run = zs.length ? [zs[0]] : [];
  for (let k = 1; k < zs.length; k++) {
    const g1 = zs[k].t - zs[k - 1].t, g0 = run.length >= 2 ? run[run.length - 1].t - run[run.length - 2].t : g1;
    const even = Math.abs(g1 - g0) <= 0.1 * Math.max(g0, g1);
    const alt = run.length < 2 || Math.sign(zs[k].scale - run[run.length - 1].scale) !== Math.sign(run[run.length - 1].scale - run[run.length - 2].scale) || zs[k].scale !== run[run.length - 1].scale;
    if (even && alt) run.push(zs[k]); else { if (run.length > 3) runs.push(run); run = [zs[k]]; }
  }
  if (run.length > 3) runs.push(run);
  return runs;
}
/** The effects on the timeline in time order: [{ t, id, v, auto, ref, scene }]. */
function effectsOf(tl) {
  const st = startsOf(tl);
  const out = [];
  (tl.scenes || []).forEach((s, i) => { for (const x of s.sfx || []) out.push({ t: st[i] + (Number(x.at) || 0), id: String(x.s), v: Number(x.v) || 0, auto: !!x.auto, ref: x, scene: s }); });
  return out.sort((a, b) => a.t - b.t);
}

/** Stage A: the rules on a timeline before it is drawn. `media` maps id to media (with words) when known. */
export function stageA(tl, { media = null } = {}) {
  const out = [];
  if (!tl || !Array.isArray(tl.scenes)) return out;
  const st = startsOf(tl);
  const total = st.length ? st[st.length - 1] + (Number(tl.scenes[tl.scenes.length - 1].len) || 0) : 0;
  // QA_EASE_01
  const lin = linearOnes(tl);
  if (lin.length) out.push(v('QA_EASE_01', `${lin.length} move${lin.length === 1 ? '' : 's'} on a linear curve (only a progress bar or a steady Ken Burns may run straight).`, { at: lin[0].at, ids: lin.map((x) => x.id), measured: lin.length, threshold: 0 }));
  // QA_PACE_01
  for (const run of metronomeRuns(tl)) out.push(v('QA_PACE_01', `${run.length} zoom moves in a row on a metronome (equal gaps, in and out): 3 at most.`, { at: r2(run[0].t), ids: run.map((x) => x.s.id), measured: run.length, threshold: 3 }));
  // QA_SHAKE_01
  const asked = !!(tl.asked && tl.asked.shake);
  const shakes = [];
  tl.scenes.forEach((s, i) => { for (const k of (s.a && s.a.shakes) || []) if (k.by !== 'me' && (!asked || (Number(k.px) || 3) > 3)) shakes.push({ s, k, at: st[i] + (Number(k.at) || 0) }); });
  if (shakes.length) out.push(v('QA_SHAKE_01', `${shakes.length} shake${shakes.length === 1 ? '' : 's'} ${asked ? 'larger than 3 px' : 'nobody asked for'}.`, { at: r2(shakes[0].at), ids: shakes.map((x) => x.s.id), measured: shakes.length, threshold: 0 }));
  // QA_CAPT_01
  const L = tl.look || {};
  const shape = captionShape(L, {}, { width: tl.width || 1080, height: tl.height || 1920 });
  tl.scenes.forEach((s, i) => {
    for (const g of s.g || []) {
      if (g.kind !== 'caption') continue;
      const p = g.props || {};
      const words = Array.isArray(p.words) && p.words.length ? p.words.map((w) => ({ w: String(w.w ?? ''), t: Number(w.t) || 0, d: Math.max(0.05, Number(w.d) || 0.25) })).filter((w) => w.w) : null;
      if (!words) continue;
      const sh = captionShape(L, p, { width: tl.width || 1080, height: tl.height || 1920 });
      const stt = captionStats(L.captionCondense ? words.filter((w) => !/^(um|uh|erm|like|basically|actually|literally|just|really|so|okay|ok|right)$/i.test(w.w.replace(/[^a-z]/gi, ''))) : words, sh);
      if (stt.cps > CAPTION_LIMITS.cps + 1e-9 || stt.lines > CAPTION_LIMITS.lines || stt.cpl > sh.cpl) out.push(v('QA_CAPT_01', `Captions at ${stt.cps} characters a second, ${stt.cpl} to a line, ${stt.lines} line${stt.lines === 1 ? '' : 's'} (20 a second, ${sh.cpl} to a line and 2 lines at most).`, { at: r2(st[i] + (Number(g.at) || 0)), ids: [g.id], measured: stt, threshold: { cps: CAPTION_LIMITS.cps, cpl: sh.cpl, lines: 2 } }));
    }
  });
  void shape;
  // QA_SFX_01
  const fx = effectsOf(tl);
  const per = Math.min(SFX_BUDGET.perSecond, Number(tl.sfxPerSec) || SFX_BUDGET.perSecond);
  let worst = 0, at = null;
  for (const e of fx) { const n = fx.filter((x) => x.t >= e.t - 5 && x.t < e.t + 5).length; if (n / 10 > worst) { worst = n / 10; at = e.t; } }
  const repeats = fx.filter((e, k) => fx.some((x, j) => j < k && x.id === e.id && x.v === e.v && e.t - x.t < SFX_BUDGET.repeat));
  if (worst > per + 1e-9 || repeats.length) out.push(v('QA_SFX_01', `${worst > per + 1e-9 ? `${r2(worst)} effects a second at the busiest (${per} at most)` : ''}${worst > per + 1e-9 && repeats.length ? '; ' : ''}${repeats.length ? `${repeats.length} identical effect${repeats.length === 1 ? '' : 's'} within 10 s` : ''}.`, { at: r2(repeats.length ? repeats[0].t : at), ids: repeats.map((e) => e.ref && e.ref.id).filter(Boolean), measured: { perSec: r2(worst), repeats: repeats.length }, threshold: { perSec: per, repeatSec: SFX_BUDGET.repeat } }));
  // QA_BROLL_01
  const bad = [];
  tl.scenes.forEach((s, i) => { for (const b of s.b || []) { const len = Number(b.len) || 0; if (b.by === 'me') continue; if (len < 1 - 1e-9 || len > 6 + 1e-9 || (i === 0 && (Number(b.at) || 0) < 0.5)) bad.push({ b, s, at: st[i] + (Number(b.at) || 0), len }); } });
  if (bad.length) out.push(v('QA_BROLL_01', `${bad.length} B-roll shot${bad.length === 1 ? '' : 's'} outside 1.0-6.0 s or over the first half second of the hook.`, { at: r2(bad[0].at), ids: bad.map((x) => x.b.id), measured: bad.map((x) => r2(x.len)), threshold: [1, 6] }));
  void media; void total;
  return out;
}

/** The targeted fixes for Stage A violations. Returns { timeline, did: [sentences], fixed: [ruleIds] }. */
export function fixStageA(input, violations) {
  const tl = JSON.parse(JSON.stringify(input));
  const did = [], fixed = [];
  const ids = (rule) => new Set(violations.filter((x) => x.ruleId === rule).flatMap((x) => x.ids || []));
  const has = (rule) => violations.some((x) => x.ruleId === rule);
  if (has('QA_EASE_01')) {
    let n = 0;
    for (const s of tl.scenes) {
      for (const z of (s.a && s.a.zooms) || []) if (z.ease === 'linear') { delete z.ease; n++; }
      for (const g of s.g || []) { const p = g.props || {}; for (const k of ['easing', 'ease', 'anim']) if (p[k] === 'linear') { p[k] = k === 'anim' ? 'rise' : 'easeOutExpo'; n++; } }
      for (const b of s.b || []) { if (b.motion === 'linear') { b.motion = 'push'; n++; } if (b.ease === 'linear') { delete b.ease; n++; } }
    }
    for (const m of Object.values(tl.modules || {})) if (m && typeof m.code === 'string' && /Easing\.linear|,\s*'linear'/.test(m.code)) { m.code = m.code.replace(/Easing\.linear/g, 'Easing.out(Easing.cubic)').replace(/,\s*'linear'/g, ", 'out'"); n++; }
    if (n) { did.push(`Put ${n} linear move${n === 1 ? '' : 's'} on the preset curves (ease-out in, ease-in out).`); fixed.push('QA_EASE_01'); }
  }
  if (has('QA_PACE_01')) {
    const runs = metronomeRuns(tl);
    let n = 0;
    for (const run of runs) for (let k = 1; k < run.length; k += 2) { const x = run[k]; if (x.z && x.s.a && !x.z.hook && x.z.by !== 'me') { x.s.a.zooms = x.s.a.zooms.filter((z) => z !== x.z); n++; } else if (x.cut && x.s.a && x.s.a.autoScale) { x.s.a.scale = 1; delete x.s.a.autoScale; n++; } }
    if (n) { did.push(`Took ${n} zoom${n === 1 ? '' : 's'} out of a metronome run of in-and-out moves.`); fixed.push('QA_PACE_01'); }
  }
  if (has('QA_SHAKE_01')) {
    const asked = !!(tl.asked && tl.asked.shake);
    let n = 0;
    for (const s of tl.scenes) if (s.a && Array.isArray(s.a.shakes)) { const before = s.a.shakes.length; s.a.shakes = s.a.shakes.filter((k) => k.by === 'me' || (asked && (Number(k.px) || 3) <= 3)); n += before - s.a.shakes.length; if (!s.a.shakes.length) delete s.a.shakes; }
    if (n) { did.push(`Took out ${n} shake${n === 1 ? '' : 's'}.`); fixed.push('QA_SHAKE_01'); }
  }
  if (has('QA_CAPT_01')) {
    const L = tl.look || (tl.look = {});
    if (!L.captionCondense) { L.captionCondense = true; did.push('Left the filler words out of the captions (they are still heard).'); }
    // Still too fast or too long: fewer words to a group, phrase-safe (two lines at most).
    const left = stageA(tl).filter((x) => x.ruleId === 'QA_CAPT_01');
    if (left.length) {
      const per = Number(L.captionPerLine) || Number(L.captionChunk) || 3;
      if (per > 1) { L.captionPerLine = Math.max(1, per - 1); L.captionLines = Math.min(2, Number(L.captionLines) || 1); did.push(`Set the captions ${L.captionPerLine} word${L.captionPerLine === 1 ? '' : 's'} to a line.`); }
    }
    fixed.push('QA_CAPT_01');
  }
  if (has('QA_SFX_01')) {
    const per = Math.min(SFX_BUDGET.perSecond, Number(tl.sfxPerSec) || SFX_BUDGET.perSecond);
    let pruned = 0, swapped = 0;
    // Identical ones within 10 s: the next variant of the same sound (a different take), else it goes.
    let fx = effectsOf(tl);
    fx.forEach((e, k) => { const prev = fx.slice(0, k).filter((x) => x.id === e.id && e.t - x.t < SFX_BUDGET.repeat); if (prev.length && e.ref && e.ref.by !== 'me') { const used = new Set(prev.map((x) => x.v)); const nv = [0, 1, 2, 3].find((q) => !used.has(q)); if (nv != null) { e.ref.v = nv; e.v = nv; swapped++; } } });
    // Too busy: the lowest priority goes first (Rushes' own, quietest kinds), until every 10 s holds 10 x budget.
    for (let guard = 0; guard < 200; guard++) {
      fx = effectsOf(tl);
      const busy = fx.find((e) => fx.filter((x) => x.t >= e.t - 5 && x.t < e.t + 5).length / 10 > per + 1e-9);
      if (!busy) break;
      const window = fx.filter((x) => x.t >= busy.t - 5 && x.t < busy.t + 5 && x.auto && x.ref.by !== 'me');
      if (!window.length) break;
      const low = window.sort((a, b) => (Number(a.ref.lv) || -14) - (Number(b.ref.lv) || -14) || b.t - a.t)[0];
      low.scene.sfx = low.scene.sfx.filter((x) => x !== low.ref);
      pruned++;
    }
    if (pruned || swapped) { did.push(`${pruned ? `Took out ${pruned} effect${pruned === 1 ? '' : 's'}` : ''}${pruned && swapped ? ' and ' : ''}${swapped ? `swapped ${swapped} for another take of the same sound` : ''}.`); fixed.push('QA_SFX_01'); }
  }
  if (has('QA_BROLL_01')) {
    const want = ids('QA_BROLL_01');
    let n = 0;
    tl.scenes.forEach((s, i) => { for (const b of s.b || []) if (want.has(b.id) && b.by !== 'me') { const len = Number(b.len) || 0; if (i === 0 && (Number(b.at) || 0) < 0.5) { const d = 0.5 - (Number(b.at) || 0); b.at = 0.5; b.len = Math.max(1, len - d); } b.len = Math.min(6, Math.max(1, Number(b.len) || 1)); if ((Number(b.at) || 0) + b.len > (Number(s.len) || 0)) b.len = Math.max(1, (Number(s.len) || 0) - (Number(b.at) || 0)); n++; } });
    if (n) { did.push(`Kept ${n} B-roll shot${n === 1 ? '' : 's'} between 1 and 6 seconds, clear of the opening half second.`); fixed.push('QA_BROLL_01'); }
  }
  return { timeline: tl, did, fixed };
}

// ---- Stage B ------------------------------------------------------------------------------------------------
/**
 * Stage B: the rules on what was measured after rendering.
 *   issues: the engine's checks of the drawn frames (text-over-face, safe-zone, low-contrast, contrast-wcag,
 *           text-overlap, frozen); media: FFmpeg's facts of the file ({ activeRatio, freezes, blacks, lufs,
 *           truePeak, lra, leadingSilenceMs, videoStart, audioStart }); mix: the preview mix's facts
 *           ({ voiceLufs, musicLufs }); tl: the timeline (right padding at the cuts); words: media id -> words.
 */
export function stageB({ issues = [], media = null, mix = null, tl = null, words = null, target = MIX_PROFILE.targetIntegratedLUFS } = {}) {
  const out = [];
  const iss = (codes) => (issues || []).filter((x) => codes.includes(x.code));
  const faces = iss(['text-over-face', 'safe-zone']);
  if (faces.length) out.push(v('QA_VIS_01', `${faces.length} place${faces.length === 1 ? '' : 's'} where words touch a face or sit outside the safe zone (IoU must be 0).`, { at: faces[0].frame != null ? faces[0].frame : null, ids: [...new Set(faces.map((x) => x.clip || x.element).filter(Boolean))], measured: faces.length, threshold: 0 }));
  const low = iss(['low-contrast', 'contrast-wcag']);
  if (low.length) out.push(v('QA_VIS_02', `${low.length} set${low.length === 1 ? '' : 's'} of words below 4.5:1 contrast (lowest ${Math.min(...low.map((x) => Number(x.ratio) || 0)).toFixed(1)}:1).`, { ids: [...new Set(low.map((x) => x.clip || x.element).filter(Boolean))], measured: Math.min(...low.map((x) => Number(x.ratio) || 0)), threshold: 4.5 }));
  const occl = iss(['text-overlap']);
  if (occl.length) out.push(v('QA_VIS_05', `${occl.length} graphic${occl.length === 1 ? ' is' : 's are'} partly hidden under another.`, { ids: [...new Set(occl.flatMap((x) => [x.clip, x.other]).filter(Boolean))], measured: occl.length, threshold: 0 }));
  if (media && media.ok !== false) {
    if (Number.isFinite(media.activeRatio) && media.activeRatio < 0.98) out.push(v('QA_VIS_03', `Only ${(media.activeRatio * 100).toFixed(1)} % of the frame carries picture (bars or a border): 98 % at least.`, { measured: r2(media.activeRatio), threshold: 0.98 }));
    const frozen = (media.freezes || []).reduce((a, [s, e]) => a + (e - s), 0), black = (media.blacks || []).reduce((a, [s, e]) => a + (e - s), 0);
    if (frozen > 0 || black > 0) out.push(v('QA_VIS_04', `${frozen > 0 ? `${r2(frozen)} s where the picture freezes` : ''}${frozen > 0 && black > 0 ? ' and ' : ''}${black > 0 ? `${r2(black)} s of black` : ''}.`, { at: ((media.freezes || [])[0] || (media.blacks || [])[0] || [null])[0], measured: { freezeSec: r2(frozen), blackSec: r2(black), freezes: media.freezes || [], blacks: media.blacks || [] }, threshold: 0 }));
    if (Number.isFinite(media.lufs)) {
      const lo = target - 1.5, hi = target + 1.5;
      const bad = media.lufs < lo || media.lufs > hi || (Number.isFinite(media.truePeak) && media.truePeak > MIX_PROFILE.maxTruePeakDbTP + 1e-9) || (Number.isFinite(media.lra) && media.lra > 9);
      if (bad) out.push(v('QA_AUD_01', `After AAC the file measures ${media.lufs} LUFS, ${Number.isFinite(media.truePeak) ? media.truePeak + ' dBTP' : 'true peak unknown'}${Number.isFinite(media.lra) ? `, LRA ${media.lra}` : ''} (${lo} to ${hi} LUFS, -1.0 dBTP, LRA 9 at most).`, { measured: { lufs: media.lufs, truePeak: media.truePeak, lra: media.lra }, threshold: { lufs: [lo, hi], truePeak: -1, lra: 9 } }));
    }
  }
  // QA_AUD_02: the opening, the cuts' right padding, lip sync, and the voice clear of the music.
  const parts = [];
  const meas = {};
  if (media && Number.isFinite(media.leadingSilenceMs)) { meas.leadingSilenceMs = media.leadingSilenceMs; if (media.leadingSilenceMs > 150) parts.push(`${Math.round(media.leadingSilenceMs)} ms of silence before the first sound (150 at most)`); }
  if (media && Number.isFinite(media.videoStart) && Number.isFinite(media.audioStart)) { const d = Math.round((media.audioStart - media.videoStart) * 1000); meas.lipSyncMs = d; if (Math.abs(d) > 15) parts.push(`sound ${d} ms off the picture (15 at most)`); }
  // (Separation as measured under the voice, ducking included: mix.separationDb. The bed's level before the
  // sidechain is not the separation, so without the measurement this part is not judged.)
  if (mix && Number.isFinite(mix.separationDb) && mix.hasVoice && mix.hasMusic) { const sep = r2(mix.separationDb); meas.separationDb = sep; if (sep < 12) parts.push(`the voice only ${sep} dB over the music (12 at least)`); }
  // 6.1: the narration: its captions on the voice's own word times, and an opening on the voice that starts at once.
  const vo = tl ? narrationChecks(tl) : null;
  if (vo) {
    meas.narration = vo;
    if (vo.captionWords && vo.captionSyncMs > 15) parts.push(`narration captions ${vo.captionSyncMs} ms off the voice (15 at most)`);
    if (vo.openingMs != null && vo.openingMs > 150) parts.push(`the narration starts ${vo.openingMs} ms in (150 at most)`);
  }
  if (tl && words) {
    const short = rightPadding(tl, words).filter((x) => x.ms < SILENCE.rightPaddingMs - 10 - 1e-9);
    meas.shortPads = short.length;
    if (short.length) parts.push(`${short.length} cut${short.length === 1 ? '' : 's'} closer than 150 ms after the last word`);
  }
  if (parts.length) out.push(v('QA_AUD_02', parts.join('; ') + '.', { measured: meas, threshold: { leadingSilenceMs: 150, rightPaddingMs: 150, lipSyncMs: 15, separationDb: 12 } }));
  return out;
}
/** The room after the last word at each cut (right padding), in ms: [{ scene, ms }]. */
export function rightPadding(tl, words) {
  const out = [];
  for (const s of tl.scenes || []) {
    const a = s.a;
    const w = a && (words.get ? words.get(a.media) : words[a.media]);
    if (!a || !Array.isArray(w) || !w.length) continue;
    const sp = a.speed || 1, inn = a.in || 0, end = inn + (Number(s.len) || 0) * sp;
    // The last word that starts before the cut (one the cut runs into counts, with a padding below zero).
    const last = w.filter((x) => x[0] >= inn - 0.02 && x[0] < end - 0.02).pop();
    if (!last) continue;
    // A cut that ends mid-sentence into the same footage is a jump cut on a pause: its padding counts too.
    out.push({ scene: s.id, ms: Math.round(((end - last[1]) / sp) * 1000) });
  }
  return out;
}

/** The targeted fixes for Stage B violations. Returns { timeline, did, fixed, remaster: bool }. */
export function fixStageB(input, violations, { words = null } = {}) {
  const tl = JSON.parse(JSON.stringify(input));
  const did = [], fixed = [];
  let remaster = false;
  const has = (rule) => violations.find((x) => x.ruleId === rule);
  if (has('QA_VIS_02')) { tl.look = { ...(tl.look || {}), scrimFallback: true }; did.push('Turned on the scrim fallback: words that read below 4.5:1 get a soft scrim.'); fixed.push('QA_VIS_02'); }
  if (has('QA_VIS_03')) {
    const g = tl.grade || (tl.look && tl.look.grade);
    if (g && g.letterbox) { g.letterbox = false; }
    let n = 0;
    for (const s of tl.scenes) for (const c of [s.a, ...(s.b || [])].filter(Boolean)) if ((c.layout === 'full' || !c.layout) && c.fit === 'contain') { c.fit = 'cover'; n++; }
    tl.look = { ...(tl.look || {}), grade: { ...((tl.look && tl.look.grade) || {}), letterbox: false } };
    did.push(`Filled the frame${n ? ` (${n} shot${n === 1 ? '' : 's'} cropped to fill instead of letterboxed)` : ''}: no bars.`); fixed.push('QA_VIS_03');
  }
  if (has('QA_VIS_04')) {
    const m = has('QA_VIS_04').measured || {};
    let n = 0;
    let t = 0;
    for (const s of tl.scenes) {
      const len = Number(s.len) || 0;
      const hit = (m.freezes || []).some(([a, b]) => a < t + len && b > t);
      if (hit && s.a && (!s.a.motion || s.a.motion === 'none') && !(s.a.zooms || []).length) { s.a.motion = 'push'; s.a.moBy = 'qa'; n++; }
      t += len;
    }
    // Black: a scene with nothing in it is closed up.
    const before = tl.scenes.length;
    tl.scenes = tl.scenes.filter((s) => s.a || (s.b || []).length || (s.g || []).some((g) => g.kind !== 'caption'));
    const gone = before - tl.scenes.length;
    if (n || gone) { did.push(`${n ? `Gave ${n} still hold${n === 1 ? '' : 's'} a slow push` : ''}${n && gone ? ' and ' : ''}${gone ? `closed ${gone} empty gap${gone === 1 ? '' : 's'}` : ''}.`); fixed.push('QA_VIS_04'); }
  }
  if (has('QA_AUD_01')) { tl.audioMix = { ...(tl.audioMix || {}), loudness: (tl.audioMix && tl.audioMix.loudness) || 'standard' }; remaster = true; did.push('Mastered again through the six buses with two-pass loudness and true-peak headroom.'); fixed.push('QA_AUD_01'); }
  const a2 = has('QA_AUD_02');
  if (a2) {
    const m = a2.measured || {};
    if (Number.isFinite(m.separationDb) && m.separationDb < 12 && tl.music) { const by = Math.min(12, Math.ceil(12 - m.separationDb + 1)); tl.music = { ...tl.music, gain: Math.round(((Number(tl.music.gain) || 0) - by) * 10) / 10 }; did.push(`Brought the music down ${by} dB under the voice.`); }
    if (words && m.shortPads) {
      let n = 0;
      for (const s of tl.scenes) {
        const a = s.a, w = a && (words.get ? words.get(a.media) : words[a.media]);
        if (!a || !Array.isArray(w)) continue;
        const sp = a.speed || 1, inn = a.in || 0, end = inn + (Number(s.len) || 0) * sp;
        const last = w.filter((x) => x[0] >= inn - 0.02 && x[1] <= end + 0.02).pop();
        if (last && (end - last[1]) / sp < SILENCE.rightPaddingMs / 1000 - 0.01) { s.len = Math.round(((last[1] - inn) / sp + SILENCE.rightPaddingMs / 1000 + 0.01) * 1000) / 1000; n++; }
      }
      if (n) did.push(`Left 160 ms after the last word at ${n} cut${n === 1 ? '' : 's'}.`);
    }
    const vo = m.narration;
    if (vo && vo.openingMs > 150 && vo.firstLine && tl.voice && Array.isArray(tl.voice.lines)) {
      const by = (vo.openingMs - 60) / 1000;
      tl.voice.lines = tl.voice.lines.map((l) => (l.id === vo.firstLine ? { ...l, at: Math.max(0, Math.round(((Number(l.at) || 0) - by) * 1000) / 1000) } : l));
      did.push(`Moved the first voiceover line ${Math.round(by * 1000)} ms earlier: the video opens on the voice.`);
    } else if (Number.isFinite(m.leadingSilenceMs) && m.leadingSilenceMs > 150 && tl.scenes[0] && tl.scenes[0].a) { const cut = Math.min((m.leadingSilenceMs - 80) / 1000, (Number(tl.scenes[0].len) || 0) - 0.5); if (cut > 0.02) { tl.scenes[0].a.in = Math.round(((Number(tl.scenes[0].a.in) || 0) + cut * (tl.scenes[0].a.speed || 1)) * 1000) / 1000; tl.scenes[0].len = Math.round(((Number(tl.scenes[0].len) || 0) - cut) * 1000) / 1000; for (const g of tl.scenes[0].g || []) g.at = Math.max(0, Math.round(((Number(g.at) || 0) - cut) * 1000) / 1000); did.push(`Trimmed ${Math.round(cut * 1000)} ms of silence off the opening.`); } }
    if (Number.isFinite(m.lipSyncMs) && Math.abs(m.lipSyncMs) > 15) { remaster = true; did.push('Wrote the sound again aligned to the picture.'); }
    fixed.push('QA_AUD_02');
  }
  return { timeline: tl, did, fixed, remaster, rearrange: !!(has('QA_VIS_01') || has('QA_VIS_05')) };
}

/** The schema's qaValidationRules block. */
export function qaRulesSchema() {
  const pick = (stage) => Object.entries(QA_RULES).filter(([, r]) => r.stage === stage).map(([ruleId, r]) => ({ ruleId, check: r.check, severity: r.severity, autoFix: r.autoFix }));
  return { preRenderStaticChecks: pick('A'), postRenderMediaChecks: pick('B') };
}
