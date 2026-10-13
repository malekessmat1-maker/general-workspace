import { Suspense, type ReactNode } from "react";
import { LookPill } from "@/components/looks/LookPill";
import { LookScene } from "@/components/looks/LookScene";
import { getLook, looks } from "@/content/looks";

/** Split layout for auth pages: form on the left, a playing look on the right. */
export function AuthShell({ children }: { children: ReactNode }) {
  const look = getLook("blockbuster")!;
  return (
    <div className="container-era grid min-h-[calc(100dvh-68px)] gap-12 py-10 lg:grid-cols-2 lg:items-center lg:gap-20">
      <div className="mx-auto w-full max-w-md">
        <Suspense>{children}</Suspense>
      </div>
      <div className="hidden lg:block">
        <div className="rounded-[var(--radius-md)] bg-[#151E30] p-4">
          <LookScene id={look.id} className="rounded-[var(--radius-sm)]" />
          <div className="mt-4 flex items-center justify-between">
            <LookPill look={look} />
            <span className="font-mono text-xs text-white/50">One of {looks.length} looks</span>
          </div>
        </div>
      </div>
    </div>
  );
}
