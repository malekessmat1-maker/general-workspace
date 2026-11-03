# VO v4 "ATTENTION": lines with ElevenLabs (v3-model style) direction tags

Use this file to swap the local Chatterbox narrator for a premium human-sounding voice. **No ElevenLabs credits have been spent.** It is waiting on the client's budget approval.

**How to swap:**
1. Generate each line as its own file named `vo_<id>.wav`.
2. Put the files in `production/voiceover/chatterbox-v4/selected/`. Keep the names, or point `process_vo_v4.sh` at the new folder.
3. Run `src/audio/process_vo_v4.sh`, then `python3 src/utilities/plan_v4.py`, then `python3 src/audio/make_mix_v4.py`.

The cue sheet (`src/v4/plan.json`, flattened in `production/audio/CUE-SHEET-v4.csv`) fixes every start time on the 75 BPM grid. Stay within the **max length** of each line, or the line runs into the next cue.

**Voice brief:**
- A deep, warm male narrator in his late 30s to 40s.
- Calm confidence and close-mic intimacy; a documentary tone that builds to a launch-trailer tone.
- Generic only: **not a clone and not a sound-alike of any real person.**
- Suggested settings: Stability 35–45 (natural variation), Similarity 75, Style 30–45, Speaker boost on. Choose the voice from the stock library or design it with Voice Design. Never clone a real voice.

| ID | Start (s) | Max length (s) | Section | Tagged line |
|---|---|---|---|---|
| v4_01 | 0.40 | 1.55 | cold open | [quiet, intimate] [slow] A garage in Los Altos. |
| v4_02 | 2.00 | 1.55 | cold open | [quiet, intimate] A dorm room… at Harvard. |
| v4_03 | 3.60 | 2.35 | cold open | [measured] A rocket that failed… [short pause] three times. |
| v4_04 | 6.00 | 1.95 | cold open | [curious, leaning in] What do they *all*… have in common? |
| v4_05 | 9.60 | 2.35 | cold open (over the drop) | [rising energy, confident] They didn't just build products. |
| v4_06 | 12.00 | 2.35 | cold open | [building] They made the world… [beat] *pay attention.* |
| v4_07 | 16.20 | 1.75 | title card | [low, weighty, slow] Attention… built empires. |
| v4_08 | 18.00 | 2.30 | low power | [softer, reflective] Today… attention *is* content. |
| v4_09 | 20.40 | 1.95 | low power | [matter-of-fact] Everyone hits record. |
| v4_10 | 22.40 | 2.75 | low power | [a little sad] Most of it… never gets watched. |
| v4_11 | 25.20 | 1.75 | low power | [gentle] Not because the idea was bad. |
| v4_12 | 27.00 | 2.30 | low power | [quiet, almost a whisper at the end] Because it had… no power. |
| v4_13 | 32.00 | 1.55 | power on | [proud, warm, a smile in the voice] This is Power. |
| v4_14 | 36.40 | 2.30 | 01 editing | [crisp, rhythmic] We cut the noise. |
| v4_15 | 39.20 | 4.70 | 01 editing | [crisp, on the beat] Long-form. Short-form. [pause] Every second earns its place. |
| v4_16 | 49.00 | 2.35 | 02 motion | [energised] Then we make it *move.* |
| v4_17 | 53.60 | 6.40 | 02 motion | [awed, slower] Motion. 3D. [pause] Detail you feel… before you notice. |
| v4_18 | 61.60 | 1.95 | 03 growth | [forward-leaning] And we take it further. |
| v4_19 | 63.60 | 2.70 | 03 growth | [confident] Strategy. Distribution. |
| v4_20 | 66.40 | 3.90 | 03 growth | [building to a peak] From the first frame… [beat] to the final post. |
| v4_21 | 70.60 | 2.85 | callback | [hushed, deliberate] Every empire started… [beat] at three percent. |
| v4_22 | 79.20 | 2.35 | full power | [big, warm, unhurried] Content that commands attention. |
| v4_23 | 81.60 | 2.35 | full power | [smiling, inviting] Choose your level of power. |

**Delivery notes:**
- Breathe between the cold-open lines. A real, audible breath before v4_04 and v4_21 sells the human read.
- In the cold open, land the last word of each line on a beat: 1.6, 3.2, 4.8 and 8.0 s.
- Say "Power" as a word, never as letters.
