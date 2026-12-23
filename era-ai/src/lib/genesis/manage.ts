import { GenesisClient, GenesisError } from "./client.ts";
import { genesisConfig, type GenesisConfig } from "./config.ts";

/**
 * The customer's controls over a Genesis project in Era: see it and its versions, cancel a running edit, go back to an
 * earlier version, delete (restorable for 30 days) and restore. Era's server calls Genesis for the signed-in account
 * only; Genesis checks ownership again on its side.
 *
 * Who sees these controls: nobody while GENESIS_MODE is off; admins only in shadow mode (customers never see Genesis
 * output before launch is approved); admins and the invited in invite mode; everyone once the mode is "on" (which needs GENESIS_RELEASE_GATES=passed).
 */
export type ManageAction =
  | { kind: "get" }
  | { kind: "versions" }
  | { kind: "cancel" }
  | { kind: "use"; version: number }
  | { kind: "delete" }
  | { kind: "restore" };

export type ManageResult = { status: number; body: unknown };
type Who = { id: string; isAdmin: boolean; email?: string };

export function genesisFor(who: Who, cfg: GenesisConfig | null = genesisConfig(), fetcher?: typeof fetch): GenesisClient | null {
  if (!cfg || cfg.mode === "off") return null;
  if (cfg.mode === "shadow" && !who.isAdmin) return null;
  if (cfg.mode === "invite" && !who.isAdmin && !isInvited(who, cfg)) return null;
  return new GenesisClient(cfg, who.id, fetcher);
}

/** By the address they sign in with (Era has it confirmed by a code) or by account id. */
function isInvited(who: Who, cfg: GenesisConfig): boolean {
  return [who.id, who.email].some((x) => Boolean(x) && cfg.invited?.has(x!.trim().toLowerCase()));
}

export async function manage(client: GenesisClient | null, projectId: string, action: ManageAction): Promise<ManageResult> {
  if (!client) return { status: 404, body: { error: "Not found." } };
  try {
    switch (action.kind) {
      case "get":
        return ok(await client.project(projectId));
      case "versions":
        return ok({ versions: await client.versions(projectId) });
      case "cancel":
        return ok(await client.cancel(projectId));
      case "use":
        return ok(await client.useVersion(projectId, action.version));
      case "delete":
        return ok(await client.remove(projectId, false)); // purge stays a separate, explicit flow (account deletion)
      case "restore":
        return ok(await client.restore(projectId));
    }
  } catch (e) {
    if (e instanceof GenesisError) {
      // 404 hides whether a project exists for someone else; 409/422 carry Genesis' plain-language reason
      const status = [400, 404, 409, 422].includes(e.status) ? e.status : 502;
      const message = status === 502 ? "The editor is not reachable right now. Try again in a minute." : e.message;
      return { status, body: { error: message } };
    }
    return { status: 500, body: { error: "Something went wrong." } };
  }
  return { status: 400, body: { error: "Unknown action." } };
}

function ok(body: unknown): ManageResult {
  return { status: 200, body };
}

/** The action a POST body asks for (anything else is refused before Genesis is called). */
export function parseAction(body: unknown): ManageAction | null {
  const b = (body ?? {}) as { action?: unknown; version?: unknown };
  if (b.action === "cancel" || b.action === "restore" || b.action === "delete") return { kind: b.action };
  if (b.action === "use" && typeof b.version === "number" && Number.isInteger(b.version) && b.version >= 1 && b.version <= 9999)
    return { kind: "use", version: b.version };
  return null;
}
