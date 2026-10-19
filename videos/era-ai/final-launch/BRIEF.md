---
workflow: general-video
flow: automation
storyboard: no
message: "130 years of editing. One prompt. Edited by ERA."
destination: launch film + launch kit (YouTube, TikTok, Instagram Reels/feed, X, LinkedIn, Product Hunt)
aspect: "16:9 master, re-laid-out 9:16 and 1:1, 15 s teasers in 16:9 and 9:16"
length: "60 s hero (all three ratios), 15 s teasers"
resolution: "4K masters (3840x2160 / 2160x3840 / 2160x2160) + 1080p web versions"
fps: 24
language: en
audience: creators, YouTubers, podcasters, social teams, brands, agencies
---

# ERA AI: "130 Years of the Edit" (final launch film + kit)

The flagship launch film. It is posted as-is, so every frame was built, checked and re-rendered here.

## The product (from ../BRIEF.md, the only source of claims)
ERA AI (eraaistudio.vercel.app) is an AI motion and video-editing studio, powered by VIVI 2.0. You describe a video and ERA
generates it in a look you choose, or you upload raw clips and get back an edit with captions, motion graphics and brand colour.
Facts used on screen: 16 editing looks, 13 caption templates, 208 motion styles, three motion types (pop-ups, full motion, hybrid),
brand palettes (incl. "Ember"), exports in 16:9, 9:16 and 1:1, chat edits. Taglines: "Your idea in. A finished video out." ·
"Every motion type. One edit." · "Captions people actually read." · "Change anything. Just ask." · "Your style has DNA." · CTA "Start creating".
No customers, user counts, speed numbers or quotes are claimed anywhere (film or kit).

## Brand
Charcoal #12110F / near-black #0A0A0A, ERA orange #FF5A1F as the single accent (deep orange #B8340A for orange type on cream),
cream #F3F0E8. Bricolage Grotesque (display), Instrument Serif italic in orange on the key word of every line, Inter (UI), JetBrains Mono
(labels, timecodes). Mark = three stacked bars + an orange playhead; wordmark "era" + orange superscript "AI".

## Concept
"130 YEARS OF THE EDIT": editing has always been slow, from the first film in 1888 to tonight's all-nighter, and then the edit just happens.
The twist: the film you just watched was itself edited by ERA from one prompt. The whole piece is a single idea told in three acts
(history → ERA → reveal), and it ends where it began, on the 1888 garden, now captioned by ERA.

## Creative decisions (made here, final)
1. **Every era has its own aspect, grade, texture and sound, converging on now.** 1888 = sepia, iris-in, gate weave, flicker, dust and
   scratches, 4:3. 1948-1970 = 16 mm (silver B&W, then faded 1970 Ektachrome colour), 4:3, year stamp of each real source film.
   1980s = VHS (chroma bleed, scanlines, tracking band, PLAY/REW on-screen display, VCR counter), 4:3. Now = clean, cold, 16:9 full frame.
   Sound follows: projector whirr → splicer chunk → tape transport clunks and hiss → mouse clicks, pings and a ticking clock.
2. **Match cuts carry the history:** the 1888 frame shrinks into a strip of film and the strip runs up into the cutting room; the
   splicer blade lands on a white flash; the projector reel whips into the reel-to-reel tape; the CRT switches off to a single line and
   that line opens into the monstrous NLE timeline; the clock spins; then black, and the same line returns as ERA's orange playhead.
3. **The turn is silence.** 0.55 s of true digital silence, one orange playhead line draws across the frame, "What if the edit… /
   just happened?", the line folds into the ERA mark's playhead and the mark ignites on the drop.
