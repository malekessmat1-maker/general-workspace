"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { EmailUpdates } from "@/components/forms/EmailUpdates";
import { Button } from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/cn";

type Mode = "login" | "signup" | "forgot" | "reset";

const copy: Record<Mode, { title: string; lead: string; cta: string }> = {
  login: { title: "Welcome back.", lead: "Log in to create, upload and track your projects.", cta: "Log in" },
  signup: { title: "Make your first video.", lead: "Create your account, then choose a plan to start making videos.", cta: "Create account" },
  forgot: { title: "Reset your password.", lead: "We’ll email you a code to choose a new one.", cta: "Send code" },
  reset: { title: "Choose a new password.", lead: "Use at least 8 characters.", cta: "Save password" },
};

function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/create";
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const ids = { name: useId(), email: useId(), password: useId() };
  const [error, setError] = useState<string | null>(params.get("error"));
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  /** Which code we're waiting for: account confirmation, or a password reset. */
  const [codeFor, setCodeFor] = useState<"signup" | "recovery">(mode === "forgot" ? "recovery" : "signup");
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();

    if (mode !== "reset" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    if ((mode === "signup" || mode === "reset") && password.length < 8) return setError("Use at least 8 characters for your password.");

    setLoading(true);
    const supabase = supabaseBrowser();
    const callback = (to: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error && /email not confirmed/i.test(error.message)) {
          // Unconfirmed account: send a fresh code and ask for it here.
          await supabase.auth.resend({ type: "signup", email }).catch(() => undefined);
          setCodeFor("signup");
          setSentTo(email);
          return;
        }
        if (error) throw error;
        router.replace(next);
        router.refresh();
        return;
      }
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name || undefined }, emailRedirectTo: callback(next) },
        });
        if (error) throw error;
        // Supabase answers a sign-up for an existing account with a user that has no identities, and sends nothing.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setError("That email already has an account. Log in instead — or reset your password if you’ve forgotten it.");
          return;
        }
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else setSentTo(email);
        return;
      }
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password") });
        if (error) throw error;
        setCodeFor("recovery");
        setSentTo(email);
        return;
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      router.replace("/settings?tab=security&updated=1");
    } catch (err) {
      setError(friendly((err as Error).message));
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <VerifyCode
        email={sentTo}
        kind={codeFor}
        onVerified={() => {
          router.replace(codeFor === "recovery" ? "/reset-password" : next);
          router.refresh();
        }}
        onBack={() => setSentTo(null)}
      />
    );
  }

  const c = copy[mode];
  return (
    <>
      <h1 className="t-h2">{c.title}</h1>
      <p className="t-lead mt-4">{c.lead}</p>
      <form onSubmit={onSubmit} noValidate className="mt-10 grid gap-5">
        {mode === "signup" && (
          <Field id={ids.name} label="Name" optional>
            <input id={ids.name} name="name" autoComplete="name" maxLength={120} className={inputCls} />
          </Field>
        )}
        {mode !== "reset" && (
          <Field id={ids.email} label="Email">
            <input id={ids.email} name="email" type="email" autoComplete="email" required className={inputCls} />
          </Field>
        )}
        {mode !== "forgot" && (
          <Field
            id={ids.password}
            label={mode === "reset" ? "New password" : "Password"}
            aside={
              mode === "login" ? (
                <Link href="/forgot-password" className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
                  Forgot password?
                </Link>
              ) : null
            }
          >
            <div className="relative">
              <input
                id={ids.password}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={mode === "login" ? undefined : 8}
                className={cn(inputCls, "pr-12")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted hover:text-ink"
              >
                {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            </div>
          </Field>
        )}
        <div aria-live="polite">{error && <p role="alert" className="text-sm text-danger">{error}</p>}</div>
        <Button type="submit" size="lg" disabled={loading} arrow={!loading} className="w-full">
          {loading ? <><Loader2 className="size-4 animate-spin" aria-hidden /> Please wait…</> : c.cta}
        </Button>
      </form>
      {(mode === "login" || mode === "signup") && <EmailUpdates source={mode === "login" ? "Log in page" : "Sign up page"} className="mt-3" />}
      <p className="mt-8 text-sm text-muted">
        {mode === "login" && (
          <>New to Era? <Link className="font-medium text-ink underline underline-offset-4" href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link></>
        )}
        {mode === "signup" && (
          <>
            Already have an account? <Link className="font-medium text-ink underline underline-offset-4" href={`/login?next=${encodeURIComponent(next)}`}>Log in</Link>
            <span className="mt-3 block text-xs">By creating an account you agree to the <Link className="underline" href="/terms">Terms</Link> and <Link className="underline" href="/privacy">Privacy policy</Link>.</span>
          </>
        )}
        {(mode === "forgot" || mode === "reset") && <Link className="font-medium text-ink underline underline-offset-4" href="/login">Back to log in</Link>}
      </p>
    </>
  );
}

const inputCls = "w-full rounded-[var(--radius-sm)] border border-line-strong bg-raised px-3.5 py-3 text-[0.9375rem] placeholder:text-muted";

function Field({ id, label, optional, aside, children }: { id: string; label: string; optional?: boolean; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium">
          {label} {optional && <span className="font-normal text-muted">(optional)</span>}
        </label>
        {aside}
      </div>
      {children}
    </div>
  );
}

function friendly(message: string): string {
  // The backend reports hosting limits in raw terms; visitors only need to know it is temporary.
  if (/exceed_|restricted|spend cap/i.test(message)) return "Accounts are temporarily unavailable. Please try again soon.";
  if (/invalid login credentials/i.test(message)) return "That email and password don’t match. Try again or reset your password.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first — enter the code we emailed you.";
  if (/already registered/i.test(message)) return "That email already has an account. Log in instead.";
  if (/rate limit/i.test(message)) return "Too many attempts. Please wait a minute and try again.";
  return message;
}

/**
 * Enter the code from the email (sign-up confirmation or password reset).
 * The email link still works too, but codes can't be "used up" by email
 * scanners opening links first.
 */
function VerifyCode({ email, kind, onVerified, onBack }: { email: string; kind: "signup" | "recovery"; onVerified: () => void; onBack: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState<number | null>(null);
  const id = useId();

  async function verify(e: FormEvent) {
    e.preventDefault();
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return setError("Enter the code from the email.");
    setBusy(true);
    setError(null);
    const { error } = await supabaseBrowser().auth.verifyOtp({ email, token, type: kind });
    setBusy(false);
    if (error) return setError(/expired|invalid/i.test(error.message) ? "That code is wrong or has expired. Check the latest email, or send a new code." : friendly(error.message));
    onVerified();
  }

  async function resend() {
    setError(null);
    const supabase = supabaseBrowser();
    const { error } =
      kind === "signup"
        ? await supabase.auth.resend({ type: "signup", email })
        : await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}` });
    if (error) return setError(friendly(error.message));
    setResent(Date.now());
    setCode("");
  }

  return (
    <div>
      <MailCheck className="size-9 text-accent-ink" aria-hidden />
      <h1 className="t-h2 mt-6">Check your inbox.</h1>
      <p className="t-lead mt-4">
        We sent a code to <strong className="text-ink">{email}</strong>. {kind === "signup" ? "Enter it to activate your account." : "Enter it to choose a new password."}
      </p>
      <form onSubmit={verify} noValidate className="mt-8 grid gap-5">
        <div>
          <label htmlFor={id} className="mb-1.5 block text-sm font-medium">Code</label>
          <input
            id={id}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 8))}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            placeholder="123456"
            className={cn(inputCls, "text-center font-mono text-2xl tracking-[0.4em]")}
          />
        </div>
        <div aria-live="polite">
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          {!error && resent && <p className="text-sm text-success">A new code is on its way.</p>}
        </div>
        <Button type="submit" size="lg" disabled={busy} arrow={!busy} className="w-full">
          {busy ? <><Loader2 className="size-4 animate-spin" aria-hidden /> Checking…</> : kind === "signup" ? "Confirm my account" : "Continue"}
        </Button>
      </form>
      <p className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
        <button type="button" onClick={() => void resend()} className="underline underline-offset-4 hover:text-ink">Send a new code</button>
        <button type="button" onClick={onBack} className="underline underline-offset-4 hover:text-ink">Use a different email</button>
      </p>
      <p className="mt-4 text-xs text-muted">Nothing after a few minutes? Check spam. The code expires after an hour.</p>
    </div>
  );
}
