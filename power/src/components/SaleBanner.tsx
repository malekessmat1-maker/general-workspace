import { SALE, saleActive, saleEndsLabel } from "@/lib/sale";

/** "Black Friday — 50% off everything" ribbon, shown only while the sale is on. */
export function SaleBanner({ className = "", dark = false }: { className?: string; dark?: boolean }) {
  if (!saleActive()) return null;
  return (
    <p
      className={`inline-flex w-fit flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full px-4 py-2 text-[13px] font-medium ${dark ? "bg-white/10 text-white" : "bg-ink text-white"} ${className}`}
      role="note"
    >
      <span className="rounded-full bg-crimson px-2.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.14em]">{SALE.label}</span>
      {SALE.percent}% off everything
      <span className="text-white/55">· ends {saleEndsLabel()}</span>
    </p>
  );
}
