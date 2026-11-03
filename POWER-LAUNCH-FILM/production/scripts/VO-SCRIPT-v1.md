# VO script: POWER launch film

**Current narration:** an **AI narrator**. This is a generic synthetic voice: Kokoro-82M, Apache-2.0, run locally, a blend of stock voices. It is deep, calm and unhurried. It is **not** a clone or imitation of the client or anyone else.

**Swapping in the client's voice:**
1. Record the client using `production/recording-guide/VO-RECORDING-GUIDE.md`.
2. Drop the selected takes into `production/voiceover/selected/` named `vo_<id>.wav`.
3. Copy them to `production/voiceover/ai-narrator/processed/` (or point `make_score.py` at the new folder).
4. Re-run `python3 src/audio/make_score.py`. Timings live in `VO_STARTS`.

**Files:**
- Line audio: `production/voiceover/ai-narrator/lines/raw_<id>.wav`, processed to `processed/vo_<id>.wav`
- Full VO stem: `production/voiceover/ai-narrator/final/vo-stem.flac`
- Captions: `exports/*.srt`

| ID | Start | Dur | Line | Direction |
|---|---|---|---|---|
| a1_1 | 0:02.6 | 3.2 | Funny how the world remembers the names. | Wry, intimate. A half-smile in the voice. |
| a1_2 | 0:06.6 | 2.3 | The companies. The success. | Two weighted beats. |
| a1_3 | 0:09.7 | 3.2 | But there was a time when none of it existed. | Lower, slower on "none of it". |
| a1_4 | 0:13.6 | 5.1 | Before the headlines. Before the recognition. Before anyone believed. | Build the three "before"s; land softly on "believed". |
| a2_1 | 0:21.2 | 2.3 | And then... there's my story. | Turn inward. Let the pause sit. |
| a2_2 | 0:24.3 | 5.5 | Long before I knew what I wanted to become, there were already moments that shaped me. | Warm, remembering. |
| a2_3 | 0:30.9 | 3.1 | Small beginnings. Early experiences. | Gentle. |
| a2_4 | 0:35.0 | 3.5 | And a feeling... that I wanted to do something more. | Quiet resolve on "more". |
| a3_1 | 0:42.6 | 2.1 | Tennis taught me something. | Simple, true. |
| a3_2 | 0:45.8 | 3.0 | That progress isn't always visible. | n/a |
| a3_3 | 0:50.3 | 5.8 | That you can work for something for years, without knowing exactly where it will take you. | One breath if possible. The impact cut lands on "years". |
| a3_4 | 0:58.4 | 3.6 | That losing a point doesn't mean the match is over. | Steady, a little proud. |
| a4_1 | 1:07.6 | 3.4 | The work doesn't always happen in front of people. | Matter-of-fact. |
| a4_2 | 1:12.6 | 4.5 | Sometimes it's repetition. Sometimes it's sacrifice. | Rhythmic. |
| a4_3 | 1:19.0 | 3.9 | Sometimes, it's showing up when nobody is watching. | Private, near-whisper. |
| a5_1 | 1:27.6 | 3.9 | There were moments that reminded me that the effort mattered. | Grateful. No boasting. |
| a5_2 | 1:32.8 | 2.3 | Moments worth remembering. | n/a |
| a5_3 | 1:36.2 | 2.3 | But I knew I wasn't finished. | Darker. Under the breath. |
| a6_1 | 1:40.6 | 2.7 | I've started things that didn't work. | Honest, slightly uncomfortable. |
| a6_2 | 1:44.0 | 3.0 | Built things that nobody ever saw. | n/a |
| a6_3 | 1:48.2 | 3.4 | Some ideas never made it past the screen. | n/a |
| a6_4 | 1:52.4 | 2.9 | Some never made it outside my head. | Quieter. |
| a6_5 | 1:56.6 | 6.0 | And sometimes, I was afraid people wouldn't understand what I was trying to create. | The most vulnerable line. Slow. |
| a6_6 | 2:03.6 | 2.0 | So I never showed them. | Flat, final. |
| a6_7 | 2:06.6 | 3.3 | Maybe that was the biggest failure of all. | Let it hang. Silence follows. |
| a7_1 | 2:13.0 | 1.6 | But this time... | Barely above silence. |
| a7_2 | 2:15.8 | 2.5 | I decided to stop waiting. | Decision in the voice. |
| a7_3 | 2:19.4 | 1.8 | And start building. | Forward, certain. |
| a8_1 | 2:25.4 | 3.7 | Not another idea I'm keeping to myself. | Confident, lighter. |
| a8_2 | 2:29.8 | 3.9 | Not another project waiting for the perfect moment. | n/a |
| a8_3 | 2:34.4 | 3.1 | This time, I'm putting it into the world. | Open, smiling. |
| a8_4 | 2:38.6 | 1.8 | This is POWER. | Simple. Don't oversell it. |

**Silences:**
- 0:19.3–0:20.8: everything stops.
- 2:09.85–2:12.0: total silence.
- Act 7 is near silence between the lines.
