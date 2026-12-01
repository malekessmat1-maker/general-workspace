"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { ttTrack } from "@/lib/tiktok";

type Mode = "login" | "signup" | "code";

const GoogleG = () => (
  <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export function LoginForm({ next, google, initialMode = "login", initialError }: { next?: string; google?: boolean; initialMode?: Mode; initialError?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Mode>(initialMode);

  async function post(url: string, body: unknown, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.issues?.[0]?.message || data.error || fallback);
      if (url === "/api/auth/signup") ttTrack("CompleteRegistration", { content_name: "POWER account" });
      // Only the client-code login may continue to a portal page; accounts go where the server says (home page).
      router.replace(url === "/api/auth/code" && next && data.redirect !== "/admin" ? next : data.redirect);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
      setBusy(false);
    }
  }

  const switcher = (
    <div role="tablist" aria-label="Sign-in method" className="mt-7 grid grid-cols-3 rounded-full bg-paper p-1 hairline">
      {(
        [
          ["login", "Log in"],
          ["signup", "Sign up"],
          ["code", "Client code"],
        ] as const
      ).map(([m, label]) => (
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
          {label}
        </button>
      ))}
    </div>
  );

  const googleButton = google && mode !== "code" && (
    <>
      <a
        href={`/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`}
        className="mt-5 flex h-12 w-full items-center justify-center gap-3 rounded-full bg-white text-[14px] font-medium text-ink transition hairline hover:bg-paper"
      >
        <GoogleG /> Continue with Google
      </a>
      <div className="my-5 flex items-center gap-3 text-[11.5px] uppercase tracking-[0.14em] text-stone">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
    </>
  );

  const errorBox = error && (
    <p role="alert" className="rounded-xl bg-crimson/8 px-4 py-3 text-[13px] text-crimson">
      {error}
    </p>
  );

  const submit = (label: string) => (
    <button
      type="submit"
      disabled={busy}
      className="group flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-medium text-white transition hover:bg-char disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{label} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></>}
    </button>
  );

  if (mode === "code") {
    return (
      <>
        {switcher}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void post("/api/auth/code", { code: new FormData(e.currentTarget).get("code") }, "That code didn't work. Please try again.");
          }}
          className="mt-5 space-y-4"
          noValidate
        >
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-char">Your client code</span>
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
          {errorBox}
          {submit("Open my portal")}
          <p className="text-center text-[12px] text-stone">We emailed your code right after payment. Team members: enter the admin code.</p>
        </form>
      </>
    );
  }

  if (mode === "signup") {
    return (
      <>
        {switcher}
        {googleButton}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            void post("/api/auth/signup", { name: fd.get("name"), email: fd.get("email"), password: fd.get("password") }, "Sign up failed. Please try again.");
          }}
          className={`${google ? "" : "mt-5 "}space-y-4`}
          noValidate
        >
          <Field label="Full name" name="name" autoComplete="name" />
          <Field label="Email" name="email" type="email" autoComplete="email" />
          <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" />
          {errorBox}
          {submit("Create my account")}
          <p className="text-center text-[12px] leading-snug text-stone">
            By creating an account you agree to our{" "}
            <a href="/terms" target="_blank" className="underline underline-offset-2">
              Terms &amp; Conditions
            </a>{" "}
            and{" "}
            <a href="/privacy" target="_blank" className="underline underline-offset-2">
              Privacy Policy
            </a>
            .
          </p>
        </form>
      </>
    );
  }

  return (
    <>
      {switcher}
      {googleButton}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          void post("/api/auth/login", { email: fd.get("email"), password: fd.get("password") }, "Sign in failed. Please try again.");
        }}
        className={`${google ? "" : "mt-5 "}space-y-4`}
        noValidate
      >
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
        {errorBox}
        {submit("Log in")}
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
