/**
 * QA_LICENSE_01: the licence gate for animated scenes. Every asset (model, rig, animation, texture, HDRI, sound,
 * font, vector art) carries a manifest entry; the gate runs when a pack loads and again before an export, and it
 * fails closed: an asset with no entry, an unknown licence, a banned source or a wrong hash does not load.
 *
 *   Allowed  CC0-1.0, MIT, Apache-2.0, CC-BY-4.0 (its credit goes into the export's credits file), and a
 *            customer's own .vrm whose VRM meta allows commercial use and modification.
 *   Blocked  Mixamo, VRoid preset redistribution, Spine, Live2D, Quaternius QAL, LAFAN1, Bandai Namco motion data,
 *            the live Freesound API, Hunyuan models (restricted in the EU, UK and South Korea), and Era's standing
 *            bans: CC-BY-NC (any version), research-only, AGPL, Wav2Lip, VoxCeleb, LRS2/LRS3, HDTF.
 * Pure: no imports with side effects, used by the browser loader and the server alike.
 */

export type AssetKind = "model" | "rig" | "animation" | "texture" | "hdri" | "sound" | "font" | "vector" | "pack";

export type ManifestEntry = {
  id: string;
  kind: AssetKind;
  /** An SPDX licence id (CC0-1.0, MIT, Apache-2.0, CC-BY-4.0). */
  spdx: string;
  /** Where it came from (a URL). */
  source: string;
  author: string;
  /** Lower-case hex SHA-256 of the file as shipped. */
  sha256: string;
  /** The credit line, required for CC-BY-4.0. */
  attribution?: string;
  /** The customer's own upload (a BYO .vrm): judged by its VRM meta instead of the list. */
  byo?: boolean;
};

export const ALLOWED_SPDX = ["CC0-1.0", "MIT", "Apache-2.0", "CC-BY-4.0"] as const;
const ATTRIBUTION_SPDX = new Set(["CC-BY-4.0"]);

/** Sources and licences that never load, matched against the id, source, author and licence (case-insensitive). */
export const BLOCKED: readonly { name: string; test: RegExp }[] = [
  { name: "Mixamo", test: /mixamo/i },
  { name: "VRoid preset", test: /vroid[\s_-]*(studio)?[\s_-]*preset|vroid\.com\/.*preset/i },
  { name: "Spine", test: /esotericsoftware|spine[\s_-]*(runtime|pro|essential)|\.skel\b/i },
  { name: "Live2D", test: /live2d|cubism/i },
  { name: "Quaternius QAL", test: /\bQAL\b|quaternius[\s_-]*animation[\s_-]*library/i },
  { name: "LAFAN1", test: /lafan/i },
  { name: "Bandai Namco motion data", test: /bandai|namco/i },
  { name: "Freesound API", test: /freesound\.org\/apiv2|freesound[\s_-]*api/i },
  { name: "Hunyuan", test: /hunyuan/i },
  { name: "CC-BY-NC", test: /\bNC\b|non-?commercial|by-nc/i },
  { name: "research-only", test: /research[\s_-]*only|academic[\s_-]*use/i },
  { name: "AGPL", test: /agpl/i },
  { name: "Wav2Lip", test: /wav2lip/i },
  { name: "VoxCeleb", test: /voxceleb/i },
  { name: "LRS2/LRS3", test: /\blrs[23]\b/i },
  { name: "HDTF", test: /\bhdtf\b/i },
];

export type LicenseVerdict = { id: string; ok: boolean; reason: string | null; credit: string | null };

const HEX64 = /^[0-9a-f]{64}$/;

/** One manifest entry, judged. `sha256`: the hash of the bytes actually loaded, when known. */
export function judge(entry: ManifestEntry | null | undefined, sha256?: string): LicenseVerdict {
  if (!entry || typeof entry !== "object" || !entry.id) return { id: entry?.id ?? "?", ok: false, reason: "no manifest entry", credit: null };
  const no = (reason: string): LicenseVerdict => ({ id: entry.id, ok: false, reason, credit: null });
  const text = [entry.id, entry.source, entry.author, entry.spdx, entry.attribution].filter(Boolean).join(" ");
  const banned = BLOCKED.find((b) => b.test.test(text));
  if (banned) return no(`blocked source: ${banned.name}`);
  if (entry.byo) return { id: entry.id, ok: true, reason: null, credit: null }; // checked by vrmMetaAllows at upload
  if (!(ALLOWED_SPDX as readonly string[]).includes(entry.spdx)) return no(`licence not allowed: ${entry.spdx || "none"}`);
  if (!/^https:\/\//.test(entry.source ?? "")) return no("no source URL");
  if (!HEX64.test(entry.sha256 ?? "")) return no("no SHA-256 in the manifest");
  if (sha256 && sha256.toLowerCase() !== entry.sha256) return no("the file does not match its manifest hash");
  if (ATTRIBUTION_SPDX.has(entry.spdx) && !entry.attribution?.trim()) return no("CC-BY-4.0 without its credit line");
  return { id: entry.id, ok: true, reason: null, credit: ATTRIBUTION_SPDX.has(entry.spdx) ? entry.attribution!.trim() : null };
}

/** Every asset a scene uses, judged; `ok` only when all pass. `credits`: the lines for the export's credits file. */
export function gate(ids: readonly string[], manifest: readonly ManifestEntry[], hashes: Record<string, string> = {}) {
  const byId = new Map(manifest.map((e) => [e.id, e]));
  const verdicts = ids.map((id) => judge(byId.get(id) ?? ({ id } as ManifestEntry), hashes[id]));
  return {
    ok: verdicts.every((v) => v.ok),
    blocked: verdicts.filter((v) => !v.ok),
    credits: [...new Set(verdicts.map((v) => v.credit).filter((c): c is string => Boolean(c)))],
  };
}

/**
 * A customer's own .vrm: its meta must allow commercial use and modification, and must not forbid redistribution
 * of a modified avatar in a video. VRM 1.0 (`VRMC_vrm.meta`) and 0.x (`VRM.meta`) are both read.
 */
export function vrmMetaAllows(meta: Record<string, unknown> | null | undefined): { ok: boolean; reason: string | null } {
  if (!meta || typeof meta !== "object") return { ok: false, reason: "the model has no licence information" };
  const m = meta as Record<string, unknown>;
  if (typeof m.commercialUsage === "string" || typeof m.licenseUrl === "string") {
    // VRM 1.0
    const commercial = m.commercialUsage === "corporation" || m.commercialUsage === "personalProfit";
    if (!commercial) return { ok: false, reason: "the model's licence does not allow commercial use" };
    if (m.modification === "prohibited") return { ok: false, reason: "the model's licence does not allow changes" };
    if (m.avatarPermission && m.avatarPermission !== "everyone" && m.avatarPermission !== "onlyAuthor") return { ok: false, reason: "the model's licence limits who may use it" };
    return { ok: true, reason: null };
  }
  // VRM 0.x
  if (m.commercialUssageName !== "Allow" && m.commercialUsageName !== "Allow") return { ok: false, reason: "the model's licence does not allow commercial use" };
  const lic = String(m.licenseName ?? "");
  if (/NC|Redistribution_Prohibited/i.test(lic)) return { ok: false, reason: `the model's licence (${lic}) does not allow this use` };
  return { ok: true, reason: null };
}
