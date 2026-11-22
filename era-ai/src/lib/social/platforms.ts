/**
 * The platforms a customer can connect, through each one's official OAuth and APIs only (docs/platform-app-setup.md).
 * Pure: no server imports, so tests and the settings UI can read it.
 *
 * A platform is offered only when its app credentials are set (the *_CLIENT_ID / *_CLIENT_SECRET env vars) and
 * SOCIAL_TOKEN_KEY (or BYOK_ENCRYPTION_KEY) is set to seal its tokens; otherwise it's hidden.
 *
 * What each official API allows (and doesn't):
 *  - YouTube: list the channel's uploads; upload a video (private / unlisted / public, or private with a publish time).
 *    The Data API has no download for a channel's own videos, so importing one means downloading it in YouTube Studio.
 *  - TikTok: list the account's public videos; post a video. Until TikTok's audit of the app passes, posts can only be
 *    private ("only me"). No download, no scheduling in the API.
 *  - Twitch: list past broadcasts (VODs). There's no upload API, no VOD download and no chat-replay API; a VOD is
 *    downloaded from Twitch's Video Producer, and chat can be exported to a file and added in Clips.
 *  - Instagram (professional accounts): list media, import the account's own videos (the API gives their file URL),
 *    and publish Reels. No scheduling in the API.
 */

export const PLATFORMS = ["youtube", "tiktok", "twitch", "instagram"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const isPlatform = (s: string): s is Platform => (PLATFORMS as readonly string[]).includes(s);

export type PlatformDef = {
  id: Platform;
  name: string;
  /** The env vars holding the app's credentials. */
  env: { id: string; secret: string };
  authorizeUrl: string;
  tokenUrl: string;
  revokeUrl: string | null;
  scopes: string[];
  /** How the platform wants scopes joined in the authorize URL. */
  scopeSep: " " | ",";
  pkce: boolean;
  /** TikTok calls the client id "client_key". */
  clientIdParam: "client_id" | "client_key";
  can: { list: boolean; import: boolean; post: boolean; schedule: boolean; chatReplay: boolean };
  /** Where to get a video file when the API can't hand it over. */
  manualDownload: string | null;
  /** Shown on the connect button: what Era asks for and why. */
  purpose: string;
  privacy: { id: string; label: string }[];
};

export const PLATFORM_DEFS: Record<Platform, PlatformDef> = {
  youtube: {
    id: "youtube",
    name: "YouTube",
    env: { id: "YOUTUBE_CLIENT_ID", secret: "YOUTUBE_CLIENT_SECRET" },
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    scopes: ["https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/youtube.upload"],
    scopeSep: " ",
    pkce: true,
    clientIdParam: "client_id",
    can: { list: true, import: false, post: true, schedule: true, chatReplay: false },
    manualDownload: "https://studio.youtube.com/channel/UC/videos",
    purpose: "See your uploads (to learn your style) and upload finished edits you choose to post.",
    privacy: [{ id: "private", label: "Private" }, { id: "unlisted", label: "Unlisted" }, { id: "public", label: "Public" }],
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    env: { id: "TIKTOK_CLIENT_KEY", secret: "TIKTOK_CLIENT_SECRET" },
    authorizeUrl: "https://www.tiktok.com/v2/auth/authorize/",
    tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
    revokeUrl: "https://open.tiktokapis.com/v2/oauth/revoke/",
    scopes: ["user.info.basic", "video.list", "video.publish"],
    scopeSep: ",",
    pkce: true,
    clientIdParam: "client_key",
    can: { list: true, import: false, post: true, schedule: false, chatReplay: false },
    manualDownload: "https://www.tiktok.com/setting/download-your-data",
    purpose: "See your videos and post finished edits you choose to share.",
    privacy: [{ id: "SELF_ONLY", label: "Only me" }, { id: "MUTUAL_FOLLOW_FRIENDS", label: "Friends" }, { id: "FOLLOWER_OF_CREATOR", label: "Followers" }, { id: "PUBLIC_TO_EVERYONE", label: "Everyone" }],
  },
  twitch: {
    id: "twitch",
    name: "Twitch",
    env: { id: "TWITCH_CLIENT_ID", secret: "TWITCH_CLIENT_SECRET" },
    authorizeUrl: "https://id.twitch.tv/oauth2/authorize",
    tokenUrl: "https://id.twitch.tv/oauth2/token",
    revokeUrl: "https://id.twitch.tv/oauth2/revoke",
    scopes: [],
    scopeSep: " ",
    pkce: false,
    clientIdParam: "client_id",
    can: { list: true, import: false, post: false, schedule: false, chatReplay: false },
    manualDownload: "https://dashboard.twitch.tv/content/video-producer",
    purpose: "See your past broadcasts, so Clips can find your best moments.",
    privacy: [],
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    env: { id: "INSTAGRAM_CLIENT_ID", secret: "INSTAGRAM_CLIENT_SECRET" },
    authorizeUrl: "https://www.instagram.com/oauth/authorize",
    tokenUrl: "https://api.instagram.com/oauth/access_token",
    revokeUrl: null,
    scopes: ["instagram_business_basic", "instagram_business_content_publish"],
    scopeSep: ",",
    pkce: false,
    clientIdParam: "client_id",
    can: { list: true, import: true, post: true, schedule: false, chatReplay: false },
    manualDownload: null,
    purpose: "Import your Reels (to learn your style) and publish finished edits as Reels. Professional accounts only.",
    privacy: [{ id: "public", label: "Public (Reels are public)" }],
  },
};

type Env = Record<string, string | undefined>;

/** Whether this platform's app credentials are set. */
export function platformConfigured(p: Platform, env: Env = process.env): boolean {
  const d = PLATFORM_DEFS[p];
  return Boolean(env[d.env.id]?.trim() && env[d.env.secret]?.trim());
}

/** The platforms to offer: credentials set, and a key to seal tokens with. */
export function enabledPlatforms(env: Env = process.env, sealing = true): Platform[] {
  if (!sealing) return [];
  return PLATFORMS.filter((p) => platformConfigured(p, env));
}

/** The redirect URI registered with each platform: <site>/api/social/<platform>/callback. */
export function redirectUri(site: string, p: Platform): string {
  return `${site.replace(/\/+$/, "")}/api/social/${p}/callback`;
}
