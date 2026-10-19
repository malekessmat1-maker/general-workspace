import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { openStoredFile } from "@/lib/storage/read";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Streams an uploaded file to its owner or an admin. Storage stays private;
 * access is checked against the project record (RLS: owner or admin).
 */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  const url = new URL(req.url);
  const ref = url.searchParams.get("project") ?? "";
  const key = url.searchParams.get("key") ?? "";

  const supabase = await supabaseServer();
  const { data: project } = await supabase.from("projects").select("files").eq("ref", ref).is("deleted_at", null).maybeSingle();
  const file = (project?.files as { key: string; name: string }[] | undefined)?.find((f) => f.key === key);
  if (!file) return jsonError(404, "File not found.");

  const stored = await openStoredFile(file.key);
  if (!stored) return jsonError(404, "File is no longer available.");
  return new NextResponse(stored.stream, {
    headers: {
      "Content-Type": stored.contentType,
      "Content-Disposition": `attachment; filename="${file.name.replace(/[^\w.\-]+/g, "_")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
