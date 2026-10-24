# Saved MCPs

Every MCP server from your Claude setup, saved in one place. Sources: your claude.ai connectors, your Claude plugins (engineering, sales, ZoomInfo, monday, Intuit), this repo's `.mcp.json`, and the Ruflo and "Hyperframes installation" sessions.

**Trigger phrase:** when you tell Claude *"i want to download and add the saved mcps into my claude api key"*, it opens this folder and walks you through the steps below.

## What's in this folder

| File | What it's for |
|---|---|
| `mcp-servers.json` | The master list: every server's name, URL, and sign-in type. |
| `build.py` | Rebuilds the files below from `mcp-servers.json` after you add something. |
| `setup-mac.sh` | One-shot Mac setup: installs Claude Code, saves your API key, adds every free server. |
| `add-all-to-claude-code.sh` | Adds all of them to Claude Code with one command. |
| `claude-code.mcp.json` | The same list as a ready-made `.mcp.json` file. |
| `claude-api-example.py` | Uses them through **your own Claude API key** (Python). |
| `github-links.md` | Every GitHub repo you asked to install, with install commands. |

{{TABLES}}
---

## How to add them

### Fastest: one script on your Mac

1. Install Node.js (LTS) from <https://nodejs.org> if you don't have it.
2. Download `setup-mac.sh` from this folder.
3. In Terminal, run `bash ~/Downloads/setup-mac.sh`. It installs Claude Code and uv, asks for your Claude API key (hidden while you paste) and saves it to `~/.zshrc`, then adds every free server.
4. Open a new Terminal window, run `claude`, type `/mcp`, and sign in to each service you use.

Paid servers (Flux, Azure, Video Jungle) and the Blender one are left out until you have those accounts or that folder. `GEMINI_API_KEY` for the two image servers is read from your shell if it's set when you run the script. GitHub needs a personal access token (github.com/settings/tokens, classic, `repo` scope): run `read -rs GH_TOKEN && export GH_TOKEN` and paste it before the script, or GitHub is skipped. Slack uses Anthropic's pre-registered client, so its sign-in works in Claude Code.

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

**Limits:** only remote servers work through the API. The local ones (Playwright, Ruflo, kinocut and the rest of the local table) run on your computer, so use them through B.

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
4. Local servers go into the desktop app's `claude_desktop_config.json` under `mcpServers`. You can copy their entries from `claude-code.mcp.json`.

## Notes

- **Need setup first:** Cloudflare was not authorized yet. Asana, PagerDuty, HubSpot, Zoom, and GitHub failed to connect as plugin servers in the cloud session. Adding them yourself via B or C usually works.
- **Credits:** Higgsfield and OpenArt had 0 credits. ElevenLabs video needs a paid plan.
- **Not saved here:** `Claude_Docs` and `claude-code-remote` are built into Claude's cloud sessions. You don't add them yourself.
- **No secrets:** none are stored in this folder. Keep your keys in environment variables, never in these files.
