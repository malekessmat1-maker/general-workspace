# VO recording guide — POWER launch film

The preview runs on a synthetic temporary guide voice. That voice only fixes timing and is **not** the final read. Record these 32 lines yourself.

## Setup (free, at home)
- Use a quiet room with soft surfaces (a wardrobe full of clothes works well). Turn off fans and the AC.
- A phone works: put it in voice-memo / lossless mode, 15–20 cm from your mouth, slightly off-axis to avoid pops.
- Record each line **3 times**: (1) natural, (2) slower and quieter, (3) a touch more conviction.
- Leave 2 s of silence before and after each take. Name the files `A1-1_take1.wav` and so on, and drop them into `production/voiceover/raw/`.

## Performance notes
- Acts 1–2: reflective, close to the mic, almost a private thought. Don't "announce".
- Act 3: steady. Let the tennis lines breathe.
- Act 4: low and tired, but determined.
- Act 6: the most vulnerable part. Slow down. "So I never showed them." is barely above a whisper.
- Act 7: three short lines, each a decision. Leave real silence between them.
- "This is POWER.": calm and certain, not shouted.

## Lines and target windows

| id | starts at | target length | line |
|---|---|---|---|
| A1-1 | 0:01.6 | ≤ 3.1 s | Funny how the world remembers the names. |
| A1-2 | 0:04.8 | ≤ 2.4 s | The companies. The success. |
| A1-3 | 0:08.4 | ≤ 3.4 s | But there was a time when none of it existed. |
| A1-4 | 0:12.6 | ≤ 4.9 s | Before the headlines. Before the recognition. Before anyone believed. |
| A2-1 | 0:21.6 | ≤ 2.5 s | And then there's my story. |
| A2-2 | 0:24.6 | ≤ 5.9 s | Long before I knew what I wanted to become, there were already moments that shaped me. |
| A2-3 | 0:31.4 | ≤ 3.5 s | Small beginnings. Early experiences. |
| A2-4 | 0:35.6 | ≤ 3.6 s | And a feeling that I wanted to do something more. |
| A3-1 | 0:43.6 | ≤ 2.2 s | Tennis taught me something. |
| A3-2 | 0:47.0 | ≤ 3.2 s | That progress isn't always visible. |
| A3-3 | 0:51.2 | ≤ 5.9 s | That you can work for something for years, without knowing exactly where it will take you. |
| A3-4 | 0:58.6 | ≤ 3.8 s | That losing a point doesn't mean the match is over. |
| A4-1 | 1:09.4 | ≤ 3.6 s | The work doesn't always happen in front of people. |
| A4-2 | 1:14.4 | ≤ 4.3 s | Sometimes it's repetition. Sometimes it's sacrifice. |
| A4-3 | 1:20.4 | ≤ 3.7 s | Sometimes it's showing up when nobody is watching. |
| A5-1 | 1:30.4 | ≤ 4.1 s | There were moments that reminded me that the effort mattered. |
| A5-2 | 1:35.2 | ≤ 2.3 s | Moments worth remembering. |
| A5-3 | 1:38.4 | ≤ 2.6 s | But I knew I wasn't finished. |
| A6-1 | 1:43.4 | ≤ 2.9 s | I've started things that didn't work. |
| A6-2 | 1:46.6 | ≤ 2.9 s | Built things that nobody ever saw. |
| A6-3 | 1:50.0 | ≤ 3.6 s | Some ideas never made it past the screen. |
| A6-4 | 1:53.4 | ≤ 3.2 s | Some never made it outside my head. |
| A6-5 | 1:56.8 | ≤ 5.9 s | And sometimes, I was afraid people wouldn't understand what I was trying to create. |
| A6-6 | 2:02.2 | ≤ 2.3 s | So I never showed them. |
| A6-7 | 2:05.0 | ≤ 3.3 s | Maybe that was the biggest failure of all. |
| A7-1 | 2:11.0 | ≤ 1.9 s | But this time... |
| A7-2 | 2:14.0 | ≤ 2.7 s | I decided to stop waiting. |
| A7-3 | 2:17.0 | ≤ 2.1 s | And start building. |
| A8-1 | 2:21.2 | ≤ 3.7 s | Not another idea I'm keeping to myself. |
| A8-2 | 2:24.6 | ≤ 4.0 s | Not another project waiting for the perfect moment. |
| A8-3 | 2:28.6 | ≤ 3.2 s | This time, I'm putting it into the world. |
| A8-4 | 2:32.4 | ≤ 1.9 s | This is POWER. |

## Pickup checklist
- [ ] All 32 lines recorded, 3 takes each
- [ ] Room tone: 30 s of silence in the same room
- [ ] No clipping (peaks under −3 dBFS)
- [ ] Pronunciation of "POWER" consistent across the A8 lines
- [ ] Selected takes copied into `production/voiceover/selected/`

After recording, the audio is re-timed and re-mixed with `src/audio/score.py`: the music already ducks under the VO.
