"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// Anonymous visit + click counter for the studio's Analytics page.
// A random id in localStorage tells unique visitors apart; nothing personal is sent.
const SKIP = /^\/(admin|portal|login|welcome|pay|order)(\/|$)/;

function visitorId() {
  try {
    let v = localStorage.getItem("pwr_vid");
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem("pwr_vid", v);
    }
    return v;
  } catch {
    return "anon-" + Math.random().toString(36).slice(2, 12);
  }
}

function send(payload: Record<string, string | undefined>) {
  const body = JSON.stringify({ ...payload, visitor: visitorId() });
  try {
    if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "text/plain" }))) return;
  } catch {}
  fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}

/** What a click was on, or null if it isn't worth counting. */
function clickTarget(el: Element): string | null {
  const tagged = el.closest("[data-track]");
  if (tagged) return tagged.getAttribute("data-track");
  const a = el.closest("a");
  if (!a) return null;
  const href = a.getAttribute("href") ?? "";
  const checkout = href.match(/^\/checkout\/([\w-]+)/);
  if (checkout) return `choose:${checkout[1]}`;
  if (href.startsWith("tel:")) return "contact:call";
  if (href.includes("wa.me/")) return "contact:whatsapp";
  if (href === "/#pricing" || href === "#pricing") return "nav:pricing";
  if (href === "/#contact" || href === "#contact") return "nav:contact";
  return null;
}

export function SiteTracker() {
  const path = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!path || SKIP.test(path) || last.current === path) return;
    last.current = path;
    send({ type: "view", path, referrer: document.referrer || undefined });
  }, [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (SKIP.test(location.pathname) || !(e.target instanceof Element)) return;
      const target = clickTarget(e.target);
      if (target) send({ type: "click", path: location.pathname, target });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
