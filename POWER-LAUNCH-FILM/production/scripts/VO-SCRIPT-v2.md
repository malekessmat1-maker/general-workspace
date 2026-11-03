# VO script (v2): natural AI narrator

**Engine:** Chatterbox TTS (Resemble AI, **MIT**), run locally on CPU.
**Voice:** a generic deep male voice. Chatterbox is conditioned only on a **synthetic** reference: the v1 Kokoro narrator, itself a blend of stock Kokoro voices. **No recording of any real person was used. This is not a clone.**
**Takes and selection:** 2–4 candidate takes per line (different seeds, exaggeration 0.42–0.58, cfg 0.40–0.50). The most natural take was picked by Whisper word-error-rate, pacing, glitch and prosody scores (`production/voiceover/chatterbox/takes-report.json`).
**Post:** light post only (`src/audio/process_vo_v2.sh`): close-mic warmth EQ, de-ess, 2.5:1 compression and a small room in the mix. No pitch shift; the voice is natively about 90 Hz.
**Swap:** the client's own recording can replace it at any time. Put `vo_<id>.flac` in `production/voiceover/chatterbox/processed/`, re-run `src/utilities/plan_v2.py`, then `make_score_v2.py`.

| ID | Start | Dur | Line | Picked take | ASR check |
|---|---|---|---|---|---|
| a1_1 | 0:02.40 | 2.47 | Funny how the world remembers the names. | a1_1_t1.wav | "Funny how the world remembers the names." (WER 0.0) |
| a1_2 | 0:05.62 | 2.21 | The companies. The success. | a1_2_t0.wav | "The companies. The success." (WER 0.0) |
| a1_3 | 0:08.58 | 3.09 | But there was a time when none of it existed. | a1_3_t1.wav | "But there was a time when none of it existed." (WER 0.0) |
| a1_4 | 0:12.42 | 4.95 | Before the headlines. Before the recognition. Before anyone... believed. | a1_4_t2.wav | "before the headlines, before the recognition, before anyone believed." (WER 0.0) |
| a2_1 | 0:21.40 | 2.29 | And then... there's my story. | a2_1_t0.wav | "And then, there's my story." (WER 0.0) |
| a2_2 | 0:24.69 | 5.78 | Long before I knew what I wanted to become, there were already moments... that shaped me. | a2_2_t0.wav | "Long before I knew what I wanted to become, there were already moments that shaped me." (WER 0.0) |
| a2_3 | 0:31.47 | 2.93 | Small beginnings. Early experiences. | a2_3_t0.wav | "small beginnings, early experiences." (WER 0.0) |
| a2_4 | 0:35.40 | 3.37 | And a feeling... that I wanted to do something more. | a2_4_t1.wav | "and a feeling that I wanted to do something more." (WER 0.0) |
| a3_1 | 0:43.20 | 1.75 | Tennis taught me something. | a3_1_t1.wav | "Tennis taught me something." (WER 0.0) |
| a3_2 | 0:46.05 | 2.67 | That progress isn't always visible. | a3_2_t1.wav | "That progress isn't always visible." (WER 0.0) |
| a3_3 | 0:49.82 | 5.36 | That you can work for something for years, without knowing exactly where it will take you. | a3_3_t1.wav | "that you can work for something for years without knowing exactly where it will take you." (WER 0.0) |
| a3_4 | 0:56.28 | 3.05 | That losing a point doesn't mean the match is over. | a3_4_t0.wav | "That losing a point doesn't mean the match is over." (WER 0.0) |
| a4_1 | 1:06.80 | 2.97 | The work doesn't always happen in front of people. | a4_1_t0.wav | "The work doesn't always happen in front of people." (WER 0.0) |
| a4_2 | 1:10.87 | 4.41 | Sometimes it's repetition. Sometimes it's sacrifice. | a4_2_t1.wav | "Sometimes it's repetition. Sometimes it's sacrifice." (WER 0.0) |
| a4_3 | 1:16.38 | 3.50 | Sometimes, it's showing up when nobody is watching. | a4_3_t1.wav | "Sometimes it's showing up when nobody is watching." (WER 0.0) |
| a5_1 | 1:26.80 | 3.78 | There were moments that reminded me that the effort mattered. | a5_1_t0.wav | "There were moments that reminded me that the effort mattered." (WER 0.0) |
| a5_2 | 1:31.68 | 1.46 | Moments worth remembering. | a5_2_t0.wav | "moments worth remembering." (WER 0.0) |
| a5_3 | 1:34.24 | 2.17 | But I knew I wasn't finished. | a5_3_t1.wav | "But I knew I wasn't finished." (WER 0.0) |
| a6_1 | 1:38.60 | 2.21 | I've started things that didn't work. | a6_1_t0.wav | "I've started things that didn't work." (WER 0.0) |
| a6_2 | 1:41.36 | 2.57 | Built things that nobody ever saw. | a6_2_t0.wav | "built things that nobody ever saw." (WER 0.0) |
| a6_3 | 1:44.49 | 2.65 | Some ideas never made it past the screen. | a6_3_t0.wav | "Some ideas never made it past the screen." (WER 0.0) |
| a6_4 | 1:47.69 | 2.61 | Some never made it outside my head. | a6_4_t0.wav | "Some never made it outside my head." (WER 0.0) |
| a6_5 | 1:50.85 | 4.60 | And sometimes... I was afraid people wouldn't understand what I was trying to create. | a6_5_t0.wav | "And sometimes, I was afraid people wouldn't understand what I was trying to create." (WER 0.0) |
| a6_6 | 1:56.00 | 1.72 | So I never showed them. | a6_6_t1.wav | "So I never showed them." (WER 0.0) |
| a6_7 | 1:58.27 | 2.94 | Maybe that was the biggest failure of all. | a6_7_t1.wav | "Maybe that was the biggest failure of all." (WER 0.0) |
| a7_1 | 2:04.00 | 1.05 | But this time... | a7_1_t3.wav | "but this time." (WER 0.0) |
| a7_2 | 2:06.60 | 1.95 | I decided to stop waiting. | a7_2_t1.wav | "I decided to stop waiting." (WER 0.0) |
| a7_3 | 2:09.40 | 1.21 | And start building. | a7_3_t0.wav | "and start building." (WER 0.0) |
| a8_1 | 2:15.20 | 2.90 | Not another idea I'm keeping to myself. | a8_1_t0.wav | "Not another idea I'm keeping to myself." (WER 0.0) |
| a8_2 | 2:19.00 | 3.38 | Not another project waiting for the perfect moment. | a8_2_t0.wav | "Not another project waiting for the perfect moment." (WER 0.0) |
| a8_3 | 2:23.27 | 2.80 | This time, I'm putting it into the world. | a8_3_t1.wav | "This time, I'm putting it into the world." (WER 0.0) |
| a8_4 | 2:26.98 | 1.55 | This is Power. | a8_4_t1.wav | "This is power." (WER 0.0) |
