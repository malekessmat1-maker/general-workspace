import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, isStaff } from "@/lib/server/auth";
import { LogoMark } from "@/components/ui/Logo";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const user = await getUser();
  if (user && isStaff(user)) redirect("/admin");
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-[15px] font-semibold" aria-label="Back to POWER home">
          <LogoMark className="h-8 w-8" /> POWER
        </Link>
        <div className="rounded-[28px] bg-white p-7 hairline sm:p-9">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone">POWER Studio · Admin</p>
          <h1 className="mt-3 text-[2.2rem] font-medium leading-[1.05] tracking-[-0.04em]">Admin login</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-stone">Enter your admin login code to open the studio: orders, revenue, clients, projects and analytics.</p>
          <AdminLoginForm />
        </div>
        <p className="mt-6 text-center text-[13px] text-stone">
          Team member with an email account? <Link href="/login?next=/admin" className="font-medium text-ink underline underline-offset-2">Sign in with email</Link>
          <br />
          Client? <Link href="/login" className="font-medium text-ink underline underline-offset-2">Open your client portal</Link>
        </p>
      </div>
    </main>
  );
}
