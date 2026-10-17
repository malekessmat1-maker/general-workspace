# Era AI: "Idea In" (30 s, 16:9, Dark Tech Keynote)

## Style choice and why

**Style: Dark Tech Keynote (`styles/dark-keynote`).** Chosen over Exploded Teardown, Sci-fi Hologram HUD and Living Screencast.

- Era is software, not a physical object: its protagonist is an interface (a prompt caret, clip tiles, the `era` chip, an edit timeline). Dark Tech Keynote is the library's style for exactly that, while Exploded Teardown needs a physical product to open up.
- The style's colour law, *a near-black stage with one saturated accent reserved for what the product does*, is Era's brand already: charcoal plus Era orange `#FF5A1F`. The style's own example accents include a signal orange.
- Its native moves map one to one onto Era's story: **generated accumulation** (a pile of raw clips), **freeze**, **type streams** (pop-ups / full motion / hybrid as coloured category trails, which is also how Era's own site colour-codes them), **light reveal** (the finished video), **number from glyph noise** (208 motion styles).
- Hologram HUD would add scanlines and sci-fi chrome that Era's editorial look doesn't have; Living Screencast would need a real OS.

**Brand vs style tension, resolved:** STYLE.md wants slightly cool neutrals; Era's charcoal `#12110F` is a hair warm. I use a neutral charcoal ladder (`#0B0B0C` → `#18181A`, no brown) so both read correctly; orange is the only saturated colour on static UI. Era's blue/red type dots appear only as moving category trails (allowed by §3), and the problem red (`UNEDITED` badges) disappears for good after the turn.

**Decisions made without the user** (they were not available): no voice-over (keeps the film tight and on-screen type carries the message; saves the CPU the voice tier would cost), so no `.srt` either; music and foley fully synthesised with numpy (no sample downloads, no paid APIs); no storyboard stop. Wordmark set in Bricolage Grotesque as on the site; it is the user's own product mark.

## Three candidate structures

1. **Side by side.** Split screen: a manual editor drowning in a timeline on the left, Era finishing early on the right. Clear, but half of every frame is spent on the problem and each image is half the size.
2. **Mess → freeze → one action → reveal.** A caret types an idea, raw clips pile up by rule, everything freezes, the era chip swallows the pile, a finished video is revealed. Strong, but after reading `DEMO.md` this is the demo's own arc (typed-cursor opening, accumulation, freeze, collapse, reveal, number, cursor echo). Rejected for that reason (first draft of this treatment, rewritten).
3. **Follow the signal (chosen).** The camera rides one glowing orange dot along a hairline wire, the way signals travel on Era's own node graph. It passes the three inputs one by one (a typed prompt card, a spray of raw clips, a brand palette), the dots multiply and converge, everything enters the era chip, and a whip pull-out reveals the whole machine lit at once. From the chip, outputs stream into an edit timeline; the "Your video" node opens into the finished video, which re-cuts itself into three ratios; one number; the end card, with the node graph still running quietly behind it.

Why 3: the headline is a sentence about input and output, so the film's shape is the pipe itself, and the moving dot is the site's own signature image, not the library's cliché. It also keeps every one of the style's rules (UI as protagonist, one accent, snap-grid motion, light reveal).

## Logline and arc

One orange spark carries an idea through Era, and comes out the other side as a finished, captioned, branded video.

- **Setup (0–8 s):** the spark collects the inputs: a prompt, raw unedited clips (the only problem colour: red `UNEDITED` badges), a brand palette.
- **Turn (8–10.5 s):** the wires converge into the era chip; a held breath of digital silence; the chip lights and a whip pull-out shows the entire machine at once. The red badges are gone for good.
- **Resolution (10.5–25 s):** type streams into an edit timeline, light reveal of the finished video, three ratios, 208 styles.
- **Ending (25–30 s):** the wordmark, the headline, the orange "Start creating" button, with the node graph still flowing behind (the product running quietly).

## Benchmark

- **Keynote software reveals in general (black stage, one line per screen, the lone giant number):** learn the confidence of empty space and one idea per screen. Don't take any interface, font, sound or shot.
- **Signal-flow title sequences (circuit traces, packet animations in network explainers):** learn the lateral tracking oner that follows one particle and the reveal of a whole system by pulling out. Don't take any specific design.

## Shot list (24 fps, 120 bpm, 1 bar = 2 s)

