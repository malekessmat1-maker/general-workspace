# POWER-EXPLAIN: "This video is unedited."

Client request (verbatim): "i want a video that literally explains what are we and the service that we offer and what we do and create a mission statement, i want this video straight forward in the idea but make it in a creative way that makes the viewer really wanting to stay".

All of `POWER-FIVE/COMMON.md` applies (read all of it, including every addendum: licences, music not to reuse, cropping the IAG MEDIA sign and the burned-in name, no stats/claims/client names, reading time, >= 44 px, kill renders by PID). Differences for this film are below.

## The idea (straightforward content, creative device)
The film explains POWER plainly: who we are, the six services, how working with us goes, and our mission. The device that keeps people watching: **the video starts unedited and edits itself as it explains each service.** Every service is not just named, it is applied to this very video, right then. A thin progress bar at the top reads `EDIT 0%` and climbs with each service, so the viewer has a reason to stay: to see it hit 100%.

Opening frame must look deliberately "raw draft": flat mid-grey background, default-looking system sans (Arial/Helvetica), left-aligned, no motion polish, a timeline-scrubber/playhead look, no music, only raw room tone. The text is the hook: "This video is unedited." then "Stay. It edits itself while we tell you what we do." From there each beat upgrades the film for real (type, colour, grade, captions, motion, sound) so by the mission statement it is a fully premium POWER film in brand colours (#0B0B0D, #E31737, #FFD400 highlight words, white, Montserrat).

## Beats (on-screen text is the voice; no VO, voice credits are exhausted)
1. Hook (raw draft, ~4 s): "This video is unedited." / "Stay. It edits itself while we tell you what we do." EDIT 0%.
2. Who we are (~4 s): "We're POWER." the grey snaps to near-black, Arial morphs into Montserrat, the red dot lands. "A content production studio." / "We make content that commands attention." EDIT climbs.
3. Service 01 IDEAS & SCRIPTS (content production support): the film's own hook gets rewritten live on screen: a cursor deletes a weak line ("Hi, we are a studio that edits videos") and types a sharper one. Label: "No footage yet? We write the idea, the hook and the script."
4. Service 02 LONG-FORM EDITING: a raw portfolio clip (iman-raw / robert-raw / level-medium) plays flat and loose, then the cut, grade and sound land and it becomes the finished edit (iman-luxury / robert-edit / level-complex). "YouTube. Podcasts. Interviews. Cut for the long watch."
5. Service 03 SHORT-FORM EDITING: the 16:9 frame physically turns/folds into a 9:16 phone frame; luke-raw becomes luke-edit with word-by-word captions. "Reels. TikTok. Shorts. Cut for the scroll."
6. Service 04 MOTION DESIGN & 3D: the film's own titles break into kinetic type and layered depth; a subscribe animation, an end-screen and a stream-overlay element (stream-bg) appear. "Kinetic type. Overlays. 3D intros."
7. Service 05 CONTENT STRATEGY: pull back, the video becomes one tile on a weekly calendar; three hook variations A/B/C, one is chosen. "What to post, when, and why."
8. Service 06 DISTRIBUTION: the tile is posted: POSTED / SCHEDULED / QUEUED chips, it lands on phones. "We set up, schedule and post it for you."
9. How it works (~5 s, fast, numbered): "Send it raw." / "First edit in 24 hours." / "Unlimited revisions." / "Posted." (Exact site promises; nothing else numeric.)
10. Mission statement (EDIT 100%, the film is now fully finished; a held, confident beat, ~6 s):
    OUR MISSION
    "To be the content team behind every creator and brand who has more ideas than time,
    so no good idea ever dies in the edit."
    Typeset beautifully, highlight "no good idea ever dies in the edit" in yellow, words revealed at reading pace.
11. End (>= 2.5 s hold): the POWER mark, "powerstudios.online" large, "Send us your footage." small. The progress bar reads `EDIT 100%  DONE.`

Pace: every beat ~4-5 s, never static > 1 s, cuts on the music's beats. Total 50-60 s (longer than the usual 25-40 s because it really explains; still under 25 MB, raise CRF slightly if needed).

## Sound (part of the device)
- Raw open: only room tone and a mouse click (sfx2/mouse_clicks), no music.
- The music "gets added" as an edit: at "We're POWER." a real CC BY / CC0 track (not previously used, prefer non-MacLeod, see COMMON) enters as if dragged onto the timeline, first thin/filtered, opening up fully by service 04, full and confident under the mission, resolving on the mark. Detect its beat grid and cut to it.
- Foley from `POWER-FIVE/sfx2/` (keyboard_typing_long for the script rewrite, mouse_clicks, upload_whoosh, notification_chime / message_send for POSTED, phone_vibrate_wood, success_sting at 100%) and `POWER-MEANING/production/sfx-gen/` (whooshes, impacts, sparingly). No synthesized sounds. Never call a generate tool.
- Portfolio clips may play their own audio briefly in the long-form beat (the moment it becomes "edited", its sound gets clean).
- -14 LUFS, true peak <= -1 dBTP.

## Deliverable and pipeline
- `POWER-FIVE/explain/exports/POWER-EXPLAIN-16x9.mp4`, copy to `POWER-FIVE/exports/`. 1920x1080, 30 fps.
- Scripts in `POWER-FIVE/explain/src/` with `render.sh`; frames in `/dev/shm/five-explain/`. Nothing else is rendering on this machine right now: you may use up to 3 render workers.
- `production/MUSIC-LICENCE.md` (source URL, licence, exact attribution line), `production/FOOTAGE-SOURCES.csv` if any stock is used (Mixkit videoFree only / Coverr checked).
- Commit source only (`git add POWER-FIVE/explain`), never media; push to `claude/adoring-cori-3qlk2j`. Commit trailer:
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01V71okJAa8U94nbUDATETtK
- Verify as COMMON says (1 fps sheet AND look at it, 5 fps sheet of the busiest 6 s, ebur128, freeze/black detect, duration, size, 6-8 proof stills). Make sure the raw-draft opening reads as intentional (not as a broken video): the hook text must be big and confident even in Arial.
- Report in prose: path, duration, size, timeline as built, music credit line, QC numbers, what is weak.
