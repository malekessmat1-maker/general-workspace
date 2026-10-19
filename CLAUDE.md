# Workspace notes for Claude

## Saved MCPs
`saved-mcps/` holds every MCP server and GitHub link the user has collected.
When the user says something like "i want to download and add the saved mcps into my claude api key"
(or asks for their saved MCPs/links), open `saved-mcps/README.md` and give them:
the full list, the ready-made files (`add-all-to-claude-code.sh`, `claude-code.mcp.json`, `claude-api-example.py`),
and the step-by-step instructions for the place they want them (Claude API key, Claude Code, or claude.ai connectors).
When new MCPs or repos come up, add them to `saved-mcps/mcp-servers.json` / `github-links.md`, then run `python3 saved-mcps/build.py` to regenerate the README, config and script.
Before downloading anything new, tell the user which tools cost money and wait for their OK on those.
