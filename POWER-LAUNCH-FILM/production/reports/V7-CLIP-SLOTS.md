# V7 creator clip SLOTS

Each creator moment in v7 is a swappable slot. Fill a slot by editing `src/v7/slots.json`, then run:
`python3 src/v7/plan_v7.py && python3 src/audio/make_mix_v7.py && bash render-master.sh preview7`.
An empty slot renders its fallback, so the film is always complete.

**How to fill a slot:** either one clip (`"path"`, plus `"in"` = source in-point in seconds) or a jump-cut list (`"picks"`: [{"path", "in"}, ...], one entry per cut).
Optional: `"grade"` (bw | warm | cool | raw | bw2warm), `"pos"` (CSS object-position, e.g. "50% 35%" to keep a face in frame) and `"layout"` (full | card).
`card` frames low-resolution footage as a photo card on a dark texture, the way the references treat archival.
Clips go in `assets/v7/client/`. Any resolution works: 720p or better plays full-frame, and anything under about 640 px wide should use `card`.

| slot | film time (s) | on-screen length | VO line | status | fallback when empty |
|---|---|---|---|---|---|
| `mrbeast_a` | 21.95-23.55 | **1.60 s** | "MrBeast's leaked production guide" | EMPTY (fallback renders) | name card (silhouette polaroid + 'MrBeast's' serif) |
| `casey_d` | 36.10-37.00 | **0.90 s** (2 cuts) | "is a second they (cutting-the-silence jump cuts)" | FILLED: client uploads (studio talk-to-camera jump cuts) | stock phone shot (Mixkit 4911) |
| `casey_a` | 38.30-39.45 | **1.15 s** | "Casey Neistat posted a vlog" | FILLED: client upload 58dd412d-videoplayback_1.mp4 @ 0:03 | name card (silhouette polaroid + 'Casey Neistat' serif) |
| `casey_b` | 42.10-44.90 | **2.80 s** (9 cuts) | "and he cut every dead moment out of every one" | FILLED: client uploads 58dd412d / ea8dce54 (Casey Neistat vlogs) | stock jump-cut vlog montage (Mixkit) |
| `casey_c` | 44.90-46.56 | **1.66 s** (2 cuts) | "That pace turned a daily" | FILLED: client uploads (board ride at night; island close-up) | stock street crowd (Mixkit 4401) |
| `hormozi_a` | 54.95-56.35 | **1.40 s** | "Alex Hormozi films" | EMPTY (fallback renders) | name card (silhouette polaroid + 'Alex Hormozi' serif) |
| `hormozi_b` | 56.35-57.30 | **0.95 s** | "one long video" | EMPTY (fallback renders) | stock podcast shot (Mixkit 44028) + long-recording bar |

## What to ask the client for (source seconds)
- **MrBeast (`mrbeast_a`, 1.6 s on screen):** one clean clip of him talking or reacting to camera, **at least 3 s**, so there is room to choose the in-point. Ideally there is no burned-in text in the middle band of the frame, because our captions sit there.
- **Alex Hormozi (`hormozi_a` 1.4 s + `hormozi_b` 0.95 s):** a clip of him talking to camera (**3 s or more**), plus ideally a wide shot of his podcast or studio setup ("films one long video", **2 s or more**). One clip of 5 s or more covers both slots (two in-points).
- **Casey Neistat:** already filled from the two vlogs the client uploaded. More footage can replace any pick.
- Any burned-in captions or logos in the client's clips must sit outside the centre band and the corners. Otherwise send clean versions.

## Notes
- The slot clips are graded in the reference style (B&W to warm). The finishing pass adds grain, a vignette and halation.
- Slot timings come from the VO word timings (`src/v7/words.json`). If the VO changes, re-run `src/v7/align_v7.py` first.
