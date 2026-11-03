#!/usr/bin/env python3
"""v3.1: generate production/TIMELINE.md and production/SHOT-LIST.md (footage = POWER portfolio). Same plan/VO/score as v3 (VO-SCRIPT.md unchanged)."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(f"{R}/src/v3/plan.json")); rep = json.load(open(f"{R}/production/voiceover/chatterbox-v3/takes-report.json"))
def m(t): return f"{int(t // 60)}:{t % 60:05.2f}"
T8 = P["T8"]; sp = P["spark"]; sp_end = sp[-1]["t"] + (sp[-1]["frames"] + 1) / 24
rows = [
 ("1 LOW POWER", 0, 14, "Black, a tick, a red **3% · LOW POWER** (full-screen meter). 12 tiles of POWER's own raw footage (raw podcast, raw clip, Before/After raw + the LIGHT level, desaturated) flicker on into a receding 3D wall, all grey, each labelled RAW_FOOTAGE_0xxx.MP4 · UNEDITED · LOW POWER. Slow push, low-power flicker.", "Mains hum, dead-battery ticks (1 Hz), a CRT turn-on per clip, a low drone, sparse piano", "v3_01–03"),
 ("2 THE PROBLEM", 14, 22, "Full frame: the raw podcast (grey) pushes in and loses power, collapsing like a CRT (13.9–16.1). Then the wall dies clip by clip (16.2–19.8), each collapsing to a line. Black.", "Switch click; a CRT power-down per clip. **Silence 20.20–22.15**", "v3_04–05"),
 ("3 POWER ON", 22, 28, "The red dot (from the logo) appears, breathes and plugs in. **SURGE at 23.0**: 14 red electrical arcs, re-drawn every frame. Meter 3% to 12%. **POWER** huge (24.6–26.7). The dot rushes the lens into a red wipe.", "Plug click, boom, arc zaps, 100 Hz hum, big kick on POWER", "v3_06"),
 ("4 LEVEL 1 — EDITING", 28, 44, f"POWER's **Raw podcast → documentary** transformation, edited live: the raw side (grey) cut with jump cuts at {', '.join(str(c) for c in P['cuts'])} (punch-in alternation, 1-frame snips); a timeline strip where the hatched dead air collapses; word-by-word captions (active word red); a B-roll insert from POWER's documentary edit (5.0 local); **Raw clip → finished Short** (raw grey pillar, then the same moment edited, 33.9–36.1); **colour returns** — the raw moment wiped away to POWER's edit of it — at {P['colour']}; **split at {P['split']}** into 16:9 LONG-FORM (luxury talking-head edit) and 9:16 SHORT-FORM (high-retention short + Podcast clip → Short). Meter 12% to 40%.", "+ percussion layer (kick, clap, hats), plucks, tape snips on each cut", "v3_07–08"),
 ("5 LEVEL 2 — MOTION", 44, 58, f"Kinetic type MAKE / IT / MOVE. on the beat with a red underline; a beat-cut montage of POWER's motion pieces (animated thumbnail, 3D YouTube homepage, Type 3 hybrid edit, thumbnail wall, stream overlay; 46.6–49.65); then the 3D hero: **POWER's real Blender chess film “Puppeteer”** ({P['knight'][0]}–{P['knight'][1]}, slow push; replaces v3's CG knight). Meter 40% to 70%.", "+ synth arps, snare, type slams, sub under the knight", "v3_09–10"),
 ("6 LEVEL 3 — GROWTH", 58, 70, "POWER's finished pieces multiply into formats: financial documentary (16:9), neon podcast story + masterclass intro (9:16), curiosity-gap explainer + story beat with captions (1:1 crops); 6 red light paths with travelling sparks to abstract platform frames (generic glyphs); a clean rising line; then the line **From the first frame to the final post.** Meter 70% to 95%. **No numbers or metrics.**", "+ full drums and bass, path zaps, riser", "v3_11–12"),
 ("7 THE SPARK", 70, 74, f"**Micro-flash {m(sp[0]['t'])}–{m(sp_end)} ({sp_end - sp[0]['t']:.2f} s): {len(sp)} photos at 2–3 frames each (max 3), a 1-frame white flash after each; never named.** Then the single red dot at {T8['dot']}.", "A shutter tick per photo, the dot ping", "v3_13 (whisper)"),
 ("8 FULL POWER", 74, 90, f"The meter races 95% to **100% · FULL POWER** (74.0–75.2). **The wall re-ignites at {T8['reignite']} with POWER's finished work in colour** (each raw tile becomes its finished counterpart: documentary edits, COMPLEX/MEDIUM levels, neon podcast, masterclass intro, shorts, motion pieces); the wall floods POWER red ({T8['flood']}); white-hot; black. The **P-mark** forms at {T8['mark']}, the **red dot lands at {T8['dotland']}** (sonic logo); POWER; **Content that commands attention.** ({T8['l1']}); **Choose your level of POWER.** ({T8['l2']}); end card **EVERYTHING HAS A BEGINNING. / THIS IS OURS.** + URL ({T8['endcard']}); fade at {T8['fade']}.", "Charge whine to 100%, a hit and re-ignite, finale drums, a white-hot boom, **sonic logo** (whine, deep hit, red-dot ping), resolving chords", "v3_14–15"),
]
T = ["# TIMELINE (v3.1: POWER ON — POWER portfolio footage)", "", "**Format:** 90.0 s at 24 fps. **Generated** from `src/v3/plan.json` by `src/utilities/docs_v31.py`.", "",
     "Same script, structure, meter, VO and score timing as v3; only the footage changed. v1/v2/v3 timelines are kept as `TIMELINE-v1.md`, `TIMELINE-v2.md`, `TIMELINE-v3.md`.", "",
     "| Act | Start–end | Picture | Sound | VO |", "|---|---|---|---|---|"]
for a, s, e, pic, snd, v in rows: T.append(f"| {a} | {m(s)}–{m(e)} | {pic} | {snd} | {v} |")
T += ["", "## POWER LEVEL meter keys", "", "| Time | % |", "|---|---|"] + [f"| {m(t)} | {p}% |" for t, p in P["meter"]["keys"]]
T += ["", "## The spark (micro-flash) frame list", "", "| # | Time | Photo | Frames |", "|---|---|---|---|"] + [f"| {i + 1} | {m(x['t'])} | {x['img']} | {x['frames']} |" for i, x in enumerate(sp)]
T += ["", "## VO", "", "| ID | Start | Dur | Line |", "|---|---|---|---|"] + [f"| {k} | {m(v[0])} | {v[1]:.2f} | {v[2]} |" for k, v in sorted(P["vo"].items(), key=lambda kv: kv[1][0])]
open(f"{R}/production/TIMELINE.md", "w").write("\n".join(T) + "\n")
S = ["# Shot list (v3.1: POWER ON — POWER portfolio footage)", "", "All footage is POWER's own portfolio from power-studio.vercel.app (LICENSE-REGISTER.csv W01–W22). Talking-head pieces are spec edits of public interviews (site disclaimer); nobody is named or presented as a client. **No Mixkit.** v3 list: `SHOT-LIST-v3.md`.", "",
     "| # | Time | Act | Shot | Source (assets/footage/v31/) |", "|---|---|---|---|---|",
     "| 1 | 0:00–0:03.6 | 1 | Full-screen meter 3% LOW POWER | Type (Geist Mono) |",
     "| 2 | 0:01.9–0:16.2 | 1 | 3D wall of 12 grey raw tiles, push-in, low-power flicker | robert-raw, luke-raw, iman-raw, iman-edit (LIGHT) loops ×3 offsets |",
     "| 3 | 0:13.9–0:16.1 | 2 | Raw podcast full frame, pushes in, CRT power-down | robert-raw |",
     "| 4 | 0:16.2–0:19.8 | 2 | The wall shuts down tile by tile | as 2 |",
     "| 5 | 0:22–0:28 | 3 | Red dot, surge arcs, POWER | Original (SVG arcs) |",
     "| 6 | 0:28.0–0:33.0 | 4 | Raw podcast, jump cuts (grey), timeline strip, live captions | robert-raw @0.4 / 3.4 / 5.9 |",
     "| 7 | 0:33.0–0:33.9 | 4 | B-roll insert from the finished documentary | robert-edit @10.6 |",
     "| 8 | 0:33.9–0:35.4 | 4 | Raw clip (grey, 9:16 pillar) | luke-raw @2.0 |",
     "| 9 | 0:35.4–0:36.1 | 4 | Same moment, finished Short (colour) | luke-edit @3.5 |",
     "| 10 | 0:36.1–0:39.2 | 4 | Colour returns: raw podcast wiped to POWER's edit of the same moment | robert-raw / robert-edit @1.2 |",
     "| 11 | 0:39.0–0:44.0 | 4 | Split: 16:9 LONG-FORM + two 9:16 SHORT-FORM | iman-luxury @3.0; mrbeast-retention @2.0; luke-podcast @2.0 |",
     "| 12 | 0:44.25–0:46.6 | 5 | Kinetic type MAKE IT MOVE | Type |",
     "| 13 | 0:46.6–0:49.65 | 5 | Motion montage, 5 beat cuts with 1-frame snips | mg-thumbnail-design @13.6, mg-youtube-3d @2.4, luke-type3 @2.2, mg-thumbnail-wall @8.0, stream-bg @1.5 |",
     "| 14 | 0:49.8–0:57.4 | 5 | 3D hero: Blender chess film “Puppeteer”, slow push; 'Motion design. Blender 3D.' | chess-3d @2.0 |",
     "| 15 | 0:58–1:06 | 6 | Format constellation, red light paths, rising line | robert-doc (16:9), podcast-neon + eric-edmonds (9:16), mg-curiosity-gap + mg-click-story (1:1) |",
     "| 16 | 1:06.8–1:09.6 | 6 | From the first frame to the final post. | Type |",
     "| 17 | 1:10.5–1:12.1 | 7 | Founder micro-flash (unchanged from v3) | Client photos |",
     "| 18 | 1:15.25–1:18.4 | 8 | Wall re-ignites with finished work in colour; red flood; white-hot | robert-edit, luke-edit, iman-luxury, level-complex, robert-doc, podcast-neon, level-medium, eric-edmonds, mrbeast-retention, luke-podcast, mg-click-story, mg-youtube-3d |",
     "| 19 | 1:18.8–1:30 | 8 | P-mark forms, red dot lands (sonic logo), lines, end card | Real logo SVG path; Geist |"]
open(f"{R}/production/SHOT-LIST.md", "w").write("\n".join(S) + "\n")
print("ok", round(sp_end - sp[0]["t"], 3))
