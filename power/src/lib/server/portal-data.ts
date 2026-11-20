import "server-only";
import { q, one } from "./db";
import type { SessionUser } from "./auth";
import { getAuthorizedProject } from "./access";

export interface OrderRow {
  id: string;
  package_id: string;
  package_name: string;
  category: "long" | "short";
  amount_egp: number;
  videos_included: number;
  brand: string | null;
  platform: string | null;
  has_footage: boolean;
  name: string;
  email: string;
  content_type: string | null;
  style_notes: string | null;
  reference_links: string | null;
  requirements: string | null;
  script_topic: string | null;
  script_audience: string | null;
  script_goals: string | null;
  payment_status: string;
  payment_provider: string | null;
  payment_mode: string;
  agreement_status: string;
  agreement_provider: string | null;
  agreement_signed_at: string | null;
  created_at: string;
}

export interface DeliverableRow {
  id: string;
  project_id: string;
  title: string;
  asset_id: string | null;
  stage: string;
  released: boolean;
  simulated: boolean;
  client_approved_at: string | null;
  updated_at: string;
  asset_filename: string | null;
  asset_status: string | null;
}

export interface EventRow {
  id: string;
  project_id: string;
  deliverable_id: string | null;
  stage: string;
  message: string;
  actor: string;
  simulated: boolean;
  created_at: string;
}

export interface RevisionFull {
  id: string;
  deliverable_id: string;
  body: string;
  timecode_seconds: number | null;
  timeframe: string | null;
  response: string | null;
  responded_at: string | null;
  status: string;
  author_name: string;
  author_role: string;
  created_at: string;
  deliverable_title?: string;
}

export const ASSET_COLS = `id, project_id, uploaded_by, kind, filename, mime, size_bytes::float8 as size_bytes, folder, status, url, created_at`;

export async function deliverablesFor(projectIds: string[]) {
  if (!projectIds.length) return [];
  return q<DeliverableRow>(
    `select d.id, d.project_id, d.title, d.asset_id, d.stage, d.released, d.simulated, d.client_approved_at, d.updated_at,
            a.filename as asset_filename, a.status as asset_status
     from deliverables d left join assets a on a.id = d.asset_id
     where d.project_id = any($1) order by d.created_at desc`,
    [projectIds],
  );
}

export async function revisionsFor(deliverableIds: string[]) {
  if (!deliverableIds.length) return [];
  return q<RevisionFull>(
    `select r.id, r.deliverable_id, r.body, r.timecode_seconds, r.timeframe, r.response, r.responded_at, r.status, r.created_at, u.name as author_name, u.role as author_role, d.title as deliverable_title
     from revisions r join users u on u.id = r.author_id join deliverables d on d.id = r.deliverable_id
     where r.deliverable_id = any($1) order by r.created_at desc`,
    [deliverableIds],
  );
}

export async function clientDashboard(user: SessionUser) {
  const projects = await q<{
    id: string;
    title: string;
    videos_total: number;
    videos_used: number;
    publishing_status: string;
    order_id: string;
    created_at: string;
    package_id: string;
    package_name: string;
    category: "long" | "short";
  }>(
    `select p.id, p.title, p.videos_total, p.videos_used, p.publishing_status, p.order_id, p.created_at, o.package_id, o.package_name, o.category
     from projects p join orders o on o.id = p.order_id where p.client_id = $1 order by p.created_at desc`,
    [user.id],
  );
  const ids = projects.map((p) => p.id);
  const allDeliverables = await deliverablesFor(ids);
  // Clients only receive files for released deliverables; in-progress work is shown as status only.
  const deliverables = allDeliverables.map((d) => (d.released ? d : { ...d, asset_id: null, asset_filename: null }));
  const revisions = (await revisionsFor(allDeliverables.filter((d) => d.released).map((d) => d.id))).filter((r) => r.author_role === "client");
  const assets = ids.length
    ? await q<{ id: string; project_id: string; kind: string; filename: string; size_bytes: number | null; status: string; created_at: string; folder: string; url: string | null }>(
        `select ${ASSET_COLS} from assets where project_id = any($1) and kind in ('footage','reference','link') order by created_at desc`,
        [ids],
      )
    : [];
  const orders = await q<OrderRow>(`select * from orders where user_id = $1 or lower(email) = lower($2) order by created_at desc`, [user.id, user.email]);
  return { projects, deliverables, revisions, assets, orders };
}

export async function projectWorkspace(user: SessionUser, projectId: string) {
  const project = await getAuthorizedProject(user, projectId);
  const order = await one<OrderRow>(`select * from orders where id = $1`, [project.order_id]);
  const assets = await q<{
    id: string;
    uploaded_by: string;
    kind: string;
    filename: string;
    mime: string | null;
    size_bytes: number | null;
    folder: string;
    status: string;
    url: string | null;
    created_at: string;
  }>(`select ${ASSET_COLS} from assets where project_id = $1 order by created_at desc`, [project.id]);
  const deliverables = await deliverablesFor([project.id]);
  const revisions = await revisionsFor(deliverables.map((d) => d.id));
  const events = await q<EventRow>(`select * from pipeline_events where project_id = $1 order by created_at desc limit 80`, [project.id]);
  const editor = project.assigned_editor_id ? await one<{ name: string }>(`select name from users where id = $1`, [project.assigned_editor_id]) : null;
  const client = await one<{ name: string; email: string }>(`select name, email from users where id = $1`, [project.client_id]);
  return { project, order, assets, deliverables, revisions, events, editor, client };
}
