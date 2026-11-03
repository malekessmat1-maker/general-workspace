#!/usr/bin/env python3
"""v4: generate production/TIMELINE.md, SHOT-LIST.md, scripts/VO-SCRIPT.md from src/v4/plan.json (the cue sheet)."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
V41 = os.environ.get("PV") == "v41"
P = json.load(open(f"{R}/src/v41/plan.json" if V41 else f"{R}/src/v4/plan.json")); rep = json.load(open(f"{R}/production/voiceover/chatterbox-v4/takes-report.json"))
VM = P.get("vo_meta", {}); TAG = "v4.1" if V41 else "v4"
m = lambda t: f"{int(t // 60)}:{t % 60:05.2f}"; B = P["beat"]
SC = {s["id"]: s for s in P["scenes"]}
DESC = {"v4-open": "COLD OPEN: archival legends montage (garage, dorm, Falcon 1, keynotes, rocket fire); the question; DROP; touchdown; hard stop; ATTENTION BUILT EMPIRES.",
        "v4-a12": "LOW POWER 3%: big meter, grey wall of POWER's raw website footage, raw podcast shuts off, wall dies; silence.",
        "v4-a3": "POWER ON: red dot, plug, arcs (drop), POWER.", "v4-a4": "01 EDITING: raw→edit transformations, live captions, colour return, 16:9/9:16 split.",
        "v4-a5": "02 MOTION: MAKE IT MOVE., motion-piece montage, Puppeteer Blender chess film.", "v4-a6": "03 GROWTH: format constellation, light paths, From the first frame to the final post.",
        "v4-a78": "CALLBACK (red dot, 95→100%) then FULL POWER (drop): finished-work wall, red flood, white-hot, P-mark + sonic logo, end lines, end card."}
T = [f"# TIMELINE ({TAG}: ATTENTION)", "", f"**Format:** {P['dur']:.2f} s at 24 fps, 75 BPM grid (beat {B:.4f} s), every cue frame-snapped. **Generated** from `src/{'v41' if V41 else 'v4'}/plan.json` by `src/utilities/docs_v4.py`. Flattened cue sheet: `production/audio/CUE-SHEET-{'v41' if V41 else 'v4'}.csv`.", "",
     "Earlier timelines are kept with the suffixes -v1, -v2, -v3 and -v3.1. **No personal photos of the client:** the v3 micro-flash is deleted.", "", "| Scene | Start–end | Beats | Picture |", "|---|---|---|---|"]
for s in P["scenes"]: T.append(f"| {s['id']} | {m(s['start'])}–{m(s['start'] + s['dur'])} | {s['start'] / B:.1f}–{(s['start'] + s['dur']) / B:.1f} | {DESC[s['id']]} |")
T += ["", "## Drops and music edit", "", "| Film start | Film end | Source (Drip Too Hard) | Treatment |", "|---|---|---|---|"] + [f"| {m(x['f0'])} | {m(x['f1'])} | {x['s0']:.3f} s | {x['fx']} |" for x in P["music"]]
T += ["", f"Drops: {', '.join(m(d) for d in P['drops'])}. Hard stop: {m(P['stop'])}.", "", "## VO", "", "| ID | Speech onset | Speech dur | Section | Line (stressed word hit) |", "|---|---|---|---|---|"]
T += [f"| {k} | {m(v[0] + VM.get(k, {}).get('onset', 0))} | {VM.get(k, {}).get('speech', v[1]):.2f} | {v[3]} | {v[2]}" + (f" — **{VM[k]['key']['word'].upper()} @ {m(VM[k]['keyAt'])}**" if VM.get(k, {}).get('key') else "") + " |" for k, v in sorted(P["vo"].items(), key=lambda kv: kv[1][0])]
T += ["", "## POWER LEVEL meter keys", "", "| Time | % |", "|---|---|"] + [f"| {m(t)} | {p}% |" for t, p in P["meter"]["keys"]]
T += ["", f"## SFX cues ({len(P['sfx'])})", "", "Every on-screen pop has a matched sound. The full list is in `CUE-SHEET-v4.csv`. Counts by kind:", ""]
from collections import Counter
T += [", ".join(f"{k} ×{v}" for k, v in Counter(e["kind"] for e in P["sfx"]).most_common())]
open(f"{R}/production/TIMELINE.md", "w").write("\n".join(T) + "\n")
S = [f"# Shot list ({TAG}: ATTENTION)", "", "## Cold open (founder media: LICENSE-REGISTER.csv rows A01–A21)", "", "| # | Time | Source | Grade / move | Stamp |", "|---|---|---|---|---|"]
for i, sh in enumerate(P["open"]["shots"]): S.append(f"| {i + 1} | {m(sh['t0'])}–{m(sh['t1'])} | `{sh['src']}`{' @' + str(sh['ms']) + ' s' if sh['kind'] == 'vid' else ''} | archival sepia/B&W, gate weave, {'slow push' if sh['t1'] - sh['t0'] > 1 else 'punch-in on the 8th note'} | {sh['stamp']} |")
S += ["", "Question card: " + " ".join(f"{w}@{t:.2f}" for w, t in P["open"]["q"]) + f". Title ATTENTION BUILT EMPIRES. at {m(P['open']['title'])}.", "",
      "## Acts 1–8", "", "The same POWER portfolio footage as v3.1 (see `SHOT-LIST-v3.1.md` for each source and media time), re-timed onto the v4 grid by the per-scene remaps in `plan.json`. Removed: the Act 7 personal-photo micro-flash. Added: the callback beat (70.0–73.6, red dot plus the meter 95 → 100%)."]
open(f"{R}/production/SHOT-LIST.md", "w").write("\n".join(S) + "\n")
V = [f"# VO script ({TAG}: ATTENTION)", "", ("**v4.1 voice:** the client's own ElevenLabs take (\"Odom – Deep, Powerful, Dramatic\", eleven v4, trailer delivery, one continuous 61.4 s read), split into 23 lines by `src/audio/split_odom_v41.py` (Whisper word timestamps + true inter-line silences), lightly processed, and placed by speech onset / stressed-word onset. Lines: `production/voiceover/elevenlabs-odom/{lines,processed}/`. The Chatterbox v4 lines below remain as the fallback.\n\n" if V41 else "") + "**Engine in this cut (v4):** Chatterbox (MIT), run locally. A generic synthetic narrator conditioned only on a synthetic reference, **not a clone**. There were 4 takes per line, with more expressive settings than v3; the most human take was picked by Whisper accuracy, pacing and prosody.",
     "ElevenLabs was approved but the workspace could not generate (see `production/voiceover/ELEVENLABS-SPEND.md`, 0 credits used). Tagged lines ready for the swap: `scripts/VO-V4-TAGGED.md`. Per-section stems: `production/voiceover/chatterbox-v4/final/vo-section-*.flac`.", "",
     "| ID | Start | Dur | Line | Take | ASR check |", "|---|---|---|---|---|---|"]
for k, v in sorted(P["vo"].items(), key=lambda kv: kv[1][0]):
    r = rep.get(k, [{}])[0]; V.append(f"| {k} | {m(v[0])} | {v[1]:.2f} | {v[2]} | {r.get('take', '')} | \"{r.get('asr', '')}\" (WER {r.get('wer', '')}) |")
open(f"{R}/production/scripts/VO-SCRIPT.md", "w").write("\n".join(V) + "\n")
print("docs v4 ok")
