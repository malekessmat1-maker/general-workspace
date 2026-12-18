# v7 build

Request: richer captions (not "basic"), a warranty of up to 15 years counting from 5 to 15, a more touching and premium feel, and no red car.

- `src-v7/film7.py` imports `src-v6/film6.py` and replaces its caption, end-card and finish stages. It swaps shots in `F.SHOTS`, keeping the v6b timeline, so the v6b music mix still fits.
- Typography: bilingual Japanese (gold Shippori Mincho) over English (Cormorant Garamond). Characters reveal one by one with rise and blur-to-sharp. Metallic gold fills carry a glint sweep, a hairline rule draws out from the centre, and gold dust sits on the heroes. There is a 2.2:1 letterbox.
- Warranty card: the numeral counts 5 → 15 over "最長15年保証", "YEAR WARRANTY" and "from 5 up to 15 years". Soft ticks on each count change sit in the mix (`ticks.wav`, mixed into `mix7.wav`: −14 LUFS, peak −3.2 dBFS).
- End card: 和の心、世界を守る / The Spirit of Japan, Protecting the World. / takaifilms.jp
- Fixed during QC: the exiting captions ghosted because an id-keyed blur cache was used on temporary arrays. The exit blur now calls `cv2.GaussianBlur` directly.
- Render: `python3 film7.py OUT.mp4 T0 T1` in 4 parallel chunks (0/20/40/60), then concat, mux `mix7.wav`, and make a 9.4 Mbps share copy.
