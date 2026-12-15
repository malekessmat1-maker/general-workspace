// What a folder of reference edits holds besides the videos (4.7), read as plain text: a MASTER*.csv with a row for
// each edit (how long it is, how it did: views, likes, saves), ai_training_DNA.json files and a *TRAINING_CORPUS*.json
// with notes on each edit in words (its captions, its type, its grade, its transitions, how busy its sound is). The
// notes are someone's description, not a measurement: where they say something the frames cannot (which kind of
// typeface), they are used; where the frames say otherwise, the frames win. No Node and no browser in this file.

const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/** Rows of a CSV as objects keyed by its header (quoted fields, doubled quotes and commas inside quotes are read). */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const src = String(text || '').replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((c) => c !== '')) rows.push(row); row = []; }
    else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c !== '')) rows.push(row);
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => clean(h).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, clean(r[i])])));
}

const numOf = (v) => { const n = Number(String(v == null ? '' : v).replace(/[, ]/g, '')); return Number.isFinite(n) ? n : 0; };

/**
 * The rows of a master list, made uniform: [{ file, folder, name, id, seconds, avgCut, views, likes, saves }]. The
 * columns are found by what they are called, so lists written by hand with other headings are read too.
 */
export function parseMaster(text) {
  const pick = (r, ...keys) => { for (const k of keys) if (r[k] != null && r[k] !== '') return r[k]; return ''; };
  // (4.8: a list may have both a "File #" and a "File name" column: the one that is a file's name is the file.)
  const fileOf = (r) => { const c = [r.file, r.filename, r.file_name, r.video_file].filter((v) => v != null && v !== ''); return c.find((v) => /\.[a-z0-9]{2,5}$/i.test(v)) || c[0] || ''; };
  return parseCsv(text).map((r) => ({
    file: fileOf(r), folder: pick(r, 'folder', 'category', 'archetype', 'genre'), name: pick(r, 'style_name', 'name', 'title', 'style', 'editing_style'), why: pick(r, 'why_it_works', 'why', 'notes', 'description'),
    id: pick(r, 'video_id', 'id'), seconds: numOf(pick(r, 'duration_s', 'duration', 'seconds')), avgCut: numOf(pick(r, 'avg_cut_s', 'avg_cut', 'avg_cut_seconds')),
    views: numOf(pick(r, 'views', 'view_count', 'plays')), likes: numOf(pick(r, 'likes', 'like_count')), saves: numOf(pick(r, 'saves', 'save_count', 'favorites', 'favourites')),
  })).filter((r) => r.file || r.name || r.id);
}

/** The notes of a DNA file or a training corpus (a list, or { items | videos | edits: list }), made uniform. */
export function parseDna(json) {
  let d = json;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return []; } }
  const list = Array.isArray(d) ? d : d && typeof d === 'object' ? d.items || d.videos || d.edits || d.entries || [] : [];
  return (Array.isArray(list) ? list : []).filter((x) => x && typeof x === 'object').map((x) => ({
    id: clean(x.id || x.video_id), name: clean(x.style_name || x.name || x.title), archetype: clean(x.archetype || x.category || x.folder), file: clean(x.file || x.filename),
    avgCut: numOf(x.avg_cut_seconds ?? x.avg_cut_s ?? x.avg_cut), hook: clean(x.hook_type || x.hook), captions: clean(x.caption_style || x.captions), type: clean(x.typography_vibe || x.typography || x.fonts),
    overlays: clean(x.motion_overlays || x.overlays || x.motion), grade: clean(x.color_grade || x.colour_grade || x.grade), transitions: clean(x.transition_family || x.transitions),
    sfx: clean(x.sfx_density || x.sfx), energy: clean(x.energy_curve || x.energy), rules: Array.isArray(x.reusable_rules) ? x.reusable_rules.map(clean).filter(Boolean).slice(0, 12) : [],
  })).filter((x) => x.name || x.id || x.file);
}

/**
 * A file's name taken apart: "07 - Some Edit (Part 2 of 3).mp4" -> { base: "07 - Some Edit", num: 7, title: "Some Edit",
 * part: 2, parts: 3 }. A long edit kept as several files is one edit: its parts are measured together.
 */