| # | Time | Framing / angle | Camera move | What happens | Why |
|---|---|---|---|---|---|
| 1 | 0.0–2.75 | Extreme close-up, frontal | Tracking with the dot along the wire (right to left on screen), zoom 2.2 | A glowing orange dot glides along a hairline wire, turns a right-angle corner; a mono label `INPUT 01 · PROMPT` slides past; it hits the Prompt card, which types `a 30s launch film for my podcast` | Hook: motion from frame 1, one living element |
| 2 | 2.75–5.5 | Close | Continuing lateral track, slight pull to 1.8 | The dot drops down a branch to the Footage node: raw clip tiles (procedural thumbnails, mono filenames, red `UNEDITED` badges) spray out of it by rule, crooked, faster and faster; a second dot starts | Generated accumulation: raw material, overload |
| 3 | 5.5–8.0 | Close | Track continues, pull to 1.5 | Brand node: palette swatches (Ember, Signal, Night Drive, Mono, custom hex) fan out; a third dot; the three dots run side by side, the beat divides (quarters → eighths → sixteenths) | Acceleration; the inputs are complete |
| 4 | 8.0–9.0 | Medium | Push-in to the era chip (1.5 → 2.6) | The three wires converge into the chip; the dots and all inputs are sucked in; at 8.5 digital silence | Time held: the decision |
| 5 | 9.0–12.0 | Wide, top-down plan | **Whip pull-out in one beat** (2.6 → 0.8), then locked | The chip lights (felt hit + sine drop): the whole node graph appears lit at once, Prompt / Footage / Brand → era → Captions / Motion / Your video, dots pouring through. Mono label `INPUT` → `OUTPUT`. Headline "Your idea in." | Signature shot: cause and effect seen at once; the system view |
| 6 | 12.0–17.0 | Wide on a timeline panel | UI expand from the Captions node, then slow lateral track | Elements stream out as type streams (orange pop-ups, red full motion, blue hybrid trails) into a 3-row edit timeline with timecodes and tags; one snap-grid beat at 14.0. Headline "Captions. Motion. Your colours." | Order read by the eye; the promise in one motion |
| 7 | 17.0–21.5 | Full frame | Push-in into the "Your video" frame, then near-locked | The video frame expands from the timeline's playhead; a light band sweeps and reveals the finished video (a procedural podcast-studio scene with an on-screen caption and orange lower third). Then it re-frames 16:9 → 9:16 → 1:1 → 16:9 on beats, with a mono ratio label | Presentation: the output as hero; light is the reveal |
| 8 | 21.5–25.0 | Close, centred | Slight push | Breath, then digits scramble and lock one per sixteenth: **208**, label `MOTION STYLES · 25 FIELDS` | The lone giant number |
| 9 | 25.0–30.0 | Wide, centred | Locked; the number collapses (CRT-off squash) into the chip, which widens into the end card | `era` + orange superscript `AI`; "Your idea in. A finished video out."; an orange "Start creating" button; `eraaistudio.vercel.app`; the node graph keeps flowing faintly behind | The product running quietly; ending echoes the opening dot |

Camera moves used: tracking, pull, push, whip pull-out, top-down plan, UI expand, lateral track, locked.

## Beat sheet (second by second)

- 0.0 the dot is already moving; low room tone; a soft tick at every grid line it crosses (quarters).
- 1.0 corner turn (glass tap). 1.25 hits the Prompt card: the card pops (0.22 s); 1.3–2.6 the prompt types (one soft key per character).
- 2.75 the dot leaves on a branch; 3.25 Footage node; 3.25–5.5 clips spray out 1 → 18, each a scattered, detuned pluck with random pan; badges blink red.
- 5.5 Brand node; 5.75–7.25 six swatches fan out on eighths (felt ticks in key); 6.0 second and third dot run beside the first; pulse divides to sixteenths at 7.0.
- 8.0 push-in, all inputs fly into the chip on curved paths (whoosh). 8.5–9.0 digital zero.
- 9.0 chip hit (felt mallet + sine drop) and whip pull-out; 9.5–12.0 wires draw, dots flow, output nodes pop on eighths; headline "Your idea in." 10.0–12.0.
- 12.0 UI expand to the timeline; 12.25–14.0 streams fly; 14.0 SNAP chord; 14.0–17.0 track, headline holds 3 s.
- 17.0 dive into the playhead frame; 17.5–18.8 light reveal (shimmer starts at 17.2, J-cut); 19.0 caption pops in the video; 19.5 to 9:16, 20.25 to 1:1, 21.0 back to 16:9.
- 21.5 near-silence breath 0.25 s; 21.75–22.5 digits lock (grains); 22.75 label types; hold to 25.0.
- 25.0 number collapses into the chip; 25.5 wordmark; 26.0 headline; 26.5 button lights on the final chord; 27.0 URL; hold to 30.0.

