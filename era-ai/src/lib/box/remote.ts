import "server-only";
import { boxUploadUnavailable, dockerBoxSettings, modalBoxSettings, type RemoteBoxSettings } from "./select";
import { boxCall, JOB_NAME, renderRequest, transcribeRequest } from "./requests";
import type { BoxLauncher, BoxStatus } from "./types";

/**
 * The remote drivers. Both speak the same signed HTTP API (POST /v1/jobs, GET|DELETE /v1/jobs/:name,
 * GET /v1/image) to a box that starts one fresh container per job:
 *   modal   box/modal/app.py, a Modal web endpoint; each job is its own Modal function call and container.
 *   docker  box/runner, a small service on a private Docker network; the only thing with the Docker socket.
 * The web app never holds Docker or Modal credentials; the job gets no secrets beyond its own callback token
 * and one presigned upload URL.
 */
function remoteLauncher(name: "modal" | "docker", settings: () => RemoteBoxSettings | { error: string }): BoxLauncher {
  const conf = () => {
    const s = settings();
    if ("error" in s) throw new Error(`Era Box (${name}): ${s.error}`);
    return s;
  };
  const call = <T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown, timeoutMs?: number) => {
    const s = conf();
    return boxCall<T>(s.url, s.secret, method, path, body, timeoutMs);
  };
  return {
    name,
    async start(job) {
      // Jobs reach Era by its public URL (on Workers: ERA_BOX_CALLBACK_BASE, e.g. https://era.eraai.workers.dev).
      const base = (conf().callbackBase ?? job.baseUrl).replace(/\/$/, "");
      const request = job.kind === "render" ? await renderRequest(job, base) : transcribeRequest(job, base);
      const { status, data } = await call<{ name?: string; error?: string }>("POST", "/v1/jobs", request, 60_000);
      if (status !== 202 && status !== 200) throw new Error(`Era Box refused the job (${status}${data?.error ? `: ${data.error}` : ""})`);
      return { sandbox: request.name };
    },
    async stop(jobName) {
      if (!jobName || jobName === "mock" || !JOB_NAME.test(jobName)) return;
      await call("DELETE", `/v1/jobs/${jobName}`).catch(() => undefined);
    },
    async status(jobName): Promise<BoxStatus> {
      if (!JOB_NAME.test(jobName)) return { name: jobName, state: "unknown" };
      const { status, data } = await call<BoxStatus>("GET", `/v1/jobs/${jobName}`).catch(() => ({ status: 0, data: null }));
      return status === 200 && data ? { name: jobName, state: data.state, detail: data.detail } : { name: jobName, state: "unknown" };
    },
    async prepare(kind) {
      // Everything is installed in the era-box image at build time; this only checks the box can run it.
      const { status, data } = await call<{ ok?: boolean; image?: string; id?: string; error?: string }>("GET", "/v1/image");
      if (status !== 200 || !data?.ok) throw new Error(`Era Box image isn't ready: ${data?.error ?? `HTTP ${status}`}`);
      return { snapshot: null, message: `Era Box (${name}) image ${data.image}${data.id ? ` (${String(data.id).slice(0, 19)})` : ""} is ready for ${kind}; nothing to prepare.` };
    },
    async usage() {
      const { status, data } = await call<{ month: string; usd: number; budget_usd: number }>("GET", "/v1/usage").catch(() => ({ status: 0, data: null }));
      return status === 200 && data ? data : null;
    },
    async warm(kind = "transcribe") {
      // Only the Modal box keeps containers for a few minutes; older boxes answer 404 (ignored).
      if (name !== "modal") return;
      await call("POST", "/v1/warm", { kind }, 5_000).catch(() => undefined);
    },
    uploadUnavailable: () => boxUploadUnavailable(name),
  };
}

export const modalLauncher = remoteLauncher("modal", () => modalBoxSettings());
export const dockerLauncher = remoteLauncher("docker", () => dockerBoxSettings());
