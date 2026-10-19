"""Call Claude through your own API key with saved remote MCP servers attached.

Setup:
    pip install anthropic
    export ANTHROPIC_API_KEY=...            # your key from console.anthropic.com
    export MCP_TOKEN_GITHUB=...             # an access token for each server you use (see README)

Run:
    python claude-api-example.py github vercel "List my most recent repos and Vercel projects"

Only remote servers (the "remote" list in mcp-servers.json) work through the API.
Local ones (playwright, ruflo) need Claude Code or Claude Desktop.
"""

import json
import os
import sys
from pathlib import Path

import anthropic

SERVERS = {s["name"]: s for s in json.loads((Path(__file__).parent / "mcp-servers.json").read_text())["remote"]}


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(f"usage: {sys.argv[0]} <server> [server ...] <prompt>\nservers: {', '.join(SERVERS)}")
    *names, prompt = sys.argv[1:]

    mcp_servers, toolsets = [], []
    for name in names:
        server = {"type": "url", "url": SERVERS[name]["url"], "name": name}
        token = os.environ.get(f"MCP_TOKEN_{name.upper().replace('-', '_')}")
        if token:
            server["authorization_token"] = token
        mcp_servers.append(server)
        toolsets.append({"type": "mcp_toolset", "mcp_server_name": name})

    client = anthropic.Anthropic()
    response = client.beta.messages.create(
        model="claude-opus-5-5",
        max_tokens=16000,
        betas=["mcp-client-2025-11-20", "server-side-fallback-2026-07-01"],
        fallbacks="default",  # retries on another model if a safety classifier declines
        mcp_servers=mcp_servers,
        tools=toolsets,
        messages=[{"role": "user", "content": prompt}],
    )
    if response.stop_reason == "refusal":
        sys.exit("Claude declined this request.")
    for block in response.content:
        if block.type == "text":
            print(block.text)


if __name__ == "__main__":
    main()
