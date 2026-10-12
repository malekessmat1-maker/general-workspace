import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Clapperboard, Download, Sparkles, Upload } from "lucide-react";
import { StatusBadge } from "@/components/account/StatusBadge";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getLook } from "@/content/looks";
import { getAccount } from "@/lib/account";
import { formatDate, formatDuration } from "@/lib/format";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My projects", robots: { index: false } };

type Row = {
  ref: string; mode: "edit" | "generate"; title: string; prompt: string; look_id: string | null; aspect: string;
  duration_seconds: number; credits: number; status: string; delivery_url: string | null; files: { name: string }[]; created_at: string;
};

export default async function ProjectsPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/projects");
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("projects")
    .select("ref, mode, title, prompt, look_id, aspect, duration_seconds, credits, status, delivery_url, files, created_at")
    .eq("user_id", account.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const projects = (data ?? []) as Row[];

  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Eyebrow>Account</Eyebrow>
          <h1 className="t-h1 mt-5">My projects</h1>
        </div>
        <ButtonLink href="/create" arrow>New project</ButtonLink>
      </header>

      {projects.length === 0 ? (
        <div className="frame mt-12 flex flex-col items-center bg-surface px-6 py-16 text-center">
          <Clapperboard className="size-8 text-muted" aria-hidden />
          <p className="mt-4 font-display text-2xl font-semibold tracking-tight">No projects yet</p>
          <p className="mt-2 max-w-sm text-muted">Describe a video or upload footage — your projects and their status will appear here.</p>
          <ButtonLink href="/create" className="mt-6" arrow>Create your first video</ButtonLink>
        </div>
      ) : (
        <ul className="mt-12 border-t border-line-strong">
          {projects.map((p) => (
            <li key={p.ref} className="grid gap-3 border-b border-line py-6 md:grid-cols-12 md:items-center md:gap-6">
              <div className="md:col-span-6">
                <p className="flex items-center gap-2 font-mono text-xs text-muted">
                  {p.mode === "generate" ? <Sparkles className="size-3.5" aria-hidden /> : <Upload className="size-3.5" aria-hidden />}
                  {p.ref} · {p.mode === "generate" ? "Generated" : "Edit"} · {formatDate(p.created_at)}
                </p>
                <h2 className="mt-1.5 text-lg font-medium">
                  <Link href={`/projects/${p.ref}`} className="hover:underline hover:underline-offset-4">{p.title}</Link>
                </h2>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{p.prompt}</p>
              </div>
              <p className="text-sm text-ink-2 md:col-span-3">
                {getLook(p.look_id)?.name ?? "Custom look"} · {p.aspect} · {formatDuration(p.duration_seconds)}
                {p.files?.length ? ` · ${p.files.length} file${p.files.length > 1 ? "s" : ""}` : ""}
                <span className="block font-mono text-xs text-muted">{p.credits ? `${p.credits} credits` : "Included"}</span>
              </p>
              <div className="flex items-center gap-3 md:col-span-3 md:justify-end">
                <StatusBadge status={p.status} />
                {p.delivery_url && (
                  <a href={p.delivery_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4">
                    <Download className="size-4" aria-hidden /> Download
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
