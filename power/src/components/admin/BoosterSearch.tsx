"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";

export interface PortalRow {
  id: string;
  code: string | null;
  label: string | null;
  client: string;
  email: string;
  pkg: string;
  used: number;
  total: number;
  styleDone: boolean;
  openRevisions: number;
  started: string;
}

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Every client's BOOSTER with a search box: type the start of a portal code (or a name, email, P-number). */
export function BoosterSearch({ rows }: { rows: PortalRow[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shown = useMemo(() => {
    const n = norm(q).replace(/^PWR/, "");
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter(
      (r) =>
        (n && norm(r.code ?? "").replace(/^PWR/, "").startsWith(n)) ||
        (n && norm(r.label ?? "") === n) ||
        r.client.toLowerCase().includes(t) ||
        r.email.toLowerCase().includes(t),
    );
  }, [rows, q]);

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (shown[0]) router.push(`/portal/projects/${shown[0].id}`);
        }}
        className="sticky top-3 z-20 mb-5"
      >
        <label className="flex h-14 items-center gap-3 rounded-2xl bg-white px-4 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.5)] hairline focus-within:ring-2 focus-within:ring-crimson/40">
          <Search className="h-5 w-5 text-stone" />
          <input
            ref={input}
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Type the start of a portal code — e.g. PWR-XRFZ or XRFZ — or a name, email, P001"
            aria-label="Find a client BOOSTER"
            className="min-w-0 flex-1 bg-transparent font-mono text-[15px] outline-none placeholder:font-sans placeholder:text-stone"
          />
          {q && (
            <span className="shrink-0 font-mono text-[11px] text-stone">
              {shown.length} match{shown.length === 1 ? "" : "es"}
              {shown.length > 0 && " · Enter opens the first"}
            </span>
          )}
        </label>
      </form>

      {q && shown.length > 0 && (
        <ul className="mb-6 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {shown.slice(0, 6).map((r) => (
            <li key={r.id}>
              <Link href={`/portal/projects/${r.id}`} className="group flex items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-white transition hover:bg-char">
                <span className="min-w-0">
                  <span className="block font-mono text-[13px] font-semibold tracking-[0.06em]">{r.code ?? "—"}</span>
                  <span className="block truncate text-[12px] text-white/60">
                    {r.label ? `${r.label} · ` : ""}
                    {r.client} · {r.pkg}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-crimson px-3 py-1.5 text-[12px] font-medium">
                  Open <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {q && !shown.length && (
        <p className="mb-6 rounded-2xl bg-white p-4 text-[13px] text-stone hairline">
          No BOOSTER matches “{q}”. A code that hasn&apos;t been used yet has no portal: activate it in Client codes and it appears here once the client signs in.
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl bg-white hairline">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead className="font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
            <tr className="border-b border-line">
              {["Portal code", "Client", "Package", "Videos", "Style test", "Revisions", "Started", ""].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {shown.map((r) => (
              <tr key={r.id} className="hover:bg-paper/60">
                <td className="px-4 py-2.5">
                  <span className="font-mono text-[12.5px] font-semibold">{r.code ?? "—"}</span>
                  {r.label && <span className="ml-2 rounded-full bg-paper px-2 py-0.5 font-mono text-[10px] text-stone">{r.label}</span>}
                </td>
                <td className="px-4 py-2.5">
                  <p className="font-medium">{r.client}</p>
                  <p className="text-[11px] text-stone">{r.email}</p>
                </td>
                <td className="px-4 py-2.5">{r.pkg}</td>
                <td className="px-4 py-2.5 font-mono">
                  {r.used}/{r.total}
                </td>
                <td className="px-4 py-2.5">{r.styleDone ? <span className="rounded-full bg-[#e9f7ef] px-2.5 py-1 text-[11.5px] text-[#14532d]">Done</span> : <span className="rounded-full bg-[#fbf1dc] px-2.5 py-1 text-[11.5px] text-[#8a5a00]">Waiting</span>}</td>
                <td className="px-4 py-2.5">{r.openRevisions ? <span className="rounded-full bg-crimson/10 px-2.5 py-1 text-[11.5px] font-medium text-crimson">{r.openRevisions} open</span> : <span className="text-stone">—</span>}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-stone">{new Date(r.started).toLocaleDateString()}</td>
                <td className="px-4 py-2.5">
                  <Link href={`/portal/projects/${r.id}`} className="inline-flex h-8 items-center rounded-full bg-ink px-3 text-[12px] font-medium text-white">
                    Open BOOSTER →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-6 text-center text-[13px] text-stone">No client portals yet. They appear here when a client pays or signs in with a code.</p>}
      </div>
    </>
  );
}
