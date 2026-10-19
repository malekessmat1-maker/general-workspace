# Saved MCPs

Every MCP server from your Claude setup, saved in one place. Sources: your claude.ai connectors, your Claude plugins (engineering, sales, ZoomInfo, monday, Intuit), this repo's `.mcp.json`, and the Ruflo and "Hyperframes installation" sessions.

**Trigger phrase:** when you tell Claude *"i want to download and add the saved mcps into my claude api key"*, it opens this folder and walks you through the steps below.

## What's in this folder

| File | What it's for |
|---|---|
| `mcp-servers.json` | The master list: every server's name, URL, and sign-in type. |
| `add-all-to-claude-code.sh` | Adds all of them to Claude Code with one command. |
| `claude-code.mcp.json` | The same list as a ready-made `.mcp.json` file. |
| `claude-api-example.py` | Uses them through **your own Claude API key** (Python). |
| `github-links.md` | Every GitHub repo you asked to install, with install commands. |

## Remote MCP servers (38)

| # | Name | URL | Sign-in |
|---|---|---|---|
| 1 | **github** | `https://api.githubcopilot.com/mcp/` | OAuth or GitHub personal access token |
| 2 | **vercel** | `https://mcp.vercel.com` | OAuth |
| 3 | **supabase** | `https://mcp.supabase.com/mcp` | OAuth or Supabase access token |
| 4 | **cloudflare** | `https://bindings.mcp.cloudflare.com/mcp` | OAuth (was not authorized yet) |
| 5 | **shopify** | `https://setup.shopify.com/mcp` | OAuth |
| 6 | **paypal** | `https://mcp.paypal.com/mcp` | OAuth |
| 7 | **gmail** | `https://gmailmcp.googleapis.com/mcp/v1` | Google OAuth |
| 8 | **google-calendar** | `https://calendarmcp.googleapis.com/mcp/v1` | Google OAuth |
| 9 | **google-drive** | `https://drivemcp.googleapis.com/mcp/v1` | Google OAuth |
| 10 | **elevenlabs** | `https://api.elevenlabs.io/v1/mcp` | OAuth or ElevenLabs API key |
| 11 | **higgsfield** | `https://mcp.higgsfield.ai/mcp` | OAuth |
| 12 | **openart** | `https://mcp.openart.ai/mcp` | OAuth |
| 13 | **raylight** | `https://api.raylight.app/mcp` | OAuth |
| 14 | **slack** | `https://mcp.slack.com/mcp` | OAuth |
| 15 | **linear** | `https://mcp.linear.app/mcp` | OAuth |
| 16 | **asana** | `https://mcp.asana.com/v2/mcp` | OAuth |
| 17 | **atlassian** | `https://mcp.atlassian.com/v1/mcp` | OAuth |
| 18 | **notion** | `https://mcp.notion.com/mcp` | OAuth |
| 19 | **pagerduty** | `https://mcp.pagerduty.com/mcp` | OAuth |
| 20 | **datadog** | `https://mcp.datadoghq.com/api/unstable/mcp-server/mcp` | OAuth |
| 21 | **intuit-developer** | `https://ai-inc-developer.intuit.com/v1/mcp` | OAuth |
| 22 | **monday** | `https://mcp.monday.com/mcp` | OAuth |
| 23 | **hubspot** | `https://mcp.hubspot.com/anthropic` | OAuth |
| 24 | **salesforce** | `https://api.salesforce.com/platform/mcp/v1/platform/headless-360` | OAuth |
| 25 | **close** | `https://mcp.close.com/mcp` | OAuth |
| 26 | **clay** | `https://api.clay.com/v3/mcp` | OAuth |
| 27 | **zoominfo** | `https://mcp.zoominfo.com/mcp` | OAuth |
| 28 | **fireflies** | `https://api.fireflies.ai/mcp` | OAuth |
| 29 | **apollo** | `https://mcp.apollo.io/mcp` | OAuth |
| 30 | **outreach** | `https://api.outreach.io/mcp/` | OAuth |
| 31 | **microsoft-365** | `https://microsoft365.mcp.claude.com/mcp` | Microsoft OAuth |
| 32 | **similarweb** | `https://mcp.similarweb.com/mcp` | OAuth |
| 33 | **gong** | `https://mcp.gong.io/mcp` | OAuth |
| 34 | **zoom** | `https://mcp.zoom.us/mcp/zoom/streamable` | OAuth |
| 35 | **otter-ai** | `https://mcp.otter.ai/mcp` | OAuth |
| 36 | **calendly** | `https://mcp.calendly.com/` | OAuth |
| 37 | **lusha** | `https://mcp.lusha.com/mcp/claude` | OAuth |
| 38 | **crunchbase** | `https://mcp.crunchbase.com/` | OAuth |

