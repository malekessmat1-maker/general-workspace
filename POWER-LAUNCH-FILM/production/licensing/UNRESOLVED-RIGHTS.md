# Unresolved rights

Status: 2026-11-02.

## Client decision recorded: private use
The client confirmed on 2026-11-02, through the production coordinator, that **this film is PRIVATE**. It is a reference/training video, not public advertising, and does not sell anything using these people's likeness.

On that basis, and at the client's instruction, the two client-supplied founder web images appear in Act 1 **without** a watermark or "rights not cleared" overlay:

| Item | Where in the film | Why it is unresolved | What to do before ANY public release |
|---|---|---|---|
| `House where Facebook was built is up for rent.jpeg` (early Facebook house; the image is credited "© MCT") | Act 1, 12.8–14.8 s | The photographer and agency are unknown and no licence is held | Licence it from the agency, or replace it (Act 1 already holds a CC BY 2.5 Zuckerberg 2005 portrait) |
| `images (7).jpeg` (newspaper clipping about SpaceX, apparently LA Times) | Act 1, 14.8–16.6 s | The newspaper and photo copyright are unknown | Licence it, or replace it with a verified CC0/PD SpaceX or NASA image |

**This decision does not clear rights.** It limits distribution. If the film is ever posted publicly or used commercially, these two plates must be replaced first. The other five Act 1 plates have verified PD or CC licences (see LICENSE-REGISTER.csv). The CC BY and CC BY-SA ones need on-screen or description credits. These are included in README.md under "Credits".

## Releases needed for people pictured (client to obtain)
- **Gym photo (IMAGE 01):** the two friends.
- **Award photo (IMAGE 03):** the presenter on stage. The Supa Koto event branding is shown as it appears; no endorsement is implied, and nothing is claimed about the award.
- **Night tennis (IMAGE 04):** the woman beside him and the children in the background.
- **Childhood photo (IMAGE 05):** the second child (twin). ⚠ **Which child is the client is UNCONFIRMED.** The film uses a symmetric treatment that doesn't single out either child.
- **Academy photo:** the coach. Rackets Academy and UniversalTennis branding are visible.
- **Clay court photo:** the coach.
- **Spec-edit thumbnails on the website** (public figures in "Selected Work"): these belong to the client's site. The client should confirm they are cleared for the site and for the film.

## Not used (rights)
- The **"launch-songs"** Drive folder (commercial tracks): not downloaded, not used. The score is original.
- The **4 reference TikToks** in claude-cook: inspiration only. No frames or audio are used.
- The **Instagram tournament screenshot** (`cf545ff1-…`): a third-party post, so it is unused until cleared.
- The other **~18 founder web images**: not downloaded or used.

## AI voice-over
This is a generic synthetic voice (Kokoro-82M, Apache-2.0), run locally. It is not a clone of the client or any real person. It is logged in `MUSIC-AND-VO-LICENSE-REGISTER.csv` and can be swapped for the client's own recording later.

## v7 (2026-11-03): client-supplied third-party footage, PRIVATE REFERENCE FILM ONLY
The client approved, through the production coordinator, the use of the following in the **private** v7 film. None of it is licensed. All of it must be licensed or replaced before any public or commercial release.
- **Casey Neistat vlog excerpts** (two client uploads, 640×360): `assets/v7/client/cz01–cz12.mp4` plus the stills `assets/v7/stills/cz*.jpg`. Register rows `C7CZ01`–`C7CZ13`. No frames with his family members are used. His burned-in titles ("VLOG", "A LOST DOG") are avoided. One still of his own "VLOG_001" title card is used as calendar tile 1.
- **Shots lifted from the 5 Metro Media House reference TikToks** (founder archival and *The Social Network* scenes, the 3D poker table, a data screen): `assets/v7/client/ref-*.mp4`. Register rows `C7R*`. Each is a crop that the detector (`src/v7/ref_pool_v7.py`) verified as clear of their burned-in captions and of the TikTok and @metro.media.house3 watermarks. The crops were then checked by eye. Their words, handles, logos and "Link's in bio" cards are never shown.
- **Not in the repo by design:** please do not commit `assets/v7/client/`, because it holds third-party footage (see `.gitignore` in that folder).
- **v7.2: MrBeast and Alex Hormozi clips** (4 client uploads): `assets/v7/client/mb*.mp4`, `hz*.mp4`, `hm*.mp4`. Register rows `C72*`. Each crop excludes the source's burned-in captions, URL, titles and lower thirds. Private reference film only, not licensed.
