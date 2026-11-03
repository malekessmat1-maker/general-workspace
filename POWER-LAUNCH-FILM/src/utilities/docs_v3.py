#!/usr/bin/env python3
"""Generate production/TIMELINE.md, production/SHOT-LIST.md and production/scripts/VO-SCRIPT.md for v3 from src/v3/plan.json."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(f"{R}/src/v3/plan.json")); rep = json.load(open(f"{R}/production/voiceover/chatterbox-v3/takes-report.json"))
def m(t): return f"{int(t // 60)}:{t % 60:05.2f}"
T8 = P["T8"]; sp = P["spark"]; sp_end = sp[-1]["t"] + (sp[-1]["frames"] + 1) / 24
rows = [
 ("1 LOW POWER", 0, 14, "Black, a tick, a red **3% · LOW POWER** (full-screen meter). 12 raw clips flicker on into a receding 3D wall, all grey, each labelled RAW_FOOTAGE_0xxx.MP4 · UNEDITED · LOW POWER. Slow push, low-power flicker.", "Mains hum, dead-battery ticks (1 Hz), a CRT turn-on per clip, a low drone, sparse piano", "v3_01–03"),
 ("2 THE PROBLEM", 14, 22, "Macro: a camera dial turned to OFF (13.9–16.1). Then the wall dies clip by clip (16.2–19.8), each collapsing to a line. Black.", "Switch click; a CRT power-down per clip. **Silence 20.20–22.15**", "v3_04–05"),
 ("3 POWER ON", 22, 28, "The red dot (from the logo) appears, breathes and plugs in. **SURGE at 23.0**: 14 red electrical arcs, re-drawn every frame. Meter 3% to 12%. **POWER** huge (24.6–26.7). The dot rushes the lens into a red wipe.", "Plug click, boom, arc zaps, 100 Hz hum, big kick on POWER", "v3_06"),
 ("4 LEVEL 1 — EDITING", 28, 44, f"A raw grey podcast clip is edited live: jump cuts at {', '.join(str(c) for c in P['cuts'])} (punch-in alternation, 1-frame snips); a timeline strip where the hatched dead air collapses; word-by-word captions (active word red); B-roll inserts (mic, mixing desk); **colour returns** in a diagonal wipe at {P['colour']}; **split at {P['split']}** into 16:9 LONG-FORM and 9:16 SHORT-FORM. Meter 12% to 40%.", "+ percussion layer (kick, clap, hats), plucks, tape snips on each cut", "v3_07–08"),
 ("5 LEVEL 2 — MOTION", 44, 58, f"Kinetic type MAKE / IT / MOVE. on the beat with a red underline; animated lower third and callout over live footage; **3D chess knight** in red rim light over a black mirror floor ({P['knight'][0]}–{P['knight'][1]}, WebGL). Meter 40% to 70%.", "+ synth arps, snare, type slams, sub under the knight", "v3_09–10"),
 ("6 LEVEL 3 — GROWTH", 58, 70, "The piece multiplies into formats (16:9, 9:16 ×2, 1:1 ×2); 6 red light paths with travelling sparks to abstract platform frames (generic glyphs); a clean rising line; then the line **From the first frame to the final post.** Meter 70% to 95%. **No numbers or metrics.**", "+ full drums and bass, path zaps, riser", "v3_11–12"),
 ("7 THE SPARK", 70, 74, f"**Micro-flash {m(sp[0]['t'])}–{m(sp_end)} ({sp_end - sp[0]['t']:.2f} s): {len(sp)} photos at 2–3 frames each (max 3), a 1-frame white flash after each; never named.** Then the single red dot at {T8['dot']}.", "A shutter tick per photo, the dot ping", "v3_13 (whisper)"),
 ("8 FULL POWER", 74, 90, f"The meter races 95% to **100% · FULL POWER** (74.0–75.2). **All 12 clips re-ignite at {T8['reignite']}**, edited and in colour; the wall floods POWER red ({T8['flood']}); white-hot; black. The **P-mark** forms at {T8['mark']}, the **red dot lands at {T8['dotland']}** (sonic logo); POWER; **Content that commands attention.** ({T8['l1']}); **Choose your level of POWER.** ({T8['l2']}); end card **EVERYTHING HAS A BEGINNING. / THIS IS OURS.** + URL ({T8['endcard']}); fade at {T8['fade']}.", "Charge whine to 100%, a hit and re-ignite, finale drums, a white-hot boom, **sonic logo** (whine, deep hit, red-dot ping), resolving chords", "v3_14–15"),
]
T = ["# TIMELINE (v3: POWER ON)", "", "**Format:** 90.0 s at 24 fps. **Generated** from `src/v3/plan.json` by `src/utilities/docs_v3.py`.", "",
     "v1 and v2 timelines are kept as `TIMELINE-v1.md` and `TIMELINE-v2.md`.", "",
     "| Act | Start–end | Picture | Sound | VO |", "|---|---|---|---|---|"]
for a, s, e, pic, snd, v in rows: T.append(f"| {a} | {m(s)}–{m(e)} | {pic} | {snd} | {v} |")
T += ["", "## POWER LEVEL meter keys", "", "| Time | % |", "|---|---|"] + [f"| {m(t)} | {p}% |" for t, p in P["meter"]["keys"]]
T += ["", "## The spark (micro-flash) frame list", "", "| # | Time | Photo | Frames |", "|---|---|---|---|"] + [f"| {i + 1} | {m(x['t'])} | {x['img']} | {x['frames']} |" for i, x in enumerate(sp)]
T += ["", "## VO", "", "| ID | Start | Dur | Line |", "|---|---|---|---|"] + [f"| {k} | {m(v[0])} | {v[1]:.2f} | {v[2]} |" for k, v in sorted(P["vo"].items(), key=lambda kv: kv[1][0])]
open(f"{R}/production/TIMELINE.md", "w").write("\n".join(T) + "\n")
S = ["# Shot list (v3: POWER ON)", "", "Act-level shots are listed in `TIMELINE.md`. The footage is Mixkit Free licence, verified per clip page (see LICENSE-REGISTER.csv, F02–F11).", "",
     "| # | Act | Shot | Source |", "|---|---|---|---|",
     "| 1 | 1 | Full-screen meter 3% LOW POWER | Type (Geist Mono) |", "| 2 | 1 | 3D wall of 12 grey raw clips, push-in | Mixkit 44048, 34469, 44028, 34477, 46352, 41290, 44049, 42323, 44047, 1781 |",
     "| 3 | 2 | Macro: camera dial to OFF | Mixkit 41282 |", "| 4 | 2 | The wall shuts down clip by clip | as 2 |", "| 5 | 3 | Red dot, surge arcs, POWER | Original (SVG arcs) |",
     "| 6 | 4 | Live edit: jump cuts, captions, timeline, B-roll, colour return | Mixkit 44048, 44049, 44047 |", "| 7 | 4 | Split 16:9 / 9:16 | Mixkit 44028 + 42323 |",
     "| 8 | 5 | Kinetic type MAKE IT MOVE | Type |", "| 9 | 5 | Lower third + callout over footage | Mixkit 44028 |", "| 10 | 5 | 3D chess knight, red rim light | Original Three.js model (`src/effects/fx3.js`) |",
     "| 11 | 6 | Format constellation, red light paths, rising line | Mixkit 44028, 42323, 41290, 34469, 46352 + original SVG |", "| 12 | 6 | From the first frame to the final post. | Type |",
     "| 13 | 7 | Founder micro-flash (≤1.35 s, ≤3 frames per photo) | Client photos |", "| 14 | 8 | Meter to 100%; wall re-ignites in colour; red flood; white-hot | as 2, coloured |",
     "| 15 | 8 | P-mark forms, red dot lands (sonic logo), lines, end card | Real logo SVG path; Geist |"]
open(f"{R}/production/SHOT-LIST.md", "w").write("\n".join(S) + "\n")
V = ["# VO script (v3: POWER ON)", "",
     "**Engine:** Chatterbox (Resemble AI, MIT), run locally. The same generic deep male voice setup as v2: conditioned only on a synthetic reference, **not a clone**. There were 3 takes per line; the best was picked by Whisper accuracy, pacing and prosody (`production/voiceover/chatterbox-v3/takes-report.json`). Light post only.", "",
     "| ID | Start | Dur | Line | Take | ASR check |", "|---|---|---|---|---|---|"]
for k, v in sorted(P["vo"].items(), key=lambda kv: kv[1][0]):
    r = rep.get(k, [{}])[0]; V.append(f"| {k} | {m(v[0])} | {v[1]:.2f} | {v[2]} | {r.get('take', '')} | \"{r.get('asr', '')}\" (WER {r.get('wer', '')}) |")
open(f"{R}/production/scripts/VO-SCRIPT.md", "w").write("\n".join(V) + "\n")
print("ok", round(sp_end - sp[0]["t"], 3))
