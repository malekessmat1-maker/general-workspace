import { CopyField } from "@/components/ui/CopyField";
import { site } from "@/content/site";

/**
 * Step-by-step setup for connecting Era AI to AI apps over MCP. Apps that support sign-in connect with just the URL
 * (they open Era's "Allow" screen); the rest take an API key as a Bearer header.
 */
export const MCP_URL = `${site.url}/api/mcp`;

const json = (o: unknown) => JSON.stringify(o, null, 2);

export const MCP_TOOL_NAMES = [
  "create_edit",
  "import_media_from_url",
  "create_upload",
  "get_edit",
  "request_changes",
  "render_video",
  "get_render",
  "list_styles",
  "get_brand_kit",
  "set_brand_kit",
  "list_projects",
  "search",
  "fetch",
  "create_video",
  "estimate_credits",
  "get_account",
] as const;

export function ConnectAiApps({ compact = false }: { compact?: boolean }) {
  const mcp = MCP_URL;
  return (
    <div>
      <div className="grid gap-3">
        <p className="t-label text-muted">MCP server URL</p>
        <CopyField value={mcp} />
        <p className="text-sm text-muted">
          Apps that support sign-in only need this URL: they open Era, you click{" "}
          <b>Allow</b>, and the app appears in your keys list (revoke it to
          disconnect). Others take an API key as{" "}
          <code className="font-mono [overflow-wrap:anywhere]">Authorization: Bearer era_sk_…</code>.
        </p>
      </div>

      <div
        className={
          compact ? "mt-6 grid gap-6" : "mt-8 grid gap-8 lg:grid-cols-2"
        }
      >
        <Guide title="Claude (web and desktop)">
          <ol className="list-decimal space-y-1.5 ps-5">
            <li>
              Open <b>Settings → Connectors</b> and choose{" "}
              <b>Add custom connector</b>.
            </li>
            <li>
              Name it <b>Era AI</b>, paste the URL above and click <b>Add</b>.
            </li>
            <li>
              Click <b>Connect</b>, log in to Era and click <b>Allow</b>. Then
              turn it on in a chat from the tools menu.
            </li>
          </ol>
        </Guide>
        <Guide title="Claude Code">
          <p>
            Run this, then type <code className="font-mono [overflow-wrap:anywhere]">/mcp</code> in
            Claude Code and choose <b>Authenticate</b>:
          </p>
          <CopyField
            block
            className="mt-3"
            value={`claude mcp add --transport http era ${mcp}`}
          />
          <p className="mt-2 text-sm text-muted">
            Or with a key:{" "}
            <code className="font-mono [overflow-wrap:anywhere]">
              claude mcp add --transport http era {mcp} --header
              &quot;Authorization: Bearer era_sk_YOUR_KEY&quot;
            </code>
          </p>
        </Guide>
        <Guide title="ChatGPT">
          <ol className="list-decimal space-y-1.5 ps-5">
            <li>
              Open <b>Settings → Apps &amp; Connectors → Advanced settings</b>{" "}
              and turn on <b>Developer mode</b>.
            </li>
            <li>
              Click <b>Create</b>, name it <b>Era AI</b>, paste the URL above
              and choose <b>OAuth</b>.
            </li>
            <li>
              Log in to Era and click <b>Allow</b>, then pick Era AI from the{" "}
              <b>+</b> menu in a chat.
            </li>
          </ol>
          <p className="mt-2 text-xs text-muted">
            Depends on your ChatGPT plan. Deep research can search and open your
            edits.
          </p>
        </Guide>
        <Guide title="Cursor">
          <p>
            Add to <code className="font-mono [overflow-wrap:anywhere]">~/.cursor/mcp.json</code>, then
            click <b>Connect</b> next to Era AI in <b>Settings → MCP</b>:
          </p>
          <CopyField
            block
            className="mt-3"
            value={json({ mcpServers: { "era-ai": { url: mcp } } })}
          />
          <p className="mt-2 text-sm text-muted">
            With a key instead, add{" "}
            <code className="font-mono [overflow-wrap:anywhere]">
              &quot;headers&quot;: {"{"} &quot;Authorization&quot;: &quot;Bearer
              era_sk_YOUR_KEY&quot; {"}"}
            </code>
            .
          </p>
        </Guide>
        <Guide title="VS Code (Copilot agent mode)">
          <p>
            Add to <code className="font-mono [overflow-wrap:anywhere]">.vscode/mcp.json</code> and click{" "}
            <b>Start</b> (it asks you to sign in):
          </p>
          <CopyField
            block
            className="mt-3"
            value={json({ servers: { "era-ai": { type: "http", url: mcp } } })}
          />
        </Guide>
        <Guide title="Windsurf">
          <p>
            Add to{" "}
            <code className="font-mono [overflow-wrap:anywhere]">
              ~/.codeium/windsurf/mcp_config.json
            </code>
            :
          </p>
          <CopyField
            block
            className="mt-3"
            value={json({
              mcpServers: {
                "era-ai": {
                  serverUrl: mcp,
                  headers: { Authorization: "Bearer era_sk_YOUR_KEY" },
                },
              },
            })}
          />
        </Guide>
        {!compact && (
          <Guide title="n8n, Make and other tools">
            <p>
              Use an <b>MCP Client</b> node with transport{" "}
              <b>HTTP Streamable</b>, the URL above and a header{" "}
              <code className="font-mono [overflow-wrap:anywhere]">
                Authorization: Bearer era_sk_YOUR_KEY
              </code>
              . Any MCP client works the same way.
            </p>
          </Guide>
        )}
      </div>

      <div className="mt-8 max-w-2xl text-sm text-ink-2">
        <p className="font-medium text-ink">What your assistant can do</p>
        <p className="mt-1">
          Import footage from a link (Google Drive, Dropbox, any direct file) or
          upload it, edit up to 20 clips into one video with b-roll, styles
          (including the cinematic levels), your brand kit and music, follow
          progress, ask for changes, render the MP4 and hand you the download
          link. It spends your credits exactly like the website.
        </p>
        <p className="mt-2 text-xs text-muted">
          Tools:{" "}
          {MCP_TOOL_NAMES.map((t) => (
            <code key={t} className="me-1.5 inline-block font-mono [overflow-wrap:anywhere]">
              {t}
            </code>
          ))}
        </p>
      </div>
    </div>
  );
}

function Guide({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-[var(--radius-lg)] border border-line bg-surface p-5">
      <h3 className="font-display text-lg font-semibold tracking-[-0.01em]">
        {title}
      </h3>
      <div className="mt-3 text-[0.9375rem] leading-relaxed text-ink-2">
        {children}
      </div>
    </div>
  );
}
