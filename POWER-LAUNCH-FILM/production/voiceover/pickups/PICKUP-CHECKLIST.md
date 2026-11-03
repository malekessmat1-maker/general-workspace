# Pickup checklist (after the first VO session)

- [ ] All 32 lines recorded, 3 takes each (IDs a1_1 … a8_4).
- [ ] 5 s of room tone at the start and the end of the session.
- [ ] No clipping (peaks ≤ −6 dBFS). No mouth clicks on the key lines (a2_1, a6_5, a7_1–3, a8_4).
- [ ] Each line fits its slot (see VO-SCRIPT.md durations, ±0.5 s). If not, flag it for a re-time.
- [ ] Pronunciation: "POWER" said as the brand, with a clean ending.
- [ ] Consistent mic distance and room across sessions. If a pickup is in another room, re-record the whole act.
- [ ] Lines needing pickups (fill in after the review):
  - [ ] ______ reason: ______
  - [ ] ______ reason: ______
- [ ] Selected takes renamed `vo_<id>.wav` in `production/voiceover/selected/`.
- [ ] `process_vo.sh` run with the pitch-shift step removed; `make_score.py` re-run; loudness checked (−14 LUFS, ≤ −1 dBTP).
- [ ] Re-render: `bash render-master.sh all`.
