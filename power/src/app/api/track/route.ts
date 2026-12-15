import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { getUser, isStaff } from "@/lib/server/auth";
import { onCloudflare } from "@/lib/server/runtime";

export const runtime = "nodejs";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|telegram|pingdom|uptime|monitor|curl|wget|python|go-http|axios|node-fetch/i;
const text = (max: number) => z.string().max(max).optional();
const Body = z.object({
  type: z.enum(["view", "click", "leave"]),
  path: z.string().min(1).max(200),
  visitor: z.string().regex(/^[a-zA-Z0-9-]{8,64}$/),
  session: z.string().regex(/^[a-zA-Z0-9-]{8,64}$/).optional(),
  isNew: z.boolean().optional(),
  legacy: z.boolean().optional(), // ignored (older tracker versions)
  target: text(80),
  label: text(120),
  href: text(300),
  referrer: text(500),
  utmSource: text(80),
  utmMedium: text(80),
  utmCampaign: text(120),
  screen: z.number().int().min(0).max(20000).optional(),
  dwell: z.number().int().min(0).max(24 * 3600 * 1000).optional(),
  scroll: z.number().int().min(0).max(100).optional(),
});

function parseUA(ua: string) {
  const device = /ipad|tablet|(android(?!.*mobi))/i.test(ua) ? "tablet" : /mobi|android|iphone|ipod/i.test(ua) ? "mobile" : "desktop";
  const os = /iphone|ipad|ipod/i.test(ua)
    ? "iOS"
    : /android/i.test(ua)
      ? "Android"
      : /windows/i.test(ua)
        ? "Windows"
        : /mac os x|macintosh/i.test(ua)
          ? "macOS"
          : /cros/i.test(ua)
            ? "ChromeOS"
            : /linux/i.test(ua)
              ? "Linux"
              : "Other";
  // In-app browsers first: they reveal the app a visitor came from even without a referrer.
  const browser = /musical_ly|bytedancewebview|tiktok/i.test(ua)
    ? "TikTok app"
    : /instagram/i.test(ua)
      ? "Instagram app"
      : /fban|fbav|fb_iab/i.test(ua)
        ? "Facebook app"
        : /snapchat/i.test(ua)
          ? "Snapchat app"
          : /linkedinapp/i.test(ua)
            ? "LinkedIn app"
            : /gsa\//i.test(ua)
              ? "Google app"
              : /edg\//i.test(ua)
                ? "Edge"
                : /opr\/|opera/i.test(ua)
                  ? "Opera"
                  : /samsungbrowser/i.test(ua)
                    ? "Samsung Internet"
                    : /firefox|fxios/i.test(ua)
                      ? "Firefox"
                      : /chrome|crios/i.test(ua)
                        ? "Chrome"
                        : /safari/i.test(ua)
                          ? "Safari"
                          : "Other";
  return { device, os, browser };
}

async function location(req: NextRequest): Promise<{ country: string | null; city: string | null }> {
  let country = req.headers.get("cf-ipcountry");
  let city = req.headers.get("cf-ipcity");
  if (onCloudflare() && !city) {
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const cf = getCloudflareContext().cf as { city?: string; country?: string } | undefined;
      city = cf?.city ?? null;
      country ||= cf?.country ?? null;
    } catch {}
  }
  if (!country || country === "XX" || country === "T1") country = null;
  return { country, city: city ? city.slice(0, 80) : null };
}

/** Anonymous analytics beacon. No names, emails, form contents or IP addresses are stored. */
export const POST = handle(async (req: NextRequest) => {
  const none = () => new NextResponse(null, { status: 204 });
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return none();
  const b = Body.parse(JSON.parse(await req.text()));
  const path = b.path.split(/[?#]/)[0];
  if (/^\/(admin|portal|api)(\/|$)/.test(path)) return none();
  // The team's own browsing doesn't count.
  const user = await getUser();
  if (user && isStaff(user)) return none();

  let ref: string | null = null;
  if (b.referrer) {
    try {
      const host = new URL(b.referrer).hostname.replace(/^www\./, "");
      if (host && host !== req.nextUrl.hostname.replace(/^www\./, "")) ref = host;
    } catch {}
  }
  const { device, os, browser } = parseUA(ua);

  // Older Analytics page (views + named clicks), unchanged.
  if ((b.type === "view" && !/^\/(login|welcome|pay|order)(\/|$)/.test(path)) || (b.type === "click" && b.target)) {
    await q(`insert into site_events (type, path, target, visitor, referrer, device) values ($1,$2,$3,$4,$5,$6)`, [
      b.type,
      path,
      b.type === "click" ? b.target : null,
      b.visitor,
      ref,
      device === "desktop" ? "desktop" : "mobile",
    ]);
  }

  if (!b.session) return none();
  const geo = b.type === "view" ? await location(req) : { country: null, city: null };
  await q(
    `insert into insight_events (type, visitor, session, new_visitor, path, label, href, referrer, utm_source, utm_medium, utm_campaign, country, city, device, browser, os, screen, dwell_ms, scroll)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
    [
      b.type,
      b.visitor,
      b.session,
      Boolean(b.isNew),
      path,
      b.type === "click" ? (b.label ?? null) : null,
      b.type === "click" ? (b.href ?? null) : null,
      b.type === "view" ? ref : null,
      b.type === "view" ? (b.utmSource?.toLowerCase() ?? null) : null,
      b.type === "view" ? (b.utmMedium?.toLowerCase() ?? null) : null,
      b.type === "view" ? (b.utmCampaign ?? null) : null,
      geo.country,
      geo.city,
      device,
      browser,
      os,
      b.type === "view" ? (b.screen ?? null) : null,
      b.type === "leave" ? (b.dwell ?? 0) : null,
      b.type === "leave" ? (b.scroll ?? null) : null,
    ],
  );
  return none();
});
