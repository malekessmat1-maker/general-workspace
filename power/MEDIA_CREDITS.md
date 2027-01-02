# Demo media credits

All footage in `public/media/` comes from [Mixkit](https://mixkit.co) clips released under the
[Mixkit Stock Video Free License](https://mixkit.co/license/#videoFree) (commercial use allowed, no
attribution required; clips may not be redistributed as standalone files). Clips under Mixkit's
*Restricted* licence were deliberately not used. POWER cut, graded, captioned and composited these
clips into the demo edits below; they are labelled on the site as demo edits, never as client work.
No footage was taken from YouTube, TikTok or Twitch creators.

| Demo edit | Source clips (Mixkit ID) |
| --- | --- |
| `yt-edit.*`, `yt-clean.*`, `yt-raw.*`, `strip-yt-edit.jpg` — YouTube video edit | Youtuber vlogging in his studio #41272 · Vlogger recording with his camera #41269 · Turning off a DSLR camera #41282 · YouTube editing on a workstation #41274 |
| `stream-short.*` — Stream → Shorts | Young man playing an online video game #43532 · Man playing online with his friends #43599 · Face of a man playing online #43598 |
| `food-short.*`, `food-short-still.jpg` — TikTok food creator | A young woman captured eating Ramen #51257 · A young woman playfully poses to the mobile camera #51252 |
| `gaming-montage.*`, `strip-gaming-montage.jpg` — Stream to montage | Group of friends playing together online #43524 · Hands of a man playing on a computer #43527 · Concentrated gamers playing together #43538 · #43599 · Man playing an online video game #43526 |
| `vlog-street.*` — Raw to cinematic | Recording a blog girl walking down the street #34468 |
| `stream-bg.*` (stream alerts demo), `facecam.jpg` | #43532 · #43598 |
| `hook-still.jpg` (hook variations) | #51257 |
| `phone-dance.jpg`, `phone-cloud.jpg` | Two girls dancing in a colorful spot #42320 · Girl with an umbrella among cotton clouds #42309 |
| `cards/edit-a.jpg`, `cards/edit-b.jpg`, `cards/edit-c.jpg` (hero cards) | Graded stills from #41272, #43524, #34468 |

`studio-intro.jpg` and `studio-intro-dark.jpg` (the 3D channel intro) are stills rendered from the site's own real-time
3D scene (`src/components/home/sections/media/Studio3DScene.tsx`).

The edits are produced by `scripts/demo-edits/build.py` (ffmpeg + Pillow): segment cuts, ease-out
punch-in zooms, grades, xfade transitions, word-by-word captions and motion graphics.

## Real edits (`public/media/real/`)

Finished edits cut by POWER, shown in Selected Work, the before/after slider, About, Services, the portal preview and the hero cards. The talking-head pieces are **spec edits** of publicly available interviews and podcasts — they are labelled on the site as spec edits, never as client work; the footage belongs to its original creators.

| Files | Piece |
| --- | --- |
| `iman-luxury.*`, `iman-raw.*`, `iman-edit.*`, `strip-iman.jpg`, `card-edit-a.jpg`, `card-edit-c.jpg` | Luxury talking-head edit (and its raw recording for the before/after) |
| `robert-doc.*`, `robert-raw.*`, `robert-edit.*`, `card-edit-b.jpg` | Financial documentary edit (B-roll inside it: Mixkit Free License) |
| `mrbeast-retention.*`, `phone-b.jpg`, `hook-still.jpg` | High-retention short (B-roll: Mixkit Free License) |
| `luke-podcast.*`, `luke-raw.*`, `luke-edit.*`, `phone-a.jpg` | Podcast clip → Short (B-roll: Mixkit Free License) |
| `luke-type3.*`, `phone-c.jpg` | Type 3 hybrid edit |
| `podcast-neon.*` | Neon podcast story (with sound design) |
| `eric-edmonds.*` | Masterclass intro — Eric Edmonds (with sound design) |
| `level-medium.*`, `level-complex.*` | Medium and Complex cuts of the Iman Gadzhi interview (the before/after level picker and the style test; Light is `iman-edit.*`) |
| `chess-3d.*`, `chess-still.jpg` | Puppeteer — Blender 3D film (POWER original) |
| `mg-*.mp4/.webm/.jpg` | Five motion-graphics pieces cut from POWER's motion reel |

`*.mp4` / `*.webm` are muted card loops; `*-full.mp4` are the full edits with sound, played in the work modal.

`btb-ep2.*` (in `public/clips/`, served by the site itself) and `media/real/btb-ep2.jpg`: Behind the Business, Episode 2 — a POWER podcast edit (cold open 0:36–0:50 as the card loop, first minute with sound in the work modal).
