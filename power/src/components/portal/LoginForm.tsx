"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"code" | "email">("code");

  async function onCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: fd.get("code") }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "That code didn't work. Please try again.");
      router.replace(next && data.redirect !== "/admin" ? next : data.redirect);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
      setBusy(false);
    }
  }

  const switcher = (
    <div role="tablist" aria-label="Sign-in method" className="mt-7 grid grid-cols-2 rounded-full bg-paper p-1 hairline">
      {(["code", "email"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          onClick={() => {
            setMode(m);
            setError(null);
          }}
          className={`h-9 rounded-full text-[13px] font-medium transition ${mode === m ? "bg-ink text-white" : "text-ink/60 hover:text-ink"}`}
        >
          {m === "code" ? "Portal code" : "Email"}
        </button>
      ))}
    </div>
  );

  if (mode === "code") {
    return (
      <>
        {switcher}
        <form onSubmit={onCode} className="mt-5 space-y-4" noValidate>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-char">Your code</span>
            <input
              name="code"
              required
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="PWR-XXXX-XXXX"
              className="h-14 w-full rounded-2xl border border-line bg-paper px-4 text-center font-mono text-[18px] tracking-[0.12em] outline-none transition focus:border-ink focus:bg-white"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-xl bg-crimson/8 px-4 py-3 text-[13px] text-crimson">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="group flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-medium text-white transition hover:bg-char disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Open my portal <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></>}
          </button>
          <p className="text-center text-[12px] text-stone">You got your code right after payment. Team members: enter the admin code.</p>
        </form>
      </>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Sign in failed. Please try again.");
      router.replace(next || data.redirect);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
      setBusy(false);
    }
  }

  return (
    <>
    {switcher}
    <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      {error && (
        <p role="alert" className="rounded-xl bg-crimson/8 px-4 py-3 text-[13px] text-crimson">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="group flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-medium text-white transition hover:bg-char disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign in <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></>}
      </button>
    </form>
    </>
  );
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-char">{label}</span>
      <input
        {...props}
        required
        className="h-12 w-full rounded-2xl border border-line bg-paper px-4 text-[14px] outline-none transition focus:border-ink focus:bg-white"
      />
    </label>
  );
}
