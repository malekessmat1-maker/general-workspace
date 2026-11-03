# V8 footage log: real archival, history of the cut

Sourced from archive.org on 2026-11-03 for `production/scripts/SCRIPT-V8-HISTORY-OF-THE-CUT.md`. These are sources only; nothing is edited yet.

- **Clips:** `assets/v8/archival/`, H.264 at 24 fps and at most 720p (native resolution where the source is lower), no audio, CRF 20–27.
- **Full masters:** fetched into `/dev/shm`, or read from archive.org with HTTP range requests (the 1080p and 2K masters), then deleted.
- **Tools:** `src/v8/ia.py` searches archive.org and lists files; `src/v8/cut_v8.sh` cuts a clip and logs it to `src/v8/clips.tsv`.
- **Contact sheets:** one per source in `production/contact-sheets/v8-sources/`, each checked by eye.
- **Licence register:** rows `V8A01`–`V8A76`.

| # | clip | source (identifier) | in–out (s) | res | content | licence status |
|---|---|---|---|---|---|---|
| 1 | `kul-soup` | [Kuleshov](https://archive.org/details/Kuleshov) | 81.92–84.84 | 1280×720 | the bowl of soup | PD footage / compilation CC BY-NC-ND |
| 2 | `kul-face-1` | [Kuleshov](https://archive.org/details/Kuleshov) | 84.98–87.86 | 1280×720 | Mosjoukine face (after soup) | PD footage / compilation CC BY-NC-ND |
| 3 | `kul-coffin` | [Kuleshov](https://archive.org/details/Kuleshov) | 91.02–93.94 | 1280×720 | the girl in the coffin | PD footage / compilation CC BY-NC-ND |
| 4 | `kul-face-2` | [Kuleshov](https://archive.org/details/Kuleshov) | 94.09–96.97 | 1280×720 | Mosjoukine face (after coffin) | PD footage / compilation CC BY-NC-ND |
| 5 | `kul-woman` | [Kuleshov](https://archive.org/details/Kuleshov) | 100.17–103.09 | 1280×720 | the woman on the divan | PD footage / compilation CC BY-NC-ND |
| 6 | `kul-face-3` | [Kuleshov](https://archive.org/details/Kuleshov) | 103.20–104.49 | 1280×720 | Mosjoukine face (after woman) | PD footage / compilation CC BY-NC-ND |
| 7 | `kul-face-long` | [kuleshov-effect-footage](https://archive.org/details/kuleshov-effect-footage) | 42.40–45.02 | 320×240 | Mosjoukine face, original 320x240 copy (longer hold) | PUBLIC DOMAIN (US) |
| 8 | `lumiere-train-approach` | [ciotatstation-4k](https://archive.org/details/ciotatstation-4k) | 0.50–8.50 | 960×720 | Lumière 1896, 4K scan: train approaching the camera (wide) | PUBLIC DOMAIN |
| 9 | `lumiere-train-arrives` | [ciotatstation-4k](https://archive.org/details/ciotatstation-4k) | 9.50–15.00 | 960×720 | locomotive passes close to camera | PUBLIC DOMAIN |
| 10 | `lumiere-passengers` | [ciotatstation-4k](https://archive.org/details/ciotatstation-4k) | 24.00–31.04 | 960×720 | passengers stepping off | PUBLIC DOMAIN |
| 11 | `zoo-full` | [ZOO2005](https://archive.org/details/ZOO2005) | 0.00–18.92 | 320×240 | Me at the zoo (2005), full 19 s, original 320x240 upload copy | PRIVATE REFERENCE ONLY |
| 12 | `pot-lion-1` | [01715v](https://archive.org/details/01715v) | 9.40–10.11 | 918×720 | Potemkin stone lion 1 (asleep) | PUBLIC DOMAIN (US) |
| 13 | `pot-lion-2` | [01715v](https://archive.org/details/01715v) | 10.16–10.91 | 918×720 | stone lion 2 (waking) | PUBLIC DOMAIN (US) |
| 14 | `pot-lion-3` | [01715v](https://archive.org/details/01715v) | 10.97–11.85 | 918×720 | stone lion 3 (risen) | PUBLIC DOMAIN (US) |
| 15 | `pot-lions-seq` | [01715v](https://archive.org/details/01715v) | 9.40–11.86 | 918×720 | the three lions as cut by Eisenstein | PUBLIC DOMAIN (US) |
| 16 | `pot-shelling` | [01715v](https://archive.org/details/01715v) | 2.50–4.79 | 918×720 | the battleship's guns shell the generals' HQ | PUBLIC DOMAIN (US) |
| 17 | `pot-smoke` | [01715v](https://archive.org/details/01715v) | 13.55–16.59 | 918×720 | gate collapsing in smoke | PUBLIC DOMAIN (US) |
| 18 | `odessa-woman-head-whip` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 2882.27–2883.02 | 912×720 | woman's head whips round ('Suddenly') | PUBLIC DOMAIN (US) |
| 19 | `odessa-crowd-steps-wide` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 2898.44–2904.15 | 912×720 | crowd running down the steps, wide | PUBLIC DOMAIN (US) |
| 20 | `odessa-steps-wide-2` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 2904.21–2910.96 | 912×720 | the steps, crowd fleeing, wide | PUBLIC DOMAIN (US) |
| 21 | `odessa-crowd-diagonal` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 2924.91–2927.41 | 912×720 | crowd fleeing diagonally | PUBLIC DOMAIN (US) |
| 22 | `odessa-scream-man-1` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 2978.44–2979.23 | 912×720 | screaming man, close | PUBLIC DOMAIN (US) |
| 23 | `odessa-scream-hands` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 2985.87–2987.29 | 912×720 | man screaming, hands on head | PUBLIC DOMAIN (US) |
| 24 | `odessa-crowd-running` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 2988.74–2992.49 | 912×720 | crowd running | PUBLIC DOMAIN (US) |
| 25 | `odessa-eyes` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 2995.61–2996.24 | 912×720 | wide eyes, extreme close-up | PUBLIC DOMAIN (US) |
| 26 | `odessa-soldiers-descend` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3043.74–3047.95 | 912×720 | the soldiers' line descending | PUBLIC DOMAIN (US) |
| 27 | `odessa-soldiers-fire` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3064.84–3066.84 | 912×720 | soldiers fire, smoke | PUBLIC DOMAIN (US) |
| 28 | `odessa-boots` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3077.81–3080.73 | 912×720 | the soldiers' boots descending | PUBLIC DOMAIN (US) |
| 29 | `odessa-soldiers-line` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3136.01–3142.80 | 912×720 | soldiers' line with shadows | PUBLIC DOMAIN (US) |
| 30 | `odessa-bayonets` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3151.51–3153.18 | 912×720 | bayonets | PUBLIC DOMAIN (US) |
| 31 | `odessa-mother-face` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3161.11–3163.28 | 912×720 | the mother | PUBLIC DOMAIN (US) |
| 32 | `odessa-mother-scream-1` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3173.91–3176.16 | 912×720 | the mother screaming | PUBLIC DOMAIN (US) |
| 33 | `odessa-mother-scream-2` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3193.37–3198.46 | 912×720 | the mother screaming, looking up | PUBLIC DOMAIN (US) |
| 34 | `odessa-pram-top` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3176.24–3177.87 | 912×720 | the pram at the top of the steps | PUBLIC DOMAIN (US) |
| 35 | `odessa-pram-baby` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3217.87–3218.66 | 912×720 | the baby in the pram | PUBLIC DOMAIN (US) |
| 36 | `odessa-pram-rolling` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3222.11–3224.36 | 912×720 | the pram rolling down the steps | PUBLIC DOMAIN (US) |
| 37 | `odessa-pram-2` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3245.37–3246.96 | 912×720 | the pram | PUBLIC DOMAIN (US) |
| 38 | `odessa-pram-3` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3248.61–3249.74 | 912×720 | the pram tipping | PUBLIC DOMAIN (US) |
| 39 | `odessa-glasses-woman` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3233.51–3235.26 | 912×720 | woman with glasses screaming | PUBLIC DOMAIN (US) |
| 40 | `odessa-scream-man-2` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3238.27–3238.86 | 912×720 | man screaming | PUBLIC DOMAIN (US) |
| 41 | `odessa-glasses-woman-wound` | [BattleshipPotemkin1925HD](https://archive.org/details/BattleshipPotemkin1925HD) | 3255.41–3257.33 | 912×720 | the woman with broken glasses (final shot of the sequence) | PUBLIC DOMAIN (US) |
| 42 | `apollo-firing-room` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 7.52–8.69 | 960×720 | launch control firing room, 1969 | PUBLIC DOMAIN (NASA) |
| 43 | `apollo-ignition` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 12.98–16.61 | 960×720 | Saturn V ignition, flame | PUBLIC DOMAIN (NASA) |
| 44 | `apollo-liftoff-tower` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 16.65–19.27 | 960×720 | liftoff past the tower | PUBLIC DOMAIN (NASA) |
| 45 | `apollo-liftoff-2` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 19.32–23.40 | 960×720 | liftoff, rocket body | PUBLIC DOMAIN (NASA) |
| 46 | `apollo-climb` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 23.48–26.94 | 960×720 | Saturn V climbing | PUBLIC DOMAIN (NASA) |
| 47 | `apollo-lm-descent` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 27.00–32.00 | 960×720 | lunar module descent to the surface | PUBLIC DOMAIN (NASA) |
| 48 | `apollo-one-small-step` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 62.00–73.92 | 960×720 | Armstrong descends the ladder and steps onto the Moon (TV feed, restored) | PUBLIC DOMAIN (NASA) |
| 49 | `apollo-step-angle-2` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 74.05–77.05 | 960×720 | second angle of the descent | PUBLIC DOMAIN (NASA) |
| 50 | `apollo-moonwalk` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 77.15–83.73 | 960×720 | moonwalk, TV feed | PUBLIC DOMAIN (NASA) |
| 51 | `apollo-flag` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 97.00–102.42 | 960×720 | the flag on the surface (16 mm) | PUBLIC DOMAIN (NASA) |
| 52 | `apollo-mission-control` | [PartiallyRestoredVideoEventsFromTheApollo11Mission](https://archive.org/details/PartiallyRestoredVideoEventsFromTheApollo11Mission) | 102.55–105.13 | 960×720 | mission control, flight controllers | PUBLIC DOMAIN (NASA) |
| 53 | `gtr-telegraph-office` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 12.00–18.00 | 960×720 | bandits hold up the telegraph operator | PUBLIC DOMAIN |
| 54 | `gtr-train-arrives` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 118.00–126.00 | 960×720 | the train pulls in at the water tower | PUBLIC DOMAIN |
| 55 | `gtr-express-car-explosion` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 183.00–191.00 | 960×720 | the express-car safe blown open (explosion) | PUBLIC DOMAIN |
| 56 | `gtr-tender-fight` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 205.00–213.00 | 960×720 | fight on the tender of the moving train | PUBLIC DOMAIN |
| 57 | `gtr-passengers-robbed` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 300.00–306.00 | 960×720 | passengers lined up and robbed | PUBLIC DOMAIN |
| 58 | `gtr-locomotive-escape` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 386.00–394.00 | 960×720 | bandits escape on the locomotive | PUBLIC DOMAIN |
| 59 | `gtr-locomotive-close` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 413.00–419.00 | 960×720 | the locomotive stops close to camera | PUBLIC DOMAIN |
| 60 | `gtr-horses-escape` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 457.00–465.00 | 960×720 | bandits mount their horses | PUBLIC DOMAIN |
| 61 | `gtr-horse-chase` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 594.00–602.00 | 960×720 | the posse chases through the forest, gunfire | PUBLIC DOMAIN |
| 62 | `gtr-shootout` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 640.00–648.00 | 960×720 | the final shoot-out in the woods | PUBLIC DOMAIN |
| 63 | `gtr-bandit-fires-at-camera` | [the-great-train-robbery-1903_202610](https://archive.org/details/the-great-train-robbery-1903_202610) | 679.00–687.00 | 960×720 | the famous final shot: Justus D. Barnes fires at the camera | PUBLIC DOMAIN |
| 64 | `moviola-editor-at-machine` | [202411_How_to_Use_the_Moviola](https://archive.org/details/202411_How_to_Use_the_Moviola) | 37.00–43.00 | 960×720 | editor at the Moviola (Prelinger, 1960s, colour) | PRIVATE REFERENCE ONLY (unconfirmed) |
| 65 | `moviola-film-head` | [202411_How_to_Use_the_Moviola](https://archive.org/details/202411_How_to_Use_the_Moviola) | 48.00–52.00 | 960×720 | film running through the Moviola head | PRIVATE REFERENCE ONLY (unconfirmed) |
| 66 | `moviola-foot-pedal` | [202411_How_to_Use_the_Moviola](https://archive.org/details/202411_How_to_Use_the_Moviola) | 100.00–105.00 | 960×720 | foot pedal drives the film | PRIVATE REFERENCE ONLY (unconfirmed) |
| 67 | `moviola-hands-threading` | [202411_How_to_Use_the_Moviola](https://archive.org/details/202411_How_to_Use_the_Moviola) | 164.00–171.00 | 960×720 | hands threading film | PRIVATE REFERENCE ONLY (unconfirmed) |
| 68 | `moviola-film-gate` | [202411_How_to_Use_the_Moviola](https://archive.org/details/202411_How_to_Use_the_Moviola) | 284.00–291.00 | 960×720 | film through the picture head, close | PRIVATE REFERENCE ONLY (unconfirmed) |
| 69 | `projector-reels` | [16mmMoti1961](https://archive.org/details/16mmMoti1961) | 116.00–123.04 | 640×480 | 16 mm projector, reels spinning (USAF 1961) | PUBLIC DOMAIN |
| 70 | `projector-reels-2` | [16mmMoti1961](https://archive.org/details/16mmMoti1961) | 688.00–695.04 | 640×480 | projector reels, close | PUBLIC DOMAIN |
| 71 | `projector-film-gate` | [16mmMoti1961](https://archive.org/details/16mmMoti1961) | 264.00–271.04 | 640×480 | film through the projector gate | PUBLIC DOMAIN |
| 72 | `countdown-leader` | [Countdow1960](https://archive.org/details/Countdow1960) | 3.00–14.00 | 640×480 | Technicolor countdown leader (1960) | PUBLIC DOMAIN |
| 73 | `hm1969-tv-launch` | [098945](https://archive.org/details/098945) | 494.00–502.00 | 1280×720 | 1969 home movie: Apollo launch on the family TV | PRIVATE REFERENCE ONLY |
| 74 | `hm1969-tv-moonwalk` | [098945](https://archive.org/details/098945) | 570.00–578.00 | 1280×720 | 1969 home movie: the moonwalk on TV | PRIVATE REFERENCE ONLY |
| 75 | `hm1969b-tv-moon` | [97173_hm_apollo_11](https://archive.org/details/97173_hm_apollo_11) | 136.00–150.00 | 640×480 | 1969 home movie: the Moon on a TV set | PRIVATE REFERENCE ONLY |
| 76 | `hm1969b-tv-moonwalk` | [97173_hm_apollo_11](https://archive.org/details/97173_hm_apollo_11) | 572.00–588.00 | 640×480 | 1969 home movie: moonwalk on TV | PRIVATE REFERENCE ONLY |

## Sources and licences
- **Kuleshov**: 1918 Kuleshov experiment footage (Mosjoukine shots) in a 720p archive.org compilation. Underlying footage public domain (pre-1929, US); the archive.org compilation is CC BY-NC-ND 4.0. **PD footage / compilation CC BY-NC-ND**: Private reference now; for public use re-source from a PD copy (320x240 PD copy is logged as kul-face-long).
- **kuleshov-effect-footage**: Kuleshov effect original footage (c.1918). Public domain (pre-1929, US); no licence field on the item. **PUBLIC DOMAIN (US)**: OK.
- **ciotatstation-4k**: Lumière, L'Arrivée d'un train en gare de La Ciotat (1896), 4K scan. Public domain (1896); scan provenance not stated. **PUBLIC DOMAIN**: OK (a faithful scan of a PD work is not separately copyrightable in the US).
- **the-great-train-robbery-1903_202610**: The Great Train Robbery (Edwin S. Porter, 1903), 1080p ProRes master. Public Domain Mark 1.0. **PUBLIC DOMAIN**: OK.
- **BattleshipPotemkin1925HD**: Battleship Potemkin (Eisenstein, 1925), HD copy, Odessa Steps sequence. CC0 on the item; public domain in the US (1925). **PUBLIC DOMAIN (US)**: US public domain; check territory for non-US release.
- **01715v**: Battleship Potemkin (1925) HD extract: the shelling and the three stone lions. Public Domain Mark 1.0. **PUBLIC DOMAIN (US)**: US public domain; check territory for non-US release.
- **ZOO2005**: 'Me at the zoo' (Jawed Karim, 23 Apr 2005), the first YouTube video, archive.org mirror. Mirror is labelled PD Mark, but the video is a 2005 work by Jawed Karim / YouTube: NOT public domain. **PRIVATE REFERENCE ONLY**: PRIVATE REFERENCE ONLY (licence or fair-use review needed for release).
- **PartiallyRestoredVideoEventsFromTheApollo11Mission**: NASA: Partially Restored Video, Events from the Apollo 11 Mission (2009 NASA restoration). NASA material: US government work, public domain (NASA media guidelines: no endorsement implied). **PUBLIC DOMAIN (NASA)**: OK; do not imply NASA endorsement.
- **202411_How_to_Use_the_Moviola**: How to Use the Moviola (City College of San Francisco, 1960s), Prelinger Archives master. Prelinger Archives; the item has no licence field. **PRIVATE REFERENCE ONLY (unconfirmed)**: Private reference until rights are confirmed with the Prelinger Archives.
- **16mmMoti1961**: The 16mm Motion Picture Projector: Care and Maintenance (USAF training film, 1961). Public domain (US government work; item marked CC publicdomain). **PUBLIC DOMAIN**: OK.
- **Countdow1960**: [Countdown Leader: Technicolor Corporation] (1960), Prelinger. Item marked CC public domain. **PUBLIC DOMAIN**: OK.
- **098945**: Prelinger home movie 098945 (July 1969): Apollo 10/11 on the family TV. Prelinger home movie, no licence field; the TV screen shows 1969 network broadcast images. **PRIVATE REFERENCE ONLY**: PRIVATE REFERENCE ONLY.
- **97173_hm_apollo_11**: Prelinger home movie 97173 (1969): Apollo 11 on TV. Prelinger home movie, no licence field; broadcast images on screen. **PRIVATE REFERENCE ONLY**: PRIVATE REFERENCE ONLY.

## Rejected or not used
- **`youtube-WfqOpUoxcfs` (1080p 'Me At The Zoo'):** a 2025 re-enactment by a different man, not the original. The original 320×240 upload (`ZOO2005`) is used instead.
- **The opening of the `Kuleshov` compilation (0–79 s):** Hitchcock's 1964 TV interview about the effect. It is copyrighted, so it is not used; only the 1918 footage is cut.
- **The full download of the 4.6 GB Great Train Robbery master:** throughput fell to ~1 MB/s, so the 11 shots were read from the 1080p master over HTTP range requests instead.
- **NARA 'The Eagle Has Landed' (`gov.archives.arc.45017`, 2 GB MPEG-2):** not needed; the restored NASA footage covers the launch, landing and mission control at 720p.
- **A network anchor at 45–48 s of the NASA restoration:** looks like a CBS anchor (copyrighted broadcast footage), so it is not cut.
- **Burned-in text:** none on any kept clip. The 1969 home-movie TV shows the original broadcast graphic "LM LANDING SITE" (period material, not a modern caption). Potemkin intertitles were avoided.

## Not found / gaps
- **1920s cinema audiences:** no clean public-domain footage found (searched Prelinger and the community collections).
- **A 1920s film-editing room:** the earliest real editing footage found is the 1960s Moviola training film. No pre-1950 cutting room turned up.
- **Early TV broadcasts (1940s–50s):** only via the 1969 home movies of TVs.
- **Higher-resolution Kuleshov:** the best available is the 720p compilation (CC BY-NC-ND on the compilation; footage PD) and a 320×240 PD copy.
