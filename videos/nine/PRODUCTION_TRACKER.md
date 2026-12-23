# Production tracker
Updated 23 December 2026. Status: done / now / next / blocked.

| Item | Status | Note |
|---|---|---|
| Tool, credit and asset audit | done | No paid credits bought. ElevenLabs about 1,260 left after voice auditions, resets 9 January |
| Research, source record | done | `01_RESEARCH` |
| Reference channel | partial | Stills, data and comments studied. Playback was refused, so no episode was watched |
| Identities, concept pool, selection | done | `02`, `03` |
| Scripts | done | `04_SCRIPTS/ADS.md`, `04_SCRIPTS/PILOT_khams_da2ayi2.md` |
| Series bible, 30-episode roadmap | done | `19_SERIES_BIBLE` |
| Posting kit, subtitle files | done | `18_FINAL_DELIVERABLES` |
| Storyboard sheets | done | `05_STORYBOARDS/boards.py`, twelve frames per film with timecodes, all eight |
| Licence records | done, two items to confirm | `20_SOURCE_AND_LICENSE_RECORDS` |

## Films
| Film | Status | Checks (vertical master) |
|---|---|---|
| SUPAKOTO 4, Find it | done, sent. The latest copy is the good one | 29.6 s, 0 errors, -15.0 LUFS, -1.5 dBFS |
| TAKAI 4, Fabrika | done, sent. **The first version must not be posted**: it could be read as film repairing a scratch | 36.8 s, 0 errors, -15.3 LUFS, -1.3 dBFS |
| SUPAKOTO 2, It wasn't dirt | done, sent again with whole words. The latest copy is the good one | 32.6 s, 0 errors, -15.2 LUFS, -1.5 dBFS |
| TAKAI 2, [Sound] | done, sent | 38.0 s, 0 errors, -17.2 LUFS, -1.6 dBFS |
| SUPAKOTO 3, The people you love | done, sent again with whole words. The latest copy is the good one | 37.8 s, 0 errors, -16.3 LUFS, -1.4 dBFS |
| TAKAI 3, The distance | done, sent | 36.2 s, 0 errors, -16.0 LUFS, -1.7 dBFS |
| SUPAKOTO 1, He asks about the car | done, sent | 49.0 s, 0 errors, -15.9 LUFS, -1.6 dBFS, every line transcribed |
| TAKAI 1, Hidden | done, sent | 37.4 s, 0 errors, -14.5 LUFS, -1.7 dBFS |
| TAKAI Samurai pilot, Five minutes | **three voice versions, client chooses one** | 31 shots, about 3 min 14 s, 1920x1080, 30 frames a second. Versions A, B and C differ only in the Samurai's voice, and every shot is timed to that voice. Reviewed three times, drawn again three times (`17_QUALITY_CONTROL/REVIEW.md`). Built by `14_EDITING/pilot.py`, `pilot_render.sh`, `pilot_export.sh`. After the choice: clean version, vertical excerpt (`pilot_vert.py`), separate sound tracks, thumbnail (`pilot_thumb.py`) |

Clean (no subtitles) masters: eight exported and sent. Widescreen masters: eight exported and sent. Hidden was replaced in all three versions after the cover tore for half a second. Six older exports were made again by `14_EDITING/queue_caps.sh` and sent because one caption could linger over the next: He asks, It wasn't dirt (tall and wide), The people you love (tall and wide), Find it. Built by `queue_alt.sh`, `queue_alt2.sh` and `queue_wide.sh`. Wide versions are re-shot with wide cameras (`scenes/wide.py`), not cropped. Separate voice, effects and music tracks exist for all eight ads.

## The Samurai's car
A realistic 1980s Japanese coupe, repainted and unbadged, with working pop-up lamps that blink, squint and wink (`14_EDITING/scenes/toon_car.py`). Base model by TinoD2, CC Attribution, so the credit line in the licence file must travel with every episode.