## Local MCP servers (run on your computer)

| Name | Command | What it does |
|---|---|---|
| **playwright** | `npx -y @playwright/mcp@latest` | Browser automation. Runs on your computer. |
| **ruflo** | `npx -y ruflo@latest mcp start` | Agent swarms/orchestration. Uses ANTHROPIC_API_KEY or Claude Code's login. |

---

## How to add them

Pick the place you want to use them.

### A) Your Claude API key (Messages API)

1. Get an API key at <https://console.anthropic.com> → **API Keys**, then run `export ANTHROPIC_API_KEY=...`.
2. Run `pip install anthropic`.
3. Get an access token for each server you want. The API can't do the sign-in pop-up for you, so you pass the token yourself:
   - **GitHub:** create a personal access token at <https://github.com/settings/tokens>. Then `export MCP_TOKEN_GITHUB=...`.
   - **Supabase:** create an access token in the Supabase dashboard → Account → Access Tokens. Then `export MCP_TOKEN_SUPABASE=...`.
   - **ElevenLabs:** your API key from the ElevenLabs dashboard. Then `export MCP_TOKEN_ELEVENLABS=...`.
   - **Others (OAuth only):** run that service's OAuth flow to get an access token. Or use options B or C below, which handle sign-in for you.

   The variable name is `MCP_TOKEN_` plus the server name in capitals, with `-` changed to `_`.
4. Run it:
   ```bash
   python saved-mcps/claude-api-example.py github vercel "List my repos and Vercel projects"
   ```
   It sends `mcp_servers` + `mcp_toolset` with the `mcp-client-2025-11-20` beta header.

**Limits:** only remote servers work through the API. Playwright and Ruflo are local, so use them through B.

### B) Claude Code (CLI, desktop app, or IDE)

1. Install Claude Code: `npm install -g @anthropic-ai/claude-code`.
2. To use your API key instead of a subscription, run `export ANTHROPIC_API_KEY=...` before starting `claude`.
3. Add everything at once:
   ```bash
   bash saved-mcps/add-all-to-claude-code.sh
   ```
   Or add one at a time: `claude mcp add --scope user --transport http github https://api.githubcopilot.com/mcp/`
4. Start `claude`, type `/mcp`, and sign in to each server you want to use.
5. To use them in one project only, copy `claude-code.mcp.json` into that project as `.mcp.json`.

### C) claude.ai, the desktop app, or Cowork (connectors)

1. Go to **Settings → Connectors**.
2. Most of these are already in the directory: search the name and click **Connect**.
3. For any that aren't, choose **Add custom connector** and paste the URL from the table.
4. Local servers (Playwright, Ruflo) go into the desktop app's `claude_desktop_config.json` under `mcpServers`. You can copy those two entries from `claude-code.mcp.json`.

## Notes

- **Need setup first:** Cloudflare was not authorized yet. Asana, PagerDuty, HubSpot, Zoom, and GitHub failed to connect as plugin servers in the cloud session. Adding them yourself via B or C usually works.
- **Credits:** Higgsfield and OpenArt had 0 credits. ElevenLabs video needs a paid plan.
- **Not saved here:** `Claude_Docs` and `claude-code-remote` are built into Claude's cloud sessions. You don't add them yourself.
- **No secrets:** none are stored in this folder. Keep your keys in environment variables, never in these files.
