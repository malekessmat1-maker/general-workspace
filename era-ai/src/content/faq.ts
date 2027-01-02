import { formatUsd, priority } from "./pricing";
import { CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, displayCredits } from "@/lib/claude/credits";
import { MAX_FILES_PER_PROJECT } from "@/lib/storage/config";
import { RENDER_RETENTION_HOURS } from "@/lib/render/status";

/** CLIENT-APPROVAL: review every answer before launch. */
export const faqs: readonly { q: string; a: string }[] = [
  {
    q: "What is a credit, and how many will my video need?",
    a: `Credits are the only limit on a plan. Each video you export costs ${displayCredits(CREDIT_TENTHS.export)} credits, or ${displayCredits(CREDIT_TENTHS.opusExport)} for hybrid and full motion over 30 seconds. The first ${FREE_REVISIONS_PER_EXPORT} changes to each video are free, then ${displayCredits(CREDIT_TENTHS.revision)} credits a change, and matching a reference video costs ${displayCredits(CREDIT_TENTHS.analysis)}. A video that fails is refunded.`,
  },
  {
    q: "I don’t know what style I want. Where do I start?",
    a: "Take the style test. Each option plays a live example, so you can compare looks side by side. If you’re still unsure, pick the closest match and add a note — your editor will use it as a starting point.",
  },
  {
    q: "What footage can I upload?",
    a: `MP4, MOV, WebM and MKV files, up to 5 GB each and ${MAX_FILES_PER_PROJECT} files per project. Upload the highest quality you have — we export at the resolution you supply.`,
  },
  {
    q: "Can I use my brand’s exact colours?",
    a: "Yes. The last step of the style test lets you enter four custom hex codes — primary, secondary, background and highlight — and see them applied to example graphics before you submit.",
  },
  {
    q: "What does Priority actually change?",
    a: `${priority.detail} It costs ${formatUsd(priority.priceCents)}, once, and applies to every project on your account.`,
  },
  {
    q: "How long do you keep my footage and videos?",
    a: `Your uploaded footage, transcripts and plans stay private to your account until you delete the chat or project, or close your account (closed accounts are deleted within 30 days). Rendered video files are deleted automatically ${RENDER_RETENTION_HOURS} hours after the render finishes, so download yours in that time — you can render the same edit again at no extra cost.`,
  },
  {
    q: "Is this a subscription?",
    a: "Yes. Era plans are billed monthly: each paid month adds your plan’s credits and monthly credits reset at renewal (rolling unused Studio credits over for a month is coming soon), and you can cancel any time from Settings — your plan stays active until the end of the month you’ve paid for. Priority is a one-time purchase.",
  },
];
