# TAKAI launch film: brief

**Brand.** TAKAI Auto Films (takaifilms.jp) is a Japanese paint protection film (PPF) brand.

**Deliverables.**
- Master: 16:9, 1920x1080, 30 fps.
- Native 9:16 recut: 1080x1920, reframed per shot.
- Length about 59.6 s.
- No voice-over.
- Audio at −14 LUFS, true peak ≤ −1 dBTP.

**Look.**
- Navy, black and gold.
- JP and EN supers: Shippori Mincho and Inter.
- Self-built speed ramps, whips, flashes, light leaks, bloom and grain.

**Arc.**
1. Threat (road, stone chips, rain, time).
2. Japanese craft (forge, blade, Fuji, Senso-ji, Made in Japan).
3. The armour: wet sheen and finishing craft (stock) and TAKAI's own booth demo.
4. Proof:
   - self-healing;
   - 5-year to lifetime warranty;
   - certified installer network.

   All claims are from takaifilms.jp.
5. 「和の心、世界を守る。」 / "The Spirit of Japan, Protecting the World."
6. Tokyo-night finale.

**Finale.** "The Spirit of Japan, Protecting the World", where the city itself gets protected. On a real locked-off Tokyo Skytree night plate:
1. A transparent protective film with a gold edge-light is laid across the skyline.
2. Water beads on it, and some beads roll off.
3. A squeegee pass clears it to a glossy finish.
4. The gold edge-light traces and resolves into the TAKAI AUTO FILMS wordmark glowing in the sky, igniting on the final taiko hit. The skyline and Skytree stay in front, with bloom and a warm reflection on the city.
5. End: 「和の心、世界を守る。」 / "The Spirit of Japan, Protecting the World." and takaifilms.jp.

Everything is procedural (numpy/OpenCV): no AI and no third-party brands. The film is TAKAI-only, with no distributor material.

**Rules.**
- Real footage only: no AI-generated video, image or music.
- No prices.
- No claims beyond takaifilms.jp.
- No watermarks.
- No prominent third-party logos.
- No close-up faces except in brand footage.

## Build
```
cd videos/takai-launch/exports
python3 ../src/render.py h video_h.mp4      # 16:9 picture
python3 ../src/render.py v video_v.mp4      # 9:16 picture
python3 ../src/mix.py mix.wav               # music + SFX, loudness-normalised
ffmpeg -i video_h.mp4 -i mix.wav -c:v copy -c:a aac -b:a 320k -shortest TAKAI_launch_16x9.mp4
```
Media is not in git. Sources live in `/home/user/tools/takai-work`; see CREDITS.md. `STILLS=t1,t2 python3 render.py h prefix` writes single frames for review.

- `src/timeline.py`: the edit (shots, supers).
- `src/finale.py`: the sky compositor.
