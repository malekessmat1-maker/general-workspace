import "server-only";
import { createHash } from "node:crypto";
import { getAccount } from "@/lib/account";
import { epochAuthHeaders } from "@/lib/epoch/auth";
import { onCloudflareRuntime, studioAccess, studioSwitchOn, type StudioAccess } from "@/lib/epoch-studio-gate";

/**
 * Epoch Studio: a local test bench that sends a recording to Epoch's own production pipeline (POST /v1/productions)
 * and shows the finished video. Needs a signed-in user always; then off unless ERA_EPOCH_STUDIO=1, and refused on any
 * deployed build (Vercel or Cloudflare, detected from the env and from the runtime: see lib/epoch-studio-gate.ts), so
 * it can only run on a developer's machine next to a local Epoch server.
 */
export function studioEnabled(): boolean {
  return studioSwitchOn(process.env, onCloudflareRuntime());
}

/** The signed-in check, then the off-switch, for the page and the API routes. */
export async function studioRequestAccess(): Promise<StudioAccess> {
  const account = await getAccount().catch(() => null);
  return studioAccess(Boolean(account), process.env, onCloudflareRuntime());
}

const STUDIO_USER = "epoch-studio-local";

async function cfg() {
  const base = process.env.EPOCH_API_URL!.trim().replace(/\/+$/, "");
  const headers = await epochAuthHeaders(STUDIO_USER, { token: process.env.EPOCH_SERVICE_TOKEN!.trim() });
  return { base, headers };
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const { base, headers } = await cfg();
  return fetch(`${base}${path}`, { ...init, headers: { ...headers, ...(init.headers ?? {}) }, cache: "no-store" });
}

async function json<T>(r: Response, what: string): Promise<T> {
  if (!r.ok) throw new Error(`${what} failed (${r.status}): ${(await r.text()).slice(0, 300)}`);
  return (await r.json()) as T;
}

export type StudioOptions = { style: string; aspect: string; brief: string };

/** Uploads the file to Epoch, waits for it to be read, then starts a production. Returns the production id. */
export async function startProduction(file: File, opts: StudioOptions): Promise<string> {
  const data = Buffer.from(await file.arrayBuffer());
  const type = file.type || "video/mp4";
  const init = await json<{ asset_id: string; upload_id: string; part_size: number; parts: { number: number; url: string }[] }>(
    await call("/v1/assets/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: file.name || "upload.mp4", size: data.length, content_type: type }),
    }),
    "Upload start",
  );
  const parts: { number: number; etag: string }[] = [];
  for (const p of init.parts) {
    const chunk = data.subarray((p.number - 1) * init.part_size, p.number * init.part_size);
    const r = await fetch(p.url, { method: "PUT", body: chunk });
    if (!r.ok) throw new Error(`Upload part ${p.number} failed (${r.status})`);
    parts.push({ number: p.number, etag: r.headers.get("etag") ?? "" });
  }
  await json(
    await call(`/v1/assets/${init.asset_id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upload_id: init.upload_id, parts, sha256: createHash("sha256").update(data).digest("hex") }),
    }),
    "Upload finish",
  );
  for (let i = 0; i < 300; i++) {
    const a = await json<{ status: string; error?: string }>(await call(`/v1/assets/${init.asset_id}`), "Upload check");
    if (a.status === "ready") break;
    if (a.status === "failed" || a.status === "rejected") throw new Error(`Epoch could not read the file (${a.status}).`);
    await new Promise((res) => setTimeout(res, 2000));
  }
  const prod = await json<{ id: string }>(
    await call("/v1/productions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ asset_id: init.asset_id, style: opts.style, aspect: opts.aspect, brief: opts.brief }),
    }),
    "Production start",
  );
  return prod.id;
}

export async function productionStatus(id: string): Promise<unknown> {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new Error("Bad production id.");
  return json(await call(`/v1/productions/${id}`), "Status");
}
