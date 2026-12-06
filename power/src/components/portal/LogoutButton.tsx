"use client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton({ dark }: { dark?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
        router.replace("/login");
        router.refresh();
      }}
      className={`inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[12px] font-medium transition ${dark ? "bg-white/10 text-white hover:bg-white/15" : "bg-white text-ink hairline hover:bg-mist"}`}
    >
      <LogOut className="h-3.5 w-3.5" /> Sign out
    </button>
  );
}
