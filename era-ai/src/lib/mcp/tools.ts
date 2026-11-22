import "server-only";
import { LAUNCH_STYLES } from "@/lib/render/launch";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { looks } from "@/content/looks";
import { motionCategories, stylesIn } from "@/content/motionLibrary";
import {
  CREDIT_TENTHS,
  DISPLAY_CREDITS_PER_CREDIT,
  FREE_REVISIONS_PER_EXPORT,
  displayCredits,
  formatCredits,
} from "@/lib/claude/credits";
import { JOB_KINDS } from "@/lib/claude/models";
import {
  apiAccount,
  apiCreateVideo,
  apiGetVideo,
  apiJob,
  apiListProjects,
  apiReviseVideo,
} from "@/lib/claude/public-api";
import { refusalResponse } from "@/lib/claude/public";
import { claudeRpc, getClaudeService } from "@/lib/claude/server";
import {
  createSupabaseClaudeStore,
  notInstalled,
} from "@/lib/claude/supabase-store";
import { MAX_BROLL, isOwnBrollKey } from "@/lib/claude/broll";
import {
  BASE_STYLES,
  CINEMATIC_STYLES,
  SOCIAL_STYLES,
  DEFAULT_BRAND_KIT,
  MAX_CLIPS,
  MUSIC_CHOICES,
  PLACEMENTS,
  STYLE_FAMILIES,
  brandKitSchema,
  isEpochStyleId,
  isStyleFamily,
  parseBrandKit,
  styleLabel,
} from "@/lib/epoch/editing";
import { createEpochClient } from "@/lib/epoch/client";
import { epochConfig, epochFeaturesFor } from "@/lib/epoch/server";
import {
  getRenderService,
  renderStore,
  renderUnavailable,
} from "@/lib/render/server";
import { effectiveStatus, publicRender } from "@/lib/render/status";
import { renderNotInstalled } from "@/lib/render/supabase-store";
import { getStorage, storageFor } from "@/lib/storage";
import {
  MAX_UPLOAD_BYTES,
  referencePrefix,
  resolveVideoType,
  safeFileName,
} from "@/lib/storage/config";
import { serverRpc } from "@/lib/supabase/server";
import { isRowIdLoose } from "@/lib/ids";
import { siteUrl } from "@/lib/site";
import { directMediaUrl, fileNameFromUrl } from "./media-url";
import { toolResult, type ToolDef, type ToolResult } from "./protocol";
import { clipsService } from "@/lib/clips/server";
import {
  ASPECTS as CLIP_ASPECTS,
  CLIP_TENTHS,
  ClipsError,
  MAX_CLIPS as CLIPS_MAX,
  MAX_SECONDS as CLIPS_MAX_SECONDS,
  MIN_CLIPS as CLIPS_MIN,
  MIN_SECONDS as CLIPS_MIN_SECONDS,
  type ClipsService,
} from "@/lib/clips/service";

/**
 * Era AI's MCP tools: everything a customer can do in the chat, from an AI assistant. Every tool runs for the
 * signed-in account and spends its credits exactly like the website (an edit = one export credit charge; renders are
 * covered by it; the first changes are free). Descriptions are written for the model that calls them.
 *
 * Clips (long video → short clips) use the same service as the /clips page: create_clips, get_clips, list_clips,
 * get_clip_download.
 */

const CR = (tenths: number) => displayCredits(tenths);
const R = (value: unknown) => toolResult(value);
const E = (message: string) => toolResult(message, true);
const RO = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};
const hexColor = { type: "string", pattern: "^#[0-9a-fA-F]{6}$" };
const ASPECTS = ["9:16", "16:9", "1:1", "4:5"] as const;
const URL_IMPORT_MAX = 2 * 1024 ** 3;
const keyPattern = "^uploads/[A-Za-z0-9_\\-/.]+$";

export const MCP_INSTRUCTIONS = [
  "Era AI edits videos. Typical flow:",
  "1) Get the footage in: import_media_from_url for a public link (Google Drive, Dropbox or any direct https link), or create_upload to get a URL you PUT a local file to. Each returns a media key.",
  "2) Optionally pick a look: list_styles (cinematic levels, the style library, looks), and the brand kit (get_brand_kit / set_brand_kit).",
  "3) create_edit with the media keys (up to 20 main clips edited into ONE video, plus optional b-roll) and a prompt describing the edit. It spends credits — say so and check estimate_credits / get_account first if the user cares.",
  "4) Poll get_edit every ~10 s until status is succeeded (transcription, then planning). Share view_url, where the user can watch and tweak it.",
  "5) render_video to make the MP4, then poll get_render until status is done and share download_url (valid 1 hour; the file is kept 24 hours).",
  "Use request_changes for edits in plain words (re-render after). search / fetch find past edits. Videos are AI-edited.",
].join("\n");

