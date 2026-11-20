"use client";
import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { SplitReveal } from "@/components/ui/Reveal";

const FAQS = [
  {
    q: "I already have footage. Do I need scripting?",
    a: "No. If you have footage, you can buy editing on its own — Long-form Starter and every short-form package are editing-only. If you need ideas and scripts before you record, Long-form Growth and Full Power include scripting.",
  },
  {
    q: "What if I don't like the edit?",
    a: "Starter plans include up to 3 revisions per video; Growth and Full Power include unlimited revisions on every video. Leave your notes — including timecoded comments — right on the preview in your client portal, and we rework the edit until it's what you had in mind.",
  },
  {
    q: "How fast are edits?",
    a: "Edits can be ready in as little as 5 hours and up to 72 hours, depending on the length of the video and how busy the studio is. You can follow every video's status live in your portal.",
  },
  {
    q: "Do you post for me?",
    a: "Only on the Short-form Full Power plan. It includes managed posting: social account creation where needed, posting, scheduling and automating eligible publishing workflows. Every other plan (all Long-form plans, and Short-form Starter and Growth) delivers finished files for you to post yourself.",
  },
  {
    q: "How do I pay?",
    a: "All prices are in US dollars (USD). Checkout runs through our payment provider, Kashier. The moment payment is confirmed you get your private client portal code and access to BOOSTER, your client portal.",
  },
  {
    q: "How do I send large video files?",
    a: "Upload them directly in your private client workspace. Large files are sent in resumable parts, so an interrupted upload can continue instead of starting over. Only you and the POWER team working on your project can access your files.",
  },
  {
    q: "What does “no preset cap” on Blender elements mean?",
    a: "In Long-form Full Power we don't limit Blender 3D elements to a fixed number. Instead, we agree on the creative scope together at kickoff, and the 3D work is produced within that scope.",
  },
  {
    q: "What is BOOST?",
    a: "BOOST is POWER's internal AI-powered production coordinator. It tracks uploads, organizes files, routes work through the production pipeline and keeps status visible. Every output is reviewed by the POWER team before delivery — BOOST coordinates, people approve.",
  },
  {
    q: "Do you design thumbnails?",
    a: "No. POWER focuses on editing, motion design, strategy, scripting and distribution. Thumbnail design is not part of our services.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24 bg-paper px-4 py-24 sm:px-6 md:py-36 lg:px-10">
      <div className="mx-auto grid max-w-[1360px] gap-12 md:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="eyebrow mb-5">FAQ · 09</p>
          <SplitReveal as="h2" text="Questions, answered." className="display text-[clamp(2.4rem,5vw,4.6rem)]" bold={["answered."]} />
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-stone">Can&apos;t find what you need? Send us a message below.</p>
        </div>
        <div className="border-t border-line">
          {FAQS.map((f, i) => (
            <FaqItem key={f.q} i={i} q={f.q} a={f.a} open={open === i} toggle={() => setOpen(open === i ? null : i)} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FaqItem({ i, q, a, open, toggle }: { i: number; q: string; a: string; open: boolean; toggle: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    if (first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      first.current = false;
      el.style.height = open ? "auto" : "0px";
      return;
    }
    gsap.to(el, { height: open ? "auto" : 0, duration: 0.6, ease: "expo.out" });
  }, [open]);
  return (
    <div className="border-b border-line">
      <h3>
        <button id={`faq-q-${i}`} aria-expanded={open} aria-controls={`faq-a-${i}`} onClick={toggle} className="group flex w-full items-center justify-between gap-6 py-6 text-left">
          <span className="text-[clamp(1.05rem,1.6vw,1.3rem)] font-medium tracking-[-0.02em]">{q}</span>
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-all duration-500 ${open ? "rotate-45 bg-crimson text-white" : "bg-white text-ink hairline group-hover:bg-ink group-hover:text-white"}`}>
            <Plus size={16} />
          </span>
        </button>
      </h3>
      <div ref={body} id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className="overflow-hidden" style={{ height: 0 }} hidden={false}>
        <p className="max-w-2xl pb-7 pr-14 text-[15px] leading-relaxed text-stone">{a}</p>
      </div>
    </div>
  );
}
