"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useSay } from "./Room";

export function BackLink({ href = "/genesis", children }: { href?: string; children?: string }) {
  const L = useSay();
  return (
    <Link href={href} className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
      <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {L(children ?? "Editor home")}
    </Link>
  );
}
