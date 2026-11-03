# ElevenLabs spend log (v4 narrator)

**Budget cap (client-approved):** 10,000 credits total (≈ $1).
- **Voice:** "K. V. Hagen - Deep Warm Natural Narrator" (`t1yzxMpe9zK42bXmI1T2`). Backup: "Kursat – Deep & Natural Cinematic Voice" (`NxPXEXVI7y6ODRmHIUt3`). Both are stock library voices, not clones.
- **Model:** `eleven_v4`.
- **Flow:** "POWER v4 narrator VO" (`1yU1hm5Eu5ddz37ZBggq`).

| # | Time (UTC) | Section | Call | Quoted credits | Result | Credits consumed |
|---|---|---|---|---|---|---|
| 0 | 2026-11-02 | 1 cold open | estimate_only, 2 takes | 738 | estimate only | 0 |
| 1 | 2026-11-02 | 1 cold open (v4_01–07) | generate, 2 takes | 738 | **both failed**: "exceeds your quota of 10000. You have 0 credits remaining" | 0 |
| 2 | 2026-11-02 | 2 low power (v4_08–12) | generate, 2 takes | 494 | **both failed**: quota, 0 credits remaining | 0 |
| 3 | 2026-11-02 | 3 power on + editing (v4_13–15) | generate, 2 takes | — | **rejected before start**: "Free generations are busy… nothing was charged" | 0 |
| 4 | 2026-11-02 | 4 motion + growth (v4_16–20) | generate, 2 takes (1 started) | 252 | **failed**: quota, 0 credits remaining | 0 |
| 5 | 2026-11-02 | 5 callback + full power (v4_21–23) | generate, 2 takes | 364 | **both failed**: one with "Unusual activity has been detected on your account, so Free Tier access has been disabled… upgrade to a paid subscription"; the other with quota, 0 credits remaining | 0 |

**Total consumed: 0 credits.** Every generation failed on the ElevenLabs side, so no audio was produced.

**Why:**
- The connected ElevenLabs workspace is on the **Free tier**.
- Its 10,000-credit monthly quota already reads **0 remaining**.
- ElevenLabs has **disabled Free-tier access** for "unusual activity". It names proxies and VPNs as triggers; this session's traffic goes through a shared egress proxy.

**No further calls were made.** The coordinator's rule is "never re-call a generation to retry", and the account cannot generate in any case.

**To use ElevenLabs:** the client needs a paid ElevenLabs plan (Starter or above) on the connected workspace, or a workspace with credits. The tagged script is ready in `production/scripts/VO-V4-TAGGED.md`, and the swap steps are documented there. Paid plans grant commercial-use rights to the output; confirm the plan terms before any public use.

**Current v4 VO:** the local Chatterbox narrator (MIT, a generic synthetic voice, not a clone), as the fallback.

## v7 voiceover (Ezra – Confident & Engaging Conversationalist, eleven_v4)
- 2026-11-03: 2 takes of the v7 reference-style script at 1,225 credits each, 2,450 credits total. Generated at the client's request ("eleven labs is connected u do it").
- Master: take 2 (76.7 s). Its transcript matches the script word for word. Take 1 may have dropped "Editing" near the end.

## v8 voiceover (Ezra, eleven_v4), 2026-11-03
- 2 takes of the "Same face. Different cut." script at 1,074 credits each, 2,148 credits total. Generated with the client's full consent.
- Master: take 1 (71.5 s). Its transcript matches the script; the only differences are number and spelling normalisation.
