"use client";

import { useSearchParams } from "next/navigation";

export function CheckoutNotice() {
  const params = useSearchParams();
  if (params.get("checkout") !== "cancelled") return null;
  return (
    <p role="status" className="frame mb-8 bg-surface px-4 py-3 text-sm">
      Checkout was cancelled — you haven’t been charged. Pick a pack below whenever you’re ready.
    </p>
  );
}
