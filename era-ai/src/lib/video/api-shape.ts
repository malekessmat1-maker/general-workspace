import "server-only";
import { fileLinkSecret, siteUrl } from "./config";
import { signFileLink } from "./links";
import { publicJob, resultFileName } from "./status";
import type { ServerJob } from "./types";

const LINK_TTL_S = 3600;

/** A one-hour download link that works without signing in (for API and MCP clients). */
export function downloadLink(job: ServerJob): string | null {
  if (job.status !== "completed" || !job.resultKey) return null;
  const token = signFileLink(fileLinkSecret(), job.resultKey, Math.floor(Date.now() / 1000) + LINK_TTL_S);
  return `${siteUrl()}/api/download/${token}/${resultFileName(job.prompt, job.version)}`;
}

/** The public shape of a video version for the REST API and MCP tools. */
export function apiVideo(job: ServerJob) {
  const p = publicJob(job);
  const download = downloadLink(job);
  return {
    id: job.id,
    project: job.projectRef,
    version: job.version,
    status: p.phase,
    label: p.label,
    detail: p.detail,
    progress: p.progress,
    prompt: job.prompt,
    type: job.options.output,
    aspect_ratio: job.options.aspect,
    duration_seconds: job.options.durationSeconds,
    credits: job.credits,
    created_at: job.createdAt,
    completed_at: job.completedAt,
    ...(download ? { download_url: download, download_expires_in: LINK_TTL_S } : {}),
    view_url: `${siteUrl()}/chat/${job.projectRef}`,
    ai_generated: true,
  };
}
