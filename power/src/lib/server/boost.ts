import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { q, one, id } from "./db";
import { getPackage, STAGE_LABEL, PRODUCTION_STAGES, type ProductionStage } from "@/lib/catalog";
import { HttpError } from "./http";
import { notify } from "./notify";

/*
 * BOOST — POWER's internal production coordinator.
 *
 * What is real today: upload detection, client/project association, brief + package lookup,
 * stage tracking with validated transitions, an audit trail, team notifications (when configured)
 * and a signed outbound job webhook (when configured).
 *
 * What is NOT real until an external pipeline is connected: AI editing/rendering. Without
 * BOOST_PIPELINE_WEBHOOK_URL every automated event is recorded with simulated=true and the actor
 * "BOOST (simulated)", and staff move stages manually.
 */

export const TRANSITIONS: Record<ProductionStage, ProductionStage[]> = {
  upload_received: ["queued"],
  queued: ["analyzing", "in_production"],
  analyzing: ["in_production"],
  in_production: ["quality_review"],
  quality_review: ["revision_requested", "approved"],
  revision_requested: ["in_production", "quality_review"],
  approved: ["delivered", "revision_requested"],
  delivered: ["revision_requested"],
};

export const pipelineConnected = () => !!process.env.BOOST_PIPELINE_WEBHOOK_URL;
const actorName = () => (pipelineConnected() ? "BOOST" : "BOOST (simulated)");

export const isStage = (s: string): s is ProductionStage => (PRODUCTION_STAGES as readonly string[]).includes(s);

export async function logEvent(e: { projectId: string; deliverableId?: string | null; stage: string; message: string; actor: string; simulated: boolean }) {
  await q(
    `insert into pipeline_events (id, project_id, deliverable_id, stage, message, actor, simulated) values ($1,$2,$3,$4,$5,$6,$7)`,
    [id("evt"), e.projectId, e.deliverableId ?? null, e.stage, e.message, e.actor, e.simulated],
  );
  // Every logged event changes what the client's BOOSTER shows: bump its version so open pages refresh live.
  await q(`update projects set progress_version = progress_version + 1 where id = $1`, [e.projectId]);
}

export async function notifyTeam(text: string, opts?: Parameters<typeof notify>[1]) {
  await notify(text, opts ?? { kind: "pipeline" });
}

function sign(body: string) {
  return createHmac("sha256", process.env.BOOST_WEBHOOK_SECRET || "").update(body).digest("hex");
}

