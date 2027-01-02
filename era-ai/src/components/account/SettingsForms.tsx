"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Check, Copy, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { friendlyAuthError, useAuthClient } from "@/lib/auth/client";
import { includedWith } from "@/lib/plan-features";
import { forgetNotes } from "@/lib/chat-notes";

const inputCls = "w-full max-w-md rounded-[var(--radius-sm)] border border-line-strong bg-raised px-3.5 py-3 text-base sm:text-[0.9375rem] transition-colors duration-[var(--dur-fast)] hover:border-ink/40 focus:border-[var(--focus)] aria-[invalid=true]:border-danger";

function useAction() {
  const [state, setState] = useState<{ status: "idle" | "busy" | "ok" | "error"; message?: string }>({ status: "idle" });
  return { state, setState };
}

export function ProfileForm({ name, email }: { name: string | null; email: string }) {
  const router = useRouter();
  const { state, setState } = useAction();
  const auth = useAuthClient();
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState({ status: "busy" });
    const value = String(new FormData(e.currentTarget).get("name") ?? "");
    const error = await auth.updateProfile(value).then(() => null, (err: Error) => err);
    setState(error ? { status: "error", message: auth.backend === "convex" ? friendlyAuthError(error.message) : error.message } : { status: "ok", message: "Saved." });
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <div>
        <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium">Name</label>
        <input id="profile-name" name="name" defaultValue={name ?? ""} maxLength={120} autoComplete="name" className={inputCls} />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Email</p>
        <p className="text-ink-2">{email}</p>
      </div>
      <Status state={state} />
      <Button type="submit" variant="primary" disabled={state.status === "busy"} aria-busy={state.status === "busy" || undefined} className="w-fit">Save changes</Button>
    </form>
  );
}

export function PasswordForm() {
  const { state, setState } = useAction();
  const auth = useAuthClient();
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const password = String(new FormData(form).get("password") ?? "");
    if (password.length < 8) return setState({ status: "error", message: "Use at least 8 characters." });
    setState({ status: "busy" });
    const error = await auth.updatePassword(password).then(() => null, (err: Error) => err);
    if (!error) form.reset();
    setState(error ? { status: "error", message: auth.backend === "convex" ? friendlyAuthError(error.message) : error.message } : { status: "ok", message: "Password updated." });
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <div>
        <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium">New password</label>
        <input
          id="new-password"
          name="password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          aria-describedby="new-password-hint"
          aria-invalid={state.status === "error" || undefined}
          className={inputCls}
        />
        <p id="new-password-hint" className="field-hint">At least 8 characters.</p>
      </div>
      <Status state={state} />
      <Button type="submit" variant="primary" disabled={state.status === "busy"} aria-busy={state.status === "busy" || undefined} className="w-fit">Update password</Button>
    </form>
  );
}

export function SignOutEverywhere() {
  const router = useRouter();
  const { state, setState } = useAction();
  const auth = useAuthClient();
  return (
    <div>
      <Button
        variant="outline"
        disabled={state.status === "busy"}
        onClick={async () => {
          setState({ status: "busy" });
          forgetNotes(localStorage);
          await auth.signOutEverywhere();
          router.replace("/login");
          router.refresh();
        }}
      >
        Sign out of all devices
      </Button>
    </div>
  );
}

/**
 * Keys and connected apps. `canCreate` is false on Sequence: assistants that sign in (connected apps) work there, but
 * creating API keys for your own code comes with Feature (lib/plan-features.ts); existing keys can still be revoked.
 */
export function ApiKeys({ keys, canCreate = true }: { keys: { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null }[]; canCreate?: boolean }) {
  const router = useRouter();
  const { state, setState } = useAction();
  const auth = useAuthClient();
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ status: "busy" });
    const res = await fetch("/api/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: new FormData(form).get("name") }) });
    const data = (await res.json()) as { key?: string; error?: string };
    if (!res.ok || !data.key) return setState({ status: "error", message: data.error ?? "Couldn't create a key." });
    setCreated(data.key);
    form.reset();
    setState({ status: "idle" });
    router.refresh();
  }

  return (
    <div className="grid gap-8">
      {created && (
        <div role="status" className="frame bg-surface p-4">
          <p className="text-sm font-medium">Copy your key now — it won’t be shown again.</p>
          <div className="mt-3 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-raised px-3 py-2 font-mono text-xs">{created}</code>
            <Button variant="outline" onClick={() => { navigator.clipboard.writeText(created); setCopied(true); }} aria-label="Copy key">
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            </Button>
          </div>
        </div>
      )}
      {!canCreate && (
        <p className="text-sm text-ink-2">
          {includedWith("api")} Assistants that connect by signing in work on your plan now. <Link href="/pricing" className="font-medium underline underline-offset-4">See plans</Link>
        </p>
      )}
      {canCreate && <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="key-name" className="mb-1.5 block text-sm font-medium">Key name</label>
          <input id="key-name" name="name" required maxLength={60} placeholder="e.g. My AI assistant" className={inputCls} />
        </div>
        <Button type="submit" variant="ink" disabled={state.status === "busy"}>
          <KeyRound className="size-4" aria-hidden /> Create key
        </Button>
      </form>}
      <Status state={state} />
      {keys.length > 0 && (
        <ul className="border-t border-line">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-4 border-b border-line py-3">
              <div>
                <p className="text-sm font-medium">{k.name}</p>
                <p className="font-mono text-xs text-muted">{k.prefix}… · {k.last_used_at ? `last used ${new Date(k.last_used_at).toLocaleDateString()}` : "never used"}</p>
              </div>
              <Button
                variant="ghost"
                onClick={async () => {
                  await auth.revokeApiKey(k.id).catch(() => undefined);
                  router.refresh();
                }}
              >
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Status({ state }: { state: { status: string; message?: string } }) {
  return (
    <div aria-live="polite" className="min-h-5 text-sm">
      {state.status === "busy" && <Loader2 className="size-4 animate-spin text-muted" aria-label="Saving" />}
      {state.status === "ok" && <p className="text-success">{state.message}</p>}
      {state.status === "error" && <p role="alert" className="text-danger">{state.message}</p>}
    </div>
  );
}
