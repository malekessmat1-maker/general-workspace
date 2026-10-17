---
workflow: product-launch-video
flow: automation
storyboard: no
message: "Your idea in. A finished video out."
destination: website / YouTube
aspect: 1920x1080
language: en
audience: creators, YouTubers, podcasters, social teams, brands and agencies
length: 30s
angle: product promo (sell) — idea → Era → finished video
narration: no
style_preset: broadside
---

## Intent

A 30-second, 16:9 energetic premium launch promo for Era AI, the motion and AI
video studio "powered by VIVI 2.0". Sell, not tour: show that a prompt or a raw
clip goes in and Era assembles a polished, captioned, branded edit. Dark
charcoal + Era orange, editorial and motion-forward. Ends on the logo, "Your idea
in. A finished video out." and a "Start creating" button + eraaistudio.vercel.app.

## Assets

- ../BRIEF.md — the full product/brand brief (copied to capture/extracted/visible-text.txt).
- capture/screenshots/hero.png — node-graph hero; the node graph is rebuilt in HTML from it.
- capture/screenshots/section-02.png — edit-assembly timeline; rebuilt in HTML from it.
- capture/screenshots/section-10.png, section-12.png — looks gallery and motion-type cards (reference).
- assets/fonts/*.woff2 — Bricolage Grotesque, Inter, JetBrains Mono, Instrument Serif (Google Fonts, OFL).

## Customizations

- Silent video (no voiceover, no music): no paid TTS/BGM APIs available and the
  HeyGen catalog needs sign-in. All pacing is on a visual beat grid instead.
- On-screen copy only from the brief's own lines.

## Notes — decisions made autonomously (user unavailable)

- Route: /hyperframes → product-launch-video (commercial site, promo intent). The intent
  interview, pitch round, plan approval, sketch pass and the pre-render "render now?"
  question were all answered from the brief by the orchestrator: flow automation,
  storyboard no → autonomous mode.
- Capture: `hyperframes capture` failed (headless Chromium rejects the sandbox
  proxy CA, ERR_CERT_AUTHORITY_INVALID). The brief supplied screenshots, colours and
  fonts, so the no-capture path was used with those screenshots as reference. No
  site screenshot is shown full-frame; key UI (node graph, timeline, buttons, wordmark)
  is rebuilt in HTML in the brand look.
- Preset: broadside (dark ink + fire-orange two-register poster system) remixed to Era's
  tokens; display type kept in sentence case to match the site's headline rather than
  Broadside's lowercase rule; labels use JetBrains Mono (brand) instead of IBM Plex Mono.
- Preferences were not written to the cross-project memory store (work stays inside the
  project folder). Skills were not auto-updated (HYPERFRAMES_SKIP_SKILLS=1) for the same reason.
- package.json "name" renamed to era-ai-hyperframes: the default "hyperframes" name
  shadowed the CLI so `npx hyperframes` failed inside the folder.
- Render with 1-2 workers (shared 4-CPU machine, no GPU).
