import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFStream,
  PDFString,
  StandardFonts,
  decodePDFRawStream,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { captionAnimations, captionStyles, fontName, formatCaptionSpeed, templateFor } from "../content/captions.ts";
import { DNA_FILE_NAME, DNA_VERSION, dnaAvoid, dnaBrief, dnaPacing, dnaTransitions, dnaTypography, dnaZooms, motionTypeName, parseDna, type Dna } from "./dna.ts";
import { helixBars, helixRgb } from "./helix.ts";
import { retentionPaces, retentionTechniques } from "./retention.ts";

/**
 * The Era DNA document. A designed PDF the creator keeps — cover, the profile in full, and the
 * brief in words — with the profile itself attached inside as JSON, so dropping the PDF back into
 * Era restores it exactly. Built in the browser (no upload needed) with pdf-lib.
 */

const W = 612; // US Letter, points
const H = 792;
const M = 48;
const BLACK = rgb(0.02, 0.02, 0.025);
const PANEL = rgb(0.075, 0.08, 0.095);
const LINE = rgb(0.16, 0.17, 0.2);
const WHITE = rgb(1, 1, 1);
const MUTED = rgb(0.62, 0.64, 0.7);
const BLUE = rgb(59 / 255, 108 / 255, 1);
const ORANGE = rgb(1, 90 / 255, 31 / 255);

const hexRgb = (hex: string) => rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const nameOf = (list: readonly { id: string; name: string }[], id: string) => list.find((o) => o.id === id)?.name ?? id;

type Ctx = { doc: PDFDocument; regular: PDFFont; bold: PDFFont; name: string; charset: Set<number> };

/** The standard PDF fonts only cover Latin-1; swap anything else for a close ASCII stand-in. */
function clean(ctx: Ctx, text: string): string {
  const map: Record<string, string> = { "→": "->", "←": "<-", "≈": "~", "✓": "+", "•": "•", "\t": " " };
  return Array.from(text.normalize("NFC"))
    .map((ch) => (ctx.charset.has(ch.codePointAt(0)!) ? ch : (map[ch] ?? (ch === "\n" ? ch : "?"))))
    .join("");
}

function wrap(ctx: Ctx, text: string, font: PDFFont, size: number, max: number): string[] {
  const out: string[] = [];
  for (const para of clean(ctx, text).split("\n")) {
    if (!para.trim()) {
      out.push("");
      continue;
    }
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > max && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** One line, cut with an ellipsis to fit `max` points. */
function fit(ctx: Ctx, s: string, font: PDFFont, size: number, max: number): string {
  let str = clean(ctx, s);
  if (font.widthOfTextAtSize(str, size) <= max) return str;
  while (str.length > 1 && font.widthOfTextAtSize(`${str}…`, size) > max) str = str.slice(0, -1);
  return `${str}…`;
}

function text(ctx: Ctx, page: PDFPage, s: string, x: number, y: number, size: number, opts: { font?: PDFFont; color?: ReturnType<typeof rgb>; spacing?: number } = {}) {
  const font = opts.font ?? ctx.regular;
  const str = clean(ctx, s);
  if (!opts.spacing) return page.drawText(str, { x, y, size, font, color: opts.color ?? WHITE });
  // Tracked-out caps for labels.
  let cx = x;
  for (const ch of str) {
    page.drawText(ch, { x: cx, y, size, font, color: opts.color ?? WHITE });
    cx += font.widthOfTextAtSize(ch, size) + opts.spacing;
  }
}

/** Rounded rectangle (or pill) with its top-left corner at (x, top). */
function rounded(page: PDFPage, x: number, top: number, w: number, h: number, r: number, color: ReturnType<typeof rgb>, opacity = 1, border?: ReturnType<typeof rgb>) {
  r = Math.min(r, h / 2, w / 2);
  const path = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
  page.drawSvgPath(path, { x, y: H - top, color, opacity, ...(border ? { borderColor: border, borderWidth: 0.75, borderOpacity: 1 } : {}) });
}

function background(page: PDFPage) {
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: BLACK });
}

/** Soft blue light from below, built from stacked translucent ellipses (PDF has no blur). */
function glow(page: PDFPage, cx: number, cy: number, rx: number, ry: number) {
  for (let i = 14; i >= 1; i--) {
    const k = i / 14;
    page.drawEllipse({ x: cx, y: cy, xScale: rx * k, yScale: ry * k, color: BLUE, opacity: 0.045 });
  }
}

