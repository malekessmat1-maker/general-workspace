import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Clapperboard, Scissors, Sparkles, Upload } from "lucide-react";
import { StatusBadge } from "@/components/account/StatusBadge";
import { ProjectActions } from "@/components/projects/ProjectActions";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getLook } from "@/content/looks";
import { getAccount } from "@/lib/account";
import { formatDate, formatDuration } from "@/lib/format";
import { listRecords, recordsAvailable } from "@/lib/storage/records";
import { supabaseServer } from "@/lib/supabase/server";
import { chatHistory } from "@/lib/chat-data";
import { projectCostLabel } from "@/lib/credits";

export const metadata: Metadata = { title: "My projects", robots: { index: false } };

type Row = {
  ref: string; mode: "edit" | "generate"; title: string; prompt: string; look_id: string | null; aspect: string;
  duration_seconds: number; credits: number; credits_tenths: number | null; status: string; delivery_url: string | null; files: { name: string }[]; created_at: string;
};

export default async function ProjectsPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/projects");
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("projects")
    .select("ref, mode, title, prompt, look_id, aspect, duration_seconds, credits, credits_tenths, status, delivery_url, files, created_at")
    .eq("user_id", account.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  const projects = (data ?? []) as Row[];
  // Edits planned by VIVI live in the chat.
  const edits = await chatHistory(account.id);
  // Projects with a timeline cut saved via “Save in projects”.
  const savedEdits = new Set(projects.length && recordsAvailable() ? (await listRecords(account.id, "edits").catch(() => [])).map((n) => n.split("--")[0]) : []);

  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Eyebrow>Account</Eyebrow>
          <h1 className="t-h1 mt-5">My projects</h1>
        </div>
        <ButtonLink href="/create" arrow>New project</ButtonLink>
      </header>

      {edits.length > 0 && (
        <section aria-labelledby="vivi-edits" className="mt-12">
          <h2 id="vivi-edits" className="font-medium">Edits with VIVI</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {edits.map((e) => (
              <li key={e.id}>
                <Link href={`/chat/${e.id}`} className="frame flex items-center justify-between gap-3 px-4 py-3 text-sm hover:border-line-strong">
                  <span className="truncate">{e.title}</span>
                  <span className="shrink-0 font-mono text-xs text-muted">{formatDate(e.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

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
                {savedEdits.has(p.ref) && (
                  <Link href={`/projects/${p.ref}`} className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#3B6CFF]/40 bg-[#3B6CFF]/10 px-2.5 py-0.5 text-xs text-[#2F5BE0] dark:text-[#9DB8FF]">
                    <Scissors className="size-3" aria-hidden /> Timeline edit saved
                  </Link>
                )}
                <p className="mt-1 line-clamp-2 text-sm text-muted">{p.prompt}</p>
              </div>
              <p className="text-sm text-ink-2 md:col-span-3">
                {getLook(p.look_id)?.name ?? "Custom look"} · {p.aspect} · {formatDuration(p.duration_seconds)}
                {p.files?.length ? ` · ${p.files.length} file${p.files.length > 1 ? "s" : ""}` : ""}
                <span className="block font-mono text-xs text-muted">{projectCostLabel(p)}</span>
              </p>
              <div className="flex flex-col items-start gap-3 md:col-span-3 md:items-end">
                <StatusBadge status={p.status} />
                {(() => {
                  const manualOpen = p.status === "queued" || p.status === "in_production";
                  return (
                    <ProjectActions
                      projectRef={p.ref}
                      title={p.title}
                      prompt={p.prompt}
                      openHref={`/projects/${p.ref}`}
                      downloadHref={p.delivery_url}
                      promptEditable={p.status === "queued"}
                      deletable={!manualOpen}
                      deleteBlockedReason={manualOpen ? "Our team is working on it. Contact us to cancel." : undefined}
                    />
                  );
                })()}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
