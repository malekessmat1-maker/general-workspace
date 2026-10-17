# Era AI × Clawd: "The Tangle" (30 s, 16:9, 24 fps)

Logline: Clawd wants to make a film, but its raw clips are a hopeless grey tangle, so it feeds the tangle into a glowing
orange Era chip, and out comes a finished, captioned, branded film that Clawd watches, delighted.

World: one dark editorial studio at night. Palette from the brand: charcoal `#12110F` / `#1C1A17`, warm greys `#3A3731`
/ `#5E5A52`, cream `#F3F0E8`, Era orange `#FF5A1F` with deep orange `#B8340A`, and one tiny blue accent `#4F7BFF`
(the "hybrid" clip). Clawd stays its own clay.
Colour arc: grey and dim (a single desk lamp, the tangle is grey) → the orange glow of the chip enters from the right
→ the finished film is full warm orange → the end card is charcoal with one orange glow.
Light: `glow()` for the lamp, the chip core, the travelling dots on the wires and the screen.

Motif: the film strip. A grey knotted tangle at the start; a neat straight strip of orange / red / blue frames in the
film; the same neat strip sweeps under the "era" wordmark at the end. Also the brand's node-graph wires with glowing
orange dots travelling along them.

Clawd's arc: bored → confused → frustrated → sad slump → surprised (glow) → idea / determined → awed (nervous) →
determined throw → surprised take → hopeful → starstruck → love → excited hop → proud → happy wave.

Rendering note: no GPU, so p5.brush watercolour `fill` is turned into flat washes globally (`LITE` in core.js).

Shots:
  A  0.0–7.0  [in: iris opens from charcoal on Clawd]  THE TANGLE
     Clawd at a desk under a lamp, a big grey knot of film strip in front of it. Clawd pulls at it; the knot springs
     back. Clawd slumps. An orange glow pulses at the right edge; Clawd looks, gets the idea, scoops the tangle up
     overhead and turns right. Camera: medium, slow push in.
     reads: 0.0–1.2  iris opens: Clawd, desk, lamp, grey tangle (bored)
            1.2–3.3  Clawd tugs the tangle twice (arm reaches, knot stretches and snaps back), confused → frustrated (scribble)
            3.3–4.3  sad slump, a held beat
            4.3–5.3  orange glow pulses from off-screen right; Clawd's eyes go first, then a surprised take
            5.3–6.3  idea (bulb), the tangle is lifted overhead, determined
            6.3–7.0  turn right through key views; whip pan right with a smear (cut on action)
  B  7.0–15.5  [whip pan continues in]  THE ERA CHIP
     A giant rounded chip with pins sits on the right, its core glowing orange, a slot on top, wires running off its
     pins. Clawd trots in from the left with the tangle overhead, stops, looks up (awe/nervous), winds up and throws the
     tangle on an arc into the slot. The chip gulps (squash, flash), dots race along the wires, it pulses on the beat.
     A beam of light opens from the core; the camera pushes into the orange core.
     reads: 7.0–8.6  Clawd trots in (side view), tangle overhead; chip already glowing at right
            8.6–9.7  stops, looks up at the chip: nervous awe (sweat), then determined
            9.7–10.4 crouch / wind-up, throw
            10.4–11.3 tangle flies along an arc into the slot (the eye follows it up)
            11.3–12.2 GULP: chip squashes, flash, Clawd jumps back (surprised take)
            12.2–14.4 the chip works: orange dots travel the wires, core pulses on the beat; Clawd leans in, hopeful
            14.4–15.5 core flares, camera pushes into it until the frame is orange (match into C)
  C  15.5–24.5  [in: orange flash fades]  THE FILM
     A big screen stands beside the chip, Clawd sits in front of it (q view, face visible). On screen: three neat clips
     (orange, red, blue frames) slide onto a timeline and snap together while a playhead sweeps; then the finished film:
     an orange sun rises over charcoal hills, a little painted Clawd hops across, a cream caption bar pops in and orange
     brand corners frame it. Clawd: starstruck → love (hearts) → excited hop.
     reads: 15.5–16.5 flash fades: screen, chip, Clawd seen together
            16.5–18.8 clips slide in one by one and snap; playhead sweeps (Clawd's eyes follow)
            18.8–19.3 orange wipe inside the screen
            19.3–21.6 the finished film: sun rises, mini Clawd hops, caption bar pops, brand corners
            21.6–22.6 Clawd: starstruck
            22.6–24.0 love, hearts, an excited hop
            24.0–24.5 brush wipe in charcoal / orange
  D  24.5–30.0  [in: brush wipe finishes]  THE PAYOFF
     Charcoal stage, one warm orange glow. The neat film strip sweeps in from the left as an underline, and the word
     "era" (the only lettering in the film, via letter()) pops in above it with an orange dot. Clawd stands beside it,
     proud, bounces on the beat, then waves at the viewer. The iris closes on Clawd and the word (rhymes with the
     opening iris on Clawd at the desk: same character, the grey tangle now a neat orange strip).
     reads: 24.5–25.4 wipe off; charcoal stage, glow, Clawd proud at left
            25.4–26.6 film strip sweeps in, "era" pops above it
            26.6–28.2 hold on the wordmark, Clawd bounces proudly beside it
            28.2–29.2 Clawd waves
            29.2–30.0 iris closes on Clawd + word, to charcoal
  [out: iris to charcoal]

Checks: an event in every shot (tug & fail / throw & gulp / film plays & delight / logo lands); one read at a time;
a transition at every seam (iris in, whip pan, push into core + flash, brush wipe, iris out); no text except "era" once
at the end; ending rhymes with the opening (iris on Clawd, tangle → neat strip).