export const TOOLS: ToolDef[] = [
  {
    name: "get_account",
    title: "Account and credits",
    description: `The connected Era AI account: credit balance and today's exports. display_credits is the balance as the Era website shows it (quote this); credits is an older unit (1 = ${DISPLAY_CREDITS_PER_CREDIT} display credits).`,
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "estimate_credits",
    title: "Estimate credits",
    description:
      "What an edit costs before you create it (display_credits matches the Era website). Rendering the finished edit is included.",
    inputSchema: {
      type: "object",
      properties: {
        style: { type: "string", enum: [...JOB_KINDS], default: "other" },
        duration_seconds: { type: "number", exclusiveMinimum: 0 },
      },
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "list_styles",
    title: "Styles",
    description:
      "Editing styles for create_edit's `style`: `social` (short-form edit styles: viral_talking_head, podcast_clip, story_doc, clean_aesthetic, explainer, ugc_ad, plus trending presets trend_retention, trend_studio_podcast, trend_studio_doc, trend_premium, trend_lifestyle_short), `cinematic` (three film-grade interview levels: cinematic_light, cinematic_medium, cinematic_complex), `library` (Era's style library of caption, pop-up, motion-graphics, full-motion and hybrid styles, ids like cap-0042; filter with family/query), `base` (dynamic_captions, popup, hybrid, full_motion), `looks` and `motion` (colour looks and motion styles for create_video). Default: social + cinematic + base + the first library page.",
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["all", "social", "cinematic", "library", "base", "looks", "motion"],
          default: "all",
        },
        family: {
          type: "string",
          enum: STYLE_FAMILIES.map((f) => f.id),
          description: "Library family.",
        },
        query: {
          type: "string",
          maxLength: 100,
          description: "Search the library by name, font or colour.",
        },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
        cursor: {
          type: "string",
          description: "next_cursor from the previous page.",
        },
      },
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "list_looks",
    title: "Looks",
    description:
      "Era's colour looks (ids, names, what they suit), for create_video's look_id.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "list_motion_styles",
    title: "Motion styles",
    description:
      "Motion styles, optionally for one category, for create_video's motion_style_id.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", enum: motionCategories.map((c) => c.id) },
      },
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "create_upload",
    title: "Upload a file",
    description:
      "Get a one-time upload URL for a video file (MP4, MOV, WebM or MKV, up to 5 GB). PUT the raw bytes to upload.url with upload.headers (e.g. curl -X PUT --upload-file clip.mp4 -H 'Content-Type: video/mp4' '<url>'), then pass `key` to create_edit. The URL works for 6 hours.",
    inputSchema: {
      type: "object",
      properties: {
        file_name: { type: "string", minLength: 1, maxLength: 255 },
        size_bytes: { type: "integer", minimum: 1 },
        content_type: {
          type: "string",
          maxLength: 100,
          description: "e.g. video/mp4 (optional; guessed from the name).",
        },
      },
      required: ["file_name", "size_bytes"],
      additionalProperties: false,
    },
    annotations: WRITE,
  },
  {
    name: "import_media_from_url",
    title: "Import a video from a link",
    description:
      "Copy a video from a public link into the account and return its media key for create_edit. Works with direct https file links, Google Drive share links (shared as 'Anyone with the link') and Dropbox share links. Up to 2 GB. YouTube and other streaming pages are not supported. Use only footage the user has the rights to.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", minLength: 8, maxLength: 2000 },
        file_name: { type: "string", maxLength: 255 },
      },
      required: ["url"],
      additionalProperties: false,
    },
    annotations: { ...WRITE, openWorldHint: true },
  },
  {
    name: "create_edit",
    title: "Edit uploaded footage",
    description: `Edit the user's footage into ONE finished video. Pass 1–${MAX_CLIPS} main clips (media keys from create_upload / import_media_from_url) — they are transcribed and joined in story order (or the given order with clip_order "mine") — plus optional b-roll (up to ${MAX_BROLL}) used as cutaways. The prompt says what to make: captions, pop-ups, motion graphics, pacing, music, where captions go, tone. Costs ${CR(CREDIT_TENTHS.export)} credits (${CR(CREDIT_TENTHS.opusExport)} for hybrid / full_motion over 30 s); rendering is included. Returns the job: poll get_edit every ~10 s.`,
    inputSchema: {
      type: "object",
      properties: {
        prompt: {
          type: "string",
          minLength: 1,
          maxLength: 20000,
          description: "What the edit should be.",
        },
        clips: {
          type: "array",
          minItems: 1,
          maxItems: MAX_CLIPS,
          items: { type: "string", pattern: keyPattern },
          description: "Main clips' media keys, in shooting order.",
        },
        clip_order: {
          type: "string",
          enum: ["story", "mine"],
          default: "story",
          description:
            "story = Era picks the order that tells the story; mine = keep the given order.",
        },
        broll: {
          type: "array",
          maxItems: MAX_BROLL,
          items: { type: "string", pattern: keyPattern },
          description:
            "Optional b-roll media keys (cutaways, laid over muted).",
        },
        style: {
          type: "string",
          description:
            "Optional style id from list_styles (a social style like viral_talking_head or podcast_clip, cinematic_light / cinematic_medium / cinematic_complex, a library id like cap-0042, or a base style).",
        },
        kind: {
          type: "string",
          enum: [...JOB_KINDS],
          default: "other",
          description:
            "caption_only = captions on footage; hybrid = footage plus motion graphics; full_motion = fully animated; other = anything else.",
        },
        aspect_ratio: { type: "string", enum: [...ASPECTS], default: "9:16" },
        music: {
          type: "string",
          enum: [...MUSIC_CHOICES],
          description: "auto = Era adds a fitting music bed; none = no music.",
        },
        caption_placement: {
          type: "string",
          enum: [...PLACEMENTS],
          description: "auto = around the speaker, never over the face.",
        },
        stock_broll: {
          type: "boolean",
          description:
            "Short stock cutaways where the words name something you can show (default on unless you pass broll; your own b-roll always wins). false = no stock footage.",
        },
        title: {
          type: "string",
          maxLength: 300,
          description: "Optional title for the video's opening/name tag.",
        },
        request_id: {
          type: "string",
          pattern: "^[A-Za-z0-9_-]{8,80}$",
          description:
            "Optional idempotency key: repeating it returns the same job.",
        },
      },
      required: ["prompt", "clips"],
      additionalProperties: false,
    },
    annotations: WRITE,
  },
  {
    name: "create_video",
    title: "Plan a video from a prompt",
    description: `Plan an edit from a prompt alone (no footage): cuts, captions and motion — e.g. a fully animated explainer. For the user's own footage use create_edit. Costs ${CR(CREDIT_TENTHS.export)} credits (${CR(CREDIT_TENTHS.opusExport)} for hybrid / full_motion over 30 s). Poll get_edit.`,
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", minLength: 1, maxLength: 20000 },
        style: { type: "string", enum: [...JOB_KINDS], default: "other" },
        aspect_ratio: { type: "string", enum: [...ASPECTS], default: "9:16" },
        transcript: { type: "string", maxLength: 200000 },
        look_id: { type: "string", enum: looks.map((l) => l.id) },
        motion_style_id: { type: "string" },
        colors: {
          type: "object",
          properties: {
            primary: hexColor,
            secondary: hexColor,
            accent: hexColor,
          },
          required: ["primary"],
          additionalProperties: false,
        },
        duration_seconds: {
          type: "number",
          exclusiveMinimum: 0,
          maximum: 36000,
        },
        focus: { type: "string", enum: ["captions", "cuts", "reframe"] },
        request_id: { type: "string" },
      },
      required: ["prompt"],
      additionalProperties: false,
    },
    annotations: WRITE,
  },
  {
    name: "create_launch_video",
    title: "Make a launch video",
    description: `Make a launch / promo film from a prompt alone: the product's name, what it does, its features, and any numbers or quote to use (nothing else is invented). Era plans every shot (kinetic type, product UI, logo builds), writes an original score on the same beat and adds sound design and a voiceover. Pick a launch_style: ${LAUNCH_STYLES.map((s) => `${s.id} (${s.about})`).join("; ")}. Costs ${CR(CREDIT_TENTHS.export)} credits to plan. Poll get_edit, then render_video.`,
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", minLength: 3, maxLength: 4000, description: "The product, what it does, its features, its address." },
        launch_style: { type: "string", enum: LAUNCH_STYLES.map((s) => s.id), default: "product_launch" },
        aspect_ratio: { type: "string", enum: [...ASPECTS], default: "16:9" },
        duration_seconds: { type: "number", minimum: 6, maximum: 90 },
        request_id: { type: "string", pattern: "^[A-Za-z0-9_-]{8,80}$" },
      },
      required: ["prompt"],
      additionalProperties: false,
    },
    annotations: WRITE,
  },
  {
    name: "get_edit",
    title: "Edit status",
    description:
      "Status of an edit or revision: status (queued, running, succeeded, failed, cancelled), the step it is on (transcribing, planning, done), the plan once it has succeeded, its render if one was started, and view_url to watch it on Era.",
    inputSchema: {
      type: "object",
      properties: { video_id: { type: "string" } },
      required: ["video_id"],
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "get_video",
    title: "Edit status (alias)",
    description: "Same as get_edit (kept for older integrations).",
    inputSchema: {
      type: "object",
      properties: { video_id: { type: "string" } },
      required: ["video_id"],
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "request_changes",
    title: "Request changes",
    description: `Change an edit's latest plan in plain words ("captions bigger", "cut the intro", "warmer music"). The first ${FREE_REVISIONS_PER_EXPORT} changes per edit are free, then ${CR(CREDIT_TENTHS.revision)} credits each. Returns the revision job; poll get_edit, then render_video it.`,
    inputSchema: {
      type: "object",
      properties: {
        video_id: { type: "string" },
        change: { type: "string", minLength: 1, maxLength: 20000 },
        request_id: { type: "string" },
      },
      required: ["video_id", "change"],
      additionalProperties: false,
    },
    annotations: WRITE,
  },
  {
    name: "render_video",
    title: "Render the MP4",
    description:
      "Render a succeeded edit (or revision) into an MP4. Included in the edit's credits; starting it again while it renders returns the same render. Poll get_render until status is done.",
    inputSchema: {
      type: "object",
      properties: { video_id: { type: "string" } },
      required: ["video_id"],
      additionalProperties: false,
    },
    annotations: { ...WRITE, idempotentHint: true },
  },
  {
    name: "get_render",
    title: "Render status and download link",
    description:
      "The render of an edit: status (queued, rendering, done, failed, expired), progress 0–1, and when done a download_url valid for 1 hour (the file is kept 24 hours; an expired render can be started again free).",
    inputSchema: {
      type: "object",
      properties: { video_id: { type: "string" } },
      required: ["video_id"],
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "list_projects",
    title: "Edits",
    description: "The account's recent edits, newest first, with view links.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "get_brand_kit",
    title: "Brand kit",
    description:
      "The user's brand kit (colours, fonts, logo) that Era's editor applies to captions and graphics, or null.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "set_brand_kit",
    title: "Save brand kit",
    description:
      "Save the brand kit used by every new edit. Colours are 6-digit hex. Fields left out keep their current values. Fonts: Montserrat, Poppins, Inter, Oswald, Anton, Bebas Neue, Archivo Black, Playfair Display, Manrope, Outfit, Space Grotesk, DM Sans.",
    inputSchema: {
      type: "object",
      properties: {
        primary: hexColor,
        secondary: hexColor,
        accent: hexColor,
        text: hexColor,
        textOnLight: hexColor,
        fontFamily: { type: "string" },
        bodyFont: { type: "string" },
        arabicFont: { type: "string" },
        roundness: { type: "number", minimum: 0, maximum: 1 },
      },
      additionalProperties: false,
    },
    annotations: { ...WRITE, idempotentHint: true },
  },
  {
    name: "create_clips",
    title: "Cut a long video into short clips",
    description: `Turn one long video (podcast, interview, talk, stream; up to 3 hours) into short, fully edited clips. Era finds the strongest moments (each opens on a hook and ends on a finished sentence), reframes them to the chosen shape following the speaker, and edits each one in the chosen style (captions, pop-ups, motion graphics, music). Pass the media key of the long video from create_upload / import_media_from_url. Each finished clip costs ${CR(CLIP_TENTHS)} credits, charged when it starts rendering and refunded if it fails. Returns the project: poll get_clips every ~15 s until stage is "done".`,
    inputSchema: {
      type: "object",
      properties: {
        media_key: { type: "string", pattern: keyPattern, description: "The long video's media key." },
        file_name: { type: "string", maxLength: 255 },
        count: { type: "integer", minimum: CLIPS_MIN, maximum: CLIPS_MAX, default: 5, description: "How many clips." },
        seconds: { type: "integer", minimum: CLIPS_MIN_SECONDS, maximum: CLIPS_MAX_SECONDS, default: 45, description: "About how long each clip is." },
        aspect: { type: "string", enum: [...CLIP_ASPECTS], default: "9:16" },
        style: { type: "string", description: "dynamic_captions, popup, hybrid, full_motion, a social style (viral_talking_head, podcast_clip, story_doc, clean_aesthetic, explainer, ugc_ad, or a trending preset trend_retention, trend_studio_podcast, trend_studio_doc, trend_premium, trend_lifestyle_short), cinematic_light / cinematic_medium / cinematic_complex, or a library id from list_styles." },
        focus: { type: "string", maxLength: 500, description: "Optional: what the clips should be about (\"clips about pricing\")." },
        music: { type: "boolean", default: false, description: "Add a music bed." },
        stock_broll: { type: "boolean", default: true, description: "Short stock cutaways in each clip where the words name something; false = none." },
      },
      required: ["media_key"],
      additionalProperties: false,
    },
    annotations: WRITE,
  },
  {
    name: "get_clips",
    title: "Clip project status",
    description: "A clip project and its clips (title, opening line, why it was picked, length, state). Calling it also moves the project along (analysis, then picking, then rendering each clip). Poll every ~15 s; when a clip is ready, get_clip_download gives its link.",
    inputSchema: {
      type: "object",
      properties: { project_id: { type: "string", maxLength: 40 } },
      required: ["project_id"],
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "list_clips",
    title: "List clip projects",
    description: "The account's clip projects, newest first.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: RO,
  },
  {
    name: "get_clip_download",
    title: "Download a clip",
    description: "A link (valid about an hour) to download one finished clip of a project (rank = its number in get_clips).",
    inputSchema: {
      type: "object",
      properties: {
        project_id: { type: "string", maxLength: 40 },
        rank: { type: "integer", minimum: 1, maximum: CLIPS_MAX },
      },
      required: ["project_id", "rank"],
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "search",
    title: "Search edits",
    description:
      "Search the user's Era edits by words in their title. Returns results with id, title and url; open one with fetch.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", maxLength: 300 } },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "fetch",
    title: "Open an edit",
    description:
      "The full record of one edit found with search: its status, plan and link.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: RO,
  },
];

// ── helpers ──────────────────────────────────────────────────────────────────

const ownVideoKey = (key: string, userId: string) =>
  key.length <= 300 &&
  !key.includes("..") &&
  /^[A-Za-z0-9._/-]+$/.test(key) &&
  key.startsWith(`uploads/${userId}/`) &&
  !key.startsWith(referencePrefix(userId));

async function stored(key: string): Promise<boolean> {
  const storage = getStorage();
  return Boolean(
    storage && (await storage.objectSize(key).catch(() => null)) !== null,
  );
}

function newUploadKey(userId: string, fileName: string) {
  const day = new Date().toISOString().slice(0, 10);
  return `uploads/${userId}/${day}/${randomUUID().slice(0, 8)}-${safeFileName(fileName)}`;
}

async function getJob(userId: string, id: string) {
  if (!isRowIdLoose(id)) return null;
  return createSupabaseClaudeStore(claudeRpc).getJob(id, userId);
}

function stepOf(job: { status: string; transcript_status?: string | null }) {
  if (job.status === "queued") return "queued";
  if (job.status === "running")
    return job.transcript_status === "pending" ? "transcribing" : "planning";
  return job.status === "succeeded" ? "done" : job.status;
}

async function renderFor(userId: string, jobId: string) {
  try {
    const row = await renderStore().forJob(jobId, userId);
    if (!row) return null;
    const pub = publicRender(row);
    let download_url: string | null = null;
    if (effectiveStatus(row) === "done" && row.output_key && !row.mock) {
      for (const d of storageFor()) {
        if (!d.readUrl) continue;
        if ((await d.objectSize(row.output_key).catch(() => null)) === null)
          continue;
        download_url = await d.readUrl(row.output_key, 3600).catch(() => null);
        if (download_url) break;
      }
      download_url ??= `${siteUrl()}${pub.downloadUrl}`;
    }
    return {
      id: pub.id,
      status: pub.status,
      progress: pub.progress,
      error: pub.error,
      duration_seconds: pub.duration,
      aspect: pub.aspect,
      bytes: pub.bytes,
      download_url,
      expires_at: pub.expiresAt,
      can_retry: pub.canRetry,
    };
  } catch (err) {
    if (renderNotInstalled(err)) return null;
    throw err;
  }
}

async function streamToStorage(
  src: Response,
  key: string,
  contentType: string,
  size: number,
) {
  const storage = getStorage();
  if (!storage) throw new Error("storage isn't configured");
  const target = await storage.createUploadTarget({ key, contentType, size });
  // Workers stream a body of known length with FixedLengthStream; elsewhere (tests, Node) the body is buffered.
  const FLS = (
    globalThis as { FixedLengthStream?: new (n: number) => TransformStream }
  ).FixedLengthStream;
  let body: BodyInit;
  if (FLS && src.body) {
    const { readable, writable } = new FLS(size);
    void src.body.pipeTo(writable).catch(() => undefined);
    body = readable;
  } else {
    body = new Uint8Array(await src.arrayBuffer());
  }
  const put = await fetch(target.url, {
    method: "PUT",
    headers: { ...target.headers, "Content-Length": String(size) },
    body,
  });
  if (!put.ok) throw new Error(`storage answered ${put.status}`);
}

// ── tool runner ──────────────────────────────────────────────────────────────

/** The clips service when Clips is on for this account (the same gate as the /clips page), else why not. */
async function clipsFor(userId: string): Promise<ClipsService | string> {
  const svc = clipsService();
  if (!svc) return "Clips isn't available right now.";
  const features: string[] = await epochFeaturesFor({ id: userId, isAdmin: false }).catch(() => [] as string[]);
  return features.includes("export") ? svc : "Clips isn't available on this account yet.";
}

export async function runTool(
  userId: string,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolResult | null> {
  switch (name) {
    case "create_clips": {
      const svc = await clipsFor(userId);
      if (typeof svc === "string") return E(svc);
      const key = String(args.media_key ?? "");
      if (!ownVideoKey(key, userId)) return E("That media key isn't one of your uploads.");
      try {
        const project = await svc.create(userId, {
          key,
          name: String(args.file_name ?? key.split("/").pop() ?? "video.mp4"),
          count: typeof args.count === "number" ? args.count : undefined,
          seconds: typeof args.seconds === "number" ? args.seconds : undefined,
          aspect: typeof args.aspect === "string" ? args.aspect : undefined,
          style: typeof args.style === "string" ? args.style : undefined,
          focus: typeof args.focus === "string" ? args.focus : undefined,
          music: typeof args.music === "boolean" ? args.music : undefined,
          stockBroll: typeof args.stock_broll === "boolean" ? args.stock_broll : undefined,
        });
        return R({ project, next: "Poll get_clips every ~15 s." });
      } catch (err) {
        if (err instanceof ClipsError) return E(err.message);
        throw err;
      }
    }
    case "get_clips": {
      const svc = await clipsFor(userId);
      if (typeof svc === "string") return E(svc);
      const p = await svc.get(userId, String(args.project_id ?? "")).catch((err) => {
        if (err instanceof ClipsError) return null;
        throw err;
      });
      return p ? R({ project: p, web: `${siteUrl()}/clips` }) : E("No such clip project.");
    }
    case "list_clips": {
      const svc = await clipsFor(userId);
      if (typeof svc === "string") return E(svc);
      return R({ projects: await svc.list(userId) });
    }
    case "get_clip_download": {
      const svc = await clipsFor(userId);
      if (typeof svc === "string") return E(svc);
      const rank = Number(args.rank);
      if (!Number.isInteger(rank) || rank < 1 || rank > CLIPS_MAX) return E("Which clip? Pass its rank.");
      const url = await svc.downloadUrl(userId, String(args.project_id ?? ""), rank).catch(() => null);
      return url ? R({ download_url: url, expires_in_seconds: 3600 }) : E("That clip isn't ready yet.");
    }
    case "get_account": {
      const a = await apiAccount(userId);
      return a ? R(a) : E("Your credits can't be read right now.");
    }
    case "estimate_credits": {
      const style = (JOB_KINDS as readonly string[]).includes(
        String(args.style),
      )
        ? String(args.style)
        : "other";
      const long =
        Number(args.duration_seconds ?? 0) > 30 ||
        args.duration_seconds === undefined;
      const tenths =
        (style === "hybrid" || style === "full_motion") && long
          ? CREDIT_TENTHS.opusExport
          : CREDIT_TENTHS.export;
      return R({
        style,
        display_credits: CR(tenths),
        rendering: "included",
        revisions: `first ${FREE_REVISIONS_PER_EXPORT} free, then ${CR(CREDIT_TENTHS.revision)} credits each`,
        credits: formatCredits(tenths),
      });
    }
    case "list_looks":
      return R({
        looks: looks.map(({ id, name, vibe, bestFor }) => ({
          id,
          name,
          vibe,
          best_for: bestFor,
        })),
      });
    case "list_motion_styles": {
      const cats = args.category
        ? motionCategories.filter((c) => c.id === args.category)
        : motionCategories;
      return R({
        categories: cats.map((c) => ({
          id: c.id,
          name: c.name,
          styles: stylesIn(c.id).map((s) => ({
            id: s.id,
            name: s.name,
            vibe: s.vibe,
          })),
        })),
      });
    }
    case "list_styles":
      return R(await listStyles(userId, args));
    case "create_upload": {
      const p = z
        .object({
          file_name: z.string().min(1).max(255),
          size_bytes: z.number().int().positive(),
          content_type: z.string().max(100).optional(),
        })
        .safeParse(args);
      if (!p.success) return E("Give file_name and size_bytes.");
      const type = resolveVideoType(
        p.data.file_name,
        p.data.content_type ?? "",
      );
      if (!type) return E("Upload a video: MP4, MOV, WebM or MKV.");
      if (p.data.size_bytes > MAX_UPLOAD_BYTES)
        return E("That file is larger than the 5 GB upload limit.");
      const storage = getStorage();
      if (!storage || storage.name === "blob")
        return E(
          "Uploads from AI apps aren't available right now. Use import_media_from_url or upload on the Era website.",
        );
      const key = newUploadKey(userId, p.data.file_name);
      const target = await storage.createUploadTarget({
        key,
        contentType: type,
        size: p.data.size_bytes,
      });
      return R({
        key,
        upload: {
          method: target.method,
          url: target.url,
          headers: target.headers,
        },
        expires_in_seconds: 6 * 3600,
        next: "PUT the file to upload.url with upload.headers, then call create_edit with clips: [key].",
      });
    }
    case "import_media_from_url":
      return importFromUrl(userId, args);
    case "create_edit":
      return createEdit(userId, args);
    case "create_launch_video": {
      const style = LAUNCH_STYLES.find((s) => s.id === args.launch_style) ?? LAUNCH_STYLES[0];
      const secs = typeof args.duration_seconds === "number" ? ` ${Math.round(args.duration_seconds)} seconds.` : "";
      // The launch planner reads the style and the request from these words (src/lib/render/launch.ts isLaunchRequest).
      const prompt = `Launch video, ${style.label.toLowerCase()} style (${style.id}).${secs}\n${String(args.prompt ?? "")}`;
      const r = await apiCreateVideo(userId, { prompt, style: "full_motion", aspect_ratio: args.aspect_ratio ?? "16:9", ...(args.request_id ? { request_id: args.request_id } : {}) });
      return r.ok ? R({ ...r.data, launch_style: style.id, rendering: "render_video" }) : E(r.message);
    }
    case "create_video": {
      const r = await apiCreateVideo(userId, args);
      return r.ok ? R({ ...r.data, rendering: "render_video" }) : E(r.message);
    }
    case "get_edit":
    case "get_video": {
      const job = await getJob(userId, String(args.video_id ?? ""));
      if (!job) return E("Edit not found.");
      const out = {
        ...apiJob(job),
        rendering: undefined,
        step: stepOf(job),
        render:
          job.status === "succeeded" ? await renderFor(userId, job.id) : null,
      };
      return R(out);
    }
    case "request_changes": {
      const r = await apiReviseVideo(userId, String(args.video_id ?? ""), {
        prompt: args.change,
        request_id: args.request_id,
      });
      return r.ok ? R({ ...r.data, rendering: "render_video" }) : E(r.message);
    }
    case "render_video": {
      const id = String(args.video_id ?? "");
      if (!isRowIdLoose(id)) return E("Edit not found.");
      const off = renderUnavailable();
      if (off) return E("Rendering isn't available right now.");
      try {
        const r = await getRenderService().start(userId, id);
        if (!r.ok) return E(r.reason);
        return R({
          started: r.started,
          render: await renderFor(userId, id),
          next: "Poll get_render every ~10 s.",
        });
      } catch (err) {
        if (renderNotInstalled(err)) return E("Rendering isn't set up yet.");
        throw err;
      }
    }
    case "get_render": {
      const id = String(args.video_id ?? "");
      if (!isRowIdLoose(id)) return E("Edit not found.");
      const r = await renderFor(userId, id);
      return r
        ? R(r)
        : R({
            status: "not_started",
            next: "Call render_video once the edit has succeeded.",
          });
    }
    case "list_projects":
      return R({
        projects: await apiListProjects(
          userId,
          Math.min(50, Math.max(1, Number(args.limit ?? 10) || 10)),
        ),
      });
    case "get_brand_kit": {
      const kit = parseBrandKit(
        await serverRpc<unknown>("server_brand_kit_get", {
          p_user_id: userId,
        }).catch(() => null),
      );
      return R({ kit, edit_on_web: `${siteUrl()}/settings?tab=brand` });
    }
    case "set_brand_kit": {
      const before = parseBrandKit(
        await serverRpc<unknown>("server_brand_kit_get", {
          p_user_id: userId,
        }).catch(() => null),
      );
      const merged = brandKitSchema.safeParse({
        ...(before ?? DEFAULT_BRAND_KIT),
        ...args,
        logoKey: before?.logoKey ?? null,
      });
      if (!merged.success)
        return E(
          merged.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; "),
        );
      try {
        await serverRpc("server_brand_kit_set", {
          p_user_id: userId,
          p_kit: merged.data,
        });
      } catch {
        return E("Your brand kit couldn't be saved. Try again in a moment.");
      }
      return R({
        kit: merged.data,
        logo: merged.data.logoKey
          ? "kept"
          : "add a logo on the Era website: Settings → Brand kit",
      });
    }
    case "search": {
      const q = String(args.query ?? "")
        .trim()
        .toLowerCase();
      const words = q.split(/\s+/).filter(Boolean);
      const all = await apiListProjects(userId, 100);
      const hits = all
        .filter(
          (p) =>
            !words.length ||
            words.every((w) => (p.title ?? "").toLowerCase().includes(w)),
        )
        .slice(0, 20);
      return R({
        results: hits.map((p) => ({
          id: p.id,
          title: p.title || "Untitled edit",
          url: p.view_url,
        })),
      });
    }
    case "fetch": {
      const r = await apiGetVideo(userId, String(args.id ?? ""));
      if (!r.ok) return E(r.message);
      const d = r.data;
      return R({
        id: d.id,
        title: `Era edit ${d.id.slice(0, 8)}`,
        text: JSON.stringify(
          { status: d.status, style: d.style, plan: d.plan, error: d.error },
          null,
          2,
        ),
        url: d.view_url,
        metadata: { status: d.status, created_at: d.created_at },
      });
    }
    default:
      return null;
  }
}

async function listStyles(userId: string, args: Record<string, unknown>) {
  const kind = String(args.kind ?? "all");
  const out: Record<string, unknown> = {};
  if (kind === "all" || kind === "social")
    out.social = SOCIAL_STYLES.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.line,
      adds: c.adds,
      preview: `${siteUrl()}/work/social/${c.id}.jpg`,
    }));
  if (kind === "all" || kind === "cinematic")
    out.cinematic = CINEMATIC_STYLES.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.line,
      adds: c.adds,
      preview: `${siteUrl()}${c.image}`,
    }));
  if (kind === "all" || kind === "base")
    out.base = BASE_STYLES.map((id) => ({ id }));
  if (kind === "looks")
    out.looks = looks.map(({ id, name, vibe }) => ({ id, name, vibe }));
  if (kind === "motion")
    out.motion = motionCategories.map((c) => ({
      category: c.id,
      styles: stylesIn(c.id).map((s) => ({ id: s.id, name: s.name })),
    }));
  if (kind === "all" || kind === "library") {
    const cfg = epochConfig();
    if (!cfg) out.library = { available: false };
    else {
      const family = isStyleFamily(args.family) ? args.family : undefined;
      const limit = Math.max(1, Math.min(100, Number(args.limit ?? 20) || 20));
      const cursor =
        typeof args.cursor === "string" && /^\d{1,6}$/.test(args.cursor)
          ? args.cursor
          : undefined;
      const q =
        typeof args.query === "string" ? args.query.slice(0, 100) : undefined;
      try {
        const page = await createEpochClient({
          url: cfg.url,
          token: cfg.token,
          timeoutMs: 20_000,
        }).styleLibrary(userId, { family, q, cursor, limit });
        out.library = {
          families: STYLE_FAMILIES.map((f) => f.id),
          styles: (page.styles ?? []).map((s) => ({
            id: s.id,
            family: s.family,
            name: styleLabel(s),
            font: s.font,
            palette: (s.palette ?? []).slice(0, 6),
          })),
          total: page.total ?? null,
          next_cursor: page.next_cursor ?? null,
        };
      } catch {
        out.library = {
          available: false,
          note: "The style library can't be read right now; cinematic and base styles still work.",
        };
      }
    }
  }
  return out;
}

