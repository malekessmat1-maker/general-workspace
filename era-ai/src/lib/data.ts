import "server-only";
import { onConvex } from "@/lib/backend";
import { api, sessionMutation, sessionProfile, sessionQuery } from "@/lib/convex/server";
import { convexErrorParts } from "@/lib/convex/transport";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * What the signed-in customer (or an admin) reads directly, on either backend. On Supabase these are table reads
 * through the session-bound client, so RLS decides what comes back; on Convex they are the public functions in
 * convex/account.ts, which take the caller from the Convex Auth session and check owner / admin the same way.
 * Every function returns the same shape on both backends.
 */

export type Profile = { email: string; full_name: string | null; unlimited: boolean; priority: boolean; is_admin: boolean; created_at: string };

/** profiles: the caller's own row. */
export async function ownProfile(userId: string): Promise<Profile | null> {
  if (onConvex()) {
    const p = await sessionProfile();
    if (!p || p.id !== userId) return null;
    return { email: p.email ?? "", full_name: p.full_name, unlimited: p.unlimited, priority: p.priority, is_admin: p.is_admin, created_at: p.created_at };
  }
  const supabase = await supabaseServer();
  const { data } = await supabase.from("profiles").select("email, full_name, unlimited, priority, is_admin, created_at").eq("id", userId).single();
  return (data as Profile | null) ?? null;
}

export type ProjectRow = {
  ref: string; mode: string; title: string; prompt: string; look_id: string | null; aspect: string; duration_seconds: number;
  credits: number; credits_tenths: number | null; priority: boolean; status: string; delivery_url: string | null;
  files: { key: string; name: string; size: number }[]; brief: unknown; created_at: string;
};

/** projects: the caller's live projects, newest first (at most 100). */
export async function myProjects(userId: string): Promise<ProjectRow[]> {
  if (onConvex()) return (await sessionQuery(api.account.myProjects, { limit: 100 })) as ProjectRow[];
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("projects")
    .select("ref, mode, title, prompt, look_id, aspect, duration_seconds, credits, credits_tenths, status, delivery_url, files, created_at")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []) as ProjectRow[];
}

/** projects: one live project the caller may read (owner, or any project for an admin), with its owner's uuid. */
export async function readableProject(ref: string): Promise<(ProjectRow & { user_id: string }) | null> {
  if (onConvex()) return (await sessionQuery(api.account.project, { ref })) as (ProjectRow & { user_id: string }) | null;
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("projects")
    .select("ref, mode, title, prompt, look_id, aspect, duration_seconds, credits, credits_tenths, status, delivery_url, files, created_at, user_id")
    .eq("ref", ref)
    .is("deleted_at", null)
    .maybeSingle();
  return (data as (ProjectRow & { user_id: string }) | null) ?? null;
}

/** Whether a live project belongs to this customer (owner only, admins included only for their own). */
export async function ownsProject(ref: string, userId: string): Promise<boolean> {
  if (onConvex()) {
    const p = await sessionQuery(api.account.project, { ref });
    return Boolean(p && p.user_id === userId);
  }
  const supabase = await supabaseServer();
  const { data } = await supabase.from("projects").select("ref").eq("ref", ref).eq("user_id", userId).is("deleted_at", null).maybeSingle();
  return Boolean(data);
}

export type ApiKeyRow = { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null };

/** api_keys: the caller's active keys, newest first. */
export async function myApiKeys(userId: string): Promise<ApiKeyRow[]> {
  if (onConvex()) return (await sessionQuery(api.account.myApiKeys, {})) as ApiKeyRow[];
  const supabase = await supabaseServer();
  const { data } = await supabase.from("api_keys").select("id, name, prefix, created_at, last_used_at").eq("user_id", userId).is("revoked_at", null).order("created_at", { ascending: false });
  return (data ?? []) as ApiKeyRow[];
}

export type OrderRow = { session_id: string; product_id: string; amount_total: number | null; currency: string | null; created_at: string };

/** orders: the caller's one-time purchases, newest first. */
export async function myOrders(userId: string): Promise<OrderRow[]> {
  if (onConvex()) return (await sessionQuery(api.account.myOrders, {})) as OrderRow[];
  const supabase = await supabaseServer();
  const { data } = await supabase.from("orders").select("session_id, product_id, amount_total, currency, created_at").eq("user_id", userId).order("created_at", { ascending: false });
  return (data ?? []) as OrderRow[];
}

// ── admin (profiles.is_admin; both backends check it again) ──────────────────

export type AdminProjectRow = ProjectRow & { profiles: { email: string } | null };

/** The production queue: live projects in these statuses, priority first, then oldest first (at most 200). */
export async function adminProjectQueue(statuses: string[]): Promise<AdminProjectRow[]> {
  if (onConvex()) return (await sessionQuery(api.account.adminProjects, { limit: 200, statuses })) as AdminProjectRow[];
  const supabase = await supabaseServer();
  let query = supabase
    .from("projects")
    .select("ref, mode, title, prompt, look_id, aspect, duration_seconds, credits, credits_tenths, priority, status, delivery_url, created_at, files, brief, profiles(email)")
    .is("deleted_at", null)
    .order("priority", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(200);
  query = statuses.length === 1 ? query.eq("status", statuses[0]) : query.in("status", statuses);
  const { data } = await query;
  return (data ?? []) as unknown as AdminProjectRow[];
}

/** How many accounts exist (admins only). */
export async function adminAccountCount(): Promise<number> {
  if (onConvex()) return await sessionQuery(api.account.adminProfileCount, {}).catch(() => 0);
  const supabase = await supabaseServer();
  const { count } = await supabase.from("profiles").select("id", { count: "exact", head: true });
  return count ?? 0;
}

/** A customer's uuid by email, case-insensitively (admins only). */
export async function adminUserIdByEmail(email: string): Promise<string | null> {
  if (onConvex()) return await sessionQuery(api.account.adminUserByEmail, { email });
  const supabase = await supabaseServer();
  const { data } = await supabase.from("profiles").select("id").ilike("email", email.replace(/[\\%_]/g, (c) => `\\${c}`)).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/**
 * admin_set_project_status, then the project's owner, files and delivery URL (for deleting delivered footage).
 * Returns the error message the backend gave, if any.
 */
export async function adminSetProjectStatus(
  ref: string,
  status: string,
  deliveryUrl: string | null,
): Promise<{ error: string } | { error: null; project: { user_id: string; files: unknown; delivery_url: string | null } | null }> {
  if (onConvex()) {
    try {
      const project = await sessionMutation(api.account.adminSetProjectStatus, { ref, status, delivery_url: deliveryUrl });
      return { error: null, project: project as { user_id: string; files: unknown; delivery_url: string | null } };
    } catch (err) {
      return { error: convexErrorParts(err).message };
    }
  }
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("admin_set_project_status", { p_ref: ref, p_status: status, p_delivery_url: deliveryUrl });
  if (error) return { error: error.message };
  if (status !== "delivered") return { error: null, project: null };
  const { data } = await supabase.from("projects").select("user_id, files, delivery_url").eq("ref", ref).maybeSingle();
  return { error: null, project: (data as { user_id: string; files: unknown; delivery_url: string | null } | null) ?? null };
}
