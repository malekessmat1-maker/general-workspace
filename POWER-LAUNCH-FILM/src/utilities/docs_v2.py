#!/usr/bin/env python3
"""Generate production/TIMELINE.md and production/scripts/VO-SCRIPT.md for v2 from src/v2/plan.json (single source of truth)."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(f"{R}/src/v2/plan.json")); L = dict(json.load(open(f"{R}/src/audio/vo_lines_v2.json")))
rep = json.load(open(f"{R}/production/voiceover/chatterbox/takes-report.json"))
def m(t): return f"{int(t // 60)}:{t % 60:05.2f}"
vo = sorted(P["vo"].items(), key=lambda kv: kv[1][0])
T = ["# TIMELINE (v2: FLASHBACK)", "", "**Format:** 155.0 s (2:35) at 24 fps. **Generated** from `src/v2/plan.json` by `src/utilities/docs_v2.py`.", "",
     "The v1 timeline is kept in `TIMELINE-v1.md`.", "",
     "## Acts", "", "| Act | Start–end | Picture | Sound |", "|---|---|---|---|",
     "| 1 Before the world knew | 0:00–0:20 | Projector lamp (WebGL), seven archival frames in a 4:3 gate, the film runs out | Projector, clicks, D1 drone, piano notes. **Silence 19.3–20.8** |",
     "| 2 The flashback begins | 0:20–0:42 | The **CG night clay court** fades in (mist, dust, one faint pool of light). **Burst 1** (childhood). | Air and crickets, a single low piano note, shutter clicks and heartbeats |",
     f"| 3 The court | 0:42–1:05 | **Burst 2** (tennis); the forehand lands **on the thwack at {P['thwack']:.2f}**; a CG tennis ball rolls across the dark court {P['ball'][0]}–{P['ball'][1]} | Building pluck pulse, bounces, racket impact, ball roll |",
     "| 4 The work nobody sees | 1:05–1:25 | **Burst 3**: rhythmic groups, accelerating | Heartbeat-tempo kick, bass ostinato, riser |",
     f"| 5 Recognition | 1:25–1:38 | **The only held memory**: the award photo {P['award']['t_in']}–{P['award']['t_hold_end']} (slow push), then it fades into the mist at {P['award']['t_out']} | A brief lift, then darker |",
     f"| 6 The things nobody saw | 1:38–2:03 | Unfinished things flash, then dissolve into the mist: document, timeline, files, sketch, and the concept card (WebGL particles at {P['unfinished'][-1]['out']}). The pool of light dies {P['pool_off'][0]}–{P['pool_off'][1]}. | Dark drone, sparse piano, down-whooshes. **Silence {P['silences'][1][0]}–{P['silences'][1][1]}** |",
     f"| 7 The decision | 2:03–2:12 | Pure black; BUT THIS TIME... / I DECIDED TO STOP WAITING. / AND START BUILDING.; a hand finds the switch at {P['power']['switch']} | Heartbeat, lever click |",
     f"| 8 POWER | 2:12–2:35 | **CLUNK** ×4 at {', '.join(str(b) for b in P['power']['banks'])}: floodlight banks ignite over the court; the light pours in, white-out, and the **P-mark** is traced in light and fills red at {P['power']['logo']}; EDITING · MOTION · GROWTH at {', '.join(str(w) for w in P['power']['words'])}; end card at {P['power']['endcard']}; **sonic logo** at {P['power']['sonic']}; fade at {P['power']['fade']} | Breaker clunks with ballast hum, surge, finale groove (F–C–Dm–Bb), sonic logo = breaker clunk + rising D–A–D′–F♯′ |",
     "", "## Every memory flash (crops and punch-ins of the real photos only, never distorted)", "",
     "| # | Time | Photo | Crop focal (x%, y%) | Punch | Frames | Cut on |", "|---|---|---|---|---|---|---|"]
for i, f in enumerate(P["flashes"]): T.append(f"| {i + 1} | {m(f['t'])} | {f['img']} | {f['fx']}, {f['fy']} | {f['s']}× | {f['frames']} | {f['snd'] or '-'} |")
T += ["", "Twins (IMAGE 05) are always framed **between** the two children. Neither child is singled out, because the identity is unconfirmed.", "",
      "## VO (Chatterbox narrator)", "", "| ID | Start | Dur | Line |", "|---|---|---|---|"]
for k, (s, d) in vo: T.append(f"| {k} | {m(s)} | {d:.2f} | {L[k]} |")
open(f"{R}/production/TIMELINE.md", "w").write("\n".join(T) + "\n")
V = ["# VO script (v2): natural AI narrator", "",
     "**Engine:** Chatterbox TTS (Resemble AI, **MIT**), run locally on CPU.",
     "**Voice:** a generic deep male voice. Chatterbox is conditioned only on a **synthetic** reference: the v1 Kokoro narrator, itself a blend of stock Kokoro voices. **No recording of any real person was used. This is not a clone.**",
     "**Takes and selection:** 2–4 candidate takes per line (different seeds, exaggeration 0.42–0.58, cfg 0.40–0.50). The most natural take was picked by Whisper word-error-rate, pacing, glitch and prosody scores (`production/voiceover/chatterbox/takes-report.json`).",
     "**Post:** light post only (`src/audio/process_vo_v2.sh`): close-mic warmth EQ, de-ess, 2.5:1 compression and a small room in the mix. No pitch shift; the voice is natively about 90 Hz.",
     "**Swap:** the client's own recording can replace it at any time. Put `vo_<id>.flac` in `production/voiceover/chatterbox/processed/`, re-run `src/utilities/plan_v2.py`, then `make_score_v2.py`.", "",
     "| ID | Start | Dur | Line | Picked take | ASR check |", "|---|---|---|---|---|---|"]
for k, (s, d) in vo:
    r = rep.get(k, [{}])[0]; V.append(f"| {k} | {m(s)} | {d:.2f} | {L[k]} | {r.get('take', '')} | \"{r.get('asr', '')}\" (WER {r.get('wer', '')}) |")
open(f"{R}/production/scripts/VO-SCRIPT.md", "w").write("\n".join(V) + "\n")
print("ok")
