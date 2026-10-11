import { creditRates, formatUsd, priority } from "./pricing";
import { MAX_FILES_PER_PROJECT } from "@/lib/storage/config";

/** CLIENT-APPROVAL: review every answer before launch. */
export const faqs: readonly { q: string; a: string }[] = [
  {
    q: "What is a credit, and how many will my video need?",
    a: `Credits are how we price the work. Cost depends on the finished length and how much motion you chose. As a guide, captions run about ${creditRates.captions} credits per finished minute, with Pop-ups adding about ${creditRates.type1}, Hybrid about ${creditRates.type3} and Full motion about ${creditRates.type2}. The style test shows an estimate for the style you build.`,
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
    q: "Is this a subscription?",
    a: "Only if you want it to be. Buy a pack once, or turn on auto-refill: when your credits run out, the same pack is bought again on your saved card. There’s no monthly fee and nothing is charged while you still have credits. Priority is always a one-time purchase.",
  },
];
