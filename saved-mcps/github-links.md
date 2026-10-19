# Saved GitHub links

Every repo you asked Claude to download or install, with how to install it.

| Repo | What it is | Install |
|---|---|---|
| [ruvnet/ruflo](https://github.com/ruvnet/ruflo) | Agent swarm orchestration for Claude Code. It's also an MCP server. | `npx ruflo@latest init wizard`, then `claude mcp add ruflo -- npx -y ruflo@latest mcp start` |
| [calesthio/OpenMontage](https://github.com/calesthio/OpenMontage) | Agentic video production: script, assets, edit, render. | `git clone https://github.com/calesthio/OpenMontage && cd OpenMontage && make setup`, then add API keys to `.env` (optional) |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | HeyGen's renderer: turns HTML/CSS/animation into MP4 video. Skills + CLI, not an MCP. | `npx -y skills add heygen-com/hyperframes --all --agent claude-code`, or `claude plugin marketplace add heygen-com/hyperframes` then `claude plugin install hyperframes@hyperframes` |
| [feitangyuan/onetake](https://github.com/feitangyuan/onetake) | Short 10–30s product motion films (skill). Noncommercial license. | Included in the `malek-video-skills` marketplace (below) |
| [pyang5166/gbro-collage-broll](https://github.com/pyang5166/gbro-collage-broll) | Turns a voice-over line into paper-collage B-roll. Its video step needs `GEMINI_API_KEY`. | Included in `malek-video-skills` |
| [JohnHeibel/ClaudeAnimationBase](https://github.com/JohnHeibel/ClaudeAnimationBase) | p5.js hand-painted cartoon kit starring Clawd. Saved as the `clawd-animation` skill. | Included in `malek-video-skills` |
| [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) | Film styles rendered in code. Downloads a ~200 MB style library on first use. | Included in `malek-video-skills` |

## Your own skill marketplace

The Hyperframes session bundled the five video tools above into a plugin marketplace in this repo. It's on the branch `claude/adoring-cori-3qlk2j`, so merge that branch into `main` first. Then, in Claude Code:

```
/plugin marketplace add malekessmat1-maker/general-workspace
/plugin install hyperframes@malek-video-skills
/plugin install onetake@malek-video-skills
/plugin install gbro-collage-broll@malek-video-skills
/plugin install clawd-animation@malek-video-skills
/plugin install lemo-opuscar@malek-video-skills
```

For claude.ai or Cowork, upload the skill ZIPs from `claude-skills-upload-bundle.zip` under **Settings → Capabilities → Skills**. That session sent you the bundle, and `scripts/build-skill-zips.sh` on that branch can rebuild it.
