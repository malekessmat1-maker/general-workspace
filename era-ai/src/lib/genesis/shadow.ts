import { GenesisClient, type GenesisCreate } from "./client.ts";
import { genesisConfig, type GenesisConfig } from "./config.ts";

/**
 * Shadow runs: Genesis edits the same footage beside Era's own pipeline so the two can be compared offline.
 * Never throws, never blocks the customer's request, never returns Genesis output to the customer.
 * Customers must have opted in to quality comparisons (consent is the caller's check, passed in explicitly).
 */
export type ShadowOutcome = { started: boolean; reason?: string; projectId?: string };

export async function startShadowEdit(
  accountId: string,
  footage: { data: Uint8Array; type: string }[],
  req: Omit<GenesisCreate, "uploadIds">,
  opts: { consented: boolean; cfg?: GenesisConfig | null; fetcher?: typeof fetch } = { consented: false },
): Promise<ShadowOutcome> {
  const cfg = opts.cfg === undefined ? genesisConfig() : opts.cfg;
  if (!cfg) return { started: false, reason: "not configured" };
  if (cfg.mode === "off") return { started: false, reason: "mode off" };
  if (cfg.mode === "invite") return { started: false, reason: "by invitation only" };
  if (!opts.consented) return { started: false, reason: "no consent" };
  if (!footage.length || footage.length > 10) return { started: false, reason: "need 1-10 files" };
  try {
    const client = new GenesisClient(cfg, accountId, opts.fetcher);
    const ids: string[] = [];
    for (const f of footage) ids.push((await client.upload(f.data, f.type)).upload_id);
    const p = await client.createProject({ ...req, uploadIds: ids, run: true });
    return { started: true, projectId: p.project.project_id };
  } catch (e) {
    return { started: false, reason: (e as Error).message.slice(0, 200) };
  }
}
