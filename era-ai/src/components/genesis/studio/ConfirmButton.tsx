"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";

/** A button for something hard to take back: the first press asks, the second does it. */
export function ConfirmButton({ children, ask, onConfirm, disabled }: { children: ReactNode; ask: string; onConfirm: () => void; disabled?: boolean }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 5000);
    return () => clearTimeout(t);
  }, [asking]);
  return (
    <Button
      variant={asking ? "outline" : "ghost"}
      disabled={disabled}
      className={asking ? "border-danger text-danger" : "text-muted"}
      onClick={() => {
        if (asking) onConfirm();
        setAsking(!asking);
      }}
    >
      {asking ? ask : children}
    </Button>
  );
}
