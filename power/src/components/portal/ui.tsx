import type { ReactNode } from "react";
import type { Tone } from "@/lib/portal";

const tones: Record<Tone, string> = {
  neutral: "bg-mist text-char",
  ink: "bg-ink text-white",
  crimson: "bg-crimson text-white",
  green: "bg-[#e7f4ec] text-[#17663a]",
  amber: "bg-[#fbf1dc] text-[#8a5a00]",
  red: "bg-[#fde7ea] text-[#b3122c]",
  dashed: "border border-dashed border-stone/60 text-stone bg-white",
};

export function Chip({ tone = "neutral", children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium tracking-[-0.005em] ${tones[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" style={{ animation: "pulse-dot 1.6s ease-in-out infinite" }} />}
      {children}
    </span>
  );
}

export function Panel({ title, eyebrow, action, children, className = "" }: { title?: ReactNode; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[24px] bg-white p-5 hairline sm:p-6 ${className}`}>
      {(title || eyebrow || action) && (
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
            {title && <h2 className="text-[18px] font-semibold tracking-[-0.03em]">{title}</h2>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Meter({ used, total, label }: { used: number; total: number; label?: string }) {
  const pct = total ? Math.min(100, (used / total) * 100) : 0;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-[12px]">
        <span className="text-stone">{label ?? "Video quota"}</span>
        <span className="font-mono text-char">
          <span className="text-[15px] font-semibold text-ink">{used}</span> / {total}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-mist" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={used} aria-label={label ?? "Video quota"}>
        <div className="h-full rounded-full bg-gradient-to-r from-burgundy to-crimson transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-stone">{children}</p>;
}

export function Stat({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-[22px] p-5 ${accent ? "bg-ink text-white" : "bg-white hairline"}`}>
      <p className={`font-mono text-[10px] uppercase tracking-[0.18em] ${accent ? "text-white/50" : "text-stone"}`}>{label}</p>
      <p className="mt-3 text-[30px] font-semibold leading-none tracking-[-0.04em]">{value}</p>
      {hint && <p className={`mt-2 text-[12px] ${accent ? "text-white/60" : "text-stone"}`}>{hint}</p>}
    </div>
  );
}

export function fmtDate(d: string | Date | null | undefined, withTime = false) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-US", { month: "short", day: "numeric", year: withTime ? undefined : "numeric", ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}) });
}
