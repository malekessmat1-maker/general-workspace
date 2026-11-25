#!/usr/bin/env bash
# One-shot setup on a Mac: installs Claude Code, saves your Claude API key, and adds all saved MCP servers.
# Run in Terminal:  bash ~/Downloads/setup-mac.sh
set -u

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is missing. Install the LTS version from https://nodejs.org, then run this script again."
  exit 1
fi
if ! command -v claude >/dev/null 2>&1; then
  echo "==> Installing Claude Code"
  npm install -g @anthropic-ai/claude-code || sudo npm install -g @anthropic-ai/claude-code
fi
if ! command -v uvx >/dev/null 2>&1; then
  echo "==> Installing uv (needed for the kinocut server)"
  curl -LsSf https://astral.sh/uv/install.sh | sh
  export PATH="$HOME/.local/bin:$PATH"
fi
if ! command -v ruflo >/dev/null 2>&1; then
  echo "==> Installing Ruflo (its first npx start is too slow for Claude Code)"
  npm install -g ruflo@latest || sudo npm install -g ruflo@latest
fi

if [ -z "${ANTHROPIC_API_KEY:-}" ]; then
  echo "Paste your Claude API key (from console.anthropic.com > API Keys). It won't show while you paste:"
  read -rs ANTHROPIC_API_KEY
  echo
  if [ -n "$ANTHROPIC_API_KEY" ]; then
    echo "export ANTHROPIC_API_KEY='$ANTHROPIC_API_KEY'" >> "$HOME/.zshrc"
    export ANTHROPIC_API_KEY
    echo "==> Saved to ~/.zshrc"
  fi
fi

