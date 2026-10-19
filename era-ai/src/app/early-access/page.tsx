import type { Metadata } from "next";
import { Suspense } from "react";
import { EarlyAccess } from "@/components/creators/EarlyAccess";

export const metadata: Metadata = {
  title: "Early access",
  description: "Join the waitlist for early access to Era, or enter your access code.",
  robots: { index: false },
};

export default function EarlyAccessPage() {
  return (
    <Suspense fallback={<div className="creators fixed inset-0 z-[60]" />}>
      <EarlyAccess />
    </Suspense>
  );
}
