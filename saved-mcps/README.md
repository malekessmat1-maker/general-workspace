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

## Remote MCP servers (39)

| # | Name | URL | Sign-in | Cost |
|---|---|---|---|---|
| 1 | **github** | `https://api.githubcopilot.com/mcp/` | GitHub personal access token (repo scope) sent as a Bearer header | free to connect (the service may have its own plan) |
| 2 | **vercel** | `https://mcp.vercel.com` | OAuth | free to connect (the service may have its own plan) |
| 3 | **supabase** | `https://mcp.supabase.com/mcp` | OAuth or Supabase access token | free to connect (the service may have its own plan) |
| 4 | **cloudflare** | `https://bindings.mcp.cloudflare.com/mcp` | OAuth (was not authorized yet) | free to connect (the service may have its own plan) |
| 5 | **shopify** | `https://setup.shopify.com/mcp` | OAuth | free to connect (the service may have its own plan) |
| 6 | **paypal** | `https://mcp.paypal.com/mcp` | OAuth | free to connect (the service may have its own plan) |
| 7 | **gmail** | `https://gmailmcp.googleapis.com/mcp/v1` | Google OAuth | free to connect (the service may have its own plan) |
| 8 | **google-calendar** | `https://calendarmcp.googleapis.com/mcp/v1` | Google OAuth | free to connect (the service may have its own plan) |
| 9 | **google-drive** | `https://drivemcp.googleapis.com/mcp/v1` | Google OAuth | free to connect (the service may have its own plan) |
| 10 | **elevenlabs** | `https://api.us.elevenlabs.io/v1/mcp` | OAuth or ElevenLabs API key | free to connect (the service may have its own plan) |
| 11 | **higgsfield** | `https://mcp.higgsfield.ai/mcp` | OAuth | free to connect (the service may have its own plan) |
| 12 | **openart** | `https://mcp.openart.ai/mcp` | OAuth | free to connect (the service may have its own plan) |
| 13 | **raylight** | `https://api.raylight.app/mcp` | OAuth | free to connect (the service may have its own plan) |
| 14 | **slack** | `https://mcp.slack.com/mcp` | OAuth with Anthropic's pre-registered Slack client | free to connect (the service may have its own plan) |
| 15 | **linear** | `https://mcp.linear.app/mcp` | OAuth | free to connect (the service may have its own plan) |
| 16 | **asana** | `https://mcp.asana.com/v2/mcp` | OAuth **Skipped by the setup scripts:** Claude Code can't sign in (service needs a pre-approved app). Use it as a claude.ai connector instead. | free to connect (the service may have its own plan) |
| 17 | **atlassian** | `https://mcp.atlassian.com/v1/mcp` | OAuth | free to connect (the service may have its own plan) |
| 18 | **notion** | `https://mcp.notion.com/mcp` | OAuth | free to connect (the service may have its own plan) |
| 19 | **pagerduty** | `https://mcp.pagerduty.com/mcp` | OAuth **Skipped by the setup scripts:** Claude Code can't sign in (service needs a pre-approved app). Use it as a claude.ai connector instead. | free to connect (the service may have its own plan) |
| 20 | **datadog** | `https://mcp.datadoghq.com/api/unstable/mcp-server/mcp` | OAuth | free to connect (the service may have its own plan) |
| 21 | **intuit-developer** | `https://ai-inc-developer.intuit.com/v1/mcp` | OAuth | free to connect (the service may have its own plan) |
| 22 | **monday** | `https://mcp.monday.com/mcp` | OAuth | free to connect (the service may have its own plan) |
| 23 | **hubspot** | `https://mcp.hubspot.com/anthropic` | OAuth **Skipped by the setup scripts:** Claude Code can't sign in (service needs a pre-approved app). Use it as a claude.ai connector instead. | free to connect (the service may have its own plan) |
| 24 | **salesforce** | `https://api.salesforce.com/platform/mcp/v1/platform/headless-360` | OAuth | free to connect (the service may have its own plan) |
| 25 | **close** | `https://mcp.close.com/mcp` | OAuth | free to connect (the service may have its own plan) |
| 26 | **clay** | `https://api.clay.com/v3/mcp` | OAuth | free to connect (the service may have its own plan) |
| 27 | **zoominfo** | `https://mcp.zoominfo.com/mcp` | OAuth | free to connect (the service may have its own plan) |
| 28 | **fireflies** | `https://api.fireflies.ai/mcp` | OAuth | free to connect (the service may have its own plan) |
| 29 | **apollo** | `https://mcp.apollo.io/mcp` | OAuth | free to connect (the service may have its own plan) |
| 30 | **outreach** | `https://api.outreach.io/mcp/` | OAuth | free to connect (the service may have its own plan) |
| 31 | **microsoft-365** | `https://microsoft365.mcp.claude.com/mcp` | Microsoft OAuth | free to connect (the service may have its own plan) |
| 32 | **similarweb** | `https://mcp.similarweb.com/mcp` | OAuth | free to connect (the service may have its own plan) |
| 33 | **gong** | `https://mcp.gong.io/mcp` | OAuth | free to connect (the service may have its own plan) |
| 34 | **zoom** | `https://mcp.zoom.us/mcp/zoom/streamable` | OAuth **Skipped by the setup scripts:** Claude Code can't sign in (service needs a pre-approved app). Use it as a claude.ai connector instead. | free to connect (the service may have its own plan) |
| 35 | **otter-ai** | `https://mcp.otter.ai/mcp` | OAuth | free to connect (the service may have its own plan) |
| 36 | **calendly** | `https://mcp.calendly.com/` | OAuth | free to connect (the service may have its own plan) |
| 37 | **lusha** | `https://mcp.lusha.com/mcp/claude` | OAuth | free to connect (the service may have its own plan) |
| 38 | **crunchbase** | `https://mcp.crunchbase.com/` | OAuth | free to connect (the service may have its own plan) |
| 39 | **flux** | `https://flux.mcp.acedata.cloud/mcp` | OAuth or AceDataCloud token | PAID - AceDataCloud credits |

