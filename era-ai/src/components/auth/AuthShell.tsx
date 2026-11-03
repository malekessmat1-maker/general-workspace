import Image from "next/image";
import { Suspense, type ReactNode } from "react";
import { REEL_MIXED, reelPoster } from "@/components/home/cinema/reel";

const COLUMNS = [REEL_MIXED.slice(0, 6), REEL_MIXED.slice(6, 12), REEL_MIXED.slice(12, 18)];

/** Split layout for auth pages: the form, beside a slow wall of real edits tilted back in 3D. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative -mt-[68px] grid min-h-dvh overflow-hidden lg:grid-cols-2">
      <div className="relative z-10 mx-auto flex w-full max-w-md flex-col justify-center px-4 pb-12 pt-24">
        <Suspense>{children}</Suspense>
      </div>
      <div aria-hidden className="relative hidden overflow-hidden [perspective:1400px] lg:block">
        <div className="absolute -inset-y-[30%] inset-x-[-6%] grid grid-cols-3 gap-4 [transform:rotateY(-16deg)_rotateX(8deg)_rotateZ(5deg)]">
          {COLUMNS.map((col, c) => (
            <div key={c} className={`auth-col flex flex-col gap-4 ${c === 1 ? "auth-col-rev" : ""}`}>
              {[...col, ...col].map((id, i) => (
                <div key={`${id}-${i}`} className="relative aspect-[9/16] shrink-0 overflow-hidden rounded-[var(--radius-md)] ring-1 ring-white/10">
                  <Image src={reelPoster(id)} alt="" fill sizes="16vw" loading="eager" className="object-cover" />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--bg),transparent_38%),linear-gradient(0deg,var(--bg),transparent_18%,transparent_82%,var(--bg))]" />
      </div>
    </div>
  );
}
