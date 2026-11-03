import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Check, KeyRound } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { getAccount } from "@/lib/account";
import { ApiUnlock } from "@/components/account/ApiUnlock";
import { oauthSecret } from "@/lib/api-auth";
import { apiFeatureAllowed } from "@/lib/plan-access";
import { readClient, validChallenge } from "@/lib/oauth";

export const metadata: Metadata = { title: "Connect an app", robots: { index: false } };

/** "Sign in with Era" consent screen for apps connecting to the MCP server. */
export default async function AuthorizePage({ searchParams }: PageProps<"/oauth/authorize">) {
  const sp = await searchParams;
  const q = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const client = readClient(oauthSecret(), q("client_id"));
  const redirectUri = q("redirect_uri");

  // Never redirect to an unregistered address: show the problem here instead.
  if (!client || !client.r.includes(redirectUri)) {
    return <Shell><h1 className="t-h3">This connection link isn’t valid</h1><p className="mt-3 text-muted">Start the connection again from the app you’re connecting.</p></Shell>;
  }
  const back = (error: string) => {
    const u = new URL(redirectUri);
    u.searchParams.set("error", error);
    if (q("state")) u.searchParams.set("state", q("state"));
    return u.toString();
  };
  if (q("response_type") !== "code") redirect(back("unsupported_response_type"));
  if (q("code_challenge_method") !== "S256" || !validChallenge(q("code_challenge"))) redirect(back("invalid_request"));

  const account = await getAccount();
  if (!account) {
    const here = `/oauth/authorize?${new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))).toString()}`;
    redirect(`/login?next=${encodeURIComponent(here)}`);
  }

  if (!(await apiFeatureAllowed(account.id, "assistant"))) {
    return (
      <Shell>
        <h1 className="t-h3">Connect {client.n} to Era AI</h1>
        <p className="mt-2 text-sm text-muted">Signed in as {account.email}.</p>
        <div className="mt-6"><ApiUnlock compact /></div>
        <p className="mt-5 text-sm text-muted">After upgrading, start the connection again from {client.n}.</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <span className="flex size-11 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink"><KeyRound className="size-5" aria-hidden /></span>
      <h1 className="t-h3 mt-5">Connect {client.n} to Era AI?</h1>
      <p className="mt-2 text-sm text-muted">Signed in as {account.email}. It will return to <span className="font-mono">{new URL(redirectUri).host}</span>.</p>
      <ul className="mt-6 space-y-2.5 text-[0.9375rem]">
        {["Create videos for you — this spends credits from your account", "See your projects and their status", "Download your finished videos"].map((t) => (
          <li key={t} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> {t}</li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-muted">You can disconnect it any time in Settings → API & integrations.</p>
      <form method="post" action="/api/oauth/authorize" className="mt-8 flex flex-wrap gap-3">
        {["client_id", "redirect_uri", "state", "code_challenge"].map((k) => <input key={k} type="hidden" name={k} value={q(k)} />)}
        <button name="decision" value="allow" className="inline-flex h-11 items-center rounded-full bg-accent px-6 font-medium text-on-accent">Allow</button>
        <button name="decision" value="deny" className="inline-flex h-11 items-center rounded-full border border-line-strong px-6">Cancel</button>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-era flex justify-center py-16">
      <div className="frame w-full max-w-md bg-raised p-8">
        <Logo />
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