async function importFromUrl(
  userId: string,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const url = directMediaUrl(String(args.url ?? ""));
  if (!url) return E("Give a public http(s) link to the video file.");
  if (
    /(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)tiktok\.com$|(^|\.)instagram\.com$|(^|\.)vimeo\.com$/i.test(
      new URL(url).hostname,
    )
  ) {
    return E(
      "Streaming pages (YouTube, TikTok, Instagram, Vimeo) can't be imported. Give a direct link to the video file, or upload it with create_upload.",
    );
  }
  let res: Response;
  try {
    res = await fetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent": "EraAI-Import/1.0 (+https://era.eraai.workers.dev)",
      },
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return E("That link couldn't be reached.");
  }
  if (!res.ok)
    return E(
      `That link answered ${res.status}. Make sure it is public (for Google Drive: Share → Anyone with the link).`,
    );
  const reported = (res.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (reported.startsWith("text/html"))
    return E(
      "That link opens a web page, not a video file. For Google Drive, share it as 'Anyone with the link'; or use a direct file link.",
    );
  const name =
    typeof args.file_name === "string" && args.file_name.trim()
      ? args.file_name.trim()
      : fileNameFromUrl(res.url || url);
  const type =
    resolveVideoType(name, reported) ?? resolveVideoType("x.mp4", reported);
  if (!type)
    return E("That file isn't a supported video (MP4, MOV, WebM or MKV).");
  const size = Number(res.headers.get("content-length") ?? 0);
  if (!size)
    return E(
      "That link doesn't say how big the file is, so it can't be copied. Use create_upload instead.",
    );
  if (size > URL_IMPORT_MAX)
    return E(
      "Links can bring in files up to 2 GB. Use create_upload for bigger files.",
    );
  const key = newUploadKey(
    userId,
    /\.[a-z0-9]{2,4}$/i.test(name) ? name : `${name}.mp4`,
  );
  try {
    await streamToStorage(res, key, type, size);
  } catch (err) {
    console.error("[mcp] import failed:", (err as Error).message);
    return E("The video couldn't be copied. Try again, or use create_upload.");
  }
  return R({
    key,
    name,
    bytes: size,
    next: "Pass this key in create_edit's clips (or broll).",
  });
}

async function createEdit(
  userId: string,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const p = z
    .object({
      prompt: z.string().trim().min(1).max(20_000),
      clips: z.array(z.string().max(300)).min(1).max(MAX_CLIPS),
      clip_order: z.enum(["story", "mine"]).default("story"),
      broll: z.array(z.string().max(300)).max(MAX_BROLL).optional(),
      style: z.string().max(40).optional(),
      kind: z.enum(JOB_KINDS).default("other"),
      aspect_ratio: z.enum(ASPECTS).default("9:16"),
      music: z.enum(MUSIC_CHOICES).optional(),
      caption_placement: z.enum(PLACEMENTS).optional(),
      stock_broll: z.boolean().optional(),
      title: z.string().trim().max(300).optional(),
      request_id: z
        .string()
        .regex(/^[A-Za-z0-9_-]{8,80}$/)
        .optional(),
    })
    .safeParse(args);
  if (!p.success)
    return E(
      p.error.issues
        .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
        .join("; "),
    );
  const d = p.data;
  if (new Set(d.clips).size !== d.clips.length)
    return E("Each clip can only be added once.");
  for (const k of d.clips) {
    if (!ownVideoKey(k, userId))
      return E(
        `${k} isn't one of your uploads. Use create_upload or import_media_from_url first.`,
      );
    if (!resolveVideoType(k, ""))
      return E(`${k} isn't a video (MP4, MOV, WebM or MKV).`);
    if (!(await stored(k)))
      return E(
        `${k} wasn't found. Upload it again (an upload URL must finish before you create the edit).`,
      );
  }
  for (const k of d.broll ?? []) {
    if (!isOwnBrollKey(k, userId) || d.clips.includes(k))
      return E(
        `${k} can't be b-roll (it must be your own upload and not a main clip).`,
      );
    if (!(await stored(k))) return E(`${k} wasn't found. Upload it again.`);
  }
  if (d.style && !isEpochStyleId(d.style))
    return E("Pick a style id from list_styles.");
  const service = getClaudeService();
  if (!service) return E("Editing isn't available right now.");

  const media = { key: d.clips[0], name: d.clips[0].split("/").pop() };
  const features = await epochFeaturesFor({ id: userId, isAdmin: false }).catch(
    () => [] as string[],
  );
  const engine = features.includes("editing");
  const epoch =
    engine && (d.style || d.music || d.caption_placement || d.title || d.stock_broll !== undefined)
      ? {
          ...(d.style ? { style: d.style } : {}),
          ...(d.stock_broll !== undefined ? { stockBroll: d.stock_broll } : {}),
          ...(d.music ? { music: d.music } : {}),
          ...(d.caption_placement ? { placement: d.caption_placement } : {}),
          ...(d.title ? { title: d.title } : {}),
        }
      : undefined;
  const extra = [
    `Format: ${d.aspect_ratio}`,
    !engine && d.style ? `Style: ${d.style.replace(/_/g, " ")}` : null,
    !engine && d.caption_placement && d.caption_placement !== "auto"
      ? `Captions at the ${d.caption_placement}.`
      : null,
    !engine && d.music === "none" ? "No background music." : null,
  ].filter(Boolean);
  try {
    const r = await service.submit({
      userId,
      kind: d.kind,
      type: "export",
      prompt: [d.prompt, extra.join("\n")].filter(Boolean).join("\n\n"),
      media,
      ...(d.clips.length > 1
        ? {
            clips: d.clips.map((key) => ({ key, name: key.split("/").pop() })),
            clipOrder: d.clip_order,
          }
        : {}),
      ...(d.broll?.length
        ? { broll: d.broll.map((key) => ({ key, name: key.split("/").pop() })) }
        : {}),
      ...(epoch ? { epoch } : {}),
      clientRequestId: d.request_id ?? `mcp-${randomUUID()}`,
    } as Parameters<typeof service.submit>[0]);
    if (!r.ok) return E(refusalResponse(r).message);
    return R({
      ...apiJob(r.job),
      rendering: "render_video",
      step: stepOf(r.job),
      next: "Poll get_edit every ~10 s until status is succeeded, then render_video.",
    });
  } catch (err) {
    if (notInstalled(err)) return E("Editing isn't set up yet.");
    throw err;
  }
}
