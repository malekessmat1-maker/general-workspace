# Era AI — design system

## 0. Calm revision (2026-11-22) — read this first

The goal: the first visit should feel as calm and confident as the best AI products, with cinematic work on show. These
rules override anything older below.

- **One accent, both themes: Ember.** Dark `--accent #FF5A1F` (dark text on it); paper `--accent #C2410C` (white text
  5.2:1), `--accent-ink #9A3412` (7.0:1 on paper). Era blue is retired as the accent. Focus ring: `#A59CFF` dark,
  `#12110F` paper. Dark `--signal-ink` is `#FF7A4A` (the logo's "AI" passes AA).
- **One primary action per screen.** Primary = Ember pill, no glow shadow. The second action is `ghost` (text only),
  not another outlined pill.
- **Quiet chrome.** Nav labels without numbers; the header bar is transparent until you scroll. App screens get a
  one-line footer (`AppFooter`); only marketing pages get the full footer. No page-change wipe (`template.tsx`), no
  scroll timeline rail on the homepage, the page-wide projector glow is at 6% and Ember only.
- **Show real work, not decoration.** Video comes from Era's own sample library (`public/reel`), shown as phones or a
  calm grid, posters first, video fetched after load. No hand-made spec edits on the homepage.
- **Type:** unchanged faces (Bricolage Grotesque display, Instrument Serif italic for one accent word, Inter body,
  JetBrains Mono labels); at most one serif word per headline; eyebrows are plain words (no timecodes like `00:07`).
- **Copy:** short and literal. Say what happens and what it costs; no hype, no vendor or model names.
- **Homepage order:** opener (phones) → prompt box → how it works → examples → pricing → privacy → questions → one last
  action. Anything else needs a reason to exist.

## 1. Brand idea

**"Footage in. Motion out."** Era AI turns raw clips into finished, moving edits. The identity borrows
from the tool every editor lives in — the **timeline**. Stacked clips, a playhead, timecodes and
safe-area marks are the visual vocabulary; they are used as structure, not decoration.

- **Personality:** confident, precise, a little playful. Talks like an editor, not a SaaS brochure.
- **Voice:** short sentences, concrete nouns ("captions", "clips", "credits"), no buzzwords. Explain
  what happens and what it costs.

## 2. Logo

`src/components/brand/Logo.tsx`

- **Mark:** three timeline clips stacked into an "E" (long, short, long), cut by an Ember playhead.
  Clips use `currentColor`, the playhead is always `--signal` (unchanged by the blue UI accent).
- **Wordmark:** "era" in Bricolage Grotesque Bold, lowercase, −0.05em tracking, with "AI" set small in
  mono as a superscript in `--signal-ink`.
- **Favicon/app icon:** `src/app/icon.svg` (mark on ink, rounded square).
- **Clear space:** at least the height of one clip bar around the mark. Minimum size 20px.

## 3. Colour

All colours are CSS variables in `src/app/globals.css` (the only place tokens are defined), exposed to Tailwind via
`@theme inline` (e.g. `bg-surface`, `text-muted`, `border-line`, `bg-stage`, `text-stage-muted`). Never hard-code UI
colours in components.

**Direction (2026-11 redesign).** Generated with the MIT-licensed *UI UX Pro Max* skill
(`--design-system "AI video editing tool dark mode"` → style **Dark Mode (OLED)**: deep blacks, high contrast, visible
focus, reduced motion; colour reference **Short Video Editor**: dark navy + timeline blue), then fitted to Era's existing
identity: the cool black of *Era for Creators*, **Era blue** for everything interactive, and **Ember** kept as the
*signal* colour (the logo's playhead, "live" and recording cues). The skill's first suggestion (gold + serif luxury) was
off-brand and was not used.

| Token | Paper (light) | Grade (dark) | Use |
| --- | --- | --- | --- |
| `--bg` | `#F3F0E8` | `#08090C` | Page background |
| `--surface` | `#EAE6DB` | `#0F1117` | Panels, cards, input wells |
| `--raised` | `#FBFAF6` | `#161922` | Selected tiles, popovers |
| `--ink` | `#12110F` | `#F5F7FB` | Primary text |
| `--ink-2` | `#3A3731` | `#D3D8E3` | Body copy |
| `--muted` | `#5E5A52` | `#9AA1B2` | Secondary text (≥ 6:1 on bg/surface/raised) |
| `--line` / `--line-strong` | ink @ 12% / 24% | white @ 9% / 20% | Hairlines and frames |
| `--accent` | `#2F5BEA` | `#3563F0` | Era blue: primary CTA fill, selection, active states (white text 5.5:1 / 5.0:1) |
| `--accent-ink` | `#1F45C7` | `#8FB0FF` | Accent used **as text** (6.7:1 / 9.3:1) |
| `--on-accent` | `#FFFFFF` | same | Text on accent fills |
| `--signal` / `--signal-ink` | `#FF5A1F` / `#B8340A` | `#FF5A1F` / `#FF7A4A` | Ember: logo playhead, live/recording only |
| `--focus` | `#2F5BEA` | `#8FB0FF` | Focus ring (2px, 3px offset) |
| `--success` / `--warning` / `--danger` | `#1F7A4D` / `#8A5A00` / `#B42318` | `#4CCB8A` / `#F5B84B` / `#FF8A7A` | Status text |
| `--track-*` | teal / ember / violet | same | Timeline tracks: footage, captions, motion |
| `--screen` | `#0D0D0B` | `#050506` | Monitors are always dark, like a real viewer |

**Stage tokens** (always dark, same in both themes) for the hero, pricing and the studio editor: `--stage` `#07080B`,
`--stage-raised` `#12141B`, `--stage-overlay` `#191C25`, `--stage-ink` `#F5F7FB`, `--stage-muted` `#A3ABBD` (7.6:1),
`--stage-line(-strong)` white @ 10% / 20%, `--stage-accent` `#8FB0FF`, `--stage-danger` `#FF8A7A`.

Rules: Era blue is the single most important action in a view. Ember never fills a button. Body text ≥ 4.5:1, large
text and icons ≥ 3:1 — never `text-white/40`-style grey on the stage; use `text-stage-muted`.

## 4. Typography

Loaded with `next/font/google` (self-hosted at build, no layout shift):

| Family | Role | Notes |
| --- | --- | --- |
| **Bricolage Grotesque** (variable: opsz, wdth) | Display & headings | Tight tracking, slightly condensed (`wdth` 85–88) |
| **Instrument Serif Italic** | Single accent words ("*Motion* out.") | One per headline at most |
| **Inter** | Body & UI | `display: optional` to protect LCP |
| **JetBrains Mono** | Labels, timecodes, prices per 100 | Uppercase, +0.08em tracking |
| **Noto Sans Arabic** | Arabic fallback in `--font-sans` and `--font-display` | From the skill's "Arabic" pairing (OFL). Not preloaded; only downloads where Arabic glyphs appear |

The skill's suggested heading/body fonts were not adopted: the brand faces already pass its checks (16px+ body, 1.5
line height, distinct display face), and swapping them would change the identity.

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
- **Grid:** 12 columns on large screens; content usually splits 7/5, 8/4 or 3/9 (settings). Single column below `lg`.
- **Section rhythm:** `.section-y` — 72 → 144px vertical padding.
- **Base unit:** 4px (Tailwind spacing scale); component padding 20–28px (`p-5`–`p-7`), gaps 8/12/16/24px.
- **Shape:** `--radius-xs` 3px, `--radius-sm` 6px, `--radius-md` 10px, `--radius-lg` 16px (panels, guide cards),
  `--radius-xl` 24px (pricing cards). Pills for buttons and chips.
- **Touch targets:** `--tap-min` 44px for primary controls (buttons, send, settings tabs); compact editor controls are
  36px, always above the WCAG 2.2 24px minimum.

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

- Durations are tokens: `--dur-fast` 150ms (hover, press), `--dur-base` 220ms (buttons, inputs), `--dur-slow` 320ms
  (arrows, panels), `--dur-reveal` 800ms (scroll reveals). Exits use `--ease-exit` and are faster than entrances.
- Easing: `--ease-out-expo` for entrances, `--ease-snap` (small overshoot) for "pop" moments.
- One moving element per view (skill rule *Excessive Motion*): the chat's composer ring turns only while focused; the
  chat wash, avatar and user bubbles are still.
- Previews are pure CSS keyframes and pause off-screen (`useInViewport` + `content-visibility: auto`).
- Animate `transform`/`opacity` only.
- **Reduced motion:** all CSS animations are removed and every preview is authored so its un-animated state is the
  finished frame; Motion's `reducedMotion="user"` disables transforms in JS animations; the skeleton shimmer stops.

## 7b. States, forms and accessibility

- **Focus:** one global `:focus-visible` ring (`--focus`, 2px, offset 3px); never removed.
- **Loading:** `.skeleton` or a spinner *with text* inside `role="status"`/`aria-busy`, keeping the final layout's size
  (e.g. the studio preview). Buttons set `aria-busy` while working.
- **Empty states:** say what will appear and how to get there (e.g. studio: "Your edit plays here").
- **Forms:** visible labels; hints in `.field-hint`; errors in `.field-error` directly under the field, linked with
  `aria-describedby`, `aria-invalid` on the input and `role="alert"` on the message.
- **RTL / Arabic:** the site is English, but prompts, chat messages and transcripts carry `dir="auto"` so Arabic reads
  right to left. `:lang(ar)` / `[dir=rtl]` drop negative tracking and forced capitals and loosen line height. New code
  uses logical utilities (`ms-*`, `me-*`, `ps-*`, `text-start`, `start-0`) instead of left/right.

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
