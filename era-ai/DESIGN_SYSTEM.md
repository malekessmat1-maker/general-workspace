# Era AI — design system

Updated 2026-10-12 for the redesign. Tokens live in `src/app/globals.css` and are exposed to Tailwind via
`@theme inline` (e.g. `bg-surface`, `text-muted`, `bg-accent`). Components never hard-code UI colours.

## 1. Brand idea

**"Your vision. Beautifully in motion."** A cinematic, calm creative tool: warm ivory surfaces, charcoal type,
real footage, and motion that is precise rather than busy. Forest green marks the one action that matters;
champagne is a sparing highlight.

## 2. Colour

| Token | Light | Dark (`data-theme="dark"`, `.stage-dark`) | Use |
| --- | --- | --- | --- |
| `--bg` | `#F5F2EA` ivory | `#121512` | Page |
| `--surface` | `#EDE8DD` | `#171B18` charcoal | Alternate sections, wells |
| `--raised` | `#FBFAF6` | `#20261F` | Cards |
| `--ink` | `#171B18` charcoal | `#F5F2EA` | Primary text (15.6:1) |
| `--ink-2` | `#363C37` | `#D9D5CB` | Body copy |
| `--muted` | `#5A615B` | `#A3A89F` | Secondary text (≥ 5.2:1) |
| `--accent` | `#233D32` forest | `#2F5141` (one step lifted) | Primary actions, selection |
| `--on-accent` | ivory | ivory | Text on accent (10.5:1 / 7.9:1) |
| `--accent-ink` | forest | `#A9C9B6` | Accent used as text |
| `--highlight` / `--champagne` | `#DAC898` | same | Badges, playheads, italic accents on dark |
| `--highlight-ink` | `#6B5728` | champagne | Champagne family as text on ivory (6.2:1) |
| `--screen` | charcoal | `#0D100E` | Video viewers are always dark |

Rules: one forest action per view; champagne never carries body text on ivory (use `--highlight-ink`);
dark showcase sections use `.stage-dark` so every token flips without new classes.

## 3. Typography

| Family | Role |
| --- | --- |
| **Geist** (`--font-sans`, `--font-display`) | All product UI and headings (`.t-h1`–`.t-h3`) |
| **Instrument Serif** (`--font-serif`) | Marketing headlines only (`.t-display`, `.t-headline`), the wordmark, italic accents |
| **Geist Mono** (`--font-mono`) | Labels, timecodes, counts (`.t-label`) |
| **Anton** (`--font-condensed`) | Inside caption previews only (Punch, Outline, Stacked, stickers) |

## 4. Shape, space, elevation

Radii `--radius-xs` 4 · `sm` 8 · `md` 14 · `lg` 22 px; pills for buttons and chips. `.card` = raised surface +
hairline; `.card-interactive` adds `--shadow-lift` on hover. Container 1320 px; section rhythm `.section-y`.
Touch targets ≥ 40–44 px.

## 5. Components

| Component | File | Notes |
| --- | --- | --- |
| `Button` / `ButtonLink` | `ui/Button.tsx` | `primary` (forest), `ink`, `outline`, `ghost`, `light` and `glass` (on footage) |
| `ChoiceGroup` / `MultiChoiceGroup` | `ui/Choice.tsx` | Native radios/checkboxes in labels; selected = forest border + lift |
| `Monitor` | `previews/Monitor.tsx` | Viewer frame on licensed footage, safe-area marks, optional label |
| `CaptionPreview` | `previews/CaptionPreview.tsx` | 15 styles × 15 animations; own clock or synced to a video (`timeline` + `time`) |
| `MotionPreview` | `previews/MotionPreview.tsx` | 12 motion elements on real footage; palette-driven |
| `TemplatePreview` / `TemplatePicker` / `TemplateLibrary` | `templates/` | Footage samples or live scenes; poster until played |
| `PodcastComposition` / `CaptionMotionDemo` | `demo/` | One timeline drives overlays, captions and the edit plan |
| `CreditPricing`, `PlanComparison`, `CreditCalculator`, `AddOns` | `pricing/CreditPricing.tsx` | Approved values only |

## 6. Motion principles

- Easing `--ease-out-expo` for entrances, `--ease-snap` for pops. UI 200–320 ms; reveals ≤ 1.1 s, once.
- No scroll hijacking, no autoplay audio (all video is muted). Text never moves once it has settled.
- Video plays only on screen (`useInViewport`); grids show posters until hovered/selected.
- **Reduced motion:** CSS animations removed globally; every preview's base state is its finished frame;
  hero film and demo hold a still until the viewer presses play.

## 7. Imagery

Real, licensed footage only (Mixkit Free License; see `src/content/stock.ts` and `/legal/credits`). No generated
people, no drawn presenters, no drawn products. Third-party footage is labelled as stock wherever it appears;
Era claims only the captions, graphics and edit on top.
