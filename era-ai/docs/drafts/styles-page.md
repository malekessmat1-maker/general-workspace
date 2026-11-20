# Draft: Style library page (`/styles`)

**Status:** built, **not live**. Not linked from the header, footer, homepage or any page; left out of `sitemap.xml`;
`robots: noindex, nofollow`. A yellow "Draft for the owner's review" bar sits at the top. To publish it later: remove the
bar and the `robots` line in `src/app/styles/page.tsx`, add `/styles` to `src/app/sitemap.ts`, and link it where wanted.

Files: `src/app/styles/page.tsx`, `src/components/styles/StyleLibraryDraft.tsx`, `src/content/styleSamples.ts`,
images in `public/work/styles/` (50 JPEGs, 288×512, ~1.1 MB total).

## What it shows, top to bottom

1. **Draft bar** — "Draft for the owner's review. This page isn't linked anywhere and isn't indexed by search engines."
2. **Header** — label "Style library"; title "5,000 edit styles. *Pick one.*"; lead: "Five families, a thousand styles in
   each. Every style is a complete recipe Era's editor follows — captions, colours, graphics and pacing. Choose one in
   the chat, or let Era pick for you."
3. **Figures band** — Captions 1,000 · Pop-ups 1,000 · Motion graphics 1,000 · Full motion 1,000 · Hybrid 1,000
   (from Epoch's `style_library.py` catalogue: 5 × 1,000).
4. **"25 styles, one clip"** — "Five styles from each family, rendered by Era's editor on the same test clip. Two frames
   each, about 1.3 and 4.2 seconds in."
   - **Filters:** family buttons (All, Captions, Pop-ups, Motion graphics, Full motion, Hybrid) and a search box
     (matches the id, name, caption look, font, templates, pop-ups, grade, pace). Picking a family shows a one-line
     description of it. A live count: "N of 25 sample styles".
   - **Each card:** the two frames; family; the style's name; chips for caption look, font, templates, pop-ups, grade
     (when not the default) and shot length (full motion / hybrid); colour swatches.
5. **"What's in a style"** — "The library is built from 44 caption looks, 12 fonts, 24 motion templates, 10 kinds of
   pop-up and 14 colour grades." (counted from the catalogue), and one card per family:
   - Captions — "Word-by-word captions: the look, font, size, colours and where they sit."
   - Pop-ups — "Captions plus graphics that pop on key words — numbers, emoji, chat bubbles, labels."
   - Motion graphics — "A brand palette with motion templates: lower thirds, counters, headlines and calls to action."
   - Full motion — "Every frame designed: titles, counters and kinetic type, cut at a set pace with a grade."
   - Hybrid — "Your footage with motion layered in: intros, name tags, stats and pop-ups, paced and graded."
6. **Button** — "Choose a style in the chat" → `/chat`.

## The 25 sample styles (5 per family)

| # | Id | Family | Name shown |
| --- | --- | --- | --- |
| 1 | `cap-0828` | Captions | Vu Yellow · Flip up · Medium bottom · Manrope |
| 2 | `cap-0064` | Captions | Boxed · Slam · Small bottom · Oswald |
| 3 | `cap-0282` | Captions | Soft Rise · Pop · Small top · Montserrat |
| 4 | `cap-0610` | Captions | Hype Stack · Focus pull · Small bottom · Poppins |
| 5 | `cap-0562` | Captions | Blue Shine · Slide in · XL bottom · Playfair Display |
| 6 | `pop-0976` | Pop-ups | Desert Sand pop-ups · kinetic word pop + label tag + callout number · calm |
| 7 | `pop-0847` | Pop-ups | Arctic pop-ups · callout number · calm #2 |
| 8 | `pop-0757` | Pop-ups | Kraft Paper pop-ups · chat bubble · warm |
| 9 | `pop-0312` | Pop-ups | Ocean Deep pop-ups · callout number + emoji burst · warm |
| 10 | `pop-0227` | Pop-ups | Ultraviolet pop-ups · sticker emoji pop · hype |
| 11 | `mgx-0002` | Motion graphics | Chrome Vector · DM Sans |
| 12 | `mgx-0956` | Motion graphics | Neon Cyan Ribbon · Archivo |
| 13 | `mgx-0250` | Motion graphics | Ultraviolet Vector · Manrope |
| 14 | `mgx-0686` | Motion graphics | Hot Pink Halo · DM Sans |
| 15 | `mgx-0808` | Motion graphics | Acid Yellow Kinetic · DM Sans |
| 16 | `fm-0633` | Full motion | Signal Red Recap · fast |
| 17 | `fm-0625` | Full motion | Cherry Cola Event · fast |
| 18 | `fm-0753` | Full motion | Sage Linen Podcast · fast #2 |
| 19 | `fm-0783` | Full motion | Midnight Ink Hype · steady · full motion |
| 20 | `fm-0284` | Full motion | Mono Black Recap · fast |
| 21 | `hyb-0389` | Hybrid | Hot Pink Tutorial · steady |
| 22 | `hyb-0207` | Hybrid | Vu Blue Story · steady · hybrid |
| 23 | `hyb-0326` | Hybrid | Mediterranean Podcast · calm · hybrid |
| 24 | `hyb-0668` | Hybrid | Burgundy Cream Spotlight · steady · hybrid |
| 25 | `hyb-0642` | Hybrid | Blush Rose Vlog · calm |

Names pass through `styleLabel()` (no vendor or model names; none of these 25 needed a change).

## Before it goes live — please check

- **The clip.** All 50 frames show the same woman on camera (the test clip's title reads "Behind the Business"). Make sure she has
  agreed to appear on the public site.
- **Captions over the face.** In some frames the caption sits on her face (e.g. `hyb-0326`, `hyb-0642`, `hyb-0668` and
  several `mgx-*` frames), which contradicts the homepage's "Captions that never cover the face". Re-render those
  styles with face-aware placement, or swap in other styles, before publishing.
- **Pop-up styles** don't show their pop-up in these two frames (they appear on key words at other moments); a short
  muted loop per style would sell them better than stills.
- The whole library (5,000 rows, 1.6 MB) is not shipped to the page; only these 25.


## Update (owner, 2026-11-20)
All footage of the person in the test clip was removed at the owner's request: `public/work/styles/` is deleted, the style cards show a type-and-colour sample instead of frames, and the home page's caption card is an illustration. New rendered previews need footage Era has the rights to show; the notes above about the clip and frames no longer apply.
