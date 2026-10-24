# Era AI: "Unedited"

A 58-second film about a problem nearly every creator has: you film something good, and it sits unedited for days because the edit takes all night. Era is the answer.

| File | What it is |
|---|---|
| `era-unedited-16x9.mp4` | 1920×1080 master (YouTube, X, LinkedIn, website) |
| `template.html` | HyperFrames source. `scripts/build.py` writes `landscape/` |
| `scripts/make_track.py` | The soundtrack: 100 BPM in A minor, piano that builds into a full beat; every scene starts on a bar |

## Story (bar = 2.4 s)

| Time | Beat |
|---|---|
| 0–4.8 | A real, unedited GoPro clip. "You filmed something *good.*" |
| 4.8–9.6 | It lands in a wall of clips marked "Unedited · 63 days", and the counters keep climbing. "Then it *waited.*" |
| 9.6–16.8 | "Not because the idea was bad." / "Because the edit takes *all night.*" A checklist (cut, captions, colour, titles, three exports) while a clock runs from 9 PM to 2:47 AM |
| 16.8–21.6 | The frame freezes and turns grey. "So the idea goes *cold.*" Posted: never |
| 21.6–26.4 | **56%** of creators say AI saves them 30+ minutes on every video (Adobe Express survey). "The idea was never the problem. *The edit was.*" |
| 26.4–28.8 | "What if the edit came back *finished?*" |
| 28.8–33.6 | **Drop.** An orange scan line wipes the raw clip into the finished edit: stabilised, graded and slowed, with a title and karaoke captions. ✓ Captions ✓ Colour ✓ Motion |
| 33.6–38.4 | "Every format. *Same edit.*" The edit plays at 9:16, 1:1 and 16:9 (the wide frames use a widescreen cut of the same edit) |
| 38.4–48 | The real eraaistudio.vercel.app: hero, composer, caption templates, looks, edit blueprint, real samples |
| 48–52.8 | "You make the idea. Era makes the *edit.*" |
| 52.8–58 | Logo → "Take the free style test" · About 2 minutes · eraaistudio.vercel.app |

## What's real
- **Footage:** public-domain and CC0 clips from the Internet Archive (credits below). The "raw clip" is an unedited GoPro surfskate ride. The finished edit was actually made from these clips: kinocut stabilised the rides, then FFmpeg added a cinematic grade and motion-interpolated slow motion and cut them together with two sunsets. It's labelled *Illustrative edit* on screen because Era itself didn't produce it. No faces appear in the footage used.
- **Product shots:** screenshots of the live site, captured on 2026-10-19 with the Playwright MCP.
- **Statistic:** "56% of creators save over 30 minutes per video with AI." [Adobe Express survey, 384 US video creators, Dec 1–5 2025](https://www.adobe.com/express/learn/blog/ai-video-tools).
- **Product claims** (13 caption templates, 16 looks, 208 motion styles, a free 2-minute style test): taken word for word from the live site.

## Footage credits (none require attribution; listed as a courtesy)
| Clip | Source | Licence |
|---|---|---|
| Surfskating #2, A Barceloneta desde el Forum (Road Movie Pals) | [archive.org/details/SurfskatingBarcelonetadesdeForum2](https://archive.org/details/SurfskatingBarcelonetadesdeForum2) | Public Domain Mark 1.0 |
| Aerial view of a sunrise over a dark hill (bellergy) | [archive.org/details/Aerial_view_of_a_sunrise_over_a_dark_hill](https://archive.org/details/Aerial_view_of_a_sunrise_over_a_dark_hill) | CC0 1.0 |
| Tagaytay Sunset (germaeanne) | [archive.org/details/TagaytaySunset](https://archive.org/details/TagaytaySunset) | Public Domain Mark 1.0 |
| Drone view above the Highlands of Scotland (Kai Miano), one grid still | [archive.org/details/DroneViewAboveADesertLandscapeOfTheHighlandsInScotland](https://archive.org/details/DroneViewAboveADesertLandscapeOfTheHighlandsInScotland) | CC0 1.0 |

## Rebuild
```bash
python scripts/make_track.py        # needs numpy
python scripts/build.py
(cd landscape && npx hyperframes render -q high -o ../out/raw-16x9.mp4)
uvx --from kinocut kino normalize-audio out/raw-16x9.mp4 -l -14 --true-peak-dbtp -1 --fade-seconds 0 -o out/norm.mp4
ffmpeg -i out/norm.mp4 -c:v copy -af volume=-1.2dB -c:a aac -b:a 256k -movflags +faststart era-unedited-16x9.mp4   # -15 LUFS, -2 dBTP
```
