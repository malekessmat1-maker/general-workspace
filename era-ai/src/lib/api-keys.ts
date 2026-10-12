import "server-only";
import { createHash, randomBytes } from "node:crypto";

export function newApiKey(): { key: string; prefix: string; hash: string } {
  const key = `era_sk_${randomBytes(32).toString("base64url")}`;
  return { key, prefix: key.slice(0, 14), hash: hashApiKey(key) };
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** The MCP server, API keys and REST API are on unless MCP_ENABLED=false. */
export function mcpEnabled(): boolean {
  return process.env.MCP_ENABLED !== "false";
}
