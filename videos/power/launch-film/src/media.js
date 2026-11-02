// Media slots. Drop the original files into assets/personal/... with these names (any of .jpg/.jpeg/.png/.webp);
// the film picks them up automatically. Until then each slot renders a clearly labelled placeholder.
// Originals are never modified: scripts/prepare_media.py makes working copies under public/media/.
const SLOTS = {
  // src = working copy made from the founder's Drive upload (originals untouched in assets/personal/_drive/)
  img05: { id: 'img05', label: 'CHILDHOOD WITH TWIN', file: 'assets/personal/_drive/20170806_183704_Original.jpg', src: 'drive/d02', act: 2 },
  img08: { id: 'img08', label: 'FIRST TROPHY · RACKETS ACADEMY', file: 'assets/personal/_drive/0a727a69-….JPG', src: 'drive/d00', act: 2 },
  img09: { id: 'img09', label: 'TROPHY ON CLAY', file: 'assets/personal/_drive/IMG_0756_Original.HEIC', src: 'drive/d07', act: 2 },
  img04: { id: 'img04', label: 'NIGHT COURT', file: 'assets/personal/_drive/1000006205.JPG', src: 'drive/d01', act: 3 },
  img06: { id: 'img06', label: '2024 J300 · TOURNAMENT', file: 'assets/personal/_drive/cf545ff1-…_Original.jpg (cropped from screenshot)', src: 'drive/d14crop', act: 3 },
  img07: { id: 'img07', label: 'FOREHAND', file: 'assets/personal/_drive/IMG_4532.heic', src: 'drive/d09', act: 3 },
  vid02: { id: 'vid02', label: 'IMAGE 02 · TREADMILL FOOTAGE', file: 'assets/personal/treadmill/image02_treadmill (video)', act: 4, video: true },
  img12: { id: 'img12', label: 'LATE TRAINING · MIRROR', file: 'assets/personal/_drive/IMG_4485.heic', src: 'drive/d08', act: 4 },
  img01: { id: 'img01', label: 'GYM WITH TWO FRIENDS', file: 'assets/personal/_drive/411E0E2A-….JPG', src: 'drive/d03', act: 4 },
  img03: { id: 'img03', label: 'SUPA KOTO AWARD', file: 'assets/personal/_drive/DSC_6327.JPEG', src: 'drive/d05', act: 5 },
  img13: { id: 'img13', label: 'GRADUATION', file: 'assets/personal/_drive/IMG_6548.HEIC', src: 'drive/d11', act: 5 },
  img14: { id: 'img14', label: 'MEDAL', file: 'assets/personal/_drive/E4975232-….JPG', src: 'drive/d06', act: 5 },
  img15: { id: 'img15', label: 'PORTRAIT', file: 'assets/personal/_drive/IMG_5225.HEIC', src: 'drive/d10', act: 6 },
};
const EXTS = ['jpg', 'jpeg', 'png', 'webp'];
function loadImage(src) { return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
// Act 1 archival plates (third-party photographs supplied by the founder; rights NOT cleared — preview only).
// Working copies live in public/media/archival/; originals stay untouched in assets/inbox/.
const ARCHIVE_IDS = ['ford', 'disney', 'apple76', 'amazon', 'google98', 'spacex', 'facebook', 'mac84', 'bezosyoung', 'googlesign', 'modelt', 'fblaptop', 'fbhouse'];
const ARCH = {};
async function loadArchive() { if (window.__COMMERCIAL__) return; await Promise.all(ARCHIVE_IDS.map(async id => { const im = await loadImage(`public/media/archival/${id}.jpg`); if (im) ARCH[id] = im; })); }
async function loadSlots() {
  await loadArchive();
  for (const s of Object.values(SLOTS)) {
    if (s.video) continue;
    const base = 'public/media/' + (s.src || s.file.split('/').pop());
    for (const e of EXTS) { const im = await loadImage(`${base}.${e}`); if (im) { IMG[s.id] = im; s.found = true; break; } }
  }
  // treadmill: pre-extracted frames (public/media/treadmill/0001.jpg …) if the clip was supplied
  const probe = await loadImage('public/media/treadmill/0001.jpg'); if (probe) { SLOTS.vid02.found = true; SLOTS.vid02.frames = window.TREADMILL_FRAMES || 0; }
}
// per-frame image sequences (website captures, treadmill) are fetched just-in-time before each frame
const SEQ = {};
const seqURL = (clip, f) => clip === 'treadmill' ? `public/media/treadmill/${String(f).padStart(4, '0')}.jpg` : `assets/website/plates/${clip}/${String(f).padStart(4, '0')}.jpg`;
const SEQ_LEN = Object.assign({ intro: 201, hero: 150, services: 144, pricing: 132, process: 162, about: 117 }, window.SEQ_LEN_OVERRIDE || {});
function seqFrame(clip, sec) { const n = clip === 'treadmill' ? (SLOTS.vid02.frames || 1) : SEQ_LEN[clip]; return Math.max(1, Math.min(n, 1 + Math.floor(sec * 30))); }
function getSeq(clip, sec) { return SEQ[seqURL(clip, seqFrame(clip, sec))]; }
window.prepFrame = async (t) => {
  const SUB = window.__SUB__ || 1, need = new Set();
  for (let i = 0; i < SUB; i++) { const tt = t + (SUB > 1 ? (i / (SUB - 1) - .5) / 60 : 0); for (const [clip, sec] of seqNeeds(tt)) need.add(seqURL(clip, seqFrame(clip, sec))); }
  for (const k of Object.keys(SEQ)) if (!need.has(k)) delete SEQ[k];
  await Promise.all([...need].filter(u => !SEQ[u]).map(async u => { const im = await loadImage(u); if (im) SEQ[u] = im; }));
};
