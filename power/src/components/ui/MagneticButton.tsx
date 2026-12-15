"use client";
import Link from "next/link";
import { useRef, type ReactNode, type MouseEvent } from "react";

type Variant = "dark" | "crimson" | "light" | "ghost";
const styles: Record<Variant, string> = {
  dark: "bg-ink text-white hover:bg-char",
  crimson: "bg-crimson text-white hover:bg-[#c8102e]",
  light: "bg-white text-ink hairline hover:bg-paper",
  ghost: "bg-transparent text-ink hairline hover:bg-white",
};

interface Props {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: Variant;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  ariaLabel?: string;
  strength?: number;
}

/** Pointer-attracted button. Transform only — never affects layout. */
export function MagneticButton({ children, href, onClick, variant = "dark", className = "", type = "button", disabled, ariaLabel, strength = 0.28 }: Props) {
  const ref = useRef<HTMLElement>(null);
  const inner = useRef<HTMLSpanElement>(null);

  const move = (e: MouseEvent) => {
    const el = ref.current;
    if (!el || disabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
    if (inner.current) inner.current.style.transform = `translate(${x * strength * 0.4}px, ${y * strength * 0.4}px)`;
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = "";
    if (inner.current) inner.current.style.transform = "";
  };

  const cls = `group relative inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[14px] font-medium tracking-[-0.01em] transition-[background-color,transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] select-none disabled:opacity-50 disabled:pointer-events-none ${styles[variant]} ${className}`;
  const content = (
    <span ref={inner} className="inline-flex items-center gap-2 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]">
      {children}
    </span>
  );

  if (href) {
    return (
      <Link ref={ref as React.Ref<HTMLAnchorElement>} href={href} onMouseMove={move} onMouseLeave={leave} className={cls} aria-label={ariaLabel} onClick={onClick}>
        {content}
      </Link>
    );
  }
  return (
    <button ref={ref as React.Ref<HTMLButtonElement>} type={type} onClick={onClick} onMouseMove={move} onMouseLeave={leave} className={cls} disabled={disabled} aria-label={ariaLabel}>
      {content}
    </button>
  );
}