/** The Era mark: three clips and the orange playhead. Top-left at (x, top), `s` = size in pt. */
function mark(page: PDFPage, x: number, top: number, s: number) {
  const u = s / 32;
  rounded(page, x + 3 * u, top + 6 * u, 23 * u, 5 * u, 1.25 * u, WHITE);
  rounded(page, x + 3 * u, top + 13.5 * u, 15 * u, 5 * u, 1.25 * u, WHITE);
  rounded(page, x + 3 * u, top + 21 * u, 23 * u, 5 * u, 1.25 * u, WHITE);
  page.drawSvgPath(`M ${20.25 * u} ${1.5 * u} H ${25.75 * u} L ${23 * u} ${4.75 * u} Z`, { x, y: H - top, color: ORANGE });
  rounded(page, x + 22.25 * u, top + 4 * u, 1.5 * u, 26.5 * u, 0.75 * u, ORANGE);
}

function helix(page: PDFPage, cx: number, top: number, rows: number, pitch: number, radius: number, bar: number) {
  for (const b of helixBars(0.9, { rows, pitch, radius, gap: 6, bar })) {
    const c = helixRgb(b.depth);
    rounded(page, cx + b.x0, top + b.y - b.h / 2, b.x1 - b.x0, b.h, b.h / 2, rgb(c.r, c.g, c.b), c.a);
  }
  page.drawSvgPath(`M -6 0 H 6 L 0 8 Z`, { x: cx, y: H - (top - 12), color: ORANGE });
  rounded(page, cx - 1.1, top - 4, 2.2, rows * pitch + 6, 1.1, ORANGE);
}

function footer(ctx: Ctx, page: PDFPage, n: number, total: number) {
  page.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.5, color: LINE });
  text(ctx, page, `ERA DNA  ·  ${ctx.name}`, M, 26, 7.5, { font: ctx.bold, color: MUTED, spacing: 0.6 });
  const label = `${n} / ${total}`;
  text(ctx, page, label, W - M - ctx.regular.widthOfTextAtSize(label, 7.5), 26, 7.5, { color: MUTED });
}

function link(ctx: Ctx, page: PDFPage, url: string, x: number, y: number, w: number, h: number) {
  const annot = ctx.doc.context.register(
    ctx.doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [x, y, x + w, y + h],
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
    }),
  );
  page.node.addAnnot(annot);
}

function sectionTitle(ctx: Ctx, page: PDFPage, n: string, title: string, y: number) {
  text(ctx, page, n, M, y, 8, { font: ctx.bold, color: BLUE, spacing: 0.8 });
  text(ctx, page, title, M + 26, y - 1, 15, { font: ctx.bold });
  page.drawLine({ start: { x: M, y: y - 12 }, end: { x: W - M, y: y - 12 }, thickness: 0.5, color: LINE });
}

function swatches(ctx: Ctx, page: PDFPage, colors: readonly string[], x: number, top: number, size = 30) {
  colors.forEach((hex, i) => {
    const sx = x + i * (size + 30);
    rounded(page, sx, top, size, size, 7, hexRgb(hex), 1, luminance(hex) < 0.08 ? LINE : undefined);
    text(ctx, page, hex.toUpperCase(), sx, H - top - size - 11, 7, { color: MUTED });
  });
}

function row(ctx: Ctx, page: PDFPage, label: string, value: string, y: number, x = M, width = W - 2 * M): number {
  text(ctx, page, label.toUpperCase(), x, y, 7, { font: ctx.bold, color: MUTED, spacing: 0.7 });
  const lines = wrap(ctx, value, ctx.regular, 10, width - 130);
  lines.forEach((l, i) => text(ctx, page, l, x + 130, y - i * 13.5, 10));
  return y - Math.max(1, lines.length) * 13.5 - 9;
}

export type DnaPdfInput = {
  dna: Dna;
  /** JPEG bytes per reference (same order), when a frame could be captured. */
  thumbs?: (Uint8Array | null | undefined)[];
};

