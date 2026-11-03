# VO script (v4.1: ATTENTION)

**v4.1 voice:** the client's own ElevenLabs take ("Odom – Deep, Powerful, Dramatic", eleven v4, trailer delivery, one continuous 61.4 s read), split into 23 lines by `src/audio/split_odom_v41.py` (Whisper word timestamps + true inter-line silences), lightly processed, and placed by speech onset / stressed-word onset. Lines: `production/voiceover/elevenlabs-odom/{lines,processed}/`. The Chatterbox v4 lines below remain as the fallback.

**Engine in this cut (v4):** Chatterbox (MIT), run locally. A generic synthetic narrator conditioned only on a synthetic reference, **not a clone**. There were 4 takes per line, with more expressive settings than v3; the most human take was picked by Whisper accuracy, pacing and prosody.
ElevenLabs was approved but the workspace could not generate (see `production/voiceover/ELEVENLABS-SPEND.md`, 0 credits used). Tagged lines ready for the swap: `scripts/VO-V4-TAGGED.md`. Per-section stems: `production/voiceover/chatterbox-v4/final/vo-section-*.flac`.

| ID | Start | Dur | Line | Take | ASR check |
|---|---|---|---|---|---|
| v4_01 | 0:00.26 | 2.47 | A garage in Los Altos. | v4_01_t1.wav | "A garage in Los Altos." (WER 0.0) |
| v4_02 | 0:02.96 | 2.25 | A dorm room at Harvard. | v4_02_t1.wav | "A dorm room at Harvard." (WER 0.0) |
| v4_03 | 0:05.33 | 3.25 | A rocket that failed… three times. | v4_03_t1.wav | "A rocket that failed three times." (WER 0.0) |
| v4_04 | 0:08.19 | 2.86 | What do they all have in common? | v4_04_t3.wav | "What do they all have in common?" (WER 0.0) |
| v4_05 | 0:11.75 | 2.25 | They didn't just build products. | v4_05_t3.wav | "They didn't just build products." (WER 0.0) |
| v4_06 | 0:15.68 | 2.97 | They made the world… pay attention. | v4_06_t3.wav | "They made the world pay attention." (WER 0.0) |
| v4_07 | 0:19.17 | 2.80 | Attention built empires. | v4_07_t3.wav | "attention-built empires." (WER 0.0) |
| v4_08 | 0:21.75 | 2.93 | Today… attention is content. | v4_08_t0.wav | "Today, attention is content." (WER 0.0) |
| v4_09 | 0:24.54 | 1.74 | Everyone hits record. | v4_09_t3.wav | "Everyone hits record." (WER 0.0) |
| v4_10 | 0:26.17 | 2.33 | Most of it… never gets watched. | v4_10_t1.wav | "Most of it never gets watched." (WER 0.0) |
| v4_11 | 0:28.54 | 2.15 | Not because the idea was bad. | v4_11_t2.wav | "Not because the idea was bad." (WER 0.0) |
| v4_12 | 0:30.54 | 2.19 | Because it had no power. | v4_12_t2.wav | "because it had no power." (WER 0.0) |
| v4_13 | 0:33.76 | 2.14 | This is Power. | v4_13_t3.wav | "This is power." (WER 0.0) |
| v4_14 | 0:39.38 | 1.62 | We cut the noise. | v4_14_t3.wav | "We cut the noise." (WER 0.0) |
| v4_15 | 0:42.17 | 4.29 | Long-form. Short-form. Every second earns its place. | v4_15_t1.wav | "Long form, short form, every second earns its place." (WER 0.0) |
| v4_16 | 0:51.03 | 2.03 | Then we make it move. | v4_16_t0.wav | "Then we make it move." (WER 0.0) |
| v4_17 | 0:56.66 | 5.16 | Motion. 3D. Detail you feel… before you notice. | v4_17_t3.wav | "Motion. 3D. Detail you feel before you notice." (WER 0.0) |
| v4_18 | 1:04.58 | 1.86 | And we take it further. | v4_18_t1.wav | "and we take it further." (WER 0.0) |
| v4_19 | 1:06.69 | 2.09 | Strategy. Distribution. | v4_19_t3.wav | "strategy, distribution." (WER 0.0) |
| v4_20 | 1:09.17 | 3.07 | From the first frame… to the final post. | v4_20_t3.wav | "from the first frame to the final post." (WER 0.0) |
| v4_21 | 1:13.03 | 3.82 | Every empire started… at three percent. | v4_21_t1.wav | "Every empire started at 3%." (WER 0.333) |
| v4_22 | 1:22.17 | 2.67 | Content that commands attention. | v4_22_t0.wav | "content that commands attention." (WER 0.0) |
| v4_23 | 1:24.60 | 2.01 | Choose your level of power. | v4_23_t0.wav | "Choose your level of power." (WER 0.0) |
