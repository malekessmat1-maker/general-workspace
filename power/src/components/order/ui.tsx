"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";

export function OrderShell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="mx-auto flex max-w-[1240px] items-center justify-between px-4 pt-6 sm:px-8">
        <Link href="/" aria-label="POWER home" className="rounded-full">
          <Logo />
        </Link>
        <span className="eyebrow inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-crimson" aria-hidden="true" />
          {right ?? "Secure order"}
        </span>
      </header>
      {children}
    </div>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-[13px] font-medium tracking-[-0.01em] text-ink">
        {label}
        {hint && <span className="ml-2 font-normal text-stone">{hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="text-[12.5px] text-crimson">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputCls = (error?: string) =>
  `w-full rounded-2xl bg-paper px-4 py-3.5 text-[15px] text-ink placeholder:text-stone/70 outline-none transition-[box-shadow,background-color] duration-300 focus:bg-white focus:shadow-[0_0_0_1px_#0b0b0d,0_8px_24px_-12px_rgba(11,11,13,0.25)] ${
    error ? "shadow-[0_0_0_1px_#e31737]" : "shadow-[inset_0_0_0_1px_rgba(11,11,13,0.06)]"
  }`;

export function Notice({ tone = "neutral", title, children }: { tone?: "neutral" | "crimson" | "demo"; title: string; children?: ReactNode }) {
  const styles = {
    neutral: "bg-white hairline text-ink",
    crimson: "bg-[#fff1f3] text-ink shadow-[inset_0_0_0_1px_rgba(227,23,55,0.25)]",
    demo: "bg-[#fff8e6] text-ink shadow-[inset_0_0_0_1px_rgba(196,140,0,0.35)]",
  }[tone];
  return (
    <div className={`rounded-2xl px-5 py-4 ${styles}`} role={tone === "neutral" ? undefined : "note"}>
      <p className="text-[14px] font-semibold tracking-[-0.01em]">{title}</p>
      {children && <div className="mt-1 text-[13.5px] leading-relaxed text-char/80">{children}</div>}
    </div>
  );
}

export function Spinner() {
  return <span className="inline-block h-4 w-4 animate-[spin-slow_0.8s_linear_infinite] rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />;
}
