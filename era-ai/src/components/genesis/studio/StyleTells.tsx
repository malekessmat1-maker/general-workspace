"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { engine, type Style } from "./engine";
import { tell } from "./styles";
import { Say, useSay } from "./Room";

/** What a style does, line by line. Each line can be taken out of it, and the last thing that changed can be taken back. */
export function StyleTells({ style, onChange }: { style: Style; onChange: (s: Style) => void }) {
  const L = useSay();
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(path: "forget" | "before", body: unknown, gone: string | null) {
    setBusy(true);
    const r = await engine<Style>(`styles/${style.profile_id}/${path}`, "POST", body);
    setBusy(false);
    setError(r.ok ? null : r.error);
    if (!r.ok) return;
    setOut(gone);
    onChange(r.data);
  }

  return (
    <div data-testid="tells">
      {style.tells?.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {style.tells.map((t) => (
            <li key={t.line} className="flex items-center justify-between gap-3 py-1">
              <span dir="auto" className="min-w-0 text-start">{tell(style, t)}</span>
              <button
                type="button" disabled={busy} aria-label={L("Take out: {0}", tell(style, t))} title={L("Take this out")} onClick={() => void send("forget", { line: t.line }, tell(style, t))}
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink disabled:opacity-50"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex min-h-11 flex-wrap items-center gap-x-3 pt-2 text-sm text-muted">
        {out ? <p role="status"><Say k="{0}: taken out. Era decides that per video again." v={[<bdi key="o">{out}</bdi>]} /></p> : null}
        {style.can_go_back ? <Button variant="ghost" className="-ms-3" disabled={busy} onClick={() => void send("before", {}, null)}>{L("Take back the last change")}</Button> : null}
      </div>
      {error ? <p role="alert" className="field-error">{L(error)}</p> : null}
    </div>
  );
}
