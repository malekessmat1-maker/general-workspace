"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FREE_SIGNUP_CREDITS } from "@/lib/credits";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/cn";

type Mode = "login" | "signup" | "forgot" | "reset";

const copy: Record<Mode, { title: string; lead: string; cta: string }> = {
  login: { title: "Welcome back.", lead: "Log in to create, upload and track your projects.", cta: "Log in" },
  signup: { title: "Make your first video.", lead: `Create a free account — ${FREE_SIGNUP_CREDITS} credits are on us. No card needed.`, cta: "Create account" },
  forgot: { title: "Reset your password.", lead: "We’ll email you a link to choose a new one.", cta: "Send reset link" },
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
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else setSentTo(email);
        return;
      }
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password") });
        if (error) throw error;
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
      <div role="status">
        <MailCheck className="size-9 text-accent-ink" aria-hidden />
        <h1 className="t-h2 mt-6">Check your inbox.</h1>
        <p className="t-lead mt-4">
          We sent a link to <strong className="text-ink">{sentTo}</strong>.{" "}
          {mode === "signup" ? "Confirm your email to activate your account and free credits." : "Open it to choose a new password."}
        </p>
        <p className="mt-6 text-sm text-muted">Nothing after a few minutes? Check spam, or try again.</p>
      </div>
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
      <p className="mt-8 text-sm text-muted">
        {mode === "login" && (
          <>New to Era? <Link className="font-medium text-ink underline underline-offset-4" href={`/signup?next=${encodeURIComponent(next)}`}>Create a free account</Link></>
        )}
        {mode === "signup" && (
          <>
            Already have an account? <Link className="font-medium text-ink underline underline-offset-4" href={`/login?next=${encodeURIComponent(next)}`}>Log in</Link>
            <span className="mt-3 block text-xs">By creating an account you agree to the <Link className="underline" href="/legal/terms">Terms</Link> and <Link className="underline" href="/legal/privacy">Privacy policy</Link>.</span>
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
  if (/invalid login credentials/i.test(message)) return "That email and password don’t match. Try again or reset your password.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first — check your inbox for the link.";
  if (/already registered/i.test(message)) return "That email already has an account. Log in instead.";
  if (/rate limit/i.test(message)) return "Too many attempts. Please wait a minute and try again.";
  return message;
}
