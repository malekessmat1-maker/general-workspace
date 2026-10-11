# Era AI — design system

## 1. Brand idea

**"Footage in. Motion out."** Era AI turns raw clips into finished, moving edits. The identity borrows
from the tool every editor lives in — the **timeline**. Stacked clips, a playhead, timecodes and
safe-area marks are the visual vocabulary; they are used as structure, not decoration.

- **Personality:** confident, precise, a little playful. Talks like an editor, not a SaaS brochure.
- **Voice:** short sentences, concrete nouns ("captions", "clips", "credits"), no buzzwords. Explain
  what happens and what it costs.

## 2. Logo

`src/components/brand/Logo.tsx`

- **Mark:** three timeline clips stacked into an "E" (long, short, long), cut by an accent playhead.
  Clips use `currentColor`, the playhead is always `--accent`.
- **Wordmark:** "era" in Bricolage Grotesque Bold, lowercase, −0.05em tracking, with "AI" set small in
  mono as a superscript in `--accent-ink`.
- **Favicon/app icon:** `src/app/icon.svg` (mark on ink, rounded square).
- **Clear space:** at least the height of one clip bar around the mark. Minimum size 20px.

## 3. Colour

All colours are CSS variables in `src/app/globals.css`, exposed to Tailwind via `@theme inline`
(e.g. `bg-surface`, `text-muted`, `border-line`). Never hard-code UI colours in components.

| Token | Paper (light) | Grade (dark) | Use |
| --- | --- | --- | --- |
| `--bg` | `#F3F0E8` | `#0D0D0B` | Page background |
| `--surface` | `#EAE6DB` | `#161613` | Alternate sections, inputs' wells |
| `--raised` | `#FBFAF6` | `#1E1D19` | Selected tiles, cards that sit "above" |
| `--ink` | `#12110F` | `#F3F0E8` | Primary text |
| `--ink-2` | `#3A3731` | `#D6D1C5` | Body copy |
| `--muted` | `#5E5A52` | `#A39E92` | Secondary text (≥5.5:1 on bg/surface) |
| `--line` / `--line-strong` | ink @ 12% / 24% | paper @ 10% / 22% | Hairlines and frames |
| `--accent` | `#FF5A1F` "Ember" | same | Primary CTA fill, playhead, highlights |
| `--accent-ink` | `#B8340A` | `#FF7A4A` | Accent used **as text** (AA on bg/surface) |
| `--on-accent` | `#12110F` | same | Text on accent fills (6.5:1) |
| `--track-*` | teal / ember / violet | same | Timeline tracks: footage, captions, motion |
| `--screen` | `#0D0D0B` | `#050504` | Monitors are always dark, like a real viewer |

Rules: Ember is reserved for the single most important action in a view and for "live" signals. White
text never sits on Ember (fails contrast) — use `--on-accent`.

## 4. Typography

Loaded with `next/font/google` (self-hosted at build, no layout shift):

| Family | Role | Notes |
| --- | --- | --- |
| **Bricolage Grotesque** (variable: opsz, wdth) | Display & headings | Tight tracking, slightly condensed (`wdth` 85–88) |
| **Instrument Serif Italic** | Single accent words ("*Motion* out.") | One per headline at most |
| **Inter** | Body & UI | `display: optional` to protect LCP |
| **JetBrains Mono** | Labels, timecodes, prices per 100 | Uppercase, +0.08em tracking |

Fluid scale (utility classes in `globals.css`):

| Class | Size (min → max) | Line height | Use |
| --- | --- | --- | --- |
| `.t-display` | 56 → 140px | 0.9 | Home hero, final CTA |
| `.t-h1` | 40 → 88px | 0.92 | Page titles |
| `.t-h2` | 32 → 60px | 0.96 | Section titles |
| `.t-h3` | 22 → 28px | 1.1 | Step and card titles |
| `.t-lead` | 17 → 21px | 1.5 | Intro paragraphs |
| `.t-label` | 12px mono caps | 1 | Eyebrows, legends, metadata |

## 5. Space, grid, shape

- **Container:** `.container-era` — max 1360px, fluid gutters 16–40px.
- **Grid:** 12 columns on large screens; content usually splits 7/5 or 8/4. Single column below `lg`.
- **Section rhythm:** `.section-y` — 72 → 144px vertical padding.
- **Base unit:** 4px (Tailwind spacing scale).
- **Shape:** small radii only — `--radius-xs` 3px, `--radius-sm` 6px, `--radius-md` 10px. Pills are
  reserved for buttons and chips. Structure comes from **hairline rules** (`border-line`) and `.frame`,
  not from shadows and heavy cards.

## 6. Components

| Component | File | Notes |
| --- | --- | --- |
| `Button` / `ButtonLink` | `ui/Button.tsx` | Variants: `primary` (Ember), `ink`, `outline`, `ghost`; sizes `md` 44px, `lg` 56px; optional animated arrow |
| `ChoiceGroup` / `MultiChoiceGroup` | `ui/Choice.tsx` | Native radio/checkbox inside labels → arrow keys, focus and SR semantics for free. `chip` and `tile` variants |
| `ColorField` | `ui/ColorField.tsx` | Native picker + validated hex input |
| `Eyebrow` / `SectionHeader` | `ui/` | Timecode-style labels (`00:02 — Captions`) |
| `Reveal` | `ui/Reveal.tsx` | Scroll fade-up, once |
| `Monitor` | `previews/Monitor.tsx` | Viewer frame: abstract footage plate, silhouette subject, safe-area corners, film grain |
| `CaptionPreview` | `previews/CaptionPreview.tsx` | Plays the sample line with any style × animation × colour × size × position × words-per-line |
| `MotionPreview` | `previews/MotionPreview.tsx` | 12 looping motion examples; recolours from the palette via CSS variables |

## 7. Motion principles

- Easing: `--ease-out-expo` for entrances, `--ease-snap` (small overshoot) for "pop" moments.
- Durations: UI 200–320ms, reveals 800ms, preview loops 3.6s.
- Previews are pure CSS keyframes (cheap to run dozens at once) and pause off-screen
  (`useInViewport` + `content-visibility: auto` on long sections).
- The hero playhead animates `transform` only (no layout per frame).
- **Reduced motion:** all CSS animations are removed and every preview is authored so its un-animated
  state is the finished frame; Motion's `reducedMotion="user"` disables transforms in JS animations.

## 8. Imagery

No stock photography. All "footage" is code-drawn: gradient plates (`.plate-dusk`, `.plate-studio`,
`.plate-coast`), a neutral silhouette presenter and SVG grain. When real client work is available,
replace plates in `Monitor` with `<video>` loops (muted, `playsInline`, poster frame) — see HANDOVER.md.

## 9. Responsive behaviour

- Navigation collapses to a full-screen `<dialog>` menu below `md`.
- Hero action strip stacks vertically below `sm`; hero visual moves under the copy below `lg`.
- Style Test: preview panel sits above the controls on mobile only for steps where it helps (colour,
  motion, palette); tile steps are previews themselves. Progress bar scrolls horizontally.
- All touch targets ≥ 44px. No hover-only interactions.

## 10. Theming

`data-theme="light|dark"` on `<html>`, set before first paint by an inline script (stored preference →
system preference). The toggle swaps icons purely with CSS, so server and client markup match.
