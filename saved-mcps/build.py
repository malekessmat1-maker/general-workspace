"""Regenerate README.md, claude-code.mcp.json, add-all-to-claude-code.sh and setup-mac.sh from mcp-servers.json.

Usage: python3 saved-mcps/build.py
"""

import json
import shlex
from pathlib import Path

HERE = Path(__file__).parent
data = json.loads((HERE / "mcp-servers.json").read_text())
remote, local = data["remote"], data["local"]


def launch(s):
    if "url" in s:
        return s["url"]
    return " ".join([s["command"], *s["args"]])


config = {"mcpServers": {}}
for s in remote:
    config["mcpServers"][s["name"]] = {"type": "http", "url": s["url"]}
for s in local:
    if "url" in s:
        config["mcpServers"][s["name"]] = {"type": "http", "url": s["url"]}
    else:
        entry = {"command": s["command"], "args": s["args"]}
        if s.get("env"):
            entry["env"] = {k: f"<your {k}>" for k in s["env"]}
        config["mcpServers"][s["name"]] = entry
(HERE / "claude-code.mcp.json").write_text(json.dumps(config, indent=2) + "\n")

lines = [
    "#!/usr/bin/env bash",
    "# Adds every saved MCP server to Claude Code (user scope = available in every project).",
    "# Usage: bash saved-mcps/add-all-to-claude-code.sh   then run /mcp inside Claude Code to sign in to each one.",
    "# Servers that need keys read them from your shell: export GEMINI_API_KEY=... etc. before running.",
    "# Lines marked PAID are commented out; remove the # once you have that account.",
    "set -u",
    "",
]
for s in remote + local:
    if "url" in s:
        cmd = f"claude mcp add --scope user --transport http {s['name']} {s['url']}"
        if s.get("oauth"):
            cmd += f" --client-id {s['oauth']['client_id']} --callback-port {s['oauth']['callback_port']}"
        if s.get("header_env"):
            v = s["header_env"]
            cmd = f'[ -n "${{{v}:-}}" ] && {cmd} -H "Authorization: Bearer ${v}" || echo "skipped {s["name"]}: set {v} first"'
    else:
        # -e takes several values, so it goes after the name; "--" ends the list.
        defaults = {"IMAGE_OUTPUT_DIR": "$HOME/Pictures/mcp-images"}
        envs = "".join(f' -e {k}="${{{k}:-{defaults.get(k, "")}}}"' for k in s.get("env", []))
        cmd = f"claude mcp add --scope user {s['name']}{envs} -- {shlex.join([s['command'], *s['args']])}"
    if s.get("skip_reason"):
        cmd = f"# skipped ({s['skip_reason']}): " + cmd
    elif "/ABS" in cmd or "YOUR_" in cmd:
        cmd = "# edit path/key first: " + cmd
    elif s.get("cost", "").startswith("PAID"):
        cmd = "# PAID: " + cmd
    lines.append(cmd)
(HERE / "add-all-to-claude-code.sh").write_text("\n".join(lines) + "\n")

# One-shot Mac setup: installs Claude Code and uv, saves the API key, then adds every server.
add_cmds = [line for line in lines if line.startswith(("claude mcp add", "[ -n", "# PAID", "# edit", "# skipped"))]
setup = f"""#!/usr/bin/env bash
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

if [ -z "${{ANTHROPIC_API_KEY:-}}" ]; then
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
{chr(10).join(add_cmds)}

echo
echo "Done. Next: open a new Terminal window, type  claude  then type  /mcp  and sign in to each service you use."
"""
(HERE / "setup-mac.sh").write_text(setup)

remote_rows = "\n".join(
    f"| {i} | **{s['name']}** | `{s['url']}` | {s['auth']}{' **Skipped by the setup scripts:** ' + s['skip_reason'] if s.get('skip_reason') else ''} | {s.get('cost', '')} |" for i, s in enumerate(remote, 1)
)
local_rows = "\n".join(
    f"| **{s['name']}** | `{launch(s)}` | {s['note']}{' **Skipped by the setup scripts:** ' + s['skip_reason'] if s.get('skip_reason') else ''} | {s.get('cost', '')} |" for s in local
)
tables = f"""## Remote MCP servers ({len(remote)})

| # | Name | URL | Sign-in | Cost |
|---|---|---|---|---|
{remote_rows}

## Local MCP servers ({len(local)}, run on your computer)

| Name | Command | What it does | Cost |
|---|---|---|---|
{local_rows}
"""
(HERE / "README.md").write_text((HERE / "README.template.md").read_text().replace("{{TABLES}}", tables))
print(f"built: {len(remote)} remote + {len(local)} local servers")
