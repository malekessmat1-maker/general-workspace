"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/*
 * Anonymous visitor analytics for Admin → Analytics and Admin → Insights.
 * A random id in localStorage tells visitors apart, a random id in sessionStorage groups one visit.
 * Recorded: pages viewed, what was clicked (button / link text), time on page, scroll depth, where the visit came from.
 * Never recorded: anything typed into forms, names, emails, IP addresses.
 */
const PRIVATE = /^\/(admin|portal|api)(\/|$)/; // never tracked
const LEGACY_SKIP = /^\/(admin|portal|login|welcome|pay|order)(\/|$)/; // the older Analytics page's scope
const SESSION_IDLE_MS = 30 * 60 * 1000;

let isNewVisitor = false;
let firstView = true; // the referrer / campaign belong to the first page of a page load only
function visitorId() {
  try {
    let v = localStorage.getItem("pwr_vid");
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem("pwr_vid", v);
      isNewVisitor = true;
    }
    return v;
  } catch {
    return "anon-" + Math.random().toString(36).slice(2, 12);
  }
}

function sessionId() {
  try {
    const raw = sessionStorage.getItem("pwr_sid");
    const now = Date.now();
    const [id, at] = raw ? raw.split(":") : [];
    const sid = id && now - Number(at) < SESSION_IDLE_MS ? id : crypto.randomUUID();
    sessionStorage.setItem("pwr_sid", `${sid}:${now}`);
    return sid;
  } catch {
    return "s-" + Math.random().toString(36).slice(2, 14);
  }
}

function send(payload: Record<string, string | number | boolean | undefined>) {
  const body = JSON.stringify({ ...payload, visitor: visitorId(), session: sessionId(), isNew: isNewVisitor || undefined });
  try {
    if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "text/plain" }))) return;
  } catch {}
  fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}

/** Older Analytics page click names (kept so its numbers continue). */
function legacyTarget(el: Element): string | undefined {
  const tagged = el.closest("[data-track]");
  if (tagged) return tagged.getAttribute("data-track") ?? undefined;
  const a = el.closest("a");
  if (!a) return undefined;
  const href = a.getAttribute("href") ?? "";
  const checkout = href.match(/^\/checkout\/([\w-]+)/);
  if (checkout) return `choose:${checkout[1]}`;
  if (href.startsWith("tel:")) return "contact:call";
  if (href.includes("wa.me/")) return "contact:whatsapp";
  if (href === "/#pricing" || href === "#pricing") return "nav:pricing";
  if (href === "/#contact" || href === "#contact") return "nav:contact";
  return undefined;
}

const CLICKABLE = "a, button, [role=button], [role=tab], summary, input[type=submit], input[type=button], input[type=checkbox], label[for]";

/** A readable name for what was clicked: its own text, never anything typed. */
function describe(el: Element): { label: string; href?: string } | null {
  const target = el.closest(CLICKABLE);
  if (!target) return null;
  const text =
    target.getAttribute("data-track-label") ||
    target.getAttribute("aria-label") ||
    (target instanceof HTMLInputElement ? target.value || target.name : target.textContent) ||
    target.getAttribute("title") ||
    "";
  let label = text.replace(/\s+/g, " ").trim().slice(0, 80);
  const href = target instanceof HTMLAnchorElement ? target.getAttribute("href") ?? undefined : undefined;
  if (!label) label = href ? href : target.tagName.toLowerCase();
  if (target instanceof HTMLInputElement && target.type === "checkbox") label = `☑ ${label || "checkbox"}`;
  return { label, href: href?.slice(0, 200) };
}

function scrollPercent() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  if (max <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((window.scrollY / max) * 100)));
}

export function SiteTracker() {
  const path = usePathname();
  const page = useRef<{ path: string; visibleSince: number | null; dwell: number; scroll: number } | null>(null);

  // Time on page + deepest scroll, sent when the visitor leaves the page (or the tab is hidden).
  const flush = () => {
    const p = page.current;
    if (!p) return;
    const dwell = p.dwell + (p.visibleSince ? Date.now() - p.visibleSince : 0);
    if (dwell < 300 && p.scroll === 0) return;
    send({ type: "leave", path: p.path, dwell: Math.min(dwell, 2 * 60 * 60 * 1000), scroll: p.scroll });
    p.dwell = 0;
    p.visibleSince = document.visibilityState === "visible" ? Date.now() : null;
  };

  useEffect(() => {
    if (!path || page.current?.path === path) return;
    flush();
    if (PRIVATE.test(path)) {
      page.current = null;
      return;
    }
    page.current = { path, visibleSince: document.visibilityState === "visible" ? Date.now() : null, dwell: 0, scroll: 0 };
    const params = new URLSearchParams(firstView ? location.search : "");
    const referrer = firstView ? document.referrer || undefined : undefined;
    firstView = false;
    const utm = params.get("utm_source") || (params.get("ttclid") ? "tiktok-ads" : params.get("gclid") ? "google-ads" : params.get("fbclid") ? "facebook" : params.get("ref") || undefined);
    send({
      type: "view",
      path,
      referrer,
      utmSource: utm?.slice(0, 60),
      utmMedium: params.get("utm_medium")?.slice(0, 60) || undefined,
      utmCampaign: params.get("utm_campaign")?.slice(0, 80) || undefined,
      screen: window.innerWidth,
    });
    // Scroll depth starts from what is visible without scrolling.
    requestAnimationFrame(() => {
      if (page.current) page.current.scroll = Math.max(page.current.scroll, scrollPercent());
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    const onScroll = () => {
      if (page.current) page.current.scroll = Math.max(page.current.scroll, scrollPercent());
    };
    const onVisibility = () => {
      const p = page.current;
      if (!p) return;
      if (document.visibilityState === "hidden") flush(); // also pauses the clock
      else p.visibleSince = Date.now();
    };
    const onClick = (e: MouseEvent) => {
      if (PRIVATE.test(location.pathname) || !(e.target instanceof Element)) return;
      const what = describe(e.target);
      if (!what) return;
      send({
        type: "click",
        path: location.pathname,
        label: what.label,
        href: what.href,
        target: LEGACY_SKIP.test(location.pathname) ? undefined : legacyTarget(e.target),
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    document.addEventListener("click", onClick, { capture: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("click", onClick, { capture: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
