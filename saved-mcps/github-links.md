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

## Image and video tools (added 2026-10-19)

Cost key: **FREE** = no paid service needed. **FREE TIER** = needs a key, but the provider has a free tier. **PAID** = needs a paid account.

| Repo | What it does | MCP? | Cost | Install / run |
|---|---|---|---|---|
| [tashfeenahmed/freellmapi](https://github.com/tashfeenahmed/freellmapi) | Pools the free tiers of 34 AI providers behind one OpenAI-style endpoint, with a dashboard | Yes (HTTP, `localhost:3001/mcp`) | FREE (optional $19/yr premium) | `curl -fsSL https://freellmapi.co/install.sh \| bash` (Docker) or `npm install && npm run dev` |
| [shinpr/mcp-image](https://github.com/shinpr/mcp-image) | Makes and edits images, improving your prompt first | Yes | FREE TIER (Gemini key) | `npx -y mcp-image` with `GEMINI_API_KEY` |
| [somacoffeekyoto/imgx-mcp](https://github.com/somacoffeekyoto/imgx-mcp) | Makes and edits images with undo/redo history | Yes | FREE TIER (Gemini key) | `npx --package=imgx-mcp -y imgx-mcp` with `GEMINI_API_KEY` |
| [satomic/Azure-AI-Image-Editor-MCP](https://github.com/satomic/Azure-AI-Image-Editor-MCP) | Makes and edits images with FLUX on Azure | Yes | PAID (Azure) | clone, `pip install -r requirements.txt`, `python src/mcp_server.py` |
| [AceDataCloud/FluxMCP](https://github.com/AceDataCloud/FluxMCP) | Makes and edits images with Flux | Yes (hosted URL too) | PAID (AceDataCloud credits) | `uvx mcp-flux-pro` or the hosted `https://flux.mcp.acedata.cloud/mcp` |
| [bhouston/mcp-server-text-editor](https://github.com/bhouston/mcp-server-text-editor) | View, create and edit files | Yes | FREE | `npx -y mcp-server-text-editor` |
| [MiniMax-AI/cli](https://github.com/MiniMax-AI/cli) | MiniMax command line: chat, image, Hailuo video, voice | No (CLI + skill) | PAID (MiniMax Token Plan) | `npm i -g mmx-cli && mmx auth login` |
| [huytranvan2010/AI-auto-generate-video](https://github.com/huytranvan2010/AI-auto-generate-video) | Turns an article into a 9:16 short video (HyperFrames + local voice) | No (Claude Code skill) | FREE (needs a local OmniVoice server) | `npm install`, then `/create-template-video <url>` in Claude Code |
| [Forget-C/Jellyfish](https://github.com/Forget-C/Jellyfish) | Web studio for AI short dramas, shot by shot | No (web app) | PAID (image/video APIs, OpenAI by default) | `docker compose ... up` (see repo) |
| [jd-opensource/JoyAI-Video-Edit](https://github.com/jd-opensource/JoyAI-Video-Edit) | Edits live or uploaded video from a text instruction | No (web app) | FREE, but needs a 32–48 GB GPU and a ~51 GB download | conda + `pip install`, `bash run_server.sh`; or the [online demo](https://huggingface.co/spaces/wxDai/joyai-video-edit) |
| [DataAnts-AI/CutScript](https://github.com/DataAnts-AI/CutScript) | Descript-style editor: edit the transcript to cut the video | No (desktop app) | FREE (optional Ollama/OpenAI/Claude) | `npm install`, `pip install -r backend/requirements.txt`, `npm run dev` |
| [KyaniteLabs/kinocut](https://github.com/KyaniteLabs/kinocut) | 203 FFmpeg video-editing tools for AI agents | Yes | FREE | `uvx --from kinocut kino --mcp` |
| [burningion/video-editing-mcp](https://github.com/burningion/video-editing-mcp) | Uploads, searches and auto-edits video on Video Jungle | Yes | PAID (6 free videos) | `uvx video-editor-mcp <VJ_API_KEY>` |
| [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) | Main Blender connector: Claude builds 3D scenes, materials, cameras and renders in Blender | Yes | FREE (needs Blender, free) | `uvx mcp-for-blender setup`, then open Blender |
| [rodneymbrown1/MCP-blender-video-editor](https://github.com/rodneymbrown1/MCP-blender-video-editor) | Turns a voice script into a slide video rendered in Blender | Yes | FREE (needs Blender) | `uv sync`, install `addon.py` in Blender |
| [aditya2755/video-edit-mcp](https://github.com/aditya2755/video-edit-mcp) | Basic MoviePy edits plus YouTube download | Yes | FREE | `uvx --python 3.11 video-edit-mcp` |
| [Breakthrough/PySceneDetect](https://www.scenedetect.com/) | Automatic shot & cut boundary detection (integrated into Era AI `transcribe.py` + reference video cloner) | CLI / Python | FREE | `pip install scenedetect[opencv]` |
| [anil-matcha/open-generative-ai](https://github.com/anil-matcha/open-generative-ai) | Curated list of open-source generative video/audio/editing tools — filtered by the 3-Rule Test (1. Helps Era, 2. Makes it better, 3. Costs less / $0) | Curated list | FREE | Top 3-rule picks integrated: `PySceneDetect`, `faster-whisper`, `Remotion`, `Kinocut` (203 FFmpeg MCP tools), `OpenMontage`. Paid cloud video APIs (e.g. Motion MCP `$0.03/credit`, Runway, Sora, Kling cloud) were excluded to keep costs at `$0`. |
| [topics/non-linear-editor](https://github.com/topics/non-linear-editor) | A GitHub topic page (a list of repos, nothing to install). Top picks: [jub0t/Concat](https://github.com/jub0t/Concat) (local CapCut alternative with MCP) and [WeftCut/WeftCut](https://github.com/WeftCut/WeftCut) (AI editor with MCP). Avoid the Shotcut/Lightworks "download" pages listed there; they look like spam. | — | — | — |