export async function buildDnaPdf({ dna, thumbs = [] }: DnaPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ctx: Ctx = { doc, regular, bold, name: dna.name, charset: new Set(regular.getCharacterSet()) };
  const created = new Date(dna.createdAt);
  const dateLabel = Number.isNaN(created.getTime()) ? "" : created.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  // ── Cover ─────────────────────────────────────────────────────────────
  const cover = doc.addPage([W, H]);
  background(cover);
  glow(cover, W / 2, -40, 420, 230);
  mark(cover, M, 46, 26);
  text(ctx, cover, "ERA", M + 32, H - 66, 13, { font: bold });
  text(ctx, cover, "FOR CREATORS", W - M - 98, H - 64, 8, { font: bold, color: MUTED, spacing: 1.2 });
  helix(cover, W / 2, 150, 15, 21, 110, 10);
  text(ctx, cover, "ERA DNA", M, 300, 9, { font: bold, color: BLUE, spacing: 2.4 });
  const titleLines = wrap(ctx, dna.name, bold, 40, W - 2 * M);
  titleLines.slice(0, 2).forEach((l, i) => text(ctx, cover, l, M, 262 - i * 44, 40, { font: bold }));
  const sub = `Editing profile${dateLabel ? `  ·  ${dateLabel}` : ""}  ·  ${dna.references.length} reference edit${dna.references.length === 1 ? "" : "s"}`;
  text(ctx, cover, sub, M, 262 - Math.min(2, titleLines.length) * 44 + 14, 10, { color: MUTED });
  // Chips: the profile at a glance.
  const chips = [
    nameOf(captionStyles, dna.captions.style) + " captions",
    ...dna.graphics.types.map((t) => motionTypeName(t).split(" · ")[1]),
    nameOf(dnaPacing, dna.style.pacing) + " pacing",
    retentionPaces.find((p) => p.id === dna.retention.pace)!.name + " retention",
  ];
  let chipX = M;
  let chipTop = H - 150;
  for (const c of chips) {
    const label = clean(ctx, c);
    const w = regular.widthOfTextAtSize(label, 8.5) + 20;
    if (chipX + w > W - M) {
      chipX = M;
      chipTop += 26;
    }
    rounded(cover, chipX, chipTop, w, 19, 9.5, PANEL, 1, LINE);
    text(ctx, cover, label, chipX + 10, H - chipTop - 13, 8.5, { color: rgb(0.85, 0.87, 0.92) });
    chipX += w + 7;
  }
  text(ctx, cover, "To reuse this DNA, drop this PDF into Era for Creators. Your profile is stored inside it.", M, 58, 8.5, { color: MUTED });

  // ── Profile ───────────────────────────────────────────────────────────
  const pages: PDFPage[] = [];
  let page = doc.addPage([W, H]);
  pages.push(page);
  background(page);
  let y = H - 70;
  const ensure = (need: number) => {
    if (y - need > 60) return;
    page = doc.addPage([W, H]);
    pages.push(page);
    background(page);
    y = H - 70;
  };

  sectionTitle(ctx, page, "01", "Reference edits", y);
  y -= 34;
  if (!dna.references.length) {
    text(ctx, page, "No references attached.", M, y, 10, { color: MUTED });
    y -= 20;
  }
  const colW = (W - 2 * M - 16) / 2;
  for (let i = 0; i < dna.references.length; i += 2) {
    ensure(150);
    const rowTop = H - y;
    for (let j = 0; j < 2 && i + j < dna.references.length; j++) {
      const r = dna.references[i + j];
      const x = M + j * (colW + 16);
      rounded(page, x, rowTop, colW, 130, 10, PANEL, 1, LINE);
      const thumb = thumbs[i + j];
      const tw = 120;
      const th = 110;
      let drawn = false;
      if (thumb) {
        try {
          const img = await doc.embedJpg(thumb);
          // Contain: the browser already crops frames close to this box, so little is letterboxed.
          const scale = Math.min(tw / img.width, th / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          rounded(page, x + 10, rowTop + 10, tw, th, 7, rgb(0, 0, 0));
          page.drawImage(img, { x: x + 10 + (tw - dw) / 2, y: H - rowTop - 10 - th + (th - dh) / 2, width: dw, height: dh });
          drawn = true;
        } catch {
          // not a JPEG we can read — fall back to the placeholder
        }
      }
      if (!drawn) {
        rounded(page, x + 10, rowTop + 10, tw, th, 7, rgb(0.11, 0.12, 0.15));
        helix(page, x + 10 + tw / 2, rowTop + 26, 4, 18, 34, 6);
      }
      const tx = x + 10 + tw + 12;
      const tWidth = colW - tw - 32;
      text(ctx, page, `REF ${String(i + j + 1).padStart(2, "0")}  ·  ${r.kind === "link" ? "LINK" : "FILE"}`, tx, H - rowTop - 24, 7, { font: bold, color: BLUE, spacing: 0.6 });
      const nameLines = wrap(ctx, r.name, bold, 10, tWidth).slice(0, 2).map((l) => fit(ctx, l, bold, 10, tWidth));
      nameLines.forEach((l, k) => text(ctx, page, l, tx, H - rowTop - 40 - k * 13, 10, { font: bold }));
      let ty = H - rowTop - 40 - nameLines.length * 13 - 4;
      if (r.duration) {
        text(ctx, page, `${Math.floor(r.duration / 60)}:${String(Math.round(r.duration % 60)).padStart(2, "0")}`, tx, ty, 8, { color: MUTED });
        ty -= 13;
      }
      if (r.kind === "link" && r.url) {
        const urlLine = fit(ctx, r.url.replace(/^https?:\/\/(www\.)?/, ""), regular, 7.5, tWidth);
        text(ctx, page, urlLine, tx, ty, 7.5, { color: BLUE });
        link(ctx, page, r.url, tx, ty - 2, tWidth, 10);
        ty -= 13;
      }
      if (r.note) wrap(ctx, `“${r.note}”`, regular, 8, tWidth).slice(0, 3).forEach((l, k) => text(ctx, page, fit(ctx, l, regular, 8, tWidth), tx, ty - k * 11, 8, { color: rgb(0.8, 0.82, 0.88) }));
    }
    y -= 146;
  }

  ensure(200);
  y -= 10;
  sectionTitle(ctx, page, "02", "Captions", y);
  y -= 34;
  y = row(ctx, page, "Style", `${nameOf(captionStyles, dna.captions.style)} — ${captionStyles.find((s) => s.id === dna.captions.style)?.description ?? ""}`, y);
  y = row(ctx, page, "Animation", `${nameOf(captionAnimations, dna.captions.animation)} — ${captionAnimations.find((a) => a.id === dna.captions.animation)?.description ?? ""}`, y);
  y = row(ctx, page, "Speed", formatCaptionSpeed(dna.captions.speed), y);
  y = row(ctx, page, "Font", dna.captions.font === "auto" ? `Original${templateFor(dna.captions.style) ? ` — ${templateFor(dna.captions.style)!.fonts.map(fontName).join(" + ")}` : ""}` : fontName(dna.captions.font), y);
  text(ctx, page, "COLOURS", M, y, 7, { font: bold, color: MUTED, spacing: 0.7 });
  swatches(ctx, page, [dna.captions.text, dna.captions.highlight], M + 130, H - y - 8, 26);
  text(ctx, page, "Text", M + 130, y - 46, 7, { color: MUTED });
  text(ctx, page, "Highlight", M + 186, y - 46, 7, { color: MUTED });
  y -= 70;

  ensure(60 + dna.graphics.types.length * 72);
  sectionTitle(ctx, page, "03", "Motion graphics", y);
  y -= 34;
  for (const t of dna.graphics.types) {
    ensure(72);
    text(ctx, page, motionTypeName(t), M, y, 10, { font: bold });
    swatches(ctx, page, dna.graphics.palettes[t], M + 130, H - y - 8, 26);
    y -= 66;
  }

  ensure(150);
  sectionTitle(ctx, page, "04", "Style", y);
  y -= 34;
  y = row(ctx, page, "Animation pacing", `${nameOf(dnaPacing, dna.style.pacing)} — ${dnaPacing.find((p) => p.id === dna.style.pacing)!.hint}`, y);
  y = row(ctx, page, "Transitions", dna.style.transitions.length ? dna.style.transitions.map((id) => nameOf(dnaTransitions, id)).join(", ") : "Straight cuts only", y);
  y = row(ctx, page, "Typography", `${nameOf(dnaTypography, dna.style.typography)} — ${dnaTypography.find((p) => p.id === dna.style.typography)!.hint}`, y);
  y = row(ctx, page, "Zooms", `${nameOf(dnaZooms, dna.style.zooms)} — ${dnaZooms.find((p) => p.id === dna.style.zooms)!.hint}`, y);

  ensure(120);
  y -= 6;
  sectionTitle(ctx, page, "05", "Retention", y);
  y -= 34;
  const pace = retentionPaces.find((p) => p.id === dna.retention.pace)!;
  y = row(ctx, page, "Pacing", `${pace.name} — ${pace.hint}`, y);
  y = row(ctx, page, "Techniques", dna.retention.techniques.length ? dna.retention.techniques.map((id) => retentionTechniques.find((t) => t.id === id)!.name).join(", ") : "Pacing only", y);

  if (dna.avoid.length || dna.notes.trim()) {
    ensure(90);
    y -= 6;
    sectionTitle(ctx, page, "06", "Never do this", y);
    y -= 34;
    if (dna.avoid.length) y = row(ctx, page, "Avoid", dna.avoid.map((id) => dnaAvoid.find((a) => a.id === id)!.hint).join(" "), y);
    if (dna.notes.trim()) y = row(ctx, page, "Notes", dna.notes.trim(), y);
  }

  // ── Brief in words ────────────────────────────────────────────────────
  page = doc.addPage([W, H]);
  pages.push(page);
  background(page);
  y = H - 70;
  sectionTitle(ctx, page, "07", "Brief for your editor", y);
  y -= 30;
  text(ctx, page, "Plain-language version of this profile. Paste it anywhere an editor or AI engine needs to follow your style.", M, y, 8.5, { color: MUTED });
  y -= 24;
  for (const line of wrap(ctx, dnaBrief(dna), regular, 9.5, W - 2 * M)) {
    if (y < 62) {
      page = doc.addPage([W, H]);
      pages.push(page);
      background(page);
      y = H - 70;
    }
    const heading = /^[A-Z][A-Z \-—]+$/.test(line.trim()) || line.startsWith("ERA DNA");
    text(ctx, page, line, M, y, heading ? 8.5 : 9.5, { font: heading ? bold : regular, color: heading ? BLUE : rgb(0.88, 0.9, 0.94), ...(heading ? { spacing: 0.5 } : {}) });
    y -= line ? 14 : 8;
  }

  const total = pages.length + 1;
  pages.forEach((p, i) => footer(ctx, p, i + 2, total));

  // The profile itself, so Era can read this file back.
  const json = JSON.stringify(dna);
  await doc.attach(new TextEncoder().encode(json), DNA_FILE_NAME, {
    mimeType: "application/json",
    description: "Era DNA profile. Drop this PDF into Era for Creators to reuse it.",
    creationDate: Number.isNaN(created.getTime()) ? new Date() : created,
    modificationDate: new Date(),
  });
  doc.setTitle(`Era DNA — ${clean(ctx, dna.name)}`);
  doc.setSubject("Era DNA editing profile");
  doc.setKeywords(["era-dna", `v${DNA_VERSION}`]);
  doc.setCreator("Era AI");
  doc.setProducer("Era AI");
  return doc.save();
}

function decodeName(obj: unknown): string | null {
  if (obj instanceof PDFString || obj instanceof PDFHexString) return obj.decodeText();
  return null;
}

function* embeddedFiles(dict: PDFDict, depth = 0): Generator<[string, PDFDict]> {
  if (depth > 8) return;
  const names = dict.lookupMaybe(PDFName.of("Names"), PDFArray);
  if (names) {
    for (let i = 0; i + 1 < names.size(); i += 2) {
      const name = decodeName(names.lookup(i));
      const spec = names.lookup(i + 1);
      if (name && spec instanceof PDFDict) yield [name, spec];
    }
  }
  const kids = dict.lookupMaybe(PDFName.of("Kids"), PDFArray);
  if (kids) for (let i = 0; i < kids.size(); i++) {
    const kid = kids.lookup(i);
    if (kid instanceof PDFDict) yield* embeddedFiles(kid, depth + 1);
  }
}

/** Reads the profile out of an Era DNA PDF. Null when the file isn't one (or is damaged). */
export async function readDnaPdf(bytes: Uint8Array | ArrayBuffer): Promise<Dna | null> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true, throwOnInvalidObject: false });
  } catch {
    return null;
  }
  const names = doc.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
  const tree = names?.lookupMaybe(PDFName.of("EmbeddedFiles"), PDFDict);
  if (!tree) return null;
  for (const [name, spec] of embeddedFiles(tree)) {
    if (name !== DNA_FILE_NAME) continue;
    const ef = spec.lookupMaybe(PDFName.of("EF"), PDFDict);
    const stream = ef?.lookup(PDFName.of("F"));
    if (!(stream instanceof PDFStream)) continue;
    try {
      const data = stream instanceof PDFRawStream ? decodePDFRawStream(stream).decode() : stream.getContents();
      if (data.length > 200_000) continue;
      return parseDna(JSON.parse(new TextDecoder().decode(data)));
    } catch {
      continue;
    }
  }
  return null;
}
