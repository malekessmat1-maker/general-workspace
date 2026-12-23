import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "ink" | "outline" | "ghost" | "danger";
type Size = "md" | "lg";

/** Sizes meet the 44px touch target; focus uses the global ring; feedback is 150–220ms (see DESIGN_SYSTEM.md). */
const base =
  "group relative inline-flex cursor-pointer select-none items-center justify-center gap-2.5 whitespace-nowrap rounded-full font-medium tracking-[-0.01em] transition-[background-color,color,border-color,box-shadow,transform] duration-[var(--dur-base)] ease-out focus-visible:outline-offset-2 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent shadow-[0_8px_24px_-12px_var(--accent)] hover:bg-[color-mix(in_oklab,var(--accent)_88%,white)]",
  ink: "bg-ink text-bg hover:bg-ink-2",
  outline: "border border-line-strong text-ink hover:border-ink hover:bg-surface",
  ghost: "text-ink hover:bg-surface",
  danger: "border border-danger text-danger hover:bg-surface", // cannot be taken back
};

const sizes: Record<Size, string> = {
  md: "h-11 px-5 text-[0.9375rem]",
  lg: "h-14 px-7 text-base",
};

type CommonProps = { variant?: Variant; size?: Size; arrow?: boolean; children: ReactNode; className?: string };

function Inner({ children, arrow }: { children: ReactNode; arrow?: boolean }) {
  return (
    <>
      {children}
      {arrow && (
        <ArrowRight
          aria-hidden
          className="size-4 transition-transform duration-[var(--dur-slow)] ease-[var(--ease-out-expo)] group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
        />
      )}
    </>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  arrow,
  className,
  children,
  ...rest
}: CommonProps & Omit<ComponentProps<typeof Link>, "className" | "children">) {
  return (
    <Link href={href} className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      <Inner arrow={arrow}>{children}</Inner>
    </Link>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  arrow,
  className,
  children,
  type = "button",
  ...rest
}: CommonProps & Omit<ComponentProps<"button">, "className" | "children">) {
  return (
    <button type={type} className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      <Inner arrow={arrow}>{children}</Inner>
    </button>
  );
}