## Local MCP servers (13, run on your computer)

| Name | Command | What it does | Cost |
|---|---|---|---|
| **playwright** | `npx -y @playwright/mcp@latest` | Browser automation. Runs on your computer. | free |
| **ruflo** | `ruflo mcp start` | Agent swarms/orchestration. Uses ANTHROPIC_API_KEY or Claude Code's login. Install once with: npm install -g ruflo@latest (npx is too slow on first start). | free (uses your Claude plan or API key) |
| **text-editor** | `npx -y mcp-server-text-editor` | View/create/edit files (Claude's text-editor tool). Tested: works. | free |
| **kinocut** | `uvx --from kinocut kino --mcp` | 203 FFmpeg video-editing tools: trim, captions, vertical clips, Shorts. Needs ffmpeg. Tested: works. | free |
| **video-edit** | `uvx --python 3.11 video-edit-mcp` | MoviePy edits: trim, merge, text, fades, audio, YouTube download. Needs ffmpeg. Its code may serve HTTP on :8000/mcp instead of stdio. **Skipped by the setup scripts:** Its current code starts an HTTP server instead of stdio, so Claude Code can't connect. Use kinocut instead. | free |
| **blender** | `uvx mcp-for-blender` | Main Blender connector: Claude builds and edits 3D scenes, materials, cameras and renders in a running Blender. One-line setup: `uvx mcp-for-blender setup` (installs the addon too). Open Blender; the addon starts its server (N panel > MCP for Blender). Desktop only. Epoch also runs Blender headless on its own servers for 3D titles. | free |
| **video-draft** | `uv --directory /ABSOLUTE/PATH/TO/MCP-blender-video-editor run video-draft-mcp` | Voice script -> slide video rendered in Blender. Needs Blender + its addon.py. Optional free Unsplash/Pexels/Pixabay keys. | free |
| **freellmapi** | `http://localhost:3001/mcp` | Router that pools free tiers of 34 LLM providers. Run the router first, enable MCP on its Keys page, then add with header 'Authorization: Bearer <your unified key>'. **Skipped by the setup scripts:** Start the freellmapi router first (see github-links.md), then add it. | free (optional $19/yr premium) |
| **mcp-image** | `npx -y mcp-image` | Image generate/edit with prompt enhancement via Gemini (or OpenAI/Seedream). | needs GEMINI_API_KEY (Gemini has a free tier; OpenAI/Seedream paid) |
| **imgx** | `npx --package=imgx-mcp -y imgx-mcp` | Image generate/edit with undo/redo history. | needs GEMINI_API_KEY (default model on free tier; OpenAI paid) |
| **azure-image-editor** | `/ABS/PATH/Azure-AI-Image-Editor-MCP/.venv/bin/python /ABS/PATH/Azure-AI-Image-Editor-MCP/src/mcp_server.py` | FLUX.1-Kontext image generate/edit via your Azure AI Foundry deployment. | PAID - Azure subscription |
| **video-jungle** | `uvx video-editor-mcp YOUR_VJ_API_KEY` | Upload/search/auto-edit videos via Video Jungle cloud; export to DaVinci Resolve. | PAID service (6 free videos) |
| **pyscenedetect** | `uvx --from scenedetect[opencv] scenedetect` | Fast, 100% free shot & scene cut boundary detection integrated into Era AI's transcription & clipping pipeline. | free |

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
