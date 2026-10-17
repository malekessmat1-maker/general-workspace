# general-workspace
General-purpose workspace for Claude Code: coding, research, automation, experiments, and complex projects.

## Video & animation skills

This repo bundles these skills in `.claude/skills/`:

| Plugin | Skills | Source | License |
|---|---|---|---|
| `hyperframes` | `/hyperframes` router + 20 workflow and domain skills | [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | Apache-2.0 |
| `onetake` | `/onetake` | [feitangyuan/onetake](https://github.com/feitangyuan/onetake) | PolyForm Noncommercial (no commercial use) |
| `gbro-collage-broll` | `/gbro-collage-broll` | [pyang5166/gbro-collage-broll](https://github.com/pyang5166/gbro-collage-broll) | MIT |
| `clawd-animation` | `/clawd-animation` | [JohnHeibel/ClaudeAnimationBase](https://github.com/JohnHeibel/ClaudeAnimationBase) | MIT |
| `lemo-opuscar` | `/lemo-opuscar` | [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) | MIT |

### Claude Code in this repo (including cloud sessions)

Nothing to do: project skills in `.claude/skills/` load automatically.

### Claude Code anywhere else (and Cowork)

Add this repo as a plugin marketplace, then install what you want:

```
/plugin marketplace add malekessmat1-maker/general-workspace
/plugin install hyperframes --marketplace malekessmat1-maker/general-workspace
/plugin install onetake --marketplace malekessmat1-maker/general-workspace
/plugin install gbro-collage-broll --marketplace malekessmat1-maker/general-workspace
/plugin install clawd-animation --marketplace malekessmat1-maker/general-workspace
/plugin install lemo-opuscar --marketplace malekessmat1-maker/general-workspace
```

From a shell: `claude plugin marketplace add malekessmat1-maker/general-workspace`, then `claude plugin install <name>@malek-video-skills`. If the repo is private, the machine needs GitHub access to it.

### Claude chat and Cowork on claude.ai / the desktop app

Build one ZIP per skill and upload each in **Settings → Capabilities → Skills → Upload skill**:

```
scripts/build-skill-zips.sh   # writes dist/skills/<skill>.zip
```

Uploaded skills work in chat and Cowork. Most of these skills render video with Node, ffmpeg and a headless browser, so they work best in Cowork or Claude Code, where Claude has a full computer. In chat they can plan and write the compositions, but rendering depends on what the code-execution sandbox allows.
