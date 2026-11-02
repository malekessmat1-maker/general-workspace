# Asset manifest

Originals: `assets/personal/_drive/` (personal, from Drive) and `assets/inbox/` (archival + references). They are never modified.
Working copies (rotated, HEIC→JPG, ≤2400 px): `public/media/drive/dNN.jpg`; archival: `public/media/archival/*.jpg`.

| slot | in film | source file | working copy | status |
|---|---|---|---|---|
| img05 childhood with twin | Act 2 0:20.4–0:28.6 | 20170806_183704_Original.jpg | d02 | used |
| img08 first trophy · Rackets Academy | Act 2 0:27.6–0:34.2 | 0a727a69-….JPG | d00 | used |
| img09 trophy on clay | Act 2 0:33.2–0:42 | IMG_0756_Original.HEIC | d07 | used |
| img04 night court | Act 3 0:39.6–0:50.9 | 1000006205.JPG | d01 | used (low-res) |
| img06 2024 J300 tournament | Act 3 0:50.4–0:58.9 | cf545ff1-…_Original.jpg (screenshot, cropped) | d14crop | used, rights unverified |
| img07 forehand on clay | Act 3 0:58.4–1:08 | IMG_4532.heic | d09 | used |
| vid02 treadmill video | Act 4 1:08–1:18 | — | — | **missing**; img12 stands in |
| img12 mirror, dark room | Act 4 1:08–1:18 | IMG_4485.heic | d08 | used |
| img01 gym with two friends | Act 4 1:17–1:26 | 411E0E2A-….JPG | d03 | used |
| img03 Supa Koto award | Act 5 1:29.4–1:36 | DSC_6327.JPEG | d05 | used |
| img13 graduation | Act 5 1:35.4–1:39.6 | IMG_6548.HEIC | d11 | used |
| img14 medal | Act 5 1:38.8–1:42 | E4975232-….JPG | d06 | used |
| img15 portrait | Act 6 2:02–2:07.6 (faint) | IMG_5225.HEIC | d10 | used |
| — | not used | IMG_7223.JPG, 7fa7f168-….JPG, IMG_9098_Original.jpg | d12, d04, d13 | left out on purpose |
| Archival founder photos (13) | Act 1 0:04–0:19 | assets/inbox/ | public/media/archival/ | preview only, rights not cleared |
| Reference videos (4 + 1) | none | assets/inbox/*.MP4 | — | style reference only |
| Website captures | Act 8 | assets/website/rec/ | assets/website/plates/ | own site |
| Score / SFX / ambience | all | production/audio/stem_*.wav | — | original, generated |
| Temp guide VO | all | production/voiceover/temp-guide/ | — | TEMP, must be replaced |

To swap a photo, replace the working copy `public/media/drive/dNN.jpg` (or change `src` in `src/media.js`) and re-render.
