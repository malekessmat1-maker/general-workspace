import "server-only";
import { getAccount } from "@/lib/account";
import { createEpochClient } from "@/lib/epoch/client";
import { epochConfig, epochFeaturesFor } from "@/lib/epoch/server";
import { createSupabaseGenStore } from "@/lib/epoch/store";
import { getStorage } from "@/lib/storage";
import { listRecords, readRecord, saveRecord } from "@/lib/storage/records";
import { serverRpc } from "@/lib/supabase/server";
import { ClipsError, createClipsService, type ClipProject, type ClipsService } from "./service";

const NO_STORE = { "Cache-Control": "private, no-store" };

export const clipsJson = (data: unknown, status = 200) => Response.json(data, { status, headers: NO_STORE });
export const clipsError = (status: number, error: string, code?: string) => clipsJson({ error, ...(code ? { code } : {}) }, status);

let cached: { key: string; service: ClipsService } | null = null;

/** The Clips service, or null when Era's engine or storage isn't configured here. */
export function clipsService(): ClipsService | null {
  const cfg = epochConfig();
  const storage = getStorage();
  if (!cfg || !storage?.readUrl) return null;
  if (cached?.key === cfg.url) return cached.service;
  const client = createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 60_000 });
  const service = createClipsService({
    client,
    store: createSupabaseGenStore(serverRpc),
    records: {
      save: (userId, name, data) => saveRecord(userId, "clips", name, data),
      read: (userId, name) => readRecord<ClipProject>(userId, "clips", name),
      list: (userId) => listRecords(userId, "clips"),
    },
    readUrl: (key, seconds) => storage.readUrl!(key, seconds),
    objectSize: (key) => storage.objectSize(key),
  });
  cached = { key: cfg.url, service };
  return service;
}

/** The signed-in customer, if Clips is on for them (Era's engine with its `export` feature). */
export async function clipsAccount(): Promise<{ id: string } | Response> {
  const account = await getAccount();
  if (!account) return clipsError(401, "Log in to make clips.", "auth_required");
  const features = await epochFeaturesFor({ id: account.id, isAdmin: account.isAdmin });
  if (!features.includes("export")) return clipsError(404, "Clips isn't available on your account yet.", "not_available");
  return { id: account.id };
}

export function clipsFailure(err: unknown): Response {
  if (err instanceof ClipsError) return clipsError(err.status, err.message, err.code);
  console.error("[clips]", (err as Error).message);
  return clipsError(500, "Something went wrong. Try again in a moment.");
}
