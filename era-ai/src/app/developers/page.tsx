import type { Metadata } from "next";
import Link from "next/link";
import { ApiUnlock } from "@/components/account/ApiUnlock";
import { ApiKeys } from "@/components/account/SettingsForms";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { CopyField } from "@/components/ui/CopyField";
import { site } from "@/content/site";
import { getAccount } from "@/lib/account";
import { apiFeatureAllowed } from "@/lib/plan-access";
import { CREDIT_TENTHS, DISPLAY_CREDITS_PER_CREDIT, displayCredits } from "@/lib/claude/credits";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "API & MCP — connect Era AI anywhere",
  description: "Use Era AI from your AI assistant (such as ChatGPT or Cursor), VS Code and your own code: an MCP server with one-click sign-in, API keys and a REST API.",
  alternates: { canonical: "/developers" },
};

export default async function DevelopersPage() {
  const account = await getAccount();
  const mcp = `${site.url}/api/mcp`;
  let keys: { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null }[] = [];
  const [entitled, canCreateKeys] = account ? await Promise.all([apiFeatureAllowed(account.id, "assistant"), apiFeatureAllowed(account.id, "api")]) : [false, false];
  if (account) {
    const supabase = await supabaseServer();
    const { data } = await supabase.from("api_keys").select("id, name, prefix, created_at, last_used_at").eq("user_id", account.id).is("revoked_at", null).order("created_at", { ascending: false });
    keys = (data ?? []) as typeof keys;
  }
  const json = (o: unknown) => JSON.stringify(o, null, 2);

  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Eyebrow>Developers</Eyebrow>
      <h1 className="t-h1 mt-5 max-w-3xl">Make Era videos from any AI app — or your own code.</h1>
      <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2">
        {[["#mcp-url", "MCP server"], ["#keys", "API keys"], ["#connect", "Connect your AI assistant"], ["#rest", "REST API"]].map(([href, label]) => (
          <a key={href} href={href} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm text-ink-2 transition-colors duration-[var(--dur-fast)] hover:border-ink hover:text-ink">
            {label}
          </a>
        ))}
      </nav>
      <p className="t-lead mt-6 max-w-2xl">
        Connect Era to your AI assistant — such as ChatGPT or Cursor — through our MCP server, or call the REST API with a key. Videos use the credits on your account
        and appear in your <Link href="/projects" className="underline underline-offset-4">projects</Link> and <Link href="/chat" className="underline underline-offset-4">chat</Link> too.
      </p>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        Making videos from your AI assistant (the MCP server, with assistants that connect by signing in) is included with Sequence and above. API keys and
        the REST API for your own code are included with Feature and above. Accounts that already unlocked API access keep it.
      </p>

      <section aria-labelledby="mcp-url" className="mt-12 grid scroll-mt-24 gap-4 rounded-[var(--radius-lg)] border border-line bg-surface p-5 sm:p-6 md:max-w-2xl">
        <h2 id="mcp-url" className="t-label text-muted">MCP server URL</h2>
        <CopyField value={mcp} />
        <p className="text-sm text-muted">Assistants that support sign-in (custom connectors) only need this URL — you’ll be asked to log in to Era and click Allow. Others use an API key.</p>
      </section>

      <section aria-labelledby="keys" className="mt-16 scroll-mt-24 border-t border-line-strong pt-10">
        <h2 id="keys" className="t-h3">Your API keys</h2>
        <p className="mt-2 max-w-xl text-ink-2">A key acts as your account and spends your credits — keep it secret. Apps you connect with sign-in also appear here, and you can disconnect them any time.</p>
        <div className="mt-6 max-w-2xl">
          {account && entitled ? (
            <ApiKeys keys={keys} canCreate={canCreateKeys} />
          ) : account ? (
            <ApiUnlock />
          ) : (
            <p className="text-ink-2">
              <Link href="/login?next=/developers" className="font-medium underline underline-offset-4">Log in</Link> or{" "}
              <Link href="/signup?next=/developers" className="font-medium underline underline-offset-4">create an account</Link> to create a key.
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="connect" className="mt-16 scroll-mt-24 border-t border-line-strong pt-10">
        <h2 id="connect" className="t-h3">Connect your AI assistant</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">Menu names change from time to time in these apps; if a step looks different, look for “connectors”, “MCP” or “integrations”.</p>
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          <Guide title="Assistants with custom connectors (web and desktop)">
            <ol className="list-decimal space-y-1.5 ps-5">
              <li>Open <b>Settings → Connectors</b> and choose <b>Add custom connector</b>.</li>
              <li>Name it “Era AI” and paste the MCP server URL above.</li>
              <li>Click <b>Connect</b>, log in to Era and click <b>Allow</b>.</li>
            </ol>
            <p className="mt-2 text-xs text-muted">Custom connectors are usually on paid plans of your assistant.</p>
          </Guide>
          <Guide title="ChatGPT">
            <ol className="list-decimal space-y-1.5 ps-5">
              <li>Open <b>Settings → Apps &amp; Connectors → Advanced settings</b> and turn on <b>Developer mode</b>.</li>
              <li>Create a connector, paste the MCP server URL and choose <b>OAuth</b>.</li>
              <li>Log in to Era and click <b>Allow</b>, then enable it in a chat.</li>
            </ol>
            <p className="mt-2 text-xs text-muted">Availability depends on your ChatGPT plan.</p>
          </Guide>
          <Guide title="Cursor">
            <p>Add to <code className="font-mono">~/.cursor/mcp.json</code> (or <code className="font-mono">.cursor/mcp.json</code> in a project):</p>
            <CopyField block className="mt-3" value={json({ mcpServers: { "era-ai": { url: mcp, headers: { Authorization: "Bearer era_sk_YOUR_KEY" } } } })} />
          </Guide>
          <Guide title="Command-line coding assistants">
            <p>Add a remote MCP server named <code className="font-mono">era-ai</code> using HTTP transport, with this URL and header:</p>
            <CopyField block className="mt-3" value={`${mcp}\nAuthorization: Bearer era_sk_YOUR_KEY`} />
          </Guide>
          <Guide title="VS Code (GitHub Copilot agent mode)">
            <p>Add to <code className="font-mono">.vscode/mcp.json</code>:</p>
            <CopyField block className="mt-3" value={json({ servers: { "era-ai": { type: "http", url: mcp, headers: { Authorization: "Bearer era_sk_YOUR_KEY" } } } })} />
          </Guide>
          <Guide title="Windsurf">
            <p>Add to <code className="font-mono">mcp_config.json</code>:</p>
            <CopyField block className="mt-3" value={json({ mcpServers: { "era-ai": { serverUrl: mcp, headers: { Authorization: "Bearer era_sk_YOUR_KEY" } } } })} />
          </Guide>
        </div>
        <p className="mt-8 max-w-2xl text-sm text-ink-2">
          Any other MCP client: use Streamable HTTP at the URL above with <code className="font-mono">Authorization: Bearer era_sk_…</code>, or OAuth 2.1 sign-in (discovered automatically).
          Tools: <code className="font-mono">create_video</code>, <code className="font-mono">get_video</code>, <code className="font-mono">request_changes</code>, <code className="font-mono">list_projects</code>,{" "}
          <code className="font-mono">list_looks</code>, <code className="font-mono">list_motion_styles</code>, <code className="font-mono">estimate_credits</code>, <code className="font-mono">get_account</code>.
        </p>
      </section>

      <section aria-labelledby="rest" className="mt-16 scroll-mt-24 border-t border-line-strong pt-10">
        <h2 id="rest" className="t-h3">REST API</h2>
        <p className="mt-2 max-w-2xl text-ink-2">Base URL <code className="font-mono">{site.url}/api/v1</code>. Send your key as <code className="font-mono">Authorization: Bearer era_sk_…</code>. Errors look like <code className="font-mono">{`{"error":{"code","message"}}`}</code>.</p>
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <Guide title="Plan an edit">
            <CopyField
              block
              value={`curl -X POST ${site.url}/api/v1/videos \\\n  -H "Authorization: Bearer era_sk_YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -H "Idempotency-Key: my-unique-id-123" \\\n  -d '${JSON.stringify({ prompt: "A 30-second explainer on compound interest", style: "full_motion", aspect_ratio: "9:16", colors: { primary: "#FF5A1F" } })}'`}
            />
            <p className="mt-3 text-sm text-muted">
              <code className="font-mono">style</code> is caption_only, hybrid, full_motion or other ({displayCredits(CREDIT_TENTHS.export)} credits; {displayCredits(CREDIT_TENTHS.opusExport)} for hybrid and full_motion longer than 30 seconds — pass duration_seconds). Optional: <code className="font-mono">transcript</code>, <code className="font-mono">look_id</code>,{" "}
              <code className="font-mono">motion_style_id</code>, <code className="font-mono">colors</code> {"{primary, secondary, accent}"}. Returns the job with its <code className="font-mono">id</code>.
            </p>
          </Guide>
          <Guide title="Check status">
            <CopyField block value={`curl ${site.url}/api/v1/videos/VIDEO_ID \\\n  -H "Authorization: Bearer era_sk_YOUR_KEY"`} />
            <p className="mt-3 text-sm text-muted">
              <code className="font-mono">status</code> is queued, running, succeeded, failed or cancelled. Once it has succeeded, the edit plan is in <code className="font-mono">plan</code>. Rendering plans into video files is coming soon (<code className="font-mono">rendering: &quot;coming_soon&quot;</code>).
            </p>
            <p className="mt-2 text-sm text-muted">
              <code className="font-mono">display_credits</code> is what the job cost in the credits your Era account shows. <code className="font-mono">credits</code> is kept in the
              older unit for existing integrations: 1 old credit = {DISPLAY_CREDITS_PER_CREDIT} credits today.
            </p>
          </Guide>
          <Guide title="Request changes">
            <CopyField block value={`curl -X POST ${site.url}/api/v1/videos/VIDEO_ID/revisions \\\n  -H "Authorization: Bearer era_sk_YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"prompt":"Make the palette warmer"}'`} />
          </Guide>
          <Guide title="List edits">
            <CopyField block value={`curl "${site.url}/api/v1/videos?limit=20" \\\n  -H "Authorization: Bearer era_sk_YOUR_KEY"`} />
          </Guide>
        </div>
        <p className="mt-8 max-w-2xl text-sm text-muted">
          Limits: 10 new videos a minute and 3 in production at once per account. Videos are AI-generated — label them as such where platforms or laws require. Use is subject to our{" "}
          <Link href="/terms" className="underline underline-offset-4">terms</Link>.
        </p>
      </section>
    </div>
  );
}

function Guide({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-[var(--radius-lg)] border border-line bg-surface p-5">
      <h3 className="font-display text-lg font-semibold tracking-[-0.01em]">{title}</h3>
      <div className="mt-3 text-[0.9375rem] leading-relaxed text-ink-2">{children}</div>
    </div>
  );
}
