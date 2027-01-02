# Era AI: brief for professional editors

Thank you for editing for us. Your edits are used to **teach Era's editing AI what a great edit looks like**, so
we need the raw footage, your finished video **and** your project file, all exactly as described below.

Each job is one video. Edit it the way you would for a paying client who wants it to perform on social. Don't
imitate an AI editor and don't hold back.

---

## 1. What to deliver for every job

| # | What | Rules |
|---|---|---|
| 1 | **Raw footage** | Exactly the files you were given, unchanged: no re-encoding, renaming or trimming. One file per camera or take. |
| 2 | **Final export** | One MP4 or MOV, H.264 or ProRes, the size the brief asks for (usually 1080×1920 vertical), 30 fps unless the footage is 24/25/60. |
| 3 | **Project file** | **Required.** Export your timeline in one of these formats (instructions below). |
| 4 | **Media you added** | The b-roll, music, sound effects and graphics you used, in their own folders. Keep their original file names. |
| 5 | **Intent note** | 2-5 sentences: what you were going for and why you cut it this way. Example: "Opened on the money line, cut the intro, sped up the setup to 1.25×, b-roll every time a number comes up, punch-ins on jokes." |
| 6 | **Release form** | Signed once per editor (section 5). |

### Exporting the project file

- **Premiere Pro:** File → Export → Final Cut Pro XML… (`.xml`)
- **DaVinci Resolve:** File → Export → Timeline… → **FCPXML 1.10** (`.fcpxml`). If that's not offered, use Final Cut Pro 7 XML (`.xml`).
- **Final Cut Pro:** File → Export XML… (`.fcpxml`)
- **CapCut / other:** export an **EDL** (`.edl`) if possible, and tell us. We can still use the job without a
  project file, but we learn less from it.

**Please:**
- Use **one sequence**.
- Keep the footage clips linked to the raw files we gave you; don't render them into a new file first.
- Put **captions as text/title layers**, not burned into a rendered clip.
- Name caption tracks or layers "Captions".
- Put the music on its own audio track named "Music", and voiceover on one named "VO".
- Use **markers** for anything worth knowing: name them "hook", "CTA" or a section name.

---

## 2. Content mix we need

Aim for this spread across your jobs. The table lists the share of jobs by content type.

| Content type (`content_type`) | Share | Typical output |
|---|---|---|
| Talking head / creator (`talking_head`) | 30 % | 30-60 s vertical, captions, b-roll, punch-ins, SFX |
| Podcast clip (`podcast`) | 20 % | 30-90 s vertical from a 20-90 min episode: find the best moment, multicam if available |
| Streamer / gaming highlight (`stream`) | 15 % | 20-60 s vertical: facecam + gameplay layout, chat-spike moments, memes, SFX |
| Brand ad / UGC ad (`brand_ad`) | 15 % | 15-45 s: hook, product, proof, CTA, brand colours and logo |
| Explainer / educational (`explainer`) | 10 % | 45-120 s: clear structure, graphics, numbers on screen |
| Launch / product video (`launch`) | 10 % | 20-60 s: high-energy motion, logo reveal, feature callouts |

**Languages:** about **60 % English and 40 % Arabic**, both Egyptian and Gulf/MSA. Arabic captions must be right to
left and correctly joined.

**Styles to cover**, across jobs:
- clean and minimal;
- high-retention / "MrBeast-style" fast pacing;
- documentary / cinematic;
- podcast clips with animated word-by-word captions;
- meme-heavy;
- premium brand;
- news / explainer.

Write the style in `job.json` in your own words.

---

## 3. Folder layout in Google Drive

We share one folder with you, **"Era Pro Edits"**. Make **one sub-folder per job**, named:

```
YYYY-MM-DD_<content type>_<language>_<number>       e.g.  2026-12-03_podcast_en_007
```

Inside each job folder:

```
2026-12-03_podcast_en_007/
  job.json        ← fill in the template below
  raw/            ← the raw footage, untouched
  final/          ← your one final export
  project/        ← your .xml / .fcpxml / .edl
  broll/          ← (optional) b-roll you added
  music/          ← (optional)
  sfx/            ← (optional)
  gfx/            ← (optional) logos, overlays, templates
```

`job.json` template:

