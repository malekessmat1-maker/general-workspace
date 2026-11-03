# VO recording guide: the client's own voice

The preview uses a temporary AI narrator. These steps replace it with the real voice.

## Setup
- **Room:** the quietest room available, with soft furnishings (a wardrobe full of clothes or a bed and curtains is ideal). Switch off AC, fans and fridge noise and silence the phone. Record at night if the street is loud.
- **Mic:** cardioid (USB or XLR), **15–20 cm from the mouth, slightly off-axis** (aim at the cheek or corner of the mouth), with a pop filter. No laptop mic. If you only have a phone, use its voice memo in a closet, 20 cm away, angled.
- **Format:** **WAV, 48 kHz, 24-bit**, mono. Peaks around −12 dBFS and never above −6 dBFS. No processing, no noise reduction, no compression.
- **Takes:** **3 takes per section** (Act 1 to Act 8). Leave **2–3 s of silence** before and after each take. Slate verbally ("Act three, take two").
- **Room tone:** record **5 s of silence** in the same position at the start and at the end.
- **Body:** water at room temperature, no dairy beforehand, sit or stand upright. Smile slightly on the warm lines.
- **Delivery:** speak to one person, not an audience. It's your story; it is not a motivational speech. Slower than feels natural. The AI pace is about 2.5 words per second.

## Per-act direction
1. **Before the world knew:** curious and wry, as if sharing an observation with a friend.
2. **Before I knew where I was going:** warm memory. Smile on "small beginnings".
3. **The court:** grounded, simple truth. "That losing a point…" carries quiet pride.
4. **The work nobody sees:** matter-of-fact and private. The last line is almost to yourself.
5. **Recognition:** grateful, not boastful. Drop the energy on "But I knew I wasn't finished".
6. **The things nobody saw:** honest and vulnerable. Allow pauses. Don't perform sadness.
7. **The decision:** three short lines, each a decision. Leave space.
8. **POWER:** confident, open and light. "This is POWER." is simple, not a shout.

## Files and naming
- Raw takes go in `production/voiceover/raw/`, named `POWER_VO_A<act>_T<take>.wav`.
- Selected lines go in `production/voiceover/selected/`, named `vo_<id>.wav` (IDs from `production/scripts/VO-SCRIPT.md`, e.g. `vo_a3_3.wav`).
- Run `src/audio/process_vo.sh` (point it at `selected/`). It does the EQ, de-ess and compression. The pitch-shift step is for the AI voice only, so remove `rubberband=…` for the real voice.
- Then run `python3 src/audio/make_score.py`, which re-mixes, re-ducks and re-normalises to −14 LUFS. If the new lines run longer, adjust `VO_STARTS`.
- Final stems go in `production/voiceover/final/`.
