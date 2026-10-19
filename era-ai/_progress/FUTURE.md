# Future work & decisions on hold

## Third-party video generation backend — removed 2026-10-19

A white-label video generation provider was built in on 2026-10-12 and removed on 2026-10-19. VIVI's
edits are now planned with Claude (see docs/claude/README.md); rendering plans into video is the next
piece of work.

## MCP server — built, unpublished
`/api/mcp` exists but is off unless `MCP_ENABLED=true`. To launch: enable the flag, decide on OAuth for
ChatGPT connectors (it currently uses bearer API keys), then list it publicly.