export function nameParts(file) {
  const stem = String(file || '').replace(/^.*[\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '');
  const m = /^(.*?)\s*\(part\s*(\d+)\s*of\s*(\d+)\)\s*$/i.exec(stem);
  const base = clean(m ? m[1] : stem);
  const n = /^(\d{1,3})\s*[-–.]\s*(.+)$/.exec(base);
  return { base, num: n ? Number(n[1]) : 0, title: clean(n ? n[2] : base), part: m ? Number(m[2]) : 0, parts: m ? Number(m[3]) : 0 };
}

/** A folder's name without its number: "14 - Clean Studio Podcast Hooks" -> "Clean Studio Podcast Hooks". */
export const folderTitle = (name) => clean(String(name || '').replace(/^.*[\\/]/, '').replace(/^\d{1,3}\s*[-–.]\s*/, ''));

// Names of companies, products and people's channels have no place in the name of a style. (Not a full list of
// anything: the ones that turn up in descriptions of edits. A name is the person's to change afterwards.)
const BRANDS = /\b(vox|minecraft|tik\s?tok|youtube|instagram|netflix|apple|iphone|nike|adidas|tesla|marvel|disney|pixar|capcut|mr\s?beast|spotify|google|amazon|meta|facebook|snapchat|roblox|fortnite|lego|ferrari|porsche|bmw|mercedes|lamborghini|red\s?bull|coca[- ]?cola|pepsi|mcdonald'?s|starbucks|ikea|sony|nintendo|playstation|xbox|chatgpt|openai|gemini|canva|adobe|premiere|after\s?effects|davinci|gopro|uber|airbnb|twitch|reddit|linkedin|x\.com|twitter)\b/gi;

/** A name fit for a style: no company, product or channel names, no stray marks, forty-eight letters at most. */
export function cleanStyleName(name, fallback = 'Learned style') {
  const s = clean(String(name || '').replace(BRANDS, ' ').replace(/[&]/g, ' and ').replace(/[^\p{L}\p{N} ,'-]+/gu, ' ')).replace(/\s+,/g, ',').replace(/^(and|with|of|the|,|-)\s+/i, '').replace(/\s+(and|with|of|,|-)$/i, '');
  const words = s.split(' ').filter(Boolean);
  let out = '';
  let cut = false;
  for (const w of words) { if ((out + ' ' + w).trim().length > 48) { cut = true; break; } out = (out + ' ' + w).trim(); }
  // (Cut short in the middle of a list: back to the last whole part of it, so no half of a pair is left hanging.)
  if (cut) { const k = Math.max(out.lastIndexOf(' and '), out.lastIndexOf(',')); if (k >= 12) out = out.slice(0, k); }
  out = out.replace(/[\s,]+(and|with|of|-|in|on|for)$/i, '').replace(/[\s,-]+$/, '');
  return out.length >= 3 ? out : fallback;
}

/** Whether words name a brand (for a check before a name is kept). */
export const hasBrand = (name) => { BRANDS.lastIndex = 0; return BRANDS.test(String(name || '')); };

/**
 * Put a folder's files in order. `entries`: [{ path, name (file name), dir (the folder it is in, relative to the
 * root, '' for the root itself) }]. Resolves the edits by folder:
 *   { groups: [{ dir, title, edits: [{ base, title, num, files: [entry, in part order] }] }], lists: [entry], notes: [entry] }
 * Every folder that holds videos is a group (an archetype); a master list or a notes file anywhere in the tree is
 * matched to the edits by file name, by id or by title afterwards (attachNotes).
 */
export function sortLibrary(entries) {
  const groups = new Map(), lists = [], notes = [];
  for (const e of entries) {
    const lower = e.name.toLowerCase();
    if (/\.(mp4|mov|m4v|webm|mkv)$/.test(lower)) {
      const p = nameParts(e.name);
      if (!groups.has(e.dir)) groups.set(e.dir, { dir: e.dir, title: folderTitle(e.dir) || 'Reference edits', edits: new Map() });
      const g = groups.get(e.dir);
      if (!g.edits.has(p.base)) g.edits.set(p.base, { base: p.base, title: p.title, num: p.num, files: [] });
      g.edits.get(p.base).files.push({ ...e, part: p.part });
    } else if (/^master.*\.csv$/.test(lower) || /library.*\.csv$/.test(lower)) lists.push(e);
    else if (/dna.*\.json$/.test(lower) || /training[_ -]?corpus.*\.json$/.test(lower)) notes.push(e);
  }
  const out = [...groups.values()].map((g) => ({ dir: g.dir, title: g.title, edits: [...g.edits.values()].map((ed) => ({ ...ed, files: ed.files.sort((a, b) => a.part - b.part || a.name.localeCompare(b.name)) })).sort((a, b) => a.num - b.num || a.base.localeCompare(b.base)) }));
  out.sort((a, b) => a.dir.localeCompare(b.dir, undefined, { numeric: true }));
  return { groups: out, lists, notes };
}

const keyOf = (s) => clean(s).toLowerCase().replace(/\.[a-z0-9]{2,5}$/i, '').replace(/\(part\s*\d+\s*of\s*\d+\)/gi, '').replace(/^\d{1,3}\s*[-–.]\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Give each edit what the lists and the notes say about it. `rows`: parseMaster() rows; `dna`: parseDna() notes.
 * Each edit gains `row` and `note` where one matches by file name, by title or by id.
 */
export function attachNotes(groups, rows = [], dna = []) {
  const byName = new Map(), byId = new Map();
  for (const r of rows) { if (r.file) byName.set(keyOf(r.file), { ...(byName.get(keyOf(r.file)) || {}), row: r }); if (r.name) byName.set(keyOf(r.name), { ...(byName.get(keyOf(r.name)) || {}), row: r }); if (r.id) byId.set(r.id, { ...(byId.get(r.id) || {}), row: r }); }
  for (const d of dna) { if (d.file) byName.set(keyOf(d.file), { ...(byName.get(keyOf(d.file)) || {}), note: d }); if (d.name) byName.set(keyOf(d.name), { ...(byName.get(keyOf(d.name)) || {}), note: d }); if (d.id) byId.set(d.id, { ...(byId.get(d.id) || {}), note: d }); }
  let matched = 0;
  for (const g of groups) {
    for (const ed of g.edits) {
      const hit = byName.get(keyOf(ed.base)) || null;
      let row = hit && hit.row, note = hit && hit.note;
      const id = (row && row.id) || (note && note.id) || '';
      if (id && byId.has(id)) { row = row || byId.get(id).row; note = note || byId.get(id).note; }
      if (row) ed.row = row;
      if (note) ed.note = note;
      if (row || note) matched++;
    }
  }
  return matched;
}

/** How well an edit did, as one number for weighing it against the others of its folder: saves count most, then likes, then views. */
export function weightOf(row) {
  if (!row) return 1;
  const v = Math.max(0, row.views), l = Math.max(0, row.likes), s = Math.max(0, row.saves);
  if (!v && !l && !s) return 1;
  // (On a log scale: an edit seen ten times as often is not ten times the teacher.)
  return 1 + Math.log10(1 + s * 40 + l * 4 + v * 0.05) / 3;
}
