"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Lock } from "lucide-react";

export function AdminLoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = new FormData(e.currentTarget).get("code");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "That admin code isn't right.");
      router.replace(data.redirect);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
      <label className="block">
        <span className="mb-1.5 block text-[12px] font-medium text-char">Admin login code</span>
        <input
          name="code"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Enter your admin login code"
          className="h-14 w-full rounded-2xl border border-line bg-paper px-4 text-center text-[16px] outline-none transition focus:border-ink focus:bg-white"
        />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-crimson/8 px-4 py-3 text-[13px] text-crimson">
          {error}
        </p>
      )}
      <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-medium text-white transition disabled:opacity-60">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Open the studio {!busy && <ArrowRight className="h-4 w-4" />}
      </button>
    </form>
  );
}
