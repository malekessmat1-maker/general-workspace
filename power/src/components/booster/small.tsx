"use client";

import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { useApi } from "@/components/portal/useApi";

export function CopyCode({ code, dark }: { code: string; dark?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        } catch {}
      }}
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[13px] font-semibold tracking-[0.08em] transition ${dark ? "bg-white/10 text-white hover:bg-white/20" : "bg-white text-ink hairline hover:bg-paper"}`}
      aria-label={`Copy portal code ${code}`}
    >
      {code}
      {done ? <Check className="h-3.5 w-3.5 text-[#22c55e]" /> : <Copy className="h-3.5 w-3.5 opacity-60" />}
    </button>
  );
}

export function ResetStyleTest({ projectId }: { projectId: string }) {
  const { call, busy, error } = useApi();
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => confirm("Send this client back through the style test? Their uploads lock until they finish it again.") && call(`/api/booster/${projectId}/style-test`, "DELETE")}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-stone hairline hover:text-ink"
      >
        <RotateCcw className="h-3.5 w-3.5" /> Reset style test
      </button>
      {error && <p className="mt-1 text-[12px] text-crimson">{error}</p>}
    </div>
  );
}
