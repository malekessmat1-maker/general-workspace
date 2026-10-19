"""Regenerate README.md, claude-code.mcp.json and add-all-to-claude-code.sh from mcp-servers.json.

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
    else:
        envs = "".join(f' -e {k}="${{{k}:-}}"' for k in s.get("env", []))
        cmd = f"claude mcp add --scope user{envs} {s['name']} -- {shlex.join([s['command'], *s['args']])}"
    if "/ABS" in cmd or "YOUR_" in cmd:
        cmd = "# edit path/key first: " + cmd
    elif s.get("cost", "").startswith("PAID"):
        cmd = "# PAID: " + cmd
    lines.append(cmd)
(HERE / "add-all-to-claude-code.sh").write_text("\n".join(lines) + "\n")

remote_rows = "\n".join(
    f"| {i} | **{s['name']}** | `{s['url']}` | {s['auth']} | {s.get('cost', '')} |" for i, s in enumerate(remote, 1)
)
local_rows = "\n".join(
    f"| **{s['name']}** | `{launch(s)}` | {s['note']} | {s.get('cost', '')} |" for s in local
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
