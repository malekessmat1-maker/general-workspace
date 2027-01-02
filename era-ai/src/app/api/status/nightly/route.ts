import { epochToken } from "@/lib/epoch/token";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { onConvex } from "@/lib/backend";
import { notifyOps } from "@/lib/notify";
import { SERVICE_LABEL, type ServiceId } from "@/lib/status/checks";
import { serverRpc } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SERVICES: ServiceId[] = ["render", "voice", "planning", "uploads"];

function authorized(req: Request): boolean {
  const token = epochToken();
  if (!token) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? ""), b = Buffer.from(`Bearer ${token}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The nightly golden-edit run reports here (epoch: bench/golden, .github/workflows/golden-nightly.yml), with the same
 * service token Era uses for Epoch. A service whose golden edits regressed opens a /status incident and emails ops;
 * passing services change nothing. Body: { results: [{ service, ok, detail }], report_url? }.
 */
export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  if (!onConvex()) return NextResponse.json({ error: "Status history isn't available." }, { status: 503 });
  let body: { results?: unknown; report_url?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Send JSON." }, { status: 400 });
  }
  const results = (Array.isArray(body.results) ? body.results : [])
    .filter((r): r is { service: ServiceId; ok: boolean; detail?: unknown } =>
      !!r && typeof r === "object" && SERVICES.includes((r as { service: ServiceId }).service) && typeof (r as { ok: unknown }).ok === "boolean")
    .slice(0, SERVICES.length)
    .map((r) => ({ service: r.service, ok: r.ok, detail: typeof r.detail === "string" ? r.detail.slice(0, 300) : null }));
  if (results.length === 0) return NextResponse.json({ error: "No results." }, { status: 400 });
  const r = await serverRpc<{ opened: { service: ServiceId; state: string; summary: string }[] }>("server_status_nightly", { p_results: results });
  const report = typeof body.report_url === "string" && /^https:\/\//.test(body.report_url) ? `\n\nReport: ${body.report_url}` : "";
  for (const o of r.opened) {
    await notifyOps(`Era nightly check: ${SERVICE_LABEL[o.service] ?? o.service} regressed`, `${SERVICE_LABEL[o.service] ?? o.service}: ${o.summary}${report}\n\nSee /status.`, `nightly-${o.service}`);
  }
  return NextResponse.json({ opened: r.opened.length });
}
