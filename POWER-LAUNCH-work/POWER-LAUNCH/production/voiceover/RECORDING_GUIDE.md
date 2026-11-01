# Voiceover — Recording Guide

Your real voice is the final narration. Until you record, the film uses a **temporary** synthetic voice for timing only (labelled `TEMP VO`). It never ships.

## The voice
Calm. Personal. Controlled. Reflective. **Not** a motivational influencer. No shouting, no forced deep voice.
**The most emotional lines are the quietest.** Imagine you're remembering, not advertising.

## What to read (merged script v1.1 — see `production/scripts/MERGED_SCRIPT_v1.1.md`)
| # | Line(s) | Scene | Delivery |
|---|---|---|---|
| 01 | The world remembers the names. … The companies. … The success. … But every one of them started somewhere small. … Before the headlines. Before anyone believed. | Act 1 | Thoughtful, slightly mysterious. Give each phrase its own weight. Build a little on "Before anyone believed." |
| 02 | And then there's me. *(2 s pause)* … Just one in a million. … Long before I knew what I wanted to build, there were moments that shaped me. … Small beginnings. Early experiences. … And a feeling that I wanted to do something more. | Act 2 | Conversational. Real 2 s pause after "me". "One in a million" is humble, not arrogant. |
| 03 | Tennis taught me that progress isn't always visible. … That you can work for years without knowing where it leads. … And that losing a point doesn't mean the match is over. | Act 3 | Steady, like a truth you learned the hard way. |
| 04 | Most of the work happens when nobody's watching. … Repetition. Sacrifice. Early mornings. Late nights. … Learning things I couldn't do yet. | Act 4 | Rhythmic, matter-of-fact. |
| 05 | There were moments that told me the effort mattered. … Moments worth remembering. … But I knew I wasn't finished. | Act 5 | Warm, then a slight drop on "I wasn't finished." |
| 06 | I've started things that didn't work. … Built things nobody ever saw. … Some ideas never made it past the screen. … Some never made it outside my head. … I was afraid people wouldn't understand them. … So I never showed them. | Act 6 | Like remembering something real. Don't rush. |
| 06f | Maybe that was the biggest failure of all. | Act 6 | **The quietest line in the film. No acting.** Record 5 takes. |
| 07 | But this time… *(pause)* … I decided to stop waiting. … And start building. | Act 7 | Almost a whisper, then a decision. Not a slogan. |
| 08 | Not another idea I keep to myself. … Not another project waiting for the perfect moment. … This time, I'm putting it into the world. … This is POWER. | Act 7 | Calm conviction. Don't shout the name. |

`…` = a short breath pause. Leave real pauses — the edit uses them to cut the picture.

## How to record (keep it simple)
1. **Room:** the quietest room you have, with soft things in it (bed, curtains, clothes). Not a bathroom or empty room.
2. **Format:** WAV, 48 kHz, 24-bit. On iPhone use an external mic and a WAV/lossless recording app (not Voice Memos' compressed default).
3. **Mic:** 15–20 cm from your mouth, slightly off to the side (so "p" and "b" don't pop).
4. **Level:** loudest words peak around −12 to −6 dBFS. Never red.
5. **No processing:** no effects, no noise removal in the app. I do that.
6. **Silence:** 2–3 seconds of silence before and after every take.
7. **Takes:** 3 takes per line (5 for 06f).
8. **Room tone:** at the end, record 5 seconds of the room with you sitting silently.

## Where to put the files
Pick your best take of each line and save it as:
```
production/voiceover/final/VO_01_FINAL.wav   (whole line 01)
production/voiceover/final/VO_02_FINAL.wav
… VO_06f_FINAL.wav, VO_07_FINAL.wav, VO_08_FINAL.wav
```
(Optional, for exact control: one file per phrase, e.g. `VO_01a_FINAL.wav`, `VO_01b_FINAL.wav` — phrase IDs are in `vo-map.json`.)
Put all other takes in `raw/`, and room tone in `raw/ROOMTONE.wav`.

Then run:
```
npm run vo:sync     # measures your takes, splits each line at its natural pauses, re-times every scene, logs changes
npm run preview     # re-renders the preview with your voice
```
When every line is real, the `TEMP VO` burn-in disappears automatically.

## What I do with your takes (post-processing)
Light noise reduction, gentle EQ (high-pass), gentle compression, de-ess, loudness to −16 LUFS for the voice stem (film mix targets −14 LUFS). Very light reverb only if it helps.
Then three passes — **A** natural documentary, **B** cinematic, **C** minimal/intimate — and I'll recommend one and say why.
