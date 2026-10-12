# Future work & decisions on hold

## Motionvid as a hidden generation backend — BUILT 2026-10-12 (off until configured; see HANDOVER.md §9)

_The notes below are the original 2026-10-11 plan, kept for history._

The client asked whether Motionvid (motionvid.ai) could power "Generate from prompt" behind the
scenes, without users seeing or being redirected to it, then decided **not to include it now** and to
keep it for a future task. Nothing in the codebase calls Motionvid.

How it would plug in when approved:
- `src/lib/projects.ts` → `createProject()` is the single place a generate-mode project is created.
  A worker (or the same route, after the credit charge succeeds) would call the provider's
  create-video API with the prompt, look → style mapping, aspect and duration, store the provider job
  id on the project, and poll or receive a webhook to set `status = delivered` and `delivery_url`.
- Map Era looks (`src/content/looks.ts`) to provider style ids in a server-only table; never expose
  provider ids to the browser.
- Keep the provider key server-side only (Vercel env), never in client code.

Before turning it on (agency advice):
1. Read the provider's terms for reselling/white-labelling and API commercial use. Some forbid hiding
   the provider or reselling credits; get written confirmation.
2. Disclose "third-party AI and processing providers" as sub-processors in the privacy policy (the
   provider need not be named in the UI, but data-protection law expects sub-processors to be disclosed
   on request).
3. Margin check: Era credits vs provider credit cost per second, including failed renders and retries.
4. Dependency risk: keep a fallback (manual production queue, which exists today in /admin).

## MCP server — built, unpublished
`/api/mcp` exists but is off unless `MCP_ENABLED=true`. To launch: enable the flag, decide on OAuth for
ChatGPT connectors (it currently uses bearer API keys), then list it publicly.
