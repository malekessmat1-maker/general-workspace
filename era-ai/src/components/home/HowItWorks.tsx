import Link from "next/link";
import { FREE_SIGNUP_CREDITS } from "@/lib/credits";

/** How creation works, stated the way it actually runs today. `studio` = automatic generation is on. */
export function HowItWorks({ studio }: { studio: boolean }) {
  const steps = [
    {
      title: "Choose what to make",
      body: "A video from an idea, an edit of your own footage, or an animated graphic. Set captions and motion in the Style Test if you want — or keep the defaults.",
    },
    {
      title: "See the cost, then send",
      body: `The exact credit cost shows before you send. If your balance is too low, nothing is charged. New accounts start with ${FREE_SIGNUP_CREDITS} free credits.`,
    },
    {
      title: "Get the finished file",
      body: studio
        ? "Videos from an idea and graphics are generated automatically; edits of your footage are produced by the Era team. Everything arrives in My projects, where you can ask for changes or trim it in the timeline."
        : "Each project is produced by the Era team with VIVI, Era’s production tools, and delivered to My projects. You can follow its status there, then trim or reorder it in the timeline.",
    },
  ];
  return (
    <section id="how" aria-labelledby="how-title" className="section-y scroll-mt-16 border-t border-line bg-surface">
      <div className="container-era">
        <h2 id="how-title" className="t-h2 max-w-2xl">How it works</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-[var(--radius-md)] border border-line bg-raised p-6">
              <span className="flex size-9 items-center justify-center rounded-full bg-accent font-display text-base font-semibold text-on-accent" aria-hidden>
                {i + 1}
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold tracking-[-0.02em]">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-2">{s.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-ink-2">
          Prefer to talk it through? <Link href="/chat" className="font-medium text-ink underline underline-offset-4">Chat</Link> makes videos from an idea in a conversation (free account needed).
        </p>
      </div>
    </section>
  );
}