export function verifySignature(body: string, signature: string | null) {
  if (!process.env.BOOST_WEBHOOK_SECRET || !signature) return false;
  const a = Buffer.from(sign(body));
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

interface AssetLike {
  id: string;
  project_id: string;
  kind: string;
  filename: string;
  folder: string;
  size_bytes: number | string | null;
}

/** Called once an upload is fully assembled in storage. */
export async function onUploadReceived(asset: AssetLike) {
  const project = await one<{ id: string; title: string; brief: string | null; client_id: string; order_id: string }>(
    `select id, title, brief, client_id, order_id from projects where id = $1`,
    [asset.project_id],
  );
  if (!project) return;
  const order = await one<{ package_id: string; brand: string | null; name: string }>(`select package_id, brand, name from orders where id = $1`, [project.order_id]);
  const pkg = getPackage(order?.package_id);
  const actor = actorName();
  const simulated = !pipelineConnected();

  if (asset.kind === "deliverable") return; // staff outputs are handled by the review flow

  if (asset.kind !== "footage") {
    await logEvent({ projectId: project.id, stage: "upload_received", message: `Reference received: ${asset.filename} → folder “${asset.folder}”.`, actor, simulated: false });
    return;
  }

  const deliverableId = id("dlv");
  const title = asset.filename.replace(/\.[^.]+$/, "");
  await q(`insert into deliverables (id, project_id, title, stage, simulated) values ($1,$2,$3,'upload_received',$4)`, [deliverableId, project.id, title, simulated]);

  // These steps are real bookkeeping performed by the server, so they are not marked simulated.
  await logEvent({ projectId: project.id, deliverableId, stage: "upload_received", message: `Upload detected: ${asset.filename}.`, actor: "BOOST", simulated: false });
  await logEvent({
    projectId: project.id,
    deliverableId,
    stage: "upload_received",
    message: `Associated with ${order?.brand || order?.name || "client"} · ${project.title}. Package: ${pkg ? `${pkg.category === "long" ? "Long-form" : "Short-form"} ${pkg.name}` : "unknown"}. Brief ${project.brief ? "read" : "missing — team will follow up"}.`,
    actor: "BOOST",
    simulated: false,
  });
  await logEvent({ projectId: project.id, deliverableId, stage: "upload_received", message: `Organized into folder “${asset.folder}”.`, actor: "BOOST", simulated: false });

  await q(`update deliverables set stage = 'queued', updated_at = now() where id = $1`, [deliverableId]);

  if (pipelineConnected()) {
    const payload = JSON.stringify({
      type: "job.created",
      deliverableId,
      projectId: project.id,
      assetId: asset.id,
      filename: asset.filename,
      packageId: order?.package_id,
      brief: project.brief,
    });
    try {
      const res = await fetch(process.env.BOOST_PIPELINE_WEBHOOK_URL!, {
        method: "POST",
        headers: { "content-type": "application/json", "x-boost-signature": sign(payload) },
        body: payload,
      });
      await logEvent({
        projectId: project.id,
        deliverableId,
        stage: "queued",
        message: res.ok ? "Queued: job sent to the production pipeline." : `Queued, but the pipeline rejected the job (HTTP ${res.status}). Team notified.`,
        actor: "BOOST",
        simulated: false,
      });
      if (!res.ok) await notifyTeam(`⚠️ Pipeline rejected job for ${asset.filename} (${project.title}).`);
    } catch {
      await logEvent({ projectId: project.id, deliverableId, stage: "queued", message: "Queued, but the pipeline was unreachable. Team notified.", actor: "BOOST", simulated: false });
      await notifyTeam(`⚠️ Pipeline unreachable for ${asset.filename} (${project.title}).`);
    }
  } else {
    await logEvent({
      projectId: project.id,
      deliverableId,
      stage: "queued",
      message: "Queued for the editing team. No automated pipeline is connected — production is handled manually.",
      actor,
      simulated: true,
    });
  }
  // Phone notification is sent by the upload-complete route (it knows the portal code).
}

/** Validated stage change used by staff actions and the inbound webhook. */
export async function moveStage(deliverableId: string, to: string, actor: string, opts: { simulated?: boolean; message?: string; force?: boolean } = {}) {
  if (!isStage(to)) throw new HttpError(400, "Unknown stage");
  const d = await one<{ id: string; project_id: string; stage: ProductionStage; title: string; released: boolean }>(
    `select id, project_id, stage, title, released from deliverables where id = $1`,
    [deliverableId],
  );
  if (!d) throw new HttpError(404, "Deliverable not found");
  if (d.stage === to) return d;
  if (!opts.force && !(TRANSITIONS[d.stage] ?? []).includes(to)) {
    throw new HttpError(409, `Can't move from “${STAGE_LABEL[d.stage]}” to “${STAGE_LABEL[to]}”.`);
  }
  if (to === "delivered" && !d.released) throw new HttpError(409, "Release the deliverable to the client to mark it delivered.");
  await q(`update deliverables set stage = $2, updated_at = now() where id = $1`, [deliverableId, to]);
  await logEvent({
    projectId: d.project_id,
    deliverableId,
    stage: to,
    message: opts.message ?? `${d.title}: ${STAGE_LABEL[d.stage]} → ${STAGE_LABEL[to]}.`,
    actor,
    simulated: opts.simulated ?? false,
  });
  if (to === "quality_review") await notifyTeam(`🔎 Ready for review: ${d.title}`);
  return { ...d, stage: to };
}