echo "==> Adding MCP servers (an 'already exists' message just means it was added before)"
[ -n "${GH_TOKEN:-}" ] && claude mcp add --scope user --transport http github https://api.githubcopilot.com/mcp/ -H "Authorization: Bearer $GH_TOKEN" || echo "skipped github: set GH_TOKEN first"
claude mcp add --scope user --transport http vercel https://mcp.vercel.com
claude mcp add --scope user --transport http supabase https://mcp.supabase.com/mcp
claude mcp add --scope user --transport http cloudflare https://bindings.mcp.cloudflare.com/mcp
claude mcp add --scope user --transport http shopify https://setup.shopify.com/mcp
claude mcp add --scope user --transport http paypal https://mcp.paypal.com/mcp
claude mcp add --scope user --transport http gmail https://gmailmcp.googleapis.com/mcp/v1
claude mcp add --scope user --transport http google-calendar https://calendarmcp.googleapis.com/mcp/v1
claude mcp add --scope user --transport http google-drive https://drivemcp.googleapis.com/mcp/v1
claude mcp add --scope user --transport http elevenlabs https://api.us.elevenlabs.io/v1/mcp
claude mcp add --scope user --transport http higgsfield https://mcp.higgsfield.ai/mcp
claude mcp add --scope user --transport http openart https://mcp.openart.ai/mcp
claude mcp add --scope user --transport http raylight https://api.raylight.app/mcp
claude mcp add --scope user --transport http slack https://mcp.slack.com/mcp --client-id 1601185624273.8899143856786 --callback-port 3118
claude mcp add --scope user --transport http linear https://mcp.linear.app/mcp
# skipped (Claude Code can't sign in (service needs a pre-approved app). Use it as a claude.ai connector instead.): claude mcp add --scope user --transport http asana https://mcp.asana.com/v2/mcp
claude mcp add --scope user --transport http atlassian https://mcp.atlassian.com/v1/mcp
claude mcp add --scope user --transport http notion https://mcp.notion.com/mcp
# skipped (Claude Code can't sign in (service needs a pre-approved app). Use it as a claude.ai connector instead.): claude mcp add --scope user --transport http pagerduty https://mcp.pagerduty.com/mcp
claude mcp add --scope user --transport http datadog https://mcp.datadoghq.com/api/unstable/mcp-server/mcp
claude mcp add --scope user --transport http intuit-developer https://ai-inc-developer.intuit.com/v1/mcp
claude mcp add --scope user --transport http monday https://mcp.monday.com/mcp
# skipped (Claude Code can't sign in (service needs a pre-approved app). Use it as a claude.ai connector instead.): claude mcp add --scope user --transport http hubspot https://mcp.hubspot.com/anthropic
claude mcp add --scope user --transport http salesforce https://api.salesforce.com/platform/mcp/v1/platform/headless-360
claude mcp add --scope user --transport http close https://mcp.close.com/mcp
claude mcp add --scope user --transport http clay https://api.clay.com/v3/mcp
claude mcp add --scope user --transport http zoominfo https://mcp.zoominfo.com/mcp
claude mcp add --scope user --transport http fireflies https://api.fireflies.ai/mcp
claude mcp add --scope user --transport http apollo https://mcp.apollo.io/mcp
claude mcp add --scope user --transport http outreach https://api.outreach.io/mcp/
claude mcp add --scope user --transport http microsoft-365 https://microsoft365.mcp.claude.com/mcp
claude mcp add --scope user --transport http similarweb https://mcp.similarweb.com/mcp
claude mcp add --scope user --transport http gong https://mcp.gong.io/mcp
# skipped (Claude Code can't sign in (service needs a pre-approved app). Use it as a claude.ai connector instead.): claude mcp add --scope user --transport http zoom https://mcp.zoom.us/mcp/zoom/streamable
claude mcp add --scope user --transport http otter-ai https://mcp.otter.ai/mcp
claude mcp add --scope user --transport http calendly https://mcp.calendly.com/
claude mcp add --scope user --transport http lusha https://mcp.lusha.com/mcp/claude
claude mcp add --scope user --transport http crunchbase https://mcp.crunchbase.com/
# PAID: claude mcp add --scope user --transport http flux https://flux.mcp.acedata.cloud/mcp
claude mcp add --scope user playwright -- npx -y @playwright/mcp@latest
claude mcp add --scope user ruflo -- ruflo mcp start
claude mcp add --scope user text-editor -- npx -y mcp-server-text-editor
claude mcp add --scope user kinocut -- uvx --from kinocut kino --mcp
# skipped (Its current code starts an HTTP server instead of stdio, so Claude Code can't connect. Use kinocut instead.): claude mcp add --scope user video-edit -- uvx --python 3.11 video-edit-mcp
claude mcp add --scope user blender -- uvx mcp-for-blender
# edit path/key first: claude mcp add --scope user video-draft -- uv --directory /ABSOLUTE/PATH/TO/MCP-blender-video-editor run video-draft-mcp
# skipped (Start the freellmapi router first (see github-links.md), then add it.): claude mcp add --scope user --transport http freellmapi http://localhost:3001/mcp
claude mcp add --scope user mcp-image -e GEMINI_API_KEY="${GEMINI_API_KEY:-}" -e IMAGE_OUTPUT_DIR="${IMAGE_OUTPUT_DIR:-$HOME/Pictures/mcp-images}" -- npx -y mcp-image
claude mcp add --scope user imgx -e GEMINI_API_KEY="${GEMINI_API_KEY:-}" -- npx --package=imgx-mcp -y imgx-mcp
# edit path/key first: claude mcp add --scope user azure-image-editor -e AZURE_BASE_URL="${AZURE_BASE_URL:-}" -e AZURE_API_KEY="${AZURE_API_KEY:-}" -e AZURE_DEPLOYMENT_NAME="${AZURE_DEPLOYMENT_NAME:-}" -e AZURE_MODEL="${AZURE_MODEL:-}" -e AZURE_API_VERSION="${AZURE_API_VERSION:-}" -- /ABS/PATH/Azure-AI-Image-Editor-MCP/.venv/bin/python /ABS/PATH/Azure-AI-Image-Editor-MCP/src/mcp_server.py
# edit path/key first: claude mcp add --scope user video-jungle -- uvx video-editor-mcp YOUR_VJ_API_KEY
claude mcp add --scope user pyscenedetect -- uvx --from 'scenedetect[opencv]' scenedetect

echo
echo "Done. Next: open a new Terminal window, type  claude  then type  /mcp  and sign in to each service you use."
