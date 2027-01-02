import { REFUND_POLICY } from "@/lib/refundPolicy";

/** The policy text, styled for a dark (footer) or light (page) background. */
export function RefundPolicyBody({ dark = false }: { dark?: boolean }) {
  const muted = dark ? "text-white/60" : "text-stone";
  const body = dark ? "text-white/75" : "text-ink/80";
  return (
    <div className={`space-y-6 text-[14.5px] leading-relaxed ${body}`}>
      <p className={`font-mono text-[11px] uppercase tracking-[0.18em] ${muted}`}>{REFUND_POLICY.effective}</p>
      {REFUND_POLICY.intro.map((t) => (
        <p key={t}>{t}</p>
      ))}
      {REFUND_POLICY.sections.map((s) => (
        <section key={s.h} className="space-y-2.5">
          <h3 className={`text-[16px] font-semibold tracking-tight ${dark ? "text-white" : "text-ink"}`}>{s.h}</h3>
          {s.strong && <p className="font-semibold text-crimson">{s.strong}</p>}
          {s.p.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {s.list && (
            <ul className="list-disc space-y-1 pl-5">
              {s.list.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          {s.after?.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </section>
      ))}
      <p className={`pt-2 font-semibold ${dark ? "text-white" : "text-ink"}`}>{REFUND_POLICY.signoff}</p>
    </div>
  );
}
