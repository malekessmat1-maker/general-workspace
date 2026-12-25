/**
 * Writes an editable project (lib/export/timeline.ts) in the formats editors open:
 *   FCPXML 1.10  (Final Cut Pro; also DaVinci Resolve)
 *   xmeml v4     (Premiere Pro "Final Cut Pro XML"; also DaVinci Resolve)
 *   CMX3600 EDL  (the footage cut only; any editor)
 *   SRT          (captions)
 * Pure: no I/O, so it is tested by parsing the output back.
 */
import type { Project, ProjectClip, ProjectMedia, ProjectTitle } from "./timeline.ts";
import { timecode } from "./timeline.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const dB = (gain: number) => (gain <= 0 ? -96 : Math.round(20 * Math.log10(gain) * 10) / 10);

const VIDEO_LANE: Record<string, number> = { V1: 1, V2: 2, V3: 3, V4: 4, V5: 5, V6: 6 };
const AUDIO_LANE: Record<string, number> = { A2: -1, A3: -2, A4: -3 };

// ── FCPXML 1.10 ─────────────────────────────────────────────────────────────

/**
 * Every item hangs off one gap in the primary storyline, as connected clips on lanes (V1 → lane 1 … V6 → lane 6;
 * voiceover, music and sound effects below on lanes −1, −2, −3). The footage's own sound comes with its clip.
 */