```json
{
  "brief": "What the client asked for, in one or two sentences",
  "intent": "Your 2-5 sentence note on how and why you cut it",
  "content_type": "talking_head",
  "platform": "tiktok",
  "style": "fast retention edit with word-by-word captions",
  "language": "en",
  "target_seconds": 45,
  "editor": "your pseudonym",
  "footage_rights": "owned",
  "editor_release": true,
  "release_date": "2026-12-03"
}
```

The fields take these values:
- `platform`: `tiktok`, `reels`, `shorts` or `youtube`.
- `footage_rights`: `owned` (the footage is ours or yours) or `licensed` (we have a licence that allows AI training).
- `editor_release`: must be `true`. That means your signed release from section 5 is on file. **Jobs without it are
  never used.**

---

## 4. Footage rules

- Only footage **we provide**, or footage you **own and license to us** under the release. Never footage downloaded
  from YouTube, TikTok, a stream or a client project you don't have rights to.
- B-roll, music and SFX you add must be licensed for commercial use. Record the source (Pexels, Artlist, Epidemic
  and so on) in `job.json` as `"media_sources": [...]`. No ripped music.
- No faces of people who haven't agreed to be filmed, except incidental crowds in licensed stock.

---

## 5. Release form (sign once, keep a copy)

This is a plain-language template, not legal advice. Have a lawyer in your jurisdiction check it before the first
paid jobs, especially the licence and privacy clauses.

> **Training Data Release**
>
> I, ____________________ ("Editor"), deliver video edits, project files and notes ("Edits") to
> ____________________, trading as Era AI ("Era"), under our agreement dated ____________.
>
> 1. **Licence.** I grant Era a worldwide, perpetual, irrevocable, royalty-free licence to use, copy, modify and
>    analyse the Edits, including to train, evaluate and improve machine-learning models and to create products and
>    outputs from them. Era doesn't have to credit me.
> 2. **Ownership.** I keep the copyright in my Edits. Era owns the models and anything it creates with them.
> 3. **My contributions.** I confirm the Edits are my own work. Any third-party material I added (music, b-roll,
>    effects, fonts) is licensed for commercial use, and I have listed its source.
> 4. **Footage.** I have used only footage provided by Era or footage I own and license to Era under this release.
> 5. **Privacy.** Era won't publish my name with the training data unless I agree. My pseudonym is: ____________.
> 6. **Payment.** This release is part of the paid engagement. No further payment is due for the uses above.
>
> Signed: ____________________   Date: ____________

The owner keeps the signed form. `job.json`'s `"editor_release": true` confirms it exists.

---

## 6. Volume and pricing guidance

- **Pilot:** 10 jobs from 2-3 editors to check quality and the file workflow.
- **First training set:** **150 jobs** (the minimum before training is worth running). **300** is better.
- **Typical rate:**

  | Job | Rate per finished job |
  |---|---|
  | 30-60 s social edit from up to 30 min of footage | $15-40 |
  | Podcast or stream clip from a long recording | $25-60 |
  | Brand / launch video with motion graphics | $60-150 |

  Pay per accepted job, with the release, project file and intent note included.
- **Budget example:** 150 jobs at ~$25 ≈ **$3,750**. A pilot of 10 jobs ≈ $250-400.
- **Mix editors:** use 3-6 different editors so the AI learns more than one person's taste.

---

## 7. QA checklist (before a job counts)

- [ ] Folder name follows `YYYY-MM-DD_<type>_<lang>_<n>`.
- [ ] `job.json` is filled in, `editor_release: true`, `footage_rights` is `owned` or `licensed`.
- [ ] `raw/` holds the **untouched** original files (same names and sizes as delivered).
- [ ] `final/` has exactly **one** export at the right size and frame rate, and it plays to the end.
- [ ] `project/` has an `.xml`, `.fcpxml` or `.edl`, and the clips point at the files in `raw/`.
- [ ] Captions are title/text layers, spelled correctly, in sync. Arabic reads right to left.
- [ ] Music on a "Music" track, VO on a "VO" track. No ripped music.
- [ ] B-roll, music and SFX sources are listed in `media_sources`.
- [ ] No watermarks, no unlicensed logos, no faces of people who didn't consent.
- [ ] The intent note explains the decisions, not just "made it engaging".
- [ ] The edit is something you'd proudly post for a client.

**After upload,** Era's ingest reports each job as accepted or rejected, with the reason (for example "no signed
editor release", "final/ has no export", "no clip of the raw footage was found on the timeline"). Fix and re-upload
rejected jobs; they are re-checked on the next run.
