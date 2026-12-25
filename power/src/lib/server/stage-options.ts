import "server-only";
import { TRANSITIONS } from "./boost";
import { STAGE_LABEL, type ProductionStage } from "@/lib/catalog";
import type { SessionUser } from "./auth";

const EDITOR_STAGES = ["queued", "analyzing", "in_production", "quality_review"];

/** Stage options a staff member may pick from the current stage (delivery happens through Release). */
export function stageOptions(user: SessionUser, stage: string) {
  const manager = user.role === "admin" || user.role === "pm";
  const next = (TRANSITIONS[stage as ProductionStage] ?? []).filter((s) => s !== "delivered" && (manager || EDITOR_STAGES.includes(s)));
  return [{ value: stage, label: STAGE_LABEL[stage as ProductionStage] ?? stage }, ...next.map((s) => ({ value: s, label: `→ ${STAGE_LABEL[s]}` }))];
}
