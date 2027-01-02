"use client";
import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { useApi } from "@/components/portal/useApi";

/** Select that PATCHes `{ [field]: value }` on change and shows errors inline. */
export function ActionSelect({
  url,
  field,
  value,
  options,
  label,
  method = "PATCH",
  extra,
  nullable,
}: {
  url: string;
  field: string;
  value: string;
  options: { value: string; label: string }[];
  label: string;
  method?: string;
  extra?: Record<string, unknown>;
  nullable?: boolean;
}) {
  const { call, busy, error } = useApi();
  const [v, setV] = useState(value);
  return (
    <span className="inline-flex flex-col gap-1">
      <span className="inline-flex items-center gap-2">
        <select
          aria-label={label}
          value={v}
          disabled={busy}
          onChange={async (e) => {
            const next = e.target.value;
            const prev = v;
            setV(next);
            const ok = await call(url, method, { ...extra, [field]: nullable && next === "" ? null : next });
            if (!ok) setV(prev);
          }}
          className="h-8 max-w-full rounded-full border border-line bg-white px-3 text-[12px] disabled:opacity-60"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-stone" />}
      </span>
      {error && <span className="max-w-[260px] text-[11px] text-crimson" role="alert">{error}</span>}
    </span>
  );
}

export function ActionButton({
  url,
  body,
  children,
  method = "PATCH",
  tone = "dark",
  confirmText,
}: {
  url: string;
  body?: unknown;
  children: React.ReactNode;
  method?: string;
  tone?: "dark" | "crimson" | "light";
  confirmText?: string;
}) {
  const { call, busy, error } = useApi();
  const cls = tone === "crimson" ? "bg-crimson text-white" : tone === "light" ? "bg-paper text-ink hover:bg-mist" : "bg-ink text-white";
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (confirmText && !confirm(confirmText)) return;
          call(url, method, body);
        }}
        className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium transition disabled:opacity-50 ${cls}`}
      >
        {busy && <Loader2 className="h-3 w-3 animate-spin" />} {children}
      </button>
      {error && <span className="max-w-[260px] text-[11px] text-crimson" role="alert">{error}</span>}
    </span>
  );
}

export function RequestChanges({ deliverableId }: { deliverableId: string }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const { call, busy, error } = useApi();
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-8 items-center rounded-full bg-paper px-3.5 text-[12px] font-medium hover:bg-mist">
        Request changes
      </button>
    );
  return (
    <form
      className="w-full space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await call(`/api/admin/deliverables/${deliverableId}`, "PATCH", { action: "request_changes", body })) {
          setBody("");
          setOpen(false);
        }
      }}
    >
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} required minLength={3} autoFocus placeholder="What needs to change?" aria-label="Requested changes" className="w-full rounded-xl border border-line bg-paper p-2.5 text-[12px] outline-none focus:border-ink" />
      {error && <p className="text-[11px] text-crimson">{error}</p>}
      <div className="flex gap-2">
        <button disabled={busy} className="h-8 rounded-full bg-crimson px-3.5 text-[12px] font-medium text-white disabled:opacity-50">Send to editor</button>
        <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-full px-3 text-[12px] hover:bg-mist">Cancel</button>
      </div>
    </form>
  );
}

export function NewDeliverable({ projectId }: { projectId: string }) {
  const [title, setTitle] = useState("");
  const { call, busy, error } = useApi();
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await call(`/api/admin/projects/${projectId}/deliverables`, "POST", { title })) setTitle("");
      }}
    >
      <input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} maxLength={200} placeholder="New deliverable title (e.g. Episode 05)" aria-label="New deliverable title" className="h-9 min-w-0 flex-1 rounded-full border border-line bg-paper px-4 text-[12px] outline-none focus:border-ink focus:bg-white" />
      <button disabled={busy} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-[12px] font-medium text-white disabled:opacity-50">
        <Plus className="h-3.5 w-3.5" /> Add deliverable
      </button>
      {error && <p className="text-[11px] text-crimson">{error}</p>}
    </form>
  );
}

export function QuotaAdjust({ projectId, used, total }: { projectId: string; used: number; total: number }) {
  const [v, setV] = useState(used);
  const { call, busy, error } = useApi();
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        call(`/api/admin/projects/${projectId}`, "PATCH", { videosUsed: v });
      }}
    >
      <label className="text-[12px] text-stone" htmlFor={`q-${projectId}`}>
        Used
      </label>
      <input id={`q-${projectId}`} type="number" min={0} max={total} value={v} onChange={(e) => setV(Number(e.target.value))} className="h-8 w-16 rounded-full border border-line bg-white px-3 text-[12px]" />
      <span className="text-[12px] text-stone">/ {total}</span>
      <button disabled={busy || v === used} className="h-8 rounded-full bg-ink px-3 text-[12px] font-medium text-white disabled:opacity-40">
        Save
      </button>
      {error && <span className="text-[11px] text-crimson">{error}</span>}
    </form>
  );
}
