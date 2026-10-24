import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handle, HttpError } from "@/lib/server/http";
import { q, one, id as newId } from "@/lib/server/db";
import { getOrderWithToken, isPaid, isSigned, type OrderRow } from "@/lib/server/orders";
import { createSession, getUser, hashPassword } from "@/lib/server/auth";
import { getPackage, categoryLabel } from "@/lib/catalog";

export const runtime = "nodejs";

const body = z.object({
  token: z.string().min(10),
  password: z.string().min(10, "Use at least 10 characters").max(200).optional(),
});

function briefFrom(o: OrderRow) {
  return [
    o.content_type && `Content: ${o.content_type}`,
    o.platform && `Platform: ${o.platform}`,
    o.has_footage ? "Client has footage" : "Client needs ideas & scripts before recording",
    o.style_notes && `Style: ${o.style_notes}`,
    o.script_topic && `Topic/niche: ${o.script_topic}`,
    o.script_audience && `Audience: ${o.script_audience}`,
    o.script_goals && `Goals: ${o.script_goals}`,
    o.reference_links && `References:\n${o.reference_links}`,
    o.requirements && `Requirements: ${o.requirements}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export const POST = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const input = body.parse(await req.json());
  const order = await getOrderWithToken(id, input.token);
  if (!isPaid(order)) throw new HttpError(409, "Payment has not been confirmed yet");
  if (!isSigned(order)) throw new HttpError(409, "Please sign the service agreement first");

  // Idempotent: an order maps to exactly one project.
  const existing = await one<{ id: string; client_id: string }>(`select id, client_id from projects where order_id = $1`, [order.id]);

  const session = await getUser();
  let userId: string;
  if (session && session.email.toLowerCase() === order.email.toLowerCase()) {
    userId = session.id;
  } else if (existing) {
    throw new HttpError(409, "This workspace already exists. Sign in to open it.");
  } else {
    const account = await one<{ id: string }>(`select id from users where lower(email) = lower($1)`, [order.email]);
    if (account) throw new HttpError(409, "An account with this email already exists. Sign in to attach this order.");
    if (!input.password) throw new HttpError(400, "Choose a password for your client portal");
    userId = newId("usr");
    await q(`insert into users (id, email, name, password_hash, role) values ($1,$2,$3,$4,'client')`, [
      userId,
      order.email.toLowerCase(),
      order.name,
      await hashPassword(input.password),
    ]);
  }

  if (existing) {
    if (existing.client_id !== userId) throw new HttpError(403, "This workspace belongs to another account");
    await createSession(userId);
    return NextResponse.json({ projectId: existing.id, redirectUrl: `/portal/projects/${existing.id}` });
  }

  const pkg = getPackage(order.package_id);
  const projectId = newId("prj");
  await q(`update orders set user_id = $2, updated_at = now() where id = $1`, [order.id, userId]);
  await q(
    `insert into projects (id, order_id, client_id, title, brief, videos_total, publishing_status) values ($1,$2,$3,$4,$5,$6,$7)`,
    [
      projectId,
      order.id,
      userId,
      `${order.brand || order.name} — ${pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : order.package_name}`,
      briefFrom(order),
      order.videos_included,
      pkg?.managedPosting ? "pending_setup" : "not_applicable",
    ],
  );
  await q(
    `insert into pipeline_events (id, project_id, stage, message, actor, simulated) values ($1,$2,'workspace_created','Project workspace created','system',false)`,
    [newId("evt"), projectId],
  );
  await createSession(userId);
  return NextResponse.json({ projectId, redirectUrl: `/portal/projects/${projectId}` });
});
