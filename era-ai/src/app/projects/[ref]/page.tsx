import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/account/StatusBadge";
import { DeliveredEdit } from "@/components/projects/DeliveredEdit";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getLook } from "@/content/looks";
import { getAccount } from "@/lib/account";
import { formatDate, formatDuration } from "@/lib/format";
import { supabaseServer } from "@/lib/supabase/server";
import { projectCostLabel } from "@/lib/credits";

export const metadata: Metadata = { title: "Project", robots: { index: false } };

type Row = { ref: string; mode: string; title: string; prompt: string; look_id: string | null; aspect: string; duration_seconds: number; credits: number; credits_tenths: number | null; status: string; delivery_url: string | null; created_at: string; user_id: string };

export default async function ProjectPage({ params }: PageProps<"/projects/[ref]">) {
  const { ref } = await params;
  const account = await getAccount();
  if (!account) redirect(`/login?next=/projects/${encodeURIComponent(ref)}`);
  if (!/^ERA-[A-Z0-9]{6}$/.test(ref)) notFound();

  // RLS: owners see their own projects, admins see all.
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("projects")
    .select("ref, mode, title, prompt, look_id, aspect, duration_seconds, credits, credits_tenths, status, delivery_url, created_at, user_id")
    .eq("ref", ref)
    .is("deleted_at", null)
    .maybeSingle();
  const project = data as Row | null;
  if (!project) notFound();
  const owner = project.user_id === account.id;

  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> My projects
      </Link>
      <header className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Eyebrow>{project.ref}</Eyebrow>
          <h1 className="t-h2 mt-4 break-words">{project.title}</h1>
          <p className="mt-2 font-mono text-xs text-muted">
            {formatDate(project.created_at)} · {project.aspect} · {formatDuration(project.duration_seconds)}
            {getLook(project.look_id) ? ` · ${getLook(project.look_id)!.name}` : ""} · {projectCostLabel(project)}
          </p>
        </div>
        <StatusBadge status={project.status} />
      </header>

      <div className="mt-10">
        <div className="frame bg-surface px-6 py-10">
          <p className="text-ink-2">{project.prompt}</p>
          {project.delivery_url ? (
            <DeliveredEdit url={project.delivery_url} projectRef={project.ref} title={project.title} owner={owner} email={owner ? account.email : null} />
          ) : (
            <p className="mt-6 text-sm text-muted">Our team is producing this one. You’ll find the download here as soon as it’s delivered.</p>
          )}
          {owner && (
            <p className="mt-6 text-sm text-ink-2">
              Want changes? <Link href="/chat" className="font-medium underline">Ask VIVI in the chat</Link> — it plans the edit, and the first two changes per edit are free.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