export function toFcpxml(p: Project): string {
  const t = (frames: number) => (frames === 0 ? "0s" : `${frames}/${p.fps}s`);
  const res: string[] = [`    <format id="r0" frameDuration="1/${p.fps}s" width="${p.width}" height="${p.height}" colorSpace="1-1-1 (Rec. 709)"/>`];
  const assetId = new Map<string, string>();
  p.media.forEach((m, i) => {
    const id = `r${i + 1}`;
    assetId.set(m.id, id);
    const v = m.kind !== "audio";
    const dur = m.kind === "image" ? "0s" : t(m.durationF);
    res.push(
      `    <asset id="${id}" name="${esc(baseName(m.path))}" start="0s" duration="${dur}" hasVideo="${v ? 1 : 0}" hasAudio="${m.hasAudio ? 1 : 0}"` +
        `${v ? ` format="r0"` : ""}${m.hasAudio ? ` audioSources="1" audioChannels="2" audioRate="48000"` : ""}>\n` +
        `      <media-rep kind="original-media" src="./${esc(m.path)}"/>\n    </asset>`,
    );
  });
  const titleId = `r${p.media.length + 1}`;
  if (p.titles.length) res.push(`    <effect id="${titleId}" name="Basic Title" uid=".../Titles.localized/Bumper:Opener.localized/Basic Title.localized/Basic Title.moti"/>`);

  const kids: string[] = [];
  const byMedia = new Map(p.media.map((m) => [m.id, m]));
  for (const c of p.clips) {
    if (c.track === "A1") continue; // the footage's sound comes with its V1 clip
    const m = byMedia.get(c.media)!;
    const lane = c.track.startsWith("V") ? VIDEO_LANE[c.track] : AUDIO_LANE[c.track];
    kids.push(fcpClip(c, m, assetId.get(c.media)!, lane, t, p));
  }
  p.titles.forEach((ti, i) => kids.push(fcpTitle(ti, i, titleId, t, p)));
  for (const mk of p.markers) kids.push(`          <marker start="${t(mk.atF)}" duration="1/${p.fps}s" value="${esc(mk.name)}"${mk.note ? ` note="${esc(mk.note)}"` : ""}/>`);

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>
<fcpxml version="1.10">
  <resources>
${res.join("\n")}
  </resources>
  <library>
    <event name="Era">
      <project name="${esc(p.name)}">
        <sequence format="r0" duration="${t(p.durationF)}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k">
          <spine>
            <gap name="Era edit" offset="0s" start="0s" duration="${t(p.durationF)}">
${kids.map((k) => `  ${k}`).join("\n")}
            </gap>
          </spine>
        </sequence>
      </project>
    </event>
  </library>
</fcpxml>
`;
}

function fcpClip(c: ProjectClip, m: ProjectMedia, ref: string, lane: number, t: (f: number) => string, p: Project): string {
  const attrs = `ref="${ref}" lane="${lane}" offset="${t(c.startF)}" name="${esc(c.name)}" start="${t(c.inF)}" duration="${t(c.durationF)}"${c.enabled ? "" : ` enabled="0"`}`;
  const inner: string[] = [];
  if (c.speed !== 1) {
    // Local clip time → media time: the clip's span plays `speed` times as much source.
    const mediaEnd = c.inF + Math.round(c.durationF * c.speed);
    inner.push(`<timeMap><timept time="${t(c.inF)}" value="${t(c.inF)}" interp="linear"/><timept time="${t(c.inF + c.durationF)}" value="${t(mediaEnd)}" interp="linear"/></timeMap>`);
  }
  if (m.kind !== "audio") {
    inner.push(`<adjust-conform type="fill"/>`);
    if (c.scale !== 1) inner.push(`<adjust-transform scale="${c.scale} ${c.scale}"/>`);
  }
  if (m.hasAudio && c.volume !== 1) inner.push(`<adjust-volume amount="${dB(c.volume)}dB"/>`);
  if (m.kind === "image") {
    // A still, the way Final Cut writes one: a clip holding the image for the shot's length.
    const adj = inner.filter((x) => !x.startsWith("<adjust-volume") && !x.startsWith("<timeMap")).join("");
    return `          <clip lane="${lane}" offset="${t(c.startF)}" name="${esc(c.name)}" start="0s" duration="${t(c.durationF)}" format="r0">${adj}<video ref="${ref}" offset="0s" start="0s" duration="${t(c.durationF)}"/></clip>`;
  }
  void p;
  return `          <asset-clip ${attrs}${m.hasAudio && m.kind !== "audio" && c.track !== "V1" ? ` audioRole="dialogue"` : ""}>${inner.join("")}</asset-clip>`;
}

function fcpTitle(ti: ProjectTitle, i: number, ref: string, t: (f: number) => string, p: Project): string {
  const lane = VIDEO_LANE[ti.track];
  const size = ti.kind === "caption" ? Math.round(p.height * 0.035) : Math.round(p.height * 0.05);
  const y = ti.kind === "caption" ? -Math.round(p.height * 0.25) : 0;
  const ts = `ts${i}`;
  return `          <title ref="${ref}" lane="${lane}" offset="${t(ti.startF)}" name="${esc(ti.kind === "caption" ? "Caption" : "Text")}" start="0s" duration="${t(ti.durationF)}">` +
    `<param name="Position" key="9999/999166631/999166633/1/100/101" value="0 ${y}"/>` +
    `<text><text-style ref="${ts}">${esc(ti.text)}</text-style></text>` +
    `<text-style-def id="${ts}"><text-style font="Helvetica" fontSize="${size}" fontFace="Bold" fontColor="1 1 1 1" bold="1" strokeColor="0 0 0 1" strokeWidth="2" alignment="center"/></text-style-def>` +
    `</title>`;
}

const baseName = (path: string) => path.split("/").pop()!.replace(/\.[a-z0-9]+$/i, "");

// ── xmeml v4 (Premiere Pro / Resolve) ───────────────────────────────────────

/** Premiere's "Final Cut Pro XML" (xmeml version 4): tracks V1–V6 and A1–A4. */
export function toXmeml(p: Project): string {
  const rate = `<rate><timebase>${p.fps}</timebase><ntsc>FALSE</ntsc></rate>`;
  const byMedia = new Map(p.media.map((m) => [m.id, m]));
  const fileDone = new Set<string>();
  let n = 0;
  const fileEl = (m: ProjectMedia) => {
    const id = `file-${m.id}`;
    if (fileDone.has(id)) return `<file id="${id}"/>`;
    fileDone.add(id);
    const media = [
      m.kind !== "audio" ? `<video><samplecharacteristics>${rate}<width>${p.width}</width><height>${p.height}</height>${m.source.kind === "overlay" ? "<alphatype>straight</alphatype>" : ""}</samplecharacteristics></video>` : "",
      m.hasAudio ? `<audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount></audio>` : "",
    ].join("");
    return `<file id="${id}"><name>${esc(m.path.split("/").pop()!)}</name><pathurl>${esc(encodeURI(m.path))}</pathurl>${rate}<duration>${m.kind === "image" ? 1 : m.durationF}</duration><media>${media}</media></file>`;
  };
  const clipEl = (c: ProjectClip, kind: "video" | "audio") => {
    const m = byMedia.get(c.media)!;
    const id = `clipitem-${++n}`;
    const srcLen = Math.round(c.durationF * c.speed);
    const filters: string[] = [];
    if (c.speed !== 1) {
      filters.push(`<filter><effect><name>Time Remap</name><effectid>timeremap</effectid><effectcategory>motion</effectcategory><effecttype>motion</effecttype><mediatype>video</mediatype>` +
        `<parameter authoringApp="PremierePro"><parameterid>variablespeed</parameterid><name>variablespeed</name><valuemin>0</valuemin><valuemax>1</valuemax><value>0</value></parameter>` +
        `<parameter authoringApp="PremierePro"><parameterid>speed</parameterid><name>speed</name><valuemin>-100000</valuemin><valuemax>100000</valuemax><value>${Math.round(c.speed * 100 * 100) / 100}</value></parameter>` +
        `<parameter authoringApp="PremierePro"><parameterid>reverse</parameterid><name>reverse</name><value>FALSE</value></parameter>` +
        `<parameter authoringApp="PremierePro"><parameterid>frameblending</parameterid><name>frameblending</name><value>FALSE</value></parameter></effect></filter>`);
    }
    if (kind === "video" && c.scale !== 1) {
      filters.push(`<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory><effecttype>motion</effecttype><mediatype>video</mediatype>` +
        `<parameter authoringApp="PremierePro"><parameterid>scale</parameterid><name>Scale</name><valuemin>0</valuemin><valuemax>1000</valuemax><value>${Math.round(c.scale * 1000) / 10}</value></parameter></effect></filter>`);
    }
    if (kind === "audio" && c.volume !== 1) {
      filters.push(`<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid><effectcategory>audiolevels</effectcategory><effecttype>audiolevels</effecttype><mediatype>audio</mediatype>` +
        `<parameter authoringApp="PremierePro"><parameterid>level</parameterid><name>Level</name><valuemin>0</valuemin><valuemax>3.98109</valuemax><value>${Math.round(c.volume * 10000) / 10000}</value></parameter></effect></filter>`);
    }
    const isStill = m.kind === "image";
    return `<clipitem id="${id}"><name>${esc(c.name)}</name><enabled>${c.enabled ? "TRUE" : "FALSE"}</enabled><duration>${isStill ? c.durationF : m.durationF}</duration>${rate}` +
      `<start>${c.startF}</start><end>${c.startF + c.durationF}</end><in>${isStill ? 0 : c.inF}</in><out>${isStill ? c.durationF : c.inF + srcLen}</out>` +
      `${fileEl(m)}${kind === "audio" ? `<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>` : ""}${filters.join("")}</clipitem>`;
  };
  const titleEl = (ti: ProjectTitle) => {
    const id = `clipitem-${++n}`;
    const size = ti.kind === "caption" ? 42 : 64;
    return `<generatoritem id="${id}"><name>${ti.kind === "caption" ? "Caption" : "Text"}</name><enabled>TRUE</enabled><duration>${ti.durationF}</duration>${rate}` +
      `<start>${ti.startF}</start><end>${ti.startF + ti.durationF}</end><in>0</in><out>${ti.durationF}</out>` +
      `<effect><name>Text</name><effectid>Text</effectid><effectcategory>Text</effectcategory><effecttype>generator</effecttype><mediatype>video</mediatype>` +
      `<parameter authoringApp="PremierePro"><parameterid>str</parameterid><name>Text</name><value>${esc(ti.text)}</value></parameter>` +
      `<parameter authoringApp="PremierePro"><parameterid>fontsize</parameterid><name>Font Size</name><valuemin>0</valuemin><valuemax>1000</valuemax><value>${size}</value></parameter>` +
      `<parameter authoringApp="PremierePro"><parameterid>origin</parameterid><name>Origin</name><value><horiz>0</horiz><vert>${ti.kind === "caption" ? 0.3 : 0}</vert></value></parameter>` +
      `</effect></generatoritem>`;
  };
  const vtrack = (name: string) => {
    const items = [
      ...p.clips.filter((c) => c.track === name).map((c) => ({ at: c.startF, xml: clipEl(c, "video") })),
      ...p.titles.filter((ti) => ti.track === name).map((ti) => ({ at: ti.startF, xml: titleEl(ti) })),
    ].sort((a, b) => a.at - b.at);
    return `<track>${items.map((i) => i.xml).join("")}<enabled>${name === "V6" ? "FALSE" : "TRUE"}</enabled><locked>FALSE</locked></track>`;
  };
  const atrack = (name: string) => `<track>${p.clips.filter((c) => c.track === name).sort((a, b) => a.startF - b.startF).map((c) => clipEl(c, "audio")).join("")}<enabled>TRUE</enabled><locked>FALSE</locked></track>`;
  const markers = p.markers.map((mk) => `<marker><name>${esc(mk.name)}</name><comment>${esc(mk.note ?? "")}</comment><in>${mk.atF}</in><out>-1</out></marker>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="4">
<sequence id="sequence-1"><name>${esc(p.name)}</name><duration>${p.durationF}</duration>${rate}
<timecode>${rate}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>
<media>
<video><format><samplecharacteristics>${rate}<width>${p.width}</width><height>${p.height}</height><pixelaspectratio>square</pixelaspectratio></samplecharacteristics></format>
${["V1", "V2", "V3", "V4", "V5", "V6"].map(vtrack).join("\n")}
</video>
<audio><numOutputChannels>2</numOutputChannels>
${["A1", "A2", "A3", "A4"].map(atrack).join("\n")}
</audio>
</media>
${markers}
</sequence>
</xmeml>
`;
}

// ── CMX3600 EDL ─────────────────────────────────────────────────────────────

/** The footage cut (V1 with its sound) as a CMX3600 EDL: one event per cut, speed changes as M2 lines. */
export function toEdl(p: Project): string {
  const byMedia = new Map(p.media.map((m) => [m.id, m]));
  const reels = new Map<string, string>();
  const reel = (id: string) => {
    if (!reels.has(id)) reels.set(id, `CLIP${reels.size + 1}`.padEnd(8).slice(0, 8));
    return reels.get(id)!;
  };
  const tc = (f: number) => timecode(f, p.fps);
  const lines = [`TITLE: ${p.name.replace(/[^\x20-\x7e]/g, "").slice(0, 70) || "Era edit"}`, "FCM: NON-DROP FRAME", ""];
  let n = 0;
  for (const c of p.clips.filter((x) => x.track === "V1").sort((a, b) => a.startF - b.startF)) {
    const m = byMedia.get(c.media)!;
    const srcLen = Math.round(c.durationF * c.speed);
    n++;
    lines.push(`${String(n).padStart(3, "0")}  ${reel(c.media)} AA/V  C        ${tc(c.inF)} ${tc(c.inF + srcLen)} ${tc(c.startF)} ${tc(c.startF + c.durationF)}`);
    if (c.speed !== 1) lines.push(`M2   ${reel(c.media)}       ${(c.speed * p.fps).toFixed(1).padStart(5, "0")}                ${tc(c.inF)}`);
    lines.push(`* FROM CLIP NAME: ${m.path.split("/").pop()}`, "");
  }
  return lines.join("\n");
}

// ── SRT ─────────────────────────────────────────────────────────────────────

export function toSrt(p: Project): string {
  const t = (f: number) => {
    const ms = Math.round((f / p.fps) * 1000);
    const p2 = (x: number, w = 2) => String(x).padStart(w, "0");
    return `${p2(Math.floor(ms / 3_600_000))}:${p2(Math.floor(ms / 60_000) % 60)}:${p2(Math.floor(ms / 1000) % 60)},${p2(ms % 1000, 3)}`;
  };
  return p.titles
    .filter((ti) => ti.kind === "caption")
    .sort((a, b) => a.startF - b.startF)
    .map((ti, i) => `${i + 1}\n${t(ti.startF)} --> ${t(ti.startF + ti.durationF)}\n${ti.text}\n`)
    .join("\n");
}
