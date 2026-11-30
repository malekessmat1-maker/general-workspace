# Swappable hero-shot slots (for later Kling shots)

Every hero shot is one file in `/home/user/tools/era-v2-work/slots/`. Today each file is a symlink to a placeholder.

To swap one:
1. Drop a new MP4 at the same name (16:9 1920x1080, or 9:16 where noted; ≥ the length listed).
2. Run `python3 src/prep.py <clip>` to cut it to 30 fps frames.
3. Run `FRESH=1 src/render.sh <film>`.

Nothing else changes. Timing comes from the voice, not the shot.

| Slot file | Clip name (prep.py) | Placeholder now | Where it appears | What a new shot should be |
|---|---|---|---|---|
| `hero16.mp4` | `hero16` | v1 Higgsfield jellyfish over a rainy city, 4 s, 1280x720 | A "Now it moves." (on the monitor) · B "And, action." (full frame) · C round 2 (ERA lane) · D "Now watch it move." (full frame) · every-format card | The generated hero shot. It should match the image in `frames/img/h2.jpg` (it animates that still), 4–5 s, 16:9. To use a different subject, also replace `h0–h3.jpg` (the 4 image variations) and the prompt text in each film's JS. |
| `hero9.mp4` | `hero9` | v1 jellyfish 9:16 | clip card #2 in every clipping demo | any vertical hero, 9:16, 3–4 s |
| `surf.mp4` | `surf` | v1 surfer 9:16 | clip card #3 · the 9:16 / 4:5 every-format card | any vertical hero, 9:16, 3 s |
| `A-desk.mp4` | `desk` | Mixkit 44074 (hands on a mouse in red light) | A cold open 0–5 s, full frame under the notifications | first-person 2 AM desk: our hands, keyboard, dark room, cold monitor light, 6 s, 16:9 |
| `A-phone.mp4` | `phone` | Mixkit 1793 (not in the current cut) | spare: a phone lighting up on a desk | 9:16 or 16:9, 5 s |

Kling was approved by the lead mid-run with a ~280-credit budget, but the session's permission check refused the first generation call. No jobs ran; 0 credits were spent.

Suggested Kling jobs once it can run (one take each, 16:9, 5 s, 720p, no audio):

| Slot | Prompt |
|---|---|
| `A-desk` | "first-person POV at 2 AM, anonymous hands on a keyboard lit by a cold monitor glow, phone buzzing beside it, slow tired handheld drift, no faces, no text" |
| `hero16` | a new hero (text_to_image still → image_to_video, so the 4-variation grid and the clip match) |
| C | an old-way grind insert: a crawling render bar on a dusty monitor, coffee cups, a wall calendar flipping |
| D | 2–3 surreal reveal shots for the card trick (a paper dragon unfolding, a whale drifting through clouds) |
