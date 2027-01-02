import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/server/staff";
import { pipelineConnected } from "@/lib/server/boost";
import { storageMode } from "@/lib/server/storage";
import { databaseAvailable } from "@/lib/server/db";
import { Logo } from "@/components/ui/Logo";
import { AdminNav } from "@/components/admin/AdminNav";
import { LogoutButton } from "@/components/portal/LogoutButton";

export const metadata: Metadata = { title: { default: "Studio", template: "%s · POWER Studio" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaffPage();
  const storage = storageMode();
  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 z-30 bg-ink p-3 text-white lg:h-dvh lg:p-4">
        <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-stretch">
          <Link href="/admin" className="flex items-center gap-2 px-2 py-1.5" aria-label="Studio home">
            <Logo dark />
            <span className="rounded-full bg-crimson px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em]">Studio</span>
          </Link>
          <div className="lg:hidden">
            <LogoutButton dark />
          </div>
        </div>
        <div className="mt-3 lg:mt-8">
          <AdminNav role={user.role} />
        </div>
        <div className="mt-8 hidden space-y-2 px-2 text-[11px] text-white/50 lg:block">
          <p className="font-mono uppercase tracking-[0.16em] text-white/30">Integrations</p>
          <p>
            <span className={`mr-2 inline-block h-1.5 w-1.5 rounded-full ${pipelineConnected() ? "bg-emerald-400" : "bg-amber-400"}`} />
            BOOST pipeline: {pipelineConnected() ? "connected" : "not connected (manual)"}
          </p>
          <p>
            <span className={`mr-2 inline-block h-1.5 w-1.5 rounded-full ${storage === "s3" || storage === "r2" ? "bg-emerald-400" : "bg-amber-400"}`} />
            Storage: {storage === "r2" ? "Cloudflare R2 (connected)" : storage === "s3" ? "S3/R2" : storage === "local" ? "local disk (dev)" : "not configured"}
          </p>
        </div>
        <div className="absolute bottom-4 left-4 right-4 hidden lg:block">
          <div className="mb-3 rounded-xl bg-white/5 p-3">
            <p className="truncate text-[13px] font-medium">{user.name}</p>
            <p className="truncate text-[11px] text-white/50">
              {user.email.endsWith(".invalid") ? "Signed in with admin code" : user.email} · <span className="uppercase">{user.role}</span>
            </p>
          </div>
          <LogoutButton dark />
        </div>
      </aside>
      <main className="min-w-0 px-4 pb-24 pt-8 sm:px-8">
        {databaseAvailable() ? (
          children
        ) : (
          <div className="max-w-2xl">
            <p className="eyebrow mb-2">Studio · admin</p>
            <h1 className="text-[2rem] font-semibold tracking-[-0.04em]">You&apos;re signed in.</h1>
            <div className="mt-6 rounded-[24px] bg-white p-6 hairline">
              <p className="text-[16px] font-semibold">The database isn&apos;t connected yet, so there&apos;s nothing to show here.</p>
              <p className="mt-2 text-[14px] leading-relaxed text-stone">
                Orders, revenue, clients, projects and analytics are all saved in the database. Until it&apos;s connected on the live site, checkout and client logins are paused too, and
                visits aren&apos;t recorded. As soon as a database (free Supabase or Neon) is added to the POWER project as <span className="font-mono text-ink">DATABASE_URL</span>, every page in
                this studio fills in automatically.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
