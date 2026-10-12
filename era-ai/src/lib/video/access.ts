import "server-only";
import { getAccount, type Account } from "@/lib/account";
import type { ServerJob } from "./types";
import { supabaseJobStore } from "./supabase-store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Loads a job the signed-in visitor owns (or any job, for admins). */
export async function loadOwnedJob(id: string): Promise<{ account: Account; job: ServerJob } | { error: 401 | 404 }> {
  const account = await getAccount();
  if (!account) return { error: 401 };
  if (!UUID.test(id)) return { error: 404 };
  const job = await supabaseJobStore.get(id);
  if (!job || (job.userId !== account.id && !account.isAdmin)) return { error: 404 };
  return { account, job };
}
