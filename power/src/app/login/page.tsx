import type { Metadata } from "next";
import Link from "next/link";
import { getUser, isStaff } from "@/lib/server/auth";
import { DEMO_ACCOUNTS, demoSeedEnabled } from "@/lib/server/seed";
import { Logo } from "@/components/ui/Logo";
import { LoginForm } from "@/components/portal/LoginForm";
import { LogoutButton } from "@/components/portal/LogoutButton";
import { googleClient } from "@/lib/server/email";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; mode?: string; error?: string }> }) {
  const user = await getUser();
  // Never bounce visitors away: someone already signed in (e.g. the admin) still sees Log in / Sign up,
  // with a note saying who is signed in.
  const { next, mode, error } = await searchParams;
  const google = Boolean(await googleClient());
  const initialMode = mode === "signup" ? "signup" : mode === "code" ? "code" : "login";
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  const demo = demoSeedEnabled();

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-paper px-4 py-16">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-crimson/10 blur-[120px]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-52 -left-40 h-[480px] w-[480px] rounded-full bg-burgundy/10 blur-[120px]" />
      <div className="relative w-full max-w-[420px]">
        <Link href="/" className="mb-10 inline-flex" aria-label="POWER home">
          <Logo />
        </Link>
        {user && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-white px-5 py-4 text-[13px] hairline">
            <p className="text-stone">
              You&apos;re signed in as <span className="font-medium text-ink">{isStaff(user) ? "POWER admin" : user.name}</span>.{" "}
              <Link href={isStaff(user) ? "/admin" : "/"} className="font-medium text-ink underline decoration-crimson underline-offset-4">
                {isStaff(user) ? "Open admin" : "Back to POWER"}
              </Link>
            </p>
            <LogoutButton />
          </div>
        )}
        <div className="rounded-[28px] bg-white p-8 card-shadow hairline">
          <p className="eyebrow">Your POWER account</p>
          <h1 className="display mt-3 text-[40px]">{initialMode === "signup" ? "Join POWER." : "Welcome back."}</h1>
          <p className="mt-3 text-[14px] leading-relaxed text-stone">
            {initialMode === "code"
              ? "Your client portal (BOOSTER) opens with the client code we emailed you after payment."
              : "Create your POWER account or log in. Already a client? Open your portal with the client code we emailed you after payment."}
          </p>
          <LoginForm next={safeNext} google={google} initialMode={initialMode} initialError={error?.slice(0, 200)} />
        </div>
        {demo && (
          <div className="mt-5 rounded-[20px] border border-dashed border-crimson/40 bg-white/70 p-5 text-[13px]">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-crimson">Local demo accounts — development only</p>
            <p className="mt-2 text-stone">Seeded sample data. Disabled in production unless POWER_SEED_DEMO=true.</p>
            <ul className="mt-3 space-y-1.5 font-mono text-[12px]">
              {DEMO_ACCOUNTS.map((a) => (
                <li key={a.email} className="flex flex-wrap justify-between gap-x-3">
                  <span className="text-ink">{a.email}</span>
                  <span className="text-stone">{a.password}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-6 text-center text-[13px] text-stone">
          New to POWER?{" "}
          <Link href="/#pricing" className="font-medium text-ink underline decoration-crimson underline-offset-4">
            Find your plan
          </Link>
        </p>
      </div>
    </main>
  );
}
