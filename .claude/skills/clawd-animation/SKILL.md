---
name: clawd-animation
description: Make a short hand-painted cartoon video (p5.js + p5.brush, boiling ink lines, watercolour fills, no text) starring Clawd, the Claude mascot, or any character you design, rendered to MP4. Use when the user asks for a hand-drawn / painted / cartoon animation, a Clawd video, a character animation with emotions, costumes or dances, or mentions ClaudeAnimationBase. Not for kinetic typography, product promos or UI demos (use /hyperframes or /onetake).
license: MIT (kit by John Heibel, github.com/JohnHeibel/ClaudeAnimationBase)
---

# Clawd Animation (Claude Animation Base)

A starter kit for animating a character in [p5.js](https://p5js.org) and [p5.brush](https://github.com/acamposuribe/p5.brush). The whole kit ships in `kit/` next to this file.

## Workflow

1. **Make a project.** Copy the kit into a new folder where the user is working (lowercase, hyphens), leaving out `node_modules` and `out`:
   `mkdir -p <name> && cp -R "<skill base directory>/kit/." <name>/`
2. **Install.** In the project: `npm install`. You also need ffmpeg and Chrome or Chromium. `render.mjs` finds a Playwright-installed Chromium on its own; otherwise pass `--chrome=<path>` or set `CHROME_PATH`. If something is missing, tell the user rather than installing system software yourself.
3. **Read `<project>/ANIMATION_GUIDE.md` in full before you draw anything**, and look at `docs/emotions.jpg` and `docs/views.jpg`. The guide holds the rules (handmade, alive, one piece, no text, transitions always), the workflow and the full API for `src/clawd.js`, `src/core.js` and `src/timeline.js`.
4. **Storyboard first**, then build shot by shot in `src/scenes/` (`src/scenes/demo.js` is the example) and set the length and tempo in `src/config.js`.
5. **Check your own work** with contact sheets and frame strips as you go, from the project folder:
   `node render.mjs --sheet=0.5,1,1.5,2 --out=out/check/a.jpg`, `node render.mjs --strip=2.0:2.5 --out=out/check/strip.jpg`
6. **Render** with `node render.mjs --clip --out=out/video.mp4` and tell the user where the file is.

## Notes

- With no GPU, p5.brush watercolour fills render slowly (seconds per frame). On a headless or GPU-less machine add `--soft-gl`, and consider replacing watercolour fills with something lighter. With an NVIDIA GPU on headless Linux, try `--gpu-angle=gl-egl`.
- `studio.html` (opened in Chrome) scrubs through the video; `?loop=emotions` or `?loop=views` shows the model sheets.
- The user decides what the video is about; the guide decides how it's made. If they ask for something the rules forbid, do what they ask.
