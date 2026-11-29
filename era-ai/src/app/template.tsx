import type { ReactNode } from "react";
import { CutWipe } from "@/components/layout/CutWipe";

/** Remounts on every navigation, so each page change plays as a film cut. */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <>
      <CutWipe />
      {children}
    </>
  );
}
