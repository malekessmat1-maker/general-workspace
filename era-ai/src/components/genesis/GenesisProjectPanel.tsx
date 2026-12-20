"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

type Version = {
  version: number;
  current: boolean;
  made_by: string;
  restored_from: number | null;
  pack: string | null;
  preview: string | null;
  export: string | null;
  at: number | null;
};
type Project = { project_id: string; state: string; version: number; instruction?: string; deleted_at?: number | null };
type Job = { kind: string; status: string; error?: string | null } | null;

const WORKING = new Set(["created", "analyzing", "planning", "generating", "rendering"]);
const STATE_LABEL: Record<string, string> = {
  created: "Waiting to start",
  analyzing: "Watching your footage",
  planning: "Planning the edit",
  generating: "Making extras",
  rendering: "Rendering",
  reviewing: "Ready to review",
  completed: "Exported",
  failed: "Stopped with a problem",
  cancelled: "Cancelled",
};

const api = (id: string, sub = "") => `/api/genesis/projects/${encodeURIComponent(id)}${sub}`;
const media = (id: string, uri: string) => api(id, `/media/${encodeURIComponent(uri.replace(/^media\//, ""))}`);

async function fetchAll(projectId: string) {
  const r = await fetch(api(projectId), { cache: "no-store" }).catch(() => null);
  if (!r) return { error: "Could not reach Era. Check your connection." };
  if (r.status === 404) return { gone: true };
  const body = await r.json().catch(() => null);
  if (!r.ok || !body) return { error: body?.error ?? "Could not load this edit." };
  const v = await fetch(api(projectId, "/versions"), { cache: "no-store" })
    .then((x) => (x.ok ? x.json() : null))
    .catch(() => null);
  return { project: body.project as Project, job: body.job as Job, versions: (v?.versions ?? undefined) as Version[] | undefined };
}

/** The customer's view of one Genesis edit: every version with its preview, cancel, go back, delete and restore. */
export function GenesisProjectPanel({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [job, setJob] = useState<Job>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [watching, setWatching] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [gone, setGone] = useState(false);

  type Loaded = { gone?: boolean; error?: string; project?: Project; job?: Job; versions?: Version[] };
  const apply = useCallback((x: Loaded) => {
    if (x.gone) setGone(true);
    if (x.error) setMessage(x.error);
    if (x.project) {
      setProject(x.project);
      setJob(x.job ?? null);
    }
    if (x.versions) setVersions(x.versions);
  }, []);
  const load = useCallback(async () => apply(await fetchAll(projectId)), [apply, projectId]);

  useEffect(() => {
    let alive = true;
    void fetchAll(projectId).then((x) => alive && apply(x));
    return () => {
      alive = false;
    };
  }, [apply, projectId]);

  const working = project ? WORKING.has(project.state) || job?.status === "running" || job?.status === "queued" : false;
  useEffect(() => {
    if (!working) return;
    const t = setInterval(() => void load(), 4000);
    return () => clearInterval(t);
  }, [working, load]);

  async function act(action: string, extra: Record<string, unknown> = {}, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(action);
    setMessage(null);
    try {
      const r = await fetch(api(projectId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const body = await r.json().catch(() => null);
      if (!r.ok) setMessage(body?.error ?? "That did not work. Try again.");
      else if (action === "use") setMessage(`Version ${extra.version} is back, as version ${body.version}.`);
      else if (action === "cancel") setMessage("Stopping. The edit stops at the next safe point.");
      else if (action === "delete") setMessage("Deleted. You can restore it for 30 days.");
      else if (action === "restore") setMessage("Restored.");
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (gone && !project) {
    return <p className="mt-10 text-muted">This edit was not found. It may have been deleted for good.</p>;
  }
  if (!project) return <p className="mt-10 text-muted">{message ?? "Loading…"}</p>;
  const deleted = Boolean(project.deleted_at);
  const current = versions.find((v) => v.current);
  const shown = versions.find((v) => v.version === (watching ?? current?.version)) ?? current;

  return (
    <section className="mt-6" aria-labelledby="genesis-title">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 id="genesis-title" className="t-h2 break-words">
            {project.instruction || "Automatic edit"}
          </h1>
          <p className="mt-2 font-mono text-xs text-muted" data-testid="genesis-state">
            {deleted ? "Deleted (restorable for 30 days)" : STATE_LABEL[project.state] ?? project.state} · version {project.version}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {working && !deleted ? (
            <Button variant="outline" disabled={busy !== null} onClick={() => act("cancel", {}, "Stop this edit?")}>
              {busy === "cancel" ? "Stopping…" : "Cancel edit"}
            </Button>
          ) : null}
          {deleted ? (
            <Button variant="primary" disabled={busy !== null} onClick={() => act("restore")}>
              {busy === "restore" ? "Restoring…" : "Restore"}
            </Button>
          ) : (
            <Button variant="ghost"
              disabled={busy !== null || working}
              onClick={() => act("delete", {}, "Delete this edit? You can restore it for 30 days.")}
            >
              Delete
            </Button>
          )}
        </div>
      </header>

      {message ? (
        <p role="status" className="mt-4 text-sm text-ink-2">
          {message}
        </p>
      ) : null}
      {job?.status === "failed" && job.error ? <p className="mt-4 text-sm text-danger">The last step failed: {job.error}</p> : null}

      {shown?.preview && !deleted ? (
        <video
          key={shown.version}
          className="mt-8 max-h-[70vh] w-full rounded-xl bg-black"
          src={media(projectId, shown.export ?? shown.preview)}
          controls
          playsInline
          preload="metadata"
        />
      ) : null}

      <h2 className="t-h3 mt-10">Versions</h2>
      <ol className="mt-4 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]" data-testid="genesis-versions">
        {[...versions].reverse().map((v) => (
          <li key={v.version} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium">
                Version {v.version}
                {v.current ? <span className="ml-2 text-xs text-accent">current</span> : null}
              </p>
              <p className="text-sm text-muted break-words">
                {v.restored_from ? `Back to version ${v.restored_from}` : v.made_by}
                {v.pack ? ` · ${v.pack.replace(/_/g, " ")}` : ""}
                {v.export ? " · exported" : ""}
              </p>
            </div>
            <div className="flex gap-2">
              {v.preview ? (
                <Button variant="ghost" onClick={() => setWatching(v.version)} aria-pressed={shown?.version === v.version}>
                  Watch
                </Button>
              ) : null}
              {!v.current && v.preview && !deleted ? (
                <Button variant="outline"
                  disabled={busy !== null || working}
                  onClick={() => act("use", { version: v.version })}
                >
                  {busy === "use" ? "Going back…" : "Use this version"}
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
