import { creditRates, formatUsd, priority } from "./pricing";
import { MAX_FILES_PER_PROJECT } from "@/lib/storage/config";
import { FREE_SIGNUP_CREDITS, GENERATE_CREDITS_PER_SECOND, MIN_PROJECT_CREDITS, REVISION_CREDITS } from "@/lib/credits";
import { editRatePerMinute, freeAllowanceExamples, getExample } from "@/lib/pricing-guide";

/** CLIENT-APPROVAL: review every answer before launch. Every number comes from the pricing source. */
export const faqs: readonly { q: string; a: string }[] = [
  {
    q: "How much does a video cost?",
    a: `Videos from an idea and animated graphics are priced by the finished length you choose: ${GENERATE_CREDITS_PER_SECOND} credits a second, so 15 seconds is ${getExample("idea-15").credits} credits. Edits of your footage are priced by the length of the footage you upload: ${creditRates.captions} credits a minute to cut and caption, ${editRatePerMinute("director", "type1")} with pop-ups, ${editRatePerMinute("director", "type3")} with hybrid motion or retention pacing, ${editRatePerMinute("director", "type2")} with full motion. Every project is at least ${MIN_PROJECT_CREDITS} credits, and you see the exact cost before you send.`,
  },
  {
    q: `What can I make with the ${FREE_SIGNUP_CREDITS} free credits?`,
    a: `For example ${freeAllowanceExamples().join("; or ")}. A 30-second video from an idea costs ${getExample("idea-30").credits}, so it needs a pack.`,
  },
  {
    q: "What happens if my balance is too low for the next project?",
    a: "Nothing is charged and the project doesn’t start. The composer tells you how many credits you’re short; choose a shorter length or buy a pack, then send it again. Unused credits stay in your account.",
  },
  {
    q: "Who actually makes my video?",
    a: "Edits of your own footage are produced by the Era team, following the settings and notes you send. Videos from an idea and graphics are generated automatically when instant generation is switched on; otherwise the team produces them too. Either way you get the finished file in My projects, where you can follow its status.",
  },
  {
    q: "How do changes work?",
    a: `For an automatically generated video, “Request changes” makes a new version for ${REVISION_CREDITS} credits and keeps every earlier one. You can also open any finished video in the timeline to cut, reorder and add text, and export the result from your browser for free.`,
  },
  {
    q: "How long does it take?",
    a: "It depends on the length and on whether the team is producing it, so we don’t promise a fixed time. My projects shows the live status, and the file appears there as soon as it’s ready.",
  },
  {
    q: "What footage can I upload?",
    a: `MP4, MOV, WebM and MKV files, up to 5 GB each and ${MAX_FILES_PER_PROJECT} files per project. Upload the highest quality you have — we export at the resolution you supply.`,
  },
  {
    q: "What does Priority change?",
    a: `${priority.pitch} ${priority.detail} It costs ${formatUsd(priority.priceCents)}, once.`,
  },
  {
    q: "Is this a subscription?",
    a: "No. Credit packs are one-time purchases and credits don’t expire while your account is open. Automatic refills are only offered where our checkout can support them, they’re always off unless you turn them on, and you can turn them off in Settings.",
  },
  {
    q: "I don’t know what style I want. Where do I start?",
    a: "Take the Style Test: six quick choices, each with a live preview, then a review. You can also accept the recommended style in one click and change it later.",
  },
];
