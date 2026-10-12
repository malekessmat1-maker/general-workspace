import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Eyebrow } from "./Eyebrow";

export function SectionHeader({
  code,
  eyebrow,
  title,
  lead,
  id,
  className,
  aside,
}: {
  code?: string;
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  id?: string;
  className?: string;
  aside?: ReactNode;
}) {
  return (
    <div className={cn("grid gap-8 lg:grid-cols-12 lg:items-end", className)}>
      <div className="lg:col-span-7">
        <Eyebrow code={code}>{eyebrow}</Eyebrow>
        <h2 id={id} className="t-headline mt-5">
          {title}
        </h2>
      </div>
      {(lead || aside) && (
        <div className="lg:col-span-5 lg:pb-1">
          {lead && <p className="t-lead max-w-md">{lead}</p>}
          {aside}
        </div>
      )}
    </div>
  );
}
