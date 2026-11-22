# Era AI MCP server

URL: `https://era.eraai.workers.dev/api/mcp` — Streamable HTTP (MCP 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05).

## Auth
- **OAuth 2.1 sign-in** (Claude, ChatGPT, Cursor, VS Code, Claude Code): an unauthenticated request answers 401 with
  `WWW-Authenticate: Bearer resource_metadata=".../.well-known/oauth-protected-resource/api/mcp"`. The client reads the
  protected-resource metadata (RFC 9728), then the authorization-server metadata (RFC 8414, also served at
  `/.well-known/openid-configuration` and the path-suffixed location), registers itself (RFC 7591, `/api/oauth/register`),
  sends the user to `/oauth/authorize` (Era's "Allow" screen, PKCE S256) and swaps the code at `/api/oauth/token`.
  Redirect URIs: https, http on loopback, desktop app schemes (`cursor://`, `vscode://`, reverse-domain schemes).
- The access token is an ordinary Era API key named "<app> (connected app)": revoke it in Settings → API & integrations.
  At most 10 active keys per account (revoke old ones if an app can't reconnect).
- **API key**: `Authorization: Bearer era_sk_…` (Settings → API & integrations; Feature plan and above).
- Running tools needs the plan that includes assistants (Sequence and above); `initialize` and `tools/list` always work.

## Transport
- POST one JSON-RPC message (batches are answered for older clients), one JSON answer. Notifications → 202.
- `initialize` returns `Mcp-Session-Id`; it is accepted but not required (stateless server). GET → 405 (no server
  stream), DELETE → 204. Unsupported `MCP-Protocol-Version` header → 400.

## Tools
| Tool | What it does |
| --- | --- |
| get_account | Credits and today's exports |
| estimate_credits | Cost of an edit (rendering included) |
| list_styles | Cinematic levels, the style library (family/query/cursor), base styles, looks, motion styles |
| list_looks, list_motion_styles | Looks / motion styles for create_video |
| create_upload | Presigned PUT URL (6 h) for a local video, returns its media key |
| import_media_from_url | Copies a public link (direct https, Google Drive, Dropbox; ≤ 2 GB) into the account |
| create_edit | 1–20 main clips (+ up to 10 b-roll) edited into one video; style, music, caption placement, aspect, title |
| create_video | A plan from a prompt alone (no footage) |
| get_edit (alias get_video) | Status, step (transcribing / planning / done), plan, render, view_url |
| request_changes | A revision in plain words (first ones free) |
| render_video, get_render | Render the MP4; status, progress and a 1-hour download_url |
| list_projects | Recent edits |
| get_brand_kit, set_brand_kit | Colours and fonts used by every edit |
| search, fetch | Find and open edits (ChatGPT deep research shape) |
| create_clips, get_clips, list_clips, get_clip_download | Long video → short edited clips (the /clips page): each clip costs one export credit |

Credits are charged exactly as on the website (an edit = one export charge; renders included).

Setup per app: `/developers` and Settings → API & integrations → "Connect to AI apps" (`src/components/account/ConnectAiApps.tsx`).
Code: `src/app/api/mcp/route.ts` (HTTP), `src/lib/mcp/protocol.ts` (JSON-RPC, tested in `tests/mcp-protocol.test.ts`),
`src/lib/mcp/tools.ts` (tools), `src/lib/oauth.ts` + `src/app/api/oauth/*` (sign-in).
