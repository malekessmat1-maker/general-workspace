# POWER — Launch Film · SCRIPT V2 ("FLASHBACK")
*A revision based on the client's notes on the v1 preview. The story, the voice-over lines and the ending are the same; the visual language is new.*

## The client's notes → how v2 answers them
1. **"Photos shouldn't be displayed like that — very fast, like a flashback, while telling my story on another background."**
   → The personal photos are no longer slow Ken Burns slides. They become **memory flashes**: bursts of 2–6 frames each, cut on shutter clicks and heartbeats, punched into the frame and gone, like a life flashing before your eyes. They are never the background; they **interrupt** it.
2. **"The voice should be more real."** → A natural, human-sounding narrator (see Voice).
3. **"Don't display the website for POWER — figure it out."** → The reveal is a **power-on**: a night tennis court's floodlights slam on one by one, and the light becomes the logo. No interface and no screenshots.

## The world (one continuous background)
The whole personal story plays out in **one place**: an empty **tennis court at night**, in total darkness, with a single faint pool of light, mist and dust in the air. Real night or stadium stock footage, licence-verified (Mixkit Free), or CG built in Three.js if no stock fits. The camera drifts slowly across the court, alone, like walking back through your own life.

The memories **flash over this world**. They are full-frame or punched-in hard frames with flash-frame whites, film-strip burns, light streaks and slight RGB separation on the cuts, and every flash gets a camera-shutter click or a heartbeat thump. Between bursts, darkness and the court return.

At the end, **that same court is where the power comes on.** The setting is the payoff.

## Structure (~2:35; VO lines exactly as in the brief)

### ACT 1 — BEFORE THE WORLD KNEW (0:00–0:20) · kept from v1, tightened
Projector lamp, archival founder frames in the film gate (the client approved private use of the supplied founder images), dust, flicker. Then the reel runs out and the lamp dies. Silence.
- **VO:** "Funny how the world remembers the names…" (the brief's lines)

### ACT 2 — THE FLASHBACK BEGINS (0:20–0:42)
- **Picture:** darkness, then the night court fades in. **Burst 1:** childhood. The twin photo and the trophy and medal photos come in rapid flashes (3–5 frames each), with a few longer 8–12 frame "holds" on the strongest moments so they register. Treat both twins equally.
- **Sound:** a single low piano note under it, plus shutter clicks.
- **VO:** "And then there's my story. / Long before I knew what I wanted to become…"

### ACT 3 — THE COURT (0:42–1:05)
- **Picture:** we drift onto the dark court. **Burst 2:** the tennis memories (night tennis, academy, clay court, forehand) in a faster burst. **The forehand frame lands exactly on a racket "thwack"** in the sound. A real ball sound, then a tennis ball rolls across the dark court, the only moving object.
- **VO:** "Tennis taught me something…"

### ACT 4 — THE WORK NOBODY SEES (1:05–1:25)
- **Picture:** **Burst 3** speeds up like a heartbeat rising: gym with friends, the portrait, hands typing, the treadmill (if the client supplies it), repetition. Flashes come in rhythmic groups that echo footsteps. Darkness between them, breathing room.
- **VO:** "The work doesn't always happen in front of people…"

### ACT 5 — A MOMENT OF RECOGNITION (1:25–1:38)
- **Picture:** the only **held** memory in the film: the award photo appears and **stays**, for about 3 s with a slow push, as if the mind pauses on it. Then it fades back into the dark court.
- **VO:** "There were moments that reminded me that the effort mattered…"

### ACT 6 — THE THINGS NOBODY SAW (1:38–2:02)
- **Picture:** the flashes turn into **unfinished things**: a blinking cursor, a half-built timeline, a sketch that stops, files never sent. Each flashes and then **dissolves into the court's mist** as particles. The court gets darker and the pool of light shrinks to nothing.
- **VO:** "I've started things that didn't work… / Maybe that was the biggest failure of all."
- **Then:** silence, 2 s.

### ACT 7 — THE DECISION (2:02–2:12)
- **Picture:** pure black, with the text one line at a time: BUT THIS TIME… / I DECIDED TO STOP WAITING. / AND START BUILDING.
- **Sound:** a heartbeat, then a hand finding a switch, a heavy **electrical breaker CLUNK**.
- **VO:** the same three lines.

### ACT 8 — POWER (2:12–2:35)
- **Picture:** **CLUNK. One floodlight bank ignites** over the court with a hum and a flicker. **CLUNK. CLUNK. CLUNK.** Each bank slams on, pushing back the darkness. The court is revealed fully lit, wet and glowing. The light pours into the centre and resolves into the **POWER logo**: the P-mark in brand red #E31737 on ink, with Geist type. Three words appear underneath in sequence, taken from what POWER actually offers: **EDITING · MOTION · GROWTH.**
- **VO:** "Not another idea I'm keeping to myself. / Not another project waiting for the perfect moment. / This time, I'm putting it into the world. / This is POWER."
- **End card:** EVERYTHING HAS A BEGINNING. / THIS IS OURS. / POWER / power-studio.vercel.app, then the sonic logo, built from the breaker clunk plus a rising chord.

## Voice (more real)
A natural, warm, deep male narrator. It must sound like a person, not a TTS: breaths, micro-pauses, varied pitch, a soft close-mic intimacy. It is a generic synthetic voice, never a clone of the client or any real or famous person.

Preferred free local engine: **Chatterbox (Resemble AI, MIT)**, with emotion exaggeration around 0.4–0.6 and its default voice, or another MIT/Apache, high-naturalness model (StyleTTS2). Kokoro is the fallback.

Post: room tone, natural breaths spliced at line starts, gentle EQ and compression, close-mic warmth, no robotic over-processing. Pace each act with the brief's direction.

## Finish
- 24 fps, with a documentary-grade grade: deep blacks, warm memory flashes against a cool, dark court, fine grain, halation on the floodlights.
- Score: an original piano and pulse that builds through the bursts, two total drop-outs (after Act 1 and before Act 7), and then the power-on surge.
- Formats: as before, a 1080p preview, a 4K master, a dedicated vertical master and cutdowns.
