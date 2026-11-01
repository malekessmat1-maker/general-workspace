# Missing Assets — checklist

Everything the preview is still borrowing, placeholding or waiting on. Nothing below is presented as done.
Status as of 2026-11-01. `npm run clearance` regenerates the legal side in `production/licensing/CLEARANCE_REPORT.md`.

## 1. Voiceover — ALL 9 lines still TEMP
The preview uses a synthetic placeholder voice (Piper TTS, non-commercial licence) with a `TEMP VO · PREVIEW` burn-in. It never ships.
- [ ] VO 01 · [ ] VO 02 · [ ] VO 03 · [ ] VO 04 · [ ] VO 05 · [ ] VO 06 · [ ] VO 06f · [ ] VO 07 · [ ] VO 08
- How: `production/voiceover/RECORDING_GUIDE.md` → save as `production/voiceover/final/VO_XX_FINAL.wav` → `npm run vo:sync` → `npm run preview`.

## 2. Founder photos (Device A2) — NOT IN PROJECT YET
Licensed stills were found and logged, but Wikimedia rate-limited this machine (HTTP 429) so they could not be downloaded. The film currently runs **Places-only** for those slots (identical to the `_ADSAFE` variant), and switches automatically once the files exist.
| Save as | Download from | Licence |
|---|---|---|
| `assets/founders/jobs_1984.jpg` | https://commons.wikimedia.org/wiki/File:Steve_Jobs_and_Macintosh_computer,_January_1984,_by_Bernard_Gotfryd_-cropped.jpg | Public domain |
| `assets/founders/gates_1977.png` | https://commons.wikimedia.org/wiki/File:Bill_Gates_mugshot.png | Public domain |
| `assets/founders/zuckerberg_2005.jpg` | https://commons.wikimedia.org/wiki/File:MarkZuckerberg.jpg | CC BY 2.5 (credit Elaine Chan and Priscilla Chan) |
| `assets/founders/musk_2006.jpg` | https://commons.wikimedia.org/wiki/File:Elon_Musk_at_MSC_2006.jpg | CC BY 2.0 (credit FlyingSinger) |
Then: `npm run photos` (or try `npm run founders` to auto-download). Approval status will be `RISK_ACCEPTED_BY_OWNER`, never `CLEARED`.
Note: photo years differ from the card years (Jobs 1984 vs 1976, Gates 1977 vs 1975, Musk 2006 vs 2002) — they read as "early era", not as that exact moment.

## 3. Footage to film (Section 14) — stand-ins in use
Drop each clip into `assets/personal/incoming/` with the name shown, then `npm run swap` and `npm run preview`. 4K, 30 fps (60 fps for slow motion). Documentary-style is fine.
| Name the file | Replaces stand-in | What to film |
|---|---|---|
| `ACT7_face.mov` | your photo `present_blackshirt` | **Key for Device D:** standing alone, look into camera, then look away |
| `ACT3_practice.mov` (or `ACT3_serve` / `ACT3_rally` / `ACT3_grip`) | crops of your court photos | tying shoes, grip, shoes on clay, ball bounce, strings, a full serve, a missed shot, a good rally |
| `ACT4_typing.mov` | code-built 3D keyboard | hands typing, close, at night |
| `ACT4_notes.mov` | code-built notebook | writing notes, solving a problem, desk at night, closing a book, German vocabulary |
| `ACT6_scroll.mov` | real Era AI capture | screen recording scrolling through your old projects |
| `ACT6_hover_publish.mov` | code-built dialog on Era AI | **cursor hovering over a real "Publish" button — not clicking** |
| `ACT6_tabs.mov` | Era AI pages as tabs | browser tabs of abandoned projects |
| `ACT6_hover_deploy.mov` | code-built dialog on Era AI | **cursor over "Deploy", longer — not clicking** |
| `ACT6_close.mov` | Era AI window close | closing an abandoned project window |
| `ACT7_click.mov` | code-built Deploy dialog | **the real click** (Publish/Deploy on POWER) |
Also wanted (no slot yet): treadmill adjusting / walking away after training (the treadmill shot is an upscaled phone photo — the original video would be better); sitting alone looking at old projects; reviewing the finished site.

**Old projects:** the only other project found on this machine is **Era AI** (`era-ai/`). If you have older ones (logos, drafts, unfinished designs), tell me where they are.

## 4. Stock stand-ins (Section 14B source 2) — BLOCKED
Pexels blocks automated access here and its API needs a key. Instead of grey boxes, I used your real photos (longer/cropped) and code-built motion graphics. If you want Pexels clips (free, commercial use OK), create a free API key at pexels.com/api and give it to me — I'll fetch non-identifiable details (ball on clay, strings, treadmill belt, hands writing) and log each one.

## 5. Consents & rights — proof to file in `production/licensing/documents/`
You confirmed these OKs; the register marks them `YES (owner-confirmed)` but `proof_file` is empty until you drop screenshots in.
- [ ] `consent_yussuf_*` — Yussuf Tamer (elevator photo)
- [ ] `consent_supakoto_*` — Supa Koto (award photo + event + logo on screen)
- [ ] `consent_gym_*` — the two friends in the gym photo
- [ ] `consent_child_*` — the other child in `IMG_4601` / `IMG_2667` (or their guardian; they were a minor)
- [ ] **Event photographer at Supa Koto** — permission to use `DSC_6327` (they likely own the copyright)
- [ ] Who took each personal photo (photographer = copyright holder) — fill `creator_or_rights_holder` in the register
- [ ] Before/after clip on the site is a **spec edit of someone else's interview** — get that creator's OK or swap in POWER's own footage before public release
- [ ] Short-form service card shows small third-party faces — blur or swap

## 6. Not built yet (deliverables still to do)
- Vertical master 1080×1920 (re-edit), 60 s founder cut, 30 s cut, 15 s "button I never clicked" teaser, product demo, BTS cut, 3 alternative hooks.
- Built so far: main film preview, ad-safe switch, 10 s Places teaser, 6 s logo reveal.
- 4K master: pipeline ready (`npm run render:master`, 2× scale) but **blocked by the clearance gate** by design.
