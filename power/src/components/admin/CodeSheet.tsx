"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { KeyRound, Loader2, Lock, Search } from "lucide-react";
import { ActionSelect } from "@/components/admin/Actions";
import { CopyCode } from "@/components/booster/small";

export interface CodeRow {
  lookup: string;
  label: string;
  packageId: string | null;
  packageLabel: string | null;
  projectId: string | null;
  portalCode: string | null;
  claimedAt: string | null;
  sealed: boolean;
}

/** Client codes table. The codes stay hidden until an admin types the admin access code. */
export function CodeSheet({ rows, options, known = {} }: { rows: CodeRow[]; options: { value: string; label: string }[]; known?: Record<string, string> }) {
  const [codes, setCodes] = useState<Record<string, string> | null>(Object.keys(known).length ? known : null);
  const [access, setAccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await fetch("/api/admin/codes/reveal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accessCode: access }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError((await r?.json().catch(() => null))?.error ?? "Couldn't unlock the codes. Try again.");
    setCodes((await r.json()).codes);
    setAccess("");
  };

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return rows;
    return rows.filter((r) => [r.label, r.packageLabel ?? "", codes?.[r.lookup] ?? "", r.portalCode ?? ""].some((v) => v.toLowerCase().includes(f)));
  }, [rows, filter, codes]);

  return (
    <>
      <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
        {codes ? (
          <p className="flex items-center gap-2 rounded-2xl bg-[#e9f7ef] px-4 py-3 text-[13px] text-[#14532d]">
            <KeyRound className="h-4 w-4" /> {Object.keys(codes).length} client codes. Click a code to copy it.
          </p>
        ) : (
          <form onSubmit={unlock} className="rounded-2xl bg-white p-4 hairline">
            <label htmlFor="access-code" className="flex items-center gap-2 text-[13px] font-medium">
              <Lock className="h-4 w-4" /> Type your admin password once to show the client codes (they stay visible after that)
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                id="access-code"
                type="password"
                autoComplete="off"
                value={access}
                onChange={(e) => setAccess(e.target.value)}
                className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 text-[14px] outline-none focus:border-ink/40"
              />
              <button disabled={busy || !access.trim()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-[13px] font-medium text-white disabled:opacity-40">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Show codes
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-2 text-[12.5px] text-crimson">
                {error}
              </p>
            )}
          </form>
        )}
        <label className="flex h-10 items-center gap-2 rounded-xl bg-white px-3 hairline">
          <Search className="h-4 w-4 text-stone" />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a code or number" aria-label="Find a code" className="w-48 bg-transparent text-[13px] outline-none" />
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white hairline">
        <table className="w-full min-w-[720px] text-left text-[13px]">
          <thead className="font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
            <tr className="border-b border-line">
              {["#", "Portal code", "Package", "Status", "Portal"].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {shown.map((r) => (
              <tr key={r.lookup} className="hover:bg-paper/60">
                <td className="px-4 py-2.5 font-mono font-medium">{r.label}</td>
                <td className="px-4 py-2.5">
                  {!r.sealed ? (
                    <span className="text-[12px] text-stone">Earlier sheet — not stored</span>
                  ) : codes?.[r.lookup] ? (
                    <CopyCode code={codes[r.lookup]} />
                  ) : (
                    <span className="font-mono tracking-[0.2em] text-stone">PWR-••••-••••-••••</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  {r.projectId ? (
                    r.packageLabel ?? r.packageId
                  ) : (
                    <ActionSelect url={`/api/admin/codes/${r.lookup}`} field="packageId" value={r.packageId ?? ""} options={options} label={`Package for code ${r.label}`} nullable />
                  )}
                </td>
                <td className="px-4 py-2.5">
                  {r.projectId ? (
                    <span className="rounded-full bg-[#e9f7ef] px-2.5 py-1 text-[11.5px] font-medium text-[#14532d]">In use{r.claimedAt ? ` since ${new Date(r.claimedAt).toLocaleDateString()}` : ""}</span>
                  ) : r.packageId ? (
                    <span className="rounded-full bg-[#fbf1dc] px-2.5 py-1 text-[11.5px] font-medium text-[#8a5a00]">Ready</span>
                  ) : (
                    <span className="rounded-full bg-paper px-2.5 py-1 text-[11.5px] text-stone">Not activated</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  {r.projectId ? (
                    <Link href={`/portal/projects/${r.projectId}`} className="font-mono text-[12px] hover:underline">
                      Open BOOSTER →
                    </Link>
                  ) : (
                    <span className="text-stone">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="p-6 text-center text-[13px] text-stone">No codes match.</p>}
      </div>
    </>
  );
}
