import "server-only";
import { serverRpc } from "@/lib/supabase/server";
import { createClaudeClient } from "./client";
import { claudeConfig } from "./config";
import { createClaudeService, type ClaudeService } from "./service";
import { createSupabaseClaudeStore } from "./supabase-store";

let cached: { key: string; service: ClaudeService } | null = null;

/** The Claude service, or null when Claude is off (no key and MOCK_CLAUDE isn't "true"). */
export function getClaudeService(): ClaudeService | null {
  const config = claudeConfig();
  const key = config.mode === "live" ? `live:${config.baseURL ?? ""}` : config.mode;
  if (cached?.key === key) return cached.service;
  const client = createClaudeClient(config);
  if (!client) return null;
  cached = { key, service: createClaudeService({ store: createSupabaseClaudeStore(serverRpc), client }) };
  return cached.service;
}

/** For /admin: which mode Claude runs in, without exposing the key. */
export function claudeHealth() {
  const config = claudeConfig();
  return {
    mode: config.mode,
    reason: config.mode === "off" ? config.reason : null,
    baseURL: config.mode === "live" ? config.baseURL ?? "default (api.anthropic.com)" : null,
  };
}

export const claudeRpc = serverRpc;
