// Client-safe constants shared by portal/admin UI and their APIs.

export const PUBLISHING_STATUSES = ["not_applicable", "awaiting_account_access", "accounts_ready", "scheduled", "publishing", "paused"] as const;
export type PublishingStatus = (typeof PUBLISHING_STATUSES)[number];
export const PUBLISHING_LABEL: Record<PublishingStatus, string> = {
  not_applicable: "Not included",
  awaiting_account_access: "Awaiting account access",
  accounts_ready: "Accounts ready",
  scheduled: "Scheduled",
  publishing: "Publishing",
  paused: "Paused",
};

export const PAYMENT_LABEL: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Payment pending", tone: "amber" },
  demo_paid: { label: "Demo payment (no charge)", tone: "dashed" },
  paid: { label: "Paid", tone: "green" },
  failed: { label: "Payment failed", tone: "red" },
  offline: { label: "Paid outside the site", tone: "neutral" },
  refunded: { label: "Refunded", tone: "neutral" },
};

export const AGREEMENT_LABEL: Record<string, { label: string; tone: Tone }> = {
  none: { label: "Not sent", tone: "neutral" },
  sent: { label: "Awaiting signature", tone: "amber" },
  demo_signed: { label: "Demo signature (not legally verified)", tone: "dashed" },
  signed: { label: "Signed", tone: "green" },
  declined: { label: "Declined", tone: "red" },
};

export type Tone = "neutral" | "ink" | "crimson" | "green" | "amber" | "red" | "dashed";

export const STAGE_TONE: Record<string, Tone> = {
  upload_received: "neutral",
  queued: "neutral",
  analyzing: "amber",
  in_production: "ink",
  quality_review: "amber",
  revision_requested: "crimson",
  approved: "green",
  delivered: "green",
};

import { STAGE_LABEL } from "@/lib/catalog";
/** Label for any pipeline stage string, including ones outside PRODUCTION_STAGES (e.g. "workspace_created"). */
export function stageLabel(stage: string) {
  const known = (STAGE_LABEL as Record<string, string>)[stage];
  if (known) return known;
  const s = stage.replace(/[_-]+/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