## Cue map

120 bpm, 4/4, 15 bars, beat = 0.5 s, bar = 2 s. Score shape: **the beat divides to accelerate** (quarters → eighths → sixteenths) while the dots multiply, then silence, then one chord that everything lands on, then a long ring-out. No phasing, no subtraction.

| Bars | Time | Music state | Hits |
|---|---|---|---|
| 1–2 | 0–4 | Felt-mallet quarters on D (one per wire grid line), room tone | corner 1.0, card 1.25, typing on 1/16 |
| 2–3 | 3.25–5.5 | Same quarters + scattered detuned plucks (clips) | |
| 3–4 | 5.5–8.0 | Eighths, then sixteenths from 7.0; marimba-like FM mallet climbing D lydian | swatches on eighths |
| 5 | 8.0–8.5 | Whoosh, riser | |
| 5 | 8.5–9.0 | Digital zero | |
| 5–6 | 9.0–12.0 | Chip hit, low sine pulse on beats, mallet arpeggio in D lydian | 9.0 |
| 7–9 | 12.0–17.0 | Pad enters at the SNAP (Dmaj9 at 14.0) | 14.0 |
| 9–11 | 17.0–21.5 | Pad swell, glockenspiel glints on ratio snaps | 17.5, 19.5, 20.25, 21.0 |
| 11–13 | 21.5–25.0 | Breath, then digit grains, mallets on sixteenths for the locks | 21.75–22.5 |
| 13–15 | 25–30 | One chord (Dmaj9) lands at 26.5 and rings out | 26.5 |

## Sound design table

| Section | Ambience | Foley | Music |
|---|---|---|---|
| Prompt (0–2.75) | quiet room, low fan | dot ticks, corner glass tap, card pop, soft keys | felt quarters |
| Footage (2.75–5.5) | fan + faint coil whine | clip spawns: scattered detuned plucks, random pan | felt quarters |
| Brand (5.5–8) | room | swatch felt ticks in key | eighths → sixteenths, mallet climb |
| Converge (8–9) | room then digital zero | whoosh, intake | riser, then nothing |
| Machine (9–12) | room | chip hit (felt + sine drop), node pops | pulse + arpeggio |
| Timeline (12–17) | room | trail swishes, snap thump at 14.0 | pad from 14.0 |
| Reveal (17–21.5) | room | light shimmer (J-cut), ratio snaps (glass) | pad swell, glock glints |
| Number (21.5–25) | near-silence, then room | digit grains, lock ticks | sixteenth mallets |
| End (25–30) | room | CRT-off squash, button felt hit | final chord rings out |

## Titles and type

- **Headlines:** Inter 600, one line per screen, white, about 64–72 px. Mono labels (JetBrains Mono, wide tracking, uppercase, grey) above them.
- **The number:** Inter Tight 600, about 420 px, tracking −4.5 %, white; no caption over it.
- **Wordmark:** "era" in Bricolage Grotesque 700 with a small orange superscript "AI" (the user's own mark).
- **Typed text** (the prompt) is its own subtitle; there is no voice, so there are no caption toasts and no `.srt`.
- Every headline holds at least (letters ÷ 15 + 1.5) s after it lands; `readcheck.mjs` verifies.

## Comparison with the demo (DIRECTOR.md §11)

| | Demo (*Room to Think*) | This film |
|---|---|---|
| Structure | mess → freeze → press → reveal → number → put-away → echo | follow-the-signal journey through a node graph |
| Opening | cursor types the title in a locked close-up | a moving orange dot tracked along a wire |
| Signature shot | ring collapse into a snap grid | whip pull-out revealing the whole lit machine |
| Camera path | continuous pull-back, push, whip-out, 3/4 turn | lateral tracking oner, push, whip-out, plan view, dive |
| Score shape | phasing marimbas → one chord → subtraction | beat division (quarters → sixteenths) → silence → pulse/pad → one chord |
| Ending | cursor blinks out after the tagline | end card over the node graph still running |

Six of six differ in their main idea; shared vocabulary (light reveal, scramble number, type streams) comes from the style itself.
