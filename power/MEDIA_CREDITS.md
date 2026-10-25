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
