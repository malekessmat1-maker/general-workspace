import type { ReactNode } from "react";

/**
 * Remounts on every navigation. The film-cut wipe (components/layout/CutWipe.tsx) used to play here; page changes are
 * now instant and calm.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
