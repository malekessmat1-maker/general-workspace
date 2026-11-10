# Licences and sources — POWER "THIS VIDEO DOESN'T EXIST YET"

| Asset | Source | Licence | Notes |
|---|---|---|---|
| Courier Prime (Regular, Bold) | github.com/google/fonts `ofl/courierprime` | SIL Open Font License 1.1 (`assets/fonts/OFL-CourierPrime.txt`) | screenplay page, labels, RENDER readout, email |
| Fraunces (variable, roman + italic) | github.com/google/fonts `ofl/fraunces` | SIL Open Font License 1.1 (`assets/fonts/OFL-Fraunces.txt`) | titles, wordmark, domain; set with its opsz / SOFT axes |
| GSAP 3 (`vendor/gsap.min.js`) | gsap.com | GSAP Standard "no charge" licence | used only as the paused master clock |
| Footage | POWER's own portfolio, `../POWER-LAUNCH-FILM/assets/portfolio/` | client-owned | v2: iman-edit, eric-edmonds, luke-podcast, mg-thumbnail-design, luke-edit, robert-doc (panels); level-complex, mg-thumbnail-design, podcast-neon, luke-edit (montage); chess-3d graded warm (held shot). v1 also used level-medium. None of the forbidden clips. |
| Voice-over | `production/vo/VO-eleven.mp3` (ElevenLabs, voice "Kai"), supplied by the client | client account | split into 11 lines by `src/cues.py` |
| SFX | client pack `POWER_SFX_BOT_CLAUDE_PACK`, placed by its own engine | client-owned | see `production/sfx_plan.json`, `production/sfx_skip_report.md` |
| Score, room tone, pencil foley | original numpy synthesis, `src/music.py` | original work for this film | nothing sampled |
| Paper, desk, pencil, brush, props, light, grain, bokeh | original procedural textures, `src/textures.py` | original work for this film | nothing fetched |
| Storyboard drawings, P-mark construction | original, `src/sketches.js` + `src/pencil.js` | original work for this film | P-mark geometry from the brief |
| Oak desk photograph (`assets/tex/Wood049.jpg`) | ambientcg.com, asset Wood049 (1K colour map) | CC0 1.0 | v3: tiled and re-tinted as the desk |
| Paper photograph (`assets/tex/Paper001.jpg`) | ambientcg.com, asset Paper001 | CC0 1.0 | v3: script page, storyboard sheet, timeline strip, panels |
| Kraft paper photograph (`assets/tex/Paper005.jpg`) | ambientcg.com, asset Paper005 | CC0 1.0 | v3: the folder under the script |
| Caveat (variable) | github.com/google/fonts `ofl/caveat` | SIL Open Font License 1.1 (`assets/fonts/OFL-Caveat.txt`) | v3: handwritten margin notes, sticky notes, sign-off |

v3 footage: iman-edit, eric-edmonds, luke-podcast, mg-thumbnail-design, luke-edit, robert-doc (panels); level-complex, mg-thumbnail-design, level-medium, podcast-neon (16:9 montage); podcast-neon, luke-type3, eric-edmonds, luke-edit (9:16 montage); chess-3d (held shot). All clips get one baked grade (src/prep.py GRADE).
Still procedural in v3: pencil, brush, mug, ruler, eraser, tape, sticky notes, window-light gobo, grain, bokeh; pencil tooth.

Not used: Montserrat, Anton, Archivo Black; mrbeast-retention, mg-click-story, mg-curiosity-gap, mg-thumbnail-wall, mg-youtube-3d.
