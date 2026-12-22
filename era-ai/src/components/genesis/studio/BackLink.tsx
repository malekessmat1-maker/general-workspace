import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function BackLink({ href = "/genesis", children = "Editor home" }: { href?: string; children?: string }) {
  return (
    <Link href={href} className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
      <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {children}
    </Link>
  );
}
