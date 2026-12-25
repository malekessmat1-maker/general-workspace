import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminEpochUser } from "@/components/account/AdminEpoch";
import { AdminEpochFeatures } from "@/components/account/AdminEpochFeatures";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getAccount } from "@/lib/account";
import { EPOCH_PRICES_CONFIRMED } from "@/lib/epoch/pricing";
import { epochAdminStatus, epochDefaultFeatures } from "@/lib/epoch/server";

export const metadata: Metadata = { title: "Admin · Epoch", robots: { index: false } };
export const dynamic = "force-dynamic";

type Summary = { runs?: number; ok?: number; used?: number; shadow?: number; review_pairs?: number; mean_score?: number | null;
  p50_latency_ms?: number | null; users_on?: number; users_shadow?: number; recent_errors?: string[] }; // prettier-ignore

export default async function AdminEpochPage() {
  const account = await getAccount();
  if (!account?.isAdmin) notFound();
  const status = await epochAdminStatus();
  const s = (status.configured ? status.summary : null) as Summary | null;
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Eyebrow>Admin</Eyebrow>
      <h1 className="t-h1 mt-5">Epoch</h1>
      <p className="t-lead mt-4">
        {status.configured
          ? <>Default mode <strong>{status.mode}</strong> · {status.healthy ? "reachable" : "not reachable"} at {status.url}{status.healthy && !status.authVerified ? " (auth unverified: this Epoch has no /v1/health/deep)" : ""}.</>
          : <>Not connected. Set EPOCH_API_URL and EPOCH_SERVICE_TOKEN (and EPOCH_MODE) once Epoch is deployed; until then every edit is planned by Claude.</>}{" "}
        <Link href="/admin/claude" className="underline">Claude</Link>
      </p>
      {status.configured && (
        <>
          <dl className="frame mt-8 grid grid-cols-2 gap-4 bg-surface p-5 text-sm sm:grid-cols-4">
            {[
              ["Runs (30 days)", s?.runs ?? 0],
              ["Planned by Epoch", s?.used ?? 0],
              ["Shadow runs", s?.shadow ?? 0],
              ["Blind-review pairs", s?.review_pairs ?? 0],
              ["Succeeded", s?.ok ?? 0],
              ["Mean critique score", s?.mean_score ?? "—"],
              ["Median time", s?.p50_latency_ms ? `${Math.round(s.p50_latency_ms / 1000)} s` : "—"],
              ["Users on / shadow", `${s?.users_on ?? 0} / ${s?.users_shadow ?? 0}`],
            ].map(([k, v]) => (
              <div key={String(k)}>
                <dt className="text-muted">{k}</dt>
                <dd className="mt-1 font-display text-xl font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          {s?.recent_errors?.length ? (
            <ul className="mt-4 list-disc pl-5 text-sm text-muted">{s.recent_errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
          ) : null}
          <AdminEpochUser />
          <AdminEpochFeatures defaults={epochDefaultFeatures()} />
          {!EPOCH_PRICES_CONFIRMED && (
            <p className="mt-4 text-sm text-muted">
              Voice, dub and lip sync prices aren’t confirmed yet (src/lib/epoch/pricing.ts), so those features work for admins only.
            </p>
          )}
          <p className="mt-6 text-sm text-muted">Blind-review results (Epoch vs. Claude, brain vs. heuristic) are on Epoch: GET /v1/admin/review/stats.</p>
        </>
      )}
    </div>
  );
}
