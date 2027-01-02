import type { EffortTier, JobKind } from "./claude/models";
import type { ExtraFootageItem, PhotoItem, ReferenceVideoAnalysis } from "./video-analysis";

/**
 * Hands a prompt, EraBot selections, effort tier, and dropped files from the homepage / Create page
 * to the chat, surviving a sign-up or log-in detour. Kept in localStorage for up to an hour, plus
 * in-memory File references for same-tab navigation.
 */
export type PendingChat = {
  prompt: string;
  kind?: JobKind;
  aspect?: "9:16" | "16:9" | "1:1" | "4:5";
  effort?: EffortTier;
  brollAllowed?: boolean;
  sampleId?: string | null;
  transitions?: string[];
  sfxPack?: string;
  customSfxName?: string | null;
  uploadedMedia?: { key: string; name: string } | null;
  /** More main clips already uploaded (after `uploadedMedia`, in order): edited with it into one video. */
  moreMedia?: { key: string; name: string }[];
  photos?: PhotoItem[];
  extraFootage?: ExtraFootageItem[];
  referenceAnalysis?: ReferenceVideoAnalysis | null;
  mainVideoFile?: File | null;
  /** A style picked from Era's engine's style library (only offered when its `editing` feature is on). */
  epochStyle?: { id: string; name: string } | null;
  /**
   * The customer already pressed send: the chat sends it on arrival. Kept in memory only (same-tab navigation), so a
   * draft that comes back after a sign-up or a reload waits in the box instead of starting (and charging) by itself.
   */
  autoSend?: boolean;
};

const KEY = "era.chat.pending.v1";
const TTL_MS = 60 * 60 * 1000;
let memoryFiles: { mainVideoFile?: File | null; extraFootage?: ExtraFootageItem[]; photos?: PhotoItem[]; autoSend?: boolean; referenceFile?: File } | null = null;

export function savePendingChat(p: PendingChat) {
  memoryFiles = {
    mainVideoFile: p.mainVideoFile ?? null,
    extraFootage: p.extraFootage,
    photos: p.photos,
    autoSend: p.autoSend,
    // The style reference's file stays in memory (same tab) so the chat can upload it; its analysis is serialised.
    referenceFile: p.referenceAnalysis?.file,
  };
  try {
    const serializable: PendingChat = {
      ...p,
      mainVideoFile: undefined,
      extraFootage: undefined,
      autoSend: undefined,
      referenceAnalysis: p.referenceAnalysis ? { ...p.referenceAnalysis, file: undefined } : p.referenceAnalysis,
    };
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), p: serializable }));
  } catch {}
}

export function takePendingChat(): PendingChat | null {
  const mem = memoryFiles;
  memoryFiles = null;
  try {
    const raw = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    if (!raw) {
      if (mem?.mainVideoFile) {
        return { prompt: "", mainVideoFile: mem.mainVideoFile, extraFootage: mem.extraFootage, photos: mem.photos };
      }
      return null;
    }
    const { at, p } = JSON.parse(raw) as { at: number; p: PendingChat };
    if (Date.now() - at > TTL_MS || typeof p?.prompt !== "string") return null;
    return {
      ...p,
      mainVideoFile: mem?.mainVideoFile ?? null,
      extraFootage: mem?.extraFootage ?? p.extraFootage,
      photos: mem?.photos ?? p.photos,
      autoSend: mem?.autoSend === true,
      referenceAnalysis: p.referenceAnalysis ? { ...p.referenceAnalysis, ...(mem?.referenceFile ? { file: mem.referenceFile } : {}) } : p.referenceAnalysis,
    };
  } catch {
    return null;
  }
}