4. **ERA in action is real footage transformed in place**, driven by one persistent glass prompt bar modelled on the site's real
   "Start creating" box (VIVI 2.0 chip, format chip, RAW CLIP → ✓ EDITED status). Each instruction is typed with key clicks and applied
   with an orange light-line wipe: add captions (Malek's real ERA output, four caption looks + "CAPTION LOOK 01-04/13"), make it
   cinematic (teal/orange grade, letterbox, title), make it pop (sticker, arrow, kinetic captions, text behind the skater: pop-ups,
   full motion and hybrid in one shot), now make it for TikTok (16:9 collapses into a 9:16 phone, then a 16:9 / 9:16 / 1:1 trio with the
   real ERA 16:9 crop), match my style (a Style DNA double helix made of the Ember palette scans the frame and the look follows it), and
   make the captions cleaner (a chat edit on Malek's real ERA restyle: heavy orange captions → clean white).
5. **Crescendo:** a tilted 3D wall of 27 edited outputs (graded stock loops, the real ERA clips and the real site UI captures) with the
   brief's numbers punched on the beat: 16 editing looks / 13 caption templates / 208 motion styles / 16:9 · 9:16 · 1:1.
6. **Climax:** a 2.5 s supercut accelerating from 6 frames to 2 frames a shot with one word per beat (captions. cinematic. pop. 9:16.
   your style. done.), a slam, then a hard cut to black.
7. **Twist:** typewriter "One more thing." over a heartbeat; the frame rewinds at high speed through THIS film (built from the draft
   render of this exact cut, per format), back through every era to the 1888 iris; the camera pulls back to reveal ERA's editor showing
   this film's real timeline (thumbnails and waveform taken from the draft render and score), the prompt "Make a film about 130 years of
   editing. End it with us." and "✓ EDITED BY ERA". Giant type on brass hits: "130 years of editing." / "One prompt." / "Edited by ERA."
   **The 1888 garden figures return** in the editor's viewer, now captioned by ERA: "the first moment."
8. **End card:** the editor flips away to a cream card; the mark forms (bars draw, playhead drops), the wordmark and orange "AI" arrive,
   "Your idea in. A finished video out.", and the orange "Start creating →" pill morphs into a dark "eraaistudio.vercel.app" pill.
9. **Score:** original, synthesised in numpy (scripts/make_score.py): sparse felt piano + era sound design (0-18 s), true silence (18.0-18.55 s),
   a 120 BPM groove with key-click typing and whooshes on every edit (21-45 s), risers into a slam with synth brass (45-47.5 s),
   heartbeat + typewriter + a tape rewind built from the film's own mix + three brass hits (47.5-55 s), warm major resolve with piano and
   a logo shimmer (55-60 s). Final mix -14 LUFS integrated, true peak ≤ -1 dBTP.
10. **Finishing:** one unified pass on every deliverable (scripts/finish.sh): warm halation on highlights, gentle vignette, fine grain,
    and a legal-range clamp so whites never clip; then two-pass loudnorm.
11. **Formats are re-laid-out, not cropped.** All scenes are written once with container-query layout (1 unit = 1 px of the short side) and
    re-composed per ratio: 9:16 puts archival plates in a tall 4:5 window near the top, Malek's captioned clips in a framed card with a
    blurred backdrop, letterbox becomes 4:5, the formats trio stacks, the editor stacks viewer / prompt / timeline, all type is re-set for the
    width, the prompt bar sits above the TikTok/Reels UI zone (bottom 20 % and right edge kept clear). 1:1 is a third layout.
12. **Vertical length:** the 9:16 cut keeps the full 60 s. Every beat survived the vertical re-layout and the score is cut to that
    timeline; a trimmed vertical would have meant a second score edit for no gain. The 15 s 9:16 teaser is the short-form option.
13. **4K:** vector type, UI and graphics are rendered natively at 4K (Chrome at 2x device scale via `--resolution`); footage is
    lanczos-upscaled 2x with a mild unsharp (archival only scaled, its softness is period-appropriate) and unified with grain in the
    finishing pass. 1080p versions are downscaled from the 4K masters.

## Teaser (15 s) cue sheet
0-3.2 history flash (1888 / 1970 / 1980s / 2026 + "Editing still takes forever.") · 3.2-5.0 the turn · 5.0-10.5 ERA (add captions,
make it cinematic, now make it for TikTok) · 10.5-12.5 editor: "One prompt." / "Edited by ERA." · 12.5-15 end card.

## Production
HyperFrames 0.8.177. Scene templates `src/scenes/*.tpl` → `scripts/build_comps.py` → `compositions/*.html`;
`scripts/build_index.py <hero|vertical|square|teaser|teaser-v>` writes `index.html` (+ `formats/<name>.html`) and the prompt-bar sub-composition.
Footage: `scripts/cut_footage.sh` (24 fps, per-era grades) and `scripts/upscale_4k.sh`. Twist assets: `scripts/make_twist_assets.py`.
Score: `scripts/make_score.py`. Finishing: `scripts/finish.sh`. Verification: `scripts/sheet.sh` + ffmpeg scans.
Nothing loads from the network at render time (fonts, GSAP and all media are local).
