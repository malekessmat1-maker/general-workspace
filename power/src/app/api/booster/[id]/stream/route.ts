import { boosterProject } from "@/lib/server/booster-access";
import { onProjectChange, progressSnapshot } from "@/lib/server/booster";
import { one } from "@/lib/server/db";
import { AuthError } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Live progress over Server-Sent Events. Pushes immediately on changes made through this
 * server instance, and polls the database once a second so changes made on other instances
 * (serverless) arrive too. Closes after ~55s; EventSource reconnects automatically.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  let projectId: string;
  try {
    projectId = (await boosterProject((await ctx.params).id)).project.id;
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 500;
    return new Response("Forbidden", { status });
  }
  const enc = new TextEncoder();
  let lastVersion = -1;
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      let off: () => void = () => {};
      let poll: ReturnType<typeof setInterval> | undefined;
      let ping: ReturnType<typeof setInterval> | undefined;
      // Once the browser has gone, enqueue throws: stop everything instead of crashing the request.
      const send = (text: string) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(text));
        } catch {
          end();
        }
      };
      const push = async () => {
        if (closed) return;
        let snap;
        try {
          snap = await progressSnapshot(projectId);
        } catch {
          return; /* transient — next tick retries */
        }
        if (snap.version !== lastVersion) {
          lastVersion = snap.version;
          send(`data: ${JSON.stringify(snap)}\n\n`);
        }
      };
      const check = async () => {
        const v = await one<{ progress_version: number }>(`select progress_version from projects where id = $1`, [projectId]).catch(() => null);
        if (v && v.progress_version !== lastVersion) await push();
      };
      await push();
      if (closed) return;
      off = onProjectChange(projectId, () => void push());
      poll = setInterval(() => void check(), 1000);
      ping = setInterval(() => send(`: ping\n\n`), 15000);
      function end() {
        if (closed) return;
        closed = true;
        off();
        clearInterval(poll);
        clearInterval(ping);
        try {
          controller.close();
        } catch {}
      }
      setTimeout(end, 55_000);
      req.signal.addEventListener("abort", end);
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" },
  });
}
