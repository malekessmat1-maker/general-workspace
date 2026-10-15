import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/account/StatusBadge";
import { DeliveredEdit } from "@/components/projects/DeliveredEdit";
import { VideoVersions } from "@/components/projects/VideoVersions";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getLook } from "@/content/looks";
import { getAccount } from "@/lib/account";
import { REVISION_CREDITS } from "@/lib/credits";
import { formatDate, formatDuration } from "@/lib/format";
import { serverRpc, supabaseServer } from "@/lib/supabase/server";
import { getVideoService } from "@/lib/video/config";
import { motionvidCapabilities } from "@/lib/video/motionvid";
import { publicJob } from "@/lib/video/status";
import { supabaseJobStore } from "@/lib/video/supabase-store";

export const metadata: Metadata = { title: "Project", robots: { index: false } };

type Row = { ref: string; mode: string; title: string; prompt: string; look_id: string | null; aspect: string; duration_seconds: number; credits: number; status: string; delivery_url: string | null; created_at: string; user_id: string };

export default async function ProjectPage({ params }: PageProps<"/projects/[ref]">) {
  const { ref } = await params;
  const account = await getAccount();
  if (!account) redirect(`/login?next=/projects/${encodeURIComponent(ref)}`);
  if (!/^ERA-[A-Z0-9]{6}$/.test(ref)) notFound();

  // RLS: owners see their own projects, admins see all.
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("projects")
    .select("ref, mode, title, prompt, look_id, aspect, duration_seconds, credits, status, delivery_url, created_at, user_id")
    .eq("ref", ref)
    .is("deleted_at", null)
    .maybeSingle();
  const project = data as Row | null;
  if (!project) notFound();
  // A chat made on plan credits lives in the chat.
  if (project.user_id === account.id) {
    const chat = await serverRpc<{ ref: string }[]>("server_billing_project_refs", { p_refs: [ref] }).catch(() => []);
    if (chat?.length) redirect(`/chat/${ref}`);
  }

  const service = getVideoService();
  let jobs = service ? await supabaseJobStore.forProject(ref).catch(() => []) : [];
  // Nudge anything that is due while the page renders (bounded: a few versions at most).
  if (service) jobs = await Promise.all(jobs.map((j) => service.touch(j).catch(() => j)));
  const versions = jobs.map(publicJob);
  const owner = project.user_id === account.id;
  const revisable = Boolean(service?.accepting("revise")) && owner && jobs.length > 0 && motionvidCapabilities.revise(jobs[0].options);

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
            {getLook(project.look_id) ? ` · ${getLook(project.look_id)!.name}` : ""} · {project.credits ? `${project.credits} credits` : "Included"}
          </p>
        </div>
        <StatusBadge status={project.status} />
      </header>

      <div className="mt-10">
        {versions.length > 0 ? (
          <VideoVersions initial={versions} revisable={revisable} revisionCredits={REVISION_CREDITS} title={project.title} projectRef={project.ref} owner={owner} />
        ) : (
          <div className="frame bg-surface px-6 py-10">
            <p className="text-ink-2">{project.prompt}</p>
            {project.delivery_url ? (
              <DeliveredEdit url={project.delivery_url} projectRef={project.ref} title={project.title} owner={owner} email={owner ? account.email : null} />
            ) : (
              <p className="mt-6 text-sm text-muted">Our team is producing this one. You’ll find the download here as soon as it’s delivered.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
