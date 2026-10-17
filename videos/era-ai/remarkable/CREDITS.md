# CREDITS: footage sources and licences

Every clip below is downloaded by `scripts/fetch_footage.sh`, trimmed and graded by `scripts/cut_footage.sh`, and is **muted** in the film.
All footage is licensed for free commercial use and **no attribution is legally required** for any of it, so the end card carries no credits line.

## Licences
- **Mixkit Stock Video Free License** (https://mixkit.co/license/#videoFree): free for commercial and non-commercial use, no attribution required. Each clip's own page was fetched by `scripts/mixkit_verify.py` (results in `_src/mixkit_index/verified.json`): the page has to show that clip's media and carry the "Mixkit Stock Video Free License" label and **not** the "Mixkit Restricted License". Clips under the Restricted License (12 first-pass picks, including 45033, 22427, 49231, 46353, 36924, 48509, 8843, 17450, 47555, 14084, 49334 and 48495) were rejected and replaced. Mixkit has no "attribution required" tier.
- **Public domain** (Internet Archive): a US federal government work (National Archives) and an 1888 film whose copyright term has long expired (archive.org marks it with the Public Domain Mark 1.0). Only the original 1888 frames are used; the uploader's added title cards are not.
- **ERA output** (the user's own footage): `../concepts/_footage/f03-looks.mp4` and `f07-tiktok.mp4` (Malek, ERA caption looks and the 9:16 crop), used in Frame 7 (27-29 s) and on the card wall.
- **Light leaks**: synthesised by `scripts/make_leak.py`. No stock overlay is used.

## Public domain (Internet Archive)

| Source | Licence | Used as |
|---|---|---|
| *Apollo (11) Spacecraft #107, Saturn V Rocket, AS-506, Launch and Tracking*, 16 July 1969 (National Archives / FedFlix): https://archive.org/details/255-s-4655 | Public domain (US government work) | m02-apollo (montage 2.5 s, ignition, source 4:21); t6-rocket (Frame 9, 31.5-34 s, liftoff, source 4:26); climax; card wall; camera-roll mosaic |
| *Roundhay Garden Scene* (1888), Louis Le Prince: https://archive.org/details/roundhay-garden-scene-1888_202605 | Public domain (Public Domain Mark 1.0) | c00-roundhay (cold open, 0-2 s) |

## Mixkit (Mixkit Stock Video Free License, no attribution required)

| Mixkit id | Title | Source page | Used as |
|---|---|---|---|
| 21617 | Earth globe rotating on a dark background | https://mixkit.co/free-stock-video/earth-globe-rotating-on-a-dark-background-21617/ | m01 globe (cold-open montage, 2.0 s) |
| 4269 | Audience at a concert | https://mixkit.co/free-stock-video/audience-at-a-concert-4269/ | m03 concert audience (montage 3.0 s); climax |
| 34382 | Boy doing a pirouette with a skateboard in a park | https://mixkit.co/free-stock-video/boy-doing-a-pirouette-with-a-skateboard-in-a-park-34382/ | m04 skate (montage 3.5 s); t1-skate-raw / t1-skate-edit + subject matte (Frame 4, 18-21 s); card wall; climax |
| 2686 | Preparing eggs with pepper | https://mixkit.co/free-stock-video/preparing-eggs-with-pepper-2686/ | m05 pepper-ring eggs (montage 4.0 s); t3-cook raw + graded in the 9:16 phone (Frame 6, 24-27 s); climax |
| 33898 | Silhouette of urban dancer in smoke | https://mixkit.co/free-stock-video/silhouette-of-urban-dancer-in-smoke-33898/ | m06 dancer (montage 4.5 s); card-wall poster |
| 2374 | DSRL camera shutter opening and closing | https://mixkit.co/free-stock-video/dsrl-camera-shutter-opening-and-closing-2374/ | m07 camera shutter (montage 5.0 s) |
| 1128 | Tracking shot of a person surfing waves | https://mixkit.co/free-stock-video/tracking-shot-of-a-person-surfing-waves-1128/ | m08 surfer (montage 5.5 s); card-wall poster |
| 4401 | Crowds of people cross a street junction | https://mixkit.co/free-stock-video/crowds-of-people-cross-a-street-junction-4401/ | m09 street crossing (montage 6.0 s); card-wall poster |
| 2273 | Amateur basketball player doing a slam dunk | https://mixkit.co/free-stock-video/amateur-basketball-player-doing-a-slam-dunk-2273/ | m10 dunk (montage 6.5 s); climax |
| 4185 | Audience of a music festival | https://mixkit.co/free-stock-video/audience-of-a-music-festival-4185/ | q1 festival crowd (montage 7.0 s); climax |
| 452 | Man breakdancing | https://mixkit.co/free-stock-video/man-breakdancing-452/ | q2 breakdancer (montage 7.25 s); climax |
| 2915 | Soccer football player tries an overhead kick | https://mixkit.co/free-stock-video/soccer-football-player-tries-an-overhead-kick-2915/ | q3 overhead kick (montage 7.5 s); climax |
| 50551 | A young man raises his professional camera to take a picture of a waterfall | https://mixkit.co/free-stock-video/a-young-man-raises-his-professional-camera-to-take-a-50551/ | q4 photographer (montage 7.625 s) |
| 49645 | A young couple filming a video by the lake | https://mixkit.co/free-stock-video/a-young-couple-filming-a-video-by-the-lake-49645/ | m11 couple filming (montage 7.75 s); climax |
| 4244 | Fireworks over a city | https://mixkit.co/free-stock-video/fireworks-over-a-city-4244/ | m12 fireworks (montage 7.875 s); card-wall poster |
| 39841 | Young man working in an office overtime | https://mixkit.co/free-stock-video/young-man-working-in-an-office-overtime-39841/ | w1 overtime, head in hands (the wall, 10-11.5 s) |
| 1781 | Typing on a laptop, close up. | https://mixkit.co/free-stock-video/typing-on-a-laptop-close-up-1781/ | w2 typing (the wall, 11.5-12.5 s) |
| 28886 | Analog wall clock on a black background in a closed socket | https://mixkit.co/free-stock-video/analog-wall-clock-on-a-black-background-in-a-closed-28886/ | w3 wall clock at 6x (the wall, 12.5-13.5 s) |
| 25575 | Young very frustrated woman in front of her computer | https://mixkit.co/free-stock-video/young-very-frustrated-woman-in-front-of-her-computer-25575/ | w4 frustrated at laptop (the wall, 13.5-14.25 s) |
| 28901 | Sand falling from an hourglass on a black background | https://mixkit.co/free-stock-video/sand-falling-from-an-hourglass-on-a-black-background-28901/ | w5 hourglass (the wall, 14.25-15 s) |
| 39912 | Man traveling by motorcycle on an empty road | https://mixkit.co/free-stock-video/man-traveling-by-motorcycle-on-an-empty-road-39912/ | t2 motorcycle, raw + graded (Frame 5, 21-24 s); card wall; climax |
| 4026 | DJ playing music on stage | https://mixkit.co/free-stock-video/dj-playing-music-on-stage-4026/ | t5-crowd-a DJ stage (Frame 8, 29-30.5 s) |
| 4344 | People dancing at a night club | https://mixkit.co/free-stock-video/people-dancing-at-a-night-club-4344/ | t5-crowd-b nightclub (Frame 8, 30.5-31.5 s); climax |
| 1127 | Person surfing | https://mixkit.co/free-stock-video/person-surfing-1127/ | climax supercut |
| 4118 | Chef in black suit cooking with fire | https://mixkit.co/free-stock-video/chef-in-black-suit-cooking-with-fire-4118/ | climax supercut |
| 51297 | Talented dancers in a street choreography | https://mixkit.co/free-stock-video/talented-dancers-in-a-street-choreography-51297/ | climax supercut |
| 4231 | Pedestrian walk in Tokyo | https://mixkit.co/free-stock-video/pedestrian-walk-in-tokyo-4231/ | climax supercut |
| 2788 | Aerial view of a forest with cabins | https://mixkit.co/free-stock-video/aerial-view-of-a-forest-with-cabins-2788/ | climax supercut |
| 50267 | Natural landscape with a road at sunset | https://mixkit.co/free-stock-video/natural-landscape-with-a-road-at-sunset-50267/ | climax supercut |
| 4188 | Stage of an electronic music festival | https://mixkit.co/free-stock-video/stage-of-an-electronic-music-festival-4188/ | climax supercut |
| 40102 | Panorama from the window of an airplane at dusk | https://mixkit.co/free-stock-video/panorama-from-the-window-of-an-airplane-at-dusk-40102/ | climax supercut |
| 1704 | Night sky with stars at a calm lake, time lapse | https://mixkit.co/free-stock-video/night-sky-with-stars-at-a-calm-lake-time-lapse-1704/ | climax supercut |
| 4155 | People seeing fireworks in the beach | https://mixkit.co/free-stock-video/people-seeing-fireworks-in-the-beach-4155/ | climax supercut (final slam, 39.5 s) |

Total: 33 Mixkit clips + 2 public-domain archive films = 35 stock sources, plus 2 of the user's own ERA clips. The camera-roll mosaic (8-10 s) uses stills of the same clips.

## Not used / not reachable
- Wikimedia Commons: the API was rate-limited from this machine (HTTP 429), so no Commons media is used.
- Pexels / Pixabay: blocked (403). No YouTube, TikTok, Instagram, Pinterest, film or TV sources. No celebrities or identifiable public figures.

## Music and sound
All music and SFX are synthesised from scratch by `scripts/make_track.py` (numpy). No third-party audio. Stock footage audio is not used.
