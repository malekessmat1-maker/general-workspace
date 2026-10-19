# CREDITS: footage, code, fonts and sound

Every external source below was checked for its licence before use. Footage is muted in the film (all sound is original).
No YouTube, TikTok, film or TV material, no celebrities or identifiable public figures, no AI-generated images or video, no paid services.
No attribution is legally required for any of it, so the end card carries no credits line.

## Licences in short
- **Public domain (Internet Archive).** Each item's `licenseurl` field was read from `https://archive.org/metadata/<id>` and saved to
  `_src/archive/<id>.meta.json`. Two are US federal government works (US Army 1970, US Air Force 1961); two are Prelinger Archives
  educational films that the archive marks Public Domain; one is an 1888 film (Public Domain Mark 1.0). Note: the 1948 and 1954 Prelinger
  films carry their original copyright notice on the title card; the Prelinger Archives designate them public domain (their US copyright was
  not renewed). Only 0.5-1 s fragments of each are used and none of their titles, logos or narration.
- **Mixkit Stock Video Free License** (https://mixkit.co/license/#videoFree): free for commercial use, no attribution. Each clip's own page
  was fetched by `scripts/mixkit_verify.py` on 2026-10-19 and shows the "Stock Video Free License" label, not "Restricted" (results in
  `_src/mixkit_index/verified.json`, all 32 clips FREE).
- **ERA output**: the user's own ERA footage (`../concepts/_footage/`, Malek), used as-is (scaled / sped up only).
- **ERA website captures**: the user's own site (`../_capture/`), shown as cards on the wall.

## Public domain (Internet Archive)

| Source | Licence field | Used as (film time) |
|---|---|---|
| *Roundhay Garden Scene* (1888), Louis Le Prince. https://archive.org/details/roundhay-garden-scene-1888_202605 | Public Domain Mark 1.0 | h0-roundhay: cold open 0.3-3.0 s (original frames only, sepia), film-strip match cut 2.5-3.0 s, the editor viewer 50-55 s (the garden figures return, captioned by ERA), the rewind's landing, teaser 0-0.8 s, wall card "1888" |
| *Facts About Film* (1948), Atlanta Board of Education / International Film Bureau, Prelinger Archives. https://archive.org/details/FactsAboutFi | creativecommons.org/licenses/publicdomain | h1-strip (film strip, 3.0-3.62 s), h1-reel (hands on a reel, 4.75-5.25 s) |
| *Making Films That Teach* (1954), Encyclopaedia Britannica Films, Prelinger Archives. https://archive.org/details/MakingFi1954 | creativecommons.org/licenses/publicdomain | h1-moviola (editor at the Moviola, 3.62-4.25 s), h1-sync (hands on the synchroniser, 4.25-4.75 s) |
| *AFVN Radio and Television Station*, 8 Apr 1970, United States Department of the Army (National Archives ID 33569). https://archive.org/details/AFVNRadioAndTelevisionStationApril081970 | Public Domain Mark 1.0 (US government work) | h1-splice (soldier splicing news film, 5.25-6.25 s; teaser 0.8-1.4 s), h2-camera (TV studio cameras, 8.0-8.75 s), h2-studio (news desk, 8.75-9.75 s) |
| *The 16mm Motion Picture Projector: Care and Maintenance* (1961), United States Air Force training film TF 1-5421b. https://archive.org/details/16mmMoti1961 | creativecommons.org/licenses/publicdomain (US government work) | h1-spin (projector reel spinning, 6.25-7.0 s) |

## Mixkit (Mixkit Stock Video Free License, no attribution required)

| Mixkit id | Title | Page | Used as |
|---|---|---|---|
| 52198 | The camera gets closer to vintage reel-to-reel tape recorder… | https://mixkit.co/free-stock-video/the-camera-gets-closer-to-vintage-reel-to-reel-tape-recorder-placed-52198/ | h2-reels, tape era (7.0-8.0 s, REW 9.75-10.5 s; teaser 1.4-2.0 s), VHS-graded |
| 41643 | Experienced programmer working on a computer | https://mixkit.co/free-stock-video/experienced-programmer-working-on-a-computer-41643/ | h3-coder, now (12.6-13.3 s; teaser 2.0-2.4 s) |
| 41266 | Hands of a person typing on an editing keyboard | https://mixkit.co/free-stock-video/hands-of-a-person-typing-on-an-editing-keyboard-41266/ | h3-keys (13.3-13.9 s) |
| 25575 | Young very frustrated woman in front of her computer | https://mixkit.co/free-stock-video/young-very-frustrated-woman-in-front-of-her-computer-25575/ | h4-woman (14.5-15.5 s) |
| 28886 | Analog wall clock on a black background in a closed socket | https://mixkit.co/free-stock-video/analog-wall-clock-on-a-black-background-in-a-closed-28886/ | h4-clock at 6× (15.5-16.25 s) |
| 39841 | Young man working in an office overtime | https://mixkit.co/free-stock-video/young-man-working-in-an-office-overtime-39841/ | h4-overtime (16.25-17.25 s; teaser 2.4-3.2 s) |
| 28901 | Sand falling from an hourglass on a black background | https://mixkit.co/free-stock-video/sand-falling-from-an-hourglass-on-a-black-background-28901/ | h4-hourglass (17.25-17.9 s) |
| 39912 | Man traveling by motorcycle on an empty road | https://mixkit.co/free-stock-video/man-traveling-by-motorcycle-on-an-empty-road-39912/ | e2 raw + cinematic grade (24.5-28 s; teaser 6.8-8.6 s), wall card, supercut |
| 34382 | Boy doing a pirouette with a skateboard in a park | https://mixkit.co/free-stock-video/boy-doing-a-pirouette-with-a-skateboard-in-a-park-34382/ | e3 raw / speed-ramped edit / subject matte, reused from ../remarkable (28-31.5 s), wall card, supercut |
| 2686 | Preparing eggs with pepper | https://mixkit.co/free-stock-video/preparing-eggs-with-pepper-2686/ | e4 16:9 → 9:16 → 1:1 (31.5-35 s; teaser 8.6-10.5 s), supercut |
| 4344 | People dancing at a night club | https://mixkit.co/free-stock-video/people-dancing-at-a-night-club-4344/ | e5 raw → Ember (35-36.7 s) |
| 4026 | DJ playing music on stage | https://mixkit.co/free-stock-video/dj-playing-music-on-stage-4026/ | e5 second clip in the matched style (36.7-38.5 s), wall card |
| 1128 | Tracking shot of a person surfing waves | https://mixkit.co/free-stock-video/tracking-shot-of-a-person-surfing-waves-1128/ | wall card |
| 33898 | Silhouette of urban dancer in smoke | https://mixkit.co/free-stock-video/silhouette-of-urban-dancer-in-smoke-33898/ | wall card |
| 4244 | Fireworks over a city | https://mixkit.co/free-stock-video/fireworks-over-a-city-4244/ | wall card |
| 4401 | Crowds of people cross a street junction | https://mixkit.co/free-stock-video/crowds-of-people-cross-a-street-junction-4401/ | wall card |
| 2273 | Amateur basketball player doing a slam dunk | https://mixkit.co/free-stock-video/amateur-basketball-player-doing-a-slam-dunk-2273/ | wall card, supercut |
| 49645 | A young couple filming a video by the lake | https://mixkit.co/free-stock-video/a-young-couple-filming-a-video-by-the-lake-49645/ | wall card, supercut |
| 4231 | Pedestrian walk in Tokyo | https://mixkit.co/free-stock-video/pedestrian-walk-in-tokyo-4231/ | wall still, supercut |
| 2788 | Aerial view of a forest with cabins | https://mixkit.co/free-stock-video/aerial-view-of-a-forest-with-cabins-2788/ | wall still, supercut |
| 50267 | Natural landscape with a road at sunset | https://mixkit.co/free-stock-video/natural-landscape-with-a-road-at-sunset-50267/ | wall still, supercut |
| 4188 | Stage of an electronic music festival | https://mixkit.co/free-stock-video/stage-of-an-electronic-music-festival-4188/ | wall still, supercut |
| 40102 | Panorama from the window of an airplane at dusk | https://mixkit.co/free-stock-video/panorama-from-the-window-of-an-airplane-at-dusk-40102/ | wall still, supercut |
| 4118 | Chef in black suit cooking with fire | https://mixkit.co/free-stock-video/chef-in-black-suit-cooking-with-fire-4118/ | wall still, supercut |
| 452 | Man breakdancing | https://mixkit.co/free-stock-video/man-breakdancing-452/ | wall still, supercut |
| 1704 | Night sky with stars at a calm lake, time lapse | https://mixkit.co/free-stock-video/night-sky-with-stars-at-a-calm-lake-time-lapse-1704/ | wall still, supercut |
| 4185 | Audience of a music festival | https://mixkit.co/free-stock-video/audience-of-a-music-festival-4185/ | supercut (first shot) |
| 1127 | Person surfing | https://mixkit.co/free-stock-video/person-surfing-1127/ | supercut |
| 51297 | Talented dancers in a street choreography | https://mixkit.co/free-stock-video/talented-dancers-in-a-street-choreography-51297/ | supercut |
| 2915 | Soccer football player tries an overhead kick | https://mixkit.co/free-stock-video/soccer-football-player-tries-an-overhead-kick-2915/ | supercut |
| 4269 | Audience at a concert | https://mixkit.co/free-stock-video/audience-at-a-concert-4269/ | supercut |
| 4155 | People seeing fireworks in the beach | https://mixkit.co/free-stock-video/people-seeing-fireworks-in-the-beach-4155/ | supercut (final shot before the slam) |

Total: 32 Mixkit clips + 5 public-domain films. Raw downloads are in `_src/` (the Mixkit and 1888 files are hard links to the copies
already verified for ../remarkable, so they take no extra disk). Rejected candidates: Mixkit 41293, 41656, 24289, 39852 (framing did not
work), 41641, 51625 (not needed); 100888, 100891, 100892 (download refused, 403). Internet Archive items without a public-domain licence
field (e.g. "How to Use the Moviola", 1982; "A Film About Film Editing", 1974; Periscope Film uploads) were not used.

## ERA material (the user's own)
| File | Used as |
|---|---|
| f00-raw-slow.mp4 (Malek, raw) | e1 raw clip (21.0-21.95 s), teaser A |
| f03-looks.mp4 (four caption looks), at 1.6× | e1 captioned edit (21.7-24.5 s), teaser A, wall card |
| f04-askedit.mp4 (heavy → clean captions) | e6 chat edit (38.5-41.5 s) |
| f07-youtube.mp4 (16:9 crop) | e4 16:9 frame of the trio |
| f07-tiktok.mp4 (9:16 crop) | wall tall card |
| f09-neon.mp4, f10-mono.mp4 | wall cards |
| f01-graded / f02-rawwipe | cut but not used in the final edit |
| ../_capture/hero.png, section-02/06/08.png (site UI) | wall cards |

## Code, fonts, tools
| Asset | Licence |
|---|---|
| HyperFrames 0.8.177 (render engine) | per its package licence |
| GSAP 3 (`assets/vendor/gsap.min.js`, copied from ../remarkable) | GSAP Standard "no charge" licence |
| Bricolage Grotesque, Instrument Serif (italic), Inter, JetBrains Mono (`assets/fonts`, copied from ../remarkable) | SIL Open Font License 1.1 |
| FFmpeg (grading, upscale, finishing, loudness) | LGPL/GPL tool, not distributed |

## Music and sound
Original. Every note and effect (felt piano, pads, 120 BPM drums and bass, synth brass, risers, whooshes, projector, splicer, tape
transport and hiss, mouse and keyboard clicks, pings, clock, heartbeat, typewriter, logo shimmer) is synthesised by
`scripts/make_score.py` (numpy; instrument library adapted from ../remarkable/scripts/make_track.py). The rewind is the film's own mix
reversed and sped up. No third-party audio, no stock music, footage audio unused.
