#!/usr/bin/env bash
# POWER launch film: one-command renders.
#   bash render-master.sh preview     -> exports/preview/POWER-LAUNCH-PREVIEW.mp4        (1920x1080)
#   bash render-master.sh master4k    -> exports/master/POWER-LAUNCH-MASTER-4K.mp4       (3840x2160, native 4K render)
#   bash render-master.sh vertical    -> exports/vertical/POWER-LAUNCH-VERTICAL.mp4      (1080x1920 dedicated composition)
#   bash render-master.sh logo6       -> exports/teasers/POWER-LOGO-REVEAL-6S-16x9.mp4 (+ logo6v -> 9x16)
#   bash render-master.sh day7        -> exports/social/POWER-DAY-7-TEASER-16x9.mp4    (+ day7v -> 9x16)
#   bash render-master.sh teaser15    -> exports/teasers/POWER-TEASER-15S-16x9.mp4      (cut from the preview/master)
#   bash render-master.sh all         -> everything above (v1)
#   v7 (current, reference-style 'founder lesson' edit): preview7 (needs: python3 src/v7/align_v7.py && python3 src/v7/plan_v7.py && python3 src/audio/make_mix_v7.py)
#   v6: preview6 (needs: python3 src/utilities/plan_v52.py && python3 src/utilities/plan_v6.py && PV=v6 python3 src/audio/make_mix_v4.py)
#   v5.2: preview52 (needs: python3 src/utilities/plan_v52.py && PV=v52 python3 src/audio/make_mix_v4.py)
#   v5.1: preview51 (needs: python3 src/utilities/plan_v51.py && PV=v51 python3 src/audio/make_mix_v4.py)
#   v5: the 3D camera cut — preview5 | master4k5 | vertical5 | logo6v5 | teaser15v5 | allv5
#     (v5 needs: PV=v41 python3 src/utilities/plan_v4.py && python3 src/utilities/plan_v5.py && PV=v5 python3 src/audio/make_mix_v4.py; fonts: python3 src/utilities/font_glyphs_v5.py)
#   v4.1 "ATTENTION" with the client's ElevenLabs "Odom" VO (superseded by v5): preview41 | master4k41 | vertical41 | logo6v41 | teaser15v41 | allv41
#     (v4.1 needs: python3 src/audio/split_odom_v41.py && PV=v41 python3 src/utilities/plan_v4.py && PV=v41 python3 src/audio/make_mix_v4.py)
#   v4 "ATTENTION" (Chatterbox VO, superseded by v4.1): preview4 | master4k4 | vertical4 | logo6v4 | teaser15v4 | allv4
#     (v4 needs: python3 src/utilities/plan_v4.py && python3 src/audio/make_mix_v4.py first)
#   v3.1 "POWER ON" with POWER's own portfolio footage (superseded by v4): preview31 | master4k31 | vertical31 | logo6v31 | teaser15v31 | allv31
#   v3 "POWER ON" (Mixkit footage, superseded by v3.1): preview3 | master4k3 | vertical3 | logo6v3 | logo6v3v | teaser15v3 | allv3
#     (v3 needs: python3 src/utilities/plan_v3.py && POWER_DUR=90 python3 src/audio/make_score_v3.py first)
#   v2 "FLASHBACK" (superseded): preview2 | master4k2 | vertical2 | logo6v2 | logo6v2v | day7v2 | day7v2v | teaser15v2 | allv2
#   (v2 needs: python3 src/utilities/plan_v2.py && POWER_DUR=155 python3 src/audio/make_score_v2.py first, if VO/plan changed)
# Re-run the audio first if VO or music changed:  python3 src/audio/make_score.py
# Note: master4k / vertical renders were finished from spliced raws on 2026-11-02 (two spans re-rendered with
#   src/utilities/render_patch.sh + splice_raw.sh after a fix); a fresh `master4k` run renders everything in one pass.
# Needs: node/npx (hyperframes@0.8.230), ffmpeg, python3. Max 2 render workers. Intermediates go to /dev/shm (disk is small).
set -euo pipefail
cd "$(dirname "$0")"
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh HF_CAPTURE_PARALLEL_STREAM=true
mkdir -p /dev/shm/tmp /dev/shm/out renders/logs exports/{preview,master,vertical,teasers,social}
MIX=assets/music/power-film-mix.flac
hfr() { # <format> <raw-out>
  python3 src/utilities/build.py "$1"
  npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc -o "$2" > "renders/logs/render-$1.log" 2>&1
  grep -E "rendered in|Render complete|error" "renders/logs/render-$1.log" | tail -2 || true
}
cut_audio() { # <out.m4a> <start> <dur> <src>
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$4" -af "afade=t=in:d=0.05,afade=t=out:st=$(python3 -c "print($3-0.4)"):d=0.4" -c:a aac -b:a 256k "$1"
}
do_one() {
  case "$1" in
    preview)  hfr hero /dev/shm/out/hero-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW.mp4 "$MIX" web
              python3 src/utilities/make_srt.py exports/preview/POWER-LAUNCH-PREVIEW.srt ;;
    master4k) hfr hero4k /dev/shm/out/hero4k-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero4k-raw.mp4 exports/master/POWER-LAUNCH-MASTER-4K.mp4 "$MIX" master
              python3 src/utilities/make_srt.py exports/master/POWER-LAUNCH-MASTER-4K.srt; rm -f /dev/shm/out/hero4k-raw.mp4 ;;
    vertical) hfr vertical /dev/shm/out/vertical-raw.mp4; src/utilities/finish.sh /dev/shm/out/vertical-raw.mp4 exports/vertical/POWER-LAUNCH-VERTICAL.mp4 "$MIX" vertical
              python3 src/utilities/make_srt.py exports/vertical/POWER-LAUNCH-VERTICAL.srt ;;
    logo6|logo6v) cut_audio assets/music/cut-logo6.m4a 158.5 6.0 "$MIX"; hfr "$1" "/dev/shm/out/$1-raw.mp4"
              o=exports/teasers/POWER-LOGO-REVEAL-6S-16x9.mp4; [ "$1" = logo6v ] && o=exports/teasers/POWER-LOGO-REVEAL-6S-9x16.mp4
              src/utilities/finish.sh "/dev/shm/out/$1-raw.mp4" "$o" assets/music/cut-logo6.m4a social; src/utilities/norm_short.sh "$o"
              python3 src/utilities/make_srt.py "${o%.mp4}.srt" 158.5 158.0 165.0 ;;
    day7|day7v) cut_audio assets/music/cut-day7.m4a 0.35 6.0 assets/music/stems/music-and-effects.flac; hfr "$1" "/dev/shm/out/$1-raw.mp4"
              o=exports/social/POWER-DAY-7-TEASER-16x9.mp4; [ "$1" = day7v ] && o=exports/social/POWER-DAY-7-TEASER-9x16.mp4
              src/utilities/finish.sh "/dev/shm/out/$1-raw.mp4" "$o" assets/music/cut-day7.m4a social; src/utilities/norm_short.sh "$o" ;;
    teaser15) src/utilities/cut_teaser15.sh ;;
    # ---------------- v2 "FLASHBACK" (current) ----------------
    preview2)  hfr hero2 /dev/shm/out/hero2-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero2-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v2.mp4 assets/music/power-film-mix-v2.flac web2
               python3 src/utilities/make_srt.py exports/preview/POWER-LAUNCH-PREVIEW-v2.srt v2 ;;
    master4k2) hfr hero2_4k /dev/shm/out/hero2_4k-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero2_4k-raw.mp4 exports/master/POWER-LAUNCH-MASTER-4K-v2.mp4 assets/music/power-film-mix-v2.flac master2
               python3 src/utilities/make_srt.py exports/master/POWER-LAUNCH-MASTER-4K-v2.srt v2 ;;
    vertical2) hfr vertical2 /dev/shm/out/vertical2-raw.mp4; src/utilities/finish.sh /dev/shm/out/vertical2-raw.mp4 exports/vertical/POWER-LAUNCH-VERTICAL-v2.mp4 assets/music/power-film-mix-v2.flac vertical2
               python3 src/utilities/make_srt.py exports/vertical/POWER-LAUNCH-VERTICAL-v2.srt v2 ;;
    logo6v2|logo6v2v) hfr "$1" "/dev/shm/out/$1-raw.mp4"; o=exports/teasers/POWER-LOGO-REVEAL-6S-16x9-v2.mp4; [ "$1" = logo6v2v ] && o=exports/teasers/POWER-LOGO-REVEAL-6S-9x16-v2.mp4
               src/utilities/finish.sh "/dev/shm/out/$1-raw.mp4" "$o" assets/music/cut-logo6-v2.m4a social; src/utilities/norm_short.sh "$o" ;;
    day7v2|day7v2v) hfr "$1" "/dev/shm/out/$1-raw.mp4"; o=exports/social/POWER-DAY-7-TEASER-16x9-v2.mp4; [ "$1" = day7v2v ] && o=exports/social/POWER-DAY-7-TEASER-9x16-v2.mp4
               src/utilities/finish.sh "/dev/shm/out/$1-raw.mp4" "$o" assets/music/cut-day7-v2.m4a social; src/utilities/norm_short.sh "$o" ;;
    teaser15v2) src/utilities/cut_teaser15_v2.sh ;;
    # ---------------- v7: reference-style edit (src/v7/*, plan src/v7/plan.json, creator clip slots src/v7/slots.json) ----------------
    preview7) python3 src/v7/build_v7.py
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc7 -o /dev/shm/out/hero7-raw.mp4 > renders/logs/render-v7.log 2>&1
              grep -E "rendered in|Render complete|error" renders/logs/render-v7.log | tail -2 || true
              src/utilities/finish.sh /dev/shm/out/hero7-raw.mp4 /dev/shm/out/p7.mp4 assets/music/power-film-mix-v7.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p7.mp4 -i assets/music/power-film-mix-v7.flac -map 0:v -map 1:a -c:v copy -af "volume=0.35dB,lowpass=f=15500:poles=2,alimiter=limit=0.70:attack=0.3:release=30:level=false:asc=1" -c:a aac -b:a 320k -ar 48000 -movflags +faststart exports/preview/POWER-V7-PREVIEW.mp4
              rm -f /dev/shm/out/p7.mp4; echo "wrote exports/preview/POWER-V7-PREVIEW.mp4 (raw kept at /dev/shm/out/hero7-raw.mp4 for patching)" ;;
    # v7.1 = v7 + many more lifted reference shots (PV=v71: src/v7/plan71.json; needs PV=v71 python3 src/v7/plan_v7.py && PV=v71 python3 src/audio/make_mix_v7.py)
    preview71) PV=v71 python3 src/v7/build_v7.py --no-index && cp formats/v71.html index.html
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc71 -o /dev/shm/out/hero71-raw.mp4 > renders/logs/render-v71.log 2>&1
              grep -E "rendered in|Render complete|error" renders/logs/render-v71.log | tail -2 || true
              src/utilities/finish.sh /dev/shm/out/hero71-raw.mp4 /dev/shm/out/p71.mp4 assets/music/power-film-mix-v71.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p71.mp4 -i assets/music/power-film-mix-v71.flac -map 0:v -map 1:a -c:v copy -af "volume=0.35dB,lowpass=f=15500:poles=2,alimiter=limit=0.70:attack=0.3:release=30:level=false:asc=1" -c:a aac -b:a 320k -ar 48000 -movflags +faststart exports/preview/POWER-V7.1-PREVIEW.mp4
              rm -f /dev/shm/out/p71.mp4 /dev/shm/out/hero71-raw.mp4; rm -rf /dev/shm/hfc71; echo "wrote exports/preview/POWER-V7.1-PREVIEW.mp4" ;;
    # v7.2 = real MrBeast/Hormozi + reference look (PV=v72: src/v7/plan72.json + src/v7/v72.css; needs PV=v72 python3 src/v7/plan_v7.py && PV=v72 python3 src/audio/make_mix_v7.py)
    preview72) PV=v72 python3 src/v7/build_v7.py --no-index && cp formats/v72.html index.html
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc72 -o /dev/shm/out/hero72-raw.mp4 > renders/logs/render-v72.log 2>&1
              grep -E "rendered in|Render complete|error" renders/logs/render-v72.log | tail -2 || true
              FINISH_GRAIN=7 src/utilities/finish.sh /dev/shm/out/hero72-raw.mp4 /dev/shm/out/p72.mp4 assets/music/power-film-mix-v72.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p72.mp4 -i assets/music/power-film-mix-v72.flac -map 0:v -map 1:a -c:v copy -af "volume=0.35dB,lowpass=f=15500:poles=2,alimiter=limit=0.70:attack=0.3:release=30:level=false:asc=1" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/out/p72a.mp4 && mv /dev/shm/out/p72a.mp4 exports/preview/POWER-V7.2-PREVIEW.mp4
              rm -f /dev/shm/out/p72.mp4 /dev/shm/out/hero72-raw.mp4; rm -rf /dev/shm/hfc72; echo "wrote exports/preview/POWER-V7.2-PREVIEW.mp4" ;;
    # v8 "Same face. Different cut." (real archival; needs python3 src/v8/align_v8.py && python3 src/v8/plan_v8.py && python3 src/audio/make_mix_v8.py)
    preview8) PV=v8 python3 src/v7/build_v7.py --no-index && cp formats/v8.html index.html
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc8 -o /dev/shm/out/hero8-raw.mp4 > renders/logs/render-v8.log 2>&1
              grep -E "rendered in|Render complete|error" renders/logs/render-v8.log | tail -2 || true
              FINISH_GRAIN=8 src/utilities/finish.sh /dev/shm/out/hero8-raw.mp4 /dev/shm/out/p8.mp4 assets/music/power-film-mix-v8.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p8.mp4 -i assets/music/power-film-mix-v8.flac -map 0:v -map 1:a -c:v copy -af "volume=0.35dB,lowpass=f=15500:poles=2,alimiter=limit=0.70:attack=0.3:release=30:level=false:asc=1" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/out/p8a.mp4 && mv /dev/shm/out/p8a.mp4 exports/preview/POWER-V8-PREVIEW.mp4
              rm -f /dev/shm/out/p8.mp4 /dev/shm/out/hero8-raw.mp4; rm -rf /dev/shm/hfc8; echo "wrote exports/preview/POWER-V8-PREVIEW.mp4" ;;
    # v8.1 = v8 with the POWER-section plates cleaned (no burned-in portfolio captions readable); same plan + mix
    preview81) PV=v8 python3 src/v7/build_v7.py --no-index && cp formats/v8.html index.html
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc8 -o /dev/shm/out/hero8-raw.mp4 > renders/logs/render-v81.log 2>&1
              grep -E "rendered in|Render complete|error" renders/logs/render-v81.log | tail -2 || true
              FINISH_GRAIN=8 src/utilities/finish.sh /dev/shm/out/hero8-raw.mp4 /dev/shm/out/p8.mp4 assets/music/power-film-mix-v8.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p8.mp4 -i assets/music/power-film-mix-v8.flac -map 0:v -map 1:a -c:v copy -af "volume=0.35dB,lowpass=f=15500:poles=2,alimiter=limit=0.70:attack=0.3:release=30:level=false:asc=1" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/out/p8a.mp4 && mv /dev/shm/out/p8a.mp4 exports/preview/POWER-V8.1-PREVIEW.mp4
              rm -f /dev/shm/out/p8.mp4 /dev/shm/out/hero8-raw.mp4; rm -rf /dev/shm/hfc8; echo "wrote exports/preview/POWER-V8.1-PREVIEW.mp4" ;;
    # v8.2 = gore-free + onset-safe progressive captions + Montserrat/yellow + client SFX pack only (PV=v82: python3 src/v8/onset_v8.py && PV=v82 python3 src/v8/plan_v8.py && <pack engine> && PV=v82 python3 src/audio/make_mix_v8.py)
    # v8.3 = v8.2 with the second half rebuilt (PV=v83: plan83.json, sfx_events_v83.json -> pack engine -> V8.3-SFX-*)
    # v8.4 = v8.3 + liquid-glass P-mark end card (src/v8/glass.js); logo84 = the end card alone, 6 s
    preview84) PV=v84 python3 src/v7/build_v7.py --no-index && cp formats/v84.html index.html
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc84 -o /dev/shm/out/hero84-raw.mp4 > renders/logs/render-v84.log 2>&1
              grep -E "rendered in|Render complete|error" renders/logs/render-v84.log | tail -2 || true
              FINISH_GRAIN=8 src/utilities/finish.sh /dev/shm/out/hero84-raw.mp4 /dev/shm/out/p84.mp4 assets/music/power-film-mix-v84.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p84.mp4 -i assets/music/power-film-mix-v84.flac -map 0:v -map 1:a -c:v copy -af "volume=0.35dB,lowpass=f=15500:poles=2,alimiter=limit=0.70:attack=0.3:release=30:level=false:asc=1" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/out/p84a.mp4 && mv /dev/shm/out/p84a.mp4 exports/preview/POWER-V8.4-PREVIEW.mp4
              rm -f /dev/shm/out/p84.mp4 /dev/shm/out/hero84-raw.mp4; rm -rf /dev/shm/hfc84; echo "wrote exports/preview/POWER-V8.4-PREVIEW.mp4" ;;
    logo84)   PV=v84logo python3 src/v7/build_v7.py --no-index && cp formats/v84logo.html index.html
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc84l -o /dev/shm/out/logo84-raw.mp4 > renders/logs/render-logo84.log 2>&1
              python3 assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK/engine/plan_and_render.py --events src/v8/sfx_events_v84logo.json --plan production/reports/V8.4-LOGO-SFX-PLAN.json --stem /dev/shm/out/logo84-sfx.wav --duration-ms 6000 --seed 23 > /dev/null
              ffmpeg -v error -y -ss 67.5 -t 2.4 -i assets/music/stems-v84/music.flac -ss 69.9 -t 3.1 -i assets/music/power-film-mix-v84.flac -i /dev/shm/out/logo84-sfx.wav -filter_complex "[0:a]aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:d=0.4[m];[1:a]aformat=sample_rates=48000:channel_layouts=stereo[v];[m][v]concat=n=2:v=0:a=1,apad=whole_dur=6,afade=t=out:st=5.3:d=0.7[b];[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=2.8[s];[b][s]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-2:LRA=11,alimiter=limit=0.79:level=false" -t 6 -c:a pcm_s24le /dev/shm/out/logo84.wav
              FINISH_GRAIN=6 src/utilities/finish.sh /dev/shm/out/logo84-raw.mp4 /dev/shm/out/l84.mp4 /dev/shm/out/logo84.wav web2
              mv /dev/shm/out/l84.mp4 exports/teasers/POWER-LOGO-LIQUIDGLASS-6S.mp4; rm -f /dev/shm/out/logo84*; rm -rf /dev/shm/hfc84l; echo "wrote exports/teasers/POWER-LOGO-LIQUIDGLASS-6S.mp4" ;;
    preview83) PV=v83 python3 src/v7/build_v7.py --no-index && cp formats/v83.html index.html
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc83 -o /dev/shm/out/hero83-raw.mp4 > renders/logs/render-v83.log 2>&1
              grep -E "rendered in|Render complete|error" renders/logs/render-v83.log | tail -2 || true
              FINISH_GRAIN=8 src/utilities/finish.sh /dev/shm/out/hero83-raw.mp4 /dev/shm/out/p83.mp4 assets/music/power-film-mix-v83.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p83.mp4 -i assets/music/power-film-mix-v83.flac -map 0:v -map 1:a -c:v copy -af "volume=0.35dB,lowpass=f=15500:poles=2,alimiter=limit=0.70:attack=0.3:release=30:level=false:asc=1" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/out/p83a.mp4 && mv /dev/shm/out/p83a.mp4 exports/preview/POWER-V8.3-PREVIEW.mp4
              rm -f /dev/shm/out/p83.mp4 /dev/shm/out/hero83-raw.mp4; rm -rf /dev/shm/hfc83; echo "wrote exports/preview/POWER-V8.3-PREVIEW.mp4" ;;
    preview82) PV=v82 python3 src/v7/build_v7.py --no-index && cp formats/v82.html index.html
              npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --frames-cache-dir /dev/shm/hfc82 -o /dev/shm/out/hero82-raw.mp4 > renders/logs/render-v82.log 2>&1
              grep -E "rendered in|Render complete|error" renders/logs/render-v82.log | tail -2 || true
              FINISH_GRAIN=8 src/utilities/finish.sh /dev/shm/out/hero82-raw.mp4 /dev/shm/out/p82.mp4 assets/music/power-film-mix-v82.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p82.mp4 -i assets/music/power-film-mix-v82.flac -map 0:v -map 1:a -c:v copy -af "volume=0.35dB,lowpass=f=15500:poles=2,alimiter=limit=0.70:attack=0.3:release=30:level=false:asc=1" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/out/p82a.mp4 && mv /dev/shm/out/p82a.mp4 exports/preview/POWER-V8.2-PREVIEW.mp4
              rm -f /dev/shm/out/p82.mp4 /dev/shm/out/hero82-raw.mp4; rm -rf /dev/shm/hfc82; echo "wrote exports/preview/POWER-V8.2-PREVIEW.mp4" ;;
    # ---------------- v6 ( the trailer pass; cue sheet src/v6/plan.json; final audio remux -0.2 dB keeps <= -1 dBTP after AAC) ----------------
    preview6) hfr hero6 /dev/shm/out/hero6-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero6-raw.mp4 /dev/shm/out/p6.mp4 assets/music/power-film-mix-v6.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p6.mp4 -i assets/music/power-film-mix-v6.flac -map 0:v -map 1:a -c:v copy -af "volume=-0.2dB" -c:a aac -b:a 320k -ar 48000 -movflags +faststart exports/preview/POWER-LAUNCH-PREVIEW-v6.mp4
              rm -f /dev/shm/out/p6.mp4 /dev/shm/out/hero6-raw.mp4; echo "wrote exports/preview/POWER-LAUNCH-PREVIEW-v6.mp4" ;;
    # ---------------- v6.2 = v6.1 picture (unchanged) + DJ-style four-song mix (src/audio/make_mix_v62.py, CUE-SHEET-v6.2.csv) ----------------
    mix62)     python3 src/audio/make_mix_v62.py ;;
    preview62) [ -f assets/music/power-film-mix-v62.flac ] || do_one mix62
               ffmpeg -v error -y -i exports/preview/POWER-LAUNCH-PREVIEW-v6.1.mp4 -i assets/music/power-film-mix-v62.flac -map 0:v -map 1:a -c:v copy -af "volume=-0.2dB" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/p62.mp4 && mv /dev/shm/p62.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v6.2.mp4 && echo "wrote exports/preview/POWER-LAUNCH-PREVIEW-v6.2.mp4" ;;   # audio-only remux, no re-render
    preview61) hfr hero6 /dev/shm/out/hero6-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero6-raw.mp4 /dev/shm/out/p61.mp4 assets/music/power-film-mix-v6.flac web2
              ffmpeg -v error -y -i /dev/shm/out/p61.mp4 -i assets/music/power-film-mix-v6.flac -map 0:v -map 1:a -c:v copy -af "volume=-0.2dB" -c:a aac -b:a 320k -ar 48000 -movflags +faststart exports/preview/POWER-LAUNCH-PREVIEW-v6.1.mp4
              rm -f /dev/shm/out/p61.mp4 /dev/shm/out/hero6-raw.mp4; echo "wrote exports/preview/POWER-LAUNCH-PREVIEW-v6.1.mp4" ;;   # v6.1 = v6 + fly-through/particle visibility fixes (premultiplied blur accumulation, bigger particle field)
    preview52fix) f=exports/preview/POWER-LAUNCH-PREVIEW-v5.2.mp4; ffmpeg -v error -y -i "$f" -i assets/music/power-film-mix-v52.flac -map 0:v -map 1:a -c:v copy -af "volume=-0.2dB" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/p52.mp4 && mv /dev/shm/p52.mp4 "$f" ;;
    # ---------------- v5.2 (superseded: thriller intro + external footage; cue sheet src/v52/plan.json) ----------------
    preview52) hfr hero52 /dev/shm/out/hero52-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero52-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v5.2.mp4 assets/music/power-film-mix-v52.flac web2; do_one preview52fix ;;
    # ---------------- v5.1 (superseded: creator-empathy + juicy pass; cue sheet src/v51/plan.json) ----------------
    preview51) hfr hero51 /dev/shm/out/hero51-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero51-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v5.1.mp4 assets/music/power-film-mix-v51.flac web2 ;;
    # ---------------- v5 (superseded: Three.js camera layer src/effects/fx5.js + 3D DOM moves, cue sheet src/v5/plan.json) ----------------
    preview5)  hfr hero5 /dev/shm/out/hero5-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero5-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v5.mp4 assets/music/power-film-mix-v5.flac web2 ;;
    master4k5) hfr hero5_4k /dev/shm/out/hero5_4k-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero5_4k-raw.mp4 exports/master/POWER-LAUNCH-MASTER-4K-v5.mp4 assets/music/power-film-mix-v5.flac master2; rm -f /dev/shm/out/hero5_4k-raw.mp4 ;;
    vertical5) hfr vertical5 /dev/shm/out/vertical5-raw.mp4; src/utilities/finish.sh /dev/shm/out/vertical5-raw.mp4 exports/vertical/POWER-LAUNCH-VERTICAL-v5.mp4 assets/music/power-film-mix-v5.flac vertical2 ;;
    logo6v5)   s=$(python3 -c "import json;print(round(json.load(open('src/v5/plan.json'))['T8v4']['dotland']-2.2,3))")
               ffmpeg -v error -y -ss "$s" -t 6.0 -i assets/music/stems-v5/music-and-effects.flac -af "afade=t=in:d=0.05,afade=t=out:st=5.3:d=0.7" -c:a aac -b:a 256k assets/music/cut-logo6-v5.m4a
               for f in logo6v5 logo6v5v; do hfr "$f" "/dev/shm/out/$f-raw.mp4"; o=exports/teasers/POWER-LOGO-REVEAL-6S-16x9-v5.mp4; [ "$f" = logo6v5v ] && o=exports/teasers/POWER-LOGO-REVEAL-6S-9x16-v5.mp4
               src/utilities/finish.sh "/dev/shm/out/$f-raw.mp4" "$o" assets/music/cut-logo6-v5.m4a social; src/utilities/norm_short.sh "$o"; done ;;
    teaser15v5) src/utilities/cut_teaser15_v4.sh v5 ;;
    allv5) for f in preview5 master4k5 vertical5 logo6v5 teaser15v5; do do_one "$f"; done ;;
    # ---------------- v4.1 (superseded: client's ElevenLabs Odom read, re-timed cue sheet src/v41/plan.json) ----------------
    preview41)  hfr hero41 /dev/shm/out/hero41-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero41-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v4.1.mp4 assets/music/power-film-mix-v41.flac web2 ;;
    master4k41) hfr hero41_4k /dev/shm/out/hero41_4k-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero41_4k-raw.mp4 exports/master/POWER-LAUNCH-MASTER-4K-v4.1.mp4 assets/music/power-film-mix-v41.flac master2; rm -f /dev/shm/out/hero41_4k-raw.mp4 ;;
    vertical41) hfr vertical41 /dev/shm/out/vertical41-raw.mp4; src/utilities/finish.sh /dev/shm/out/vertical41-raw.mp4 exports/vertical/POWER-LAUNCH-VERTICAL-v4.1.mp4 assets/music/power-film-mix-v41.flac vertical2 ;;
    logo6v41)   s=$(python3 -c "import json;print(round(json.load(open('src/v41/plan.json'))['T8v4']['dotland']-2.2,3))")
                ffmpeg -v error -y -ss "$s" -t 6.0 -i assets/music/stems-v41/music-and-effects.flac -af "afade=t=in:d=0.05,afade=t=out:st=5.3:d=0.7" -c:a aac -b:a 256k assets/music/cut-logo6-v41.m4a
                for f in logo6v41 logo6v41v; do hfr "$f" "/dev/shm/out/$f-raw.mp4"; o=exports/teasers/POWER-LOGO-REVEAL-6S-16x9-v4.1.mp4; [ "$f" = logo6v41v ] && o=exports/teasers/POWER-LOGO-REVEAL-6S-9x16-v4.1.mp4
                src/utilities/finish.sh "/dev/shm/out/$f-raw.mp4" "$o" assets/music/cut-logo6-v41.m4a social; src/utilities/norm_short.sh "$o"; done ;;
    teaser15v41) src/utilities/cut_teaser15_v4.sh v41 ;;
    allv41) for f in preview41 master4k41 vertical41 logo6v41 teaser15v41; do do_one "$f"; done ;;
    # ---------------- v4 "ATTENTION" (superseded: founders cold open, no personal photos, beat-synced cue sheet src/v4/plan.json) ----------------
    preview4)  hfr hero4 /dev/shm/out/hero4-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero4-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v4.mp4 assets/music/power-film-mix-v4.flac web2 ;;
    master4k4) hfr hero4_4k /dev/shm/out/hero4_4k-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero4_4k-raw.mp4 exports/master/POWER-LAUNCH-MASTER-4K-v4.mp4 assets/music/power-film-mix-v4.flac master2; rm -f /dev/shm/out/hero4_4k-raw.mp4 ;;
    vertical4) hfr vertical4 /dev/shm/out/vertical4-raw.mp4; src/utilities/finish.sh /dev/shm/out/vertical4-raw.mp4 exports/vertical/POWER-LAUNCH-VERTICAL-v4.mp4 assets/music/power-film-mix-v4.flac vertical2 ;;
    logo6v4)   s=$(python3 -c "import json;print(round(json.load(open('src/v4/plan.json'))['T8v4']['dotland']-2.2,3))")
               ffmpeg -v error -y -ss "$s" -t 6.0 -i assets/music/stems-v4/music-and-effects.flac -af "afade=t=in:d=0.05,afade=t=out:st=5.3:d=0.7" -c:a aac -b:a 256k assets/music/cut-logo6-v4.m4a
               for f in logo6v4 logo6v4v; do hfr "$f" "/dev/shm/out/$f-raw.mp4"; o=exports/teasers/POWER-LOGO-REVEAL-6S-16x9-v4.mp4; [ "$f" = logo6v4v ] && o=exports/teasers/POWER-LOGO-REVEAL-6S-9x16-v4.mp4
               src/utilities/finish.sh "/dev/shm/out/$f-raw.mp4" "$o" assets/music/cut-logo6-v4.m4a social; src/utilities/norm_short.sh "$o"; done ;;
    teaser15v4) src/utilities/cut_teaser15_v4.sh ;;
    allv4) for f in preview4 master4k4 vertical4 logo6v4 teaser15v4; do do_one "$f"; done ;;
    # ---------------- v3.1 "POWER ON" (superseded: POWER portfolio footage; same script/VO/score/meter as v3) ----------------
    preview31)  hfr hero31 /dev/shm/out/hero31-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero31-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v3.1.mp4 assets/music/power-film-mix-v3.flac web2 ;;
    master4k31) hfr hero31_4k /dev/shm/out/hero31_4k-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero31_4k-raw.mp4 exports/master/POWER-LAUNCH-MASTER-4K-v3.1.mp4 assets/music/power-film-mix-v3.flac master2; rm -f /dev/shm/out/hero31_4k-raw.mp4 ;;
    vertical31) hfr vertical31 /dev/shm/out/vertical31-raw.mp4; src/utilities/finish.sh /dev/shm/out/vertical31-raw.mp4 exports/vertical/POWER-LAUNCH-VERTICAL-v3.1.mp4 assets/music/power-film-mix-v3.flac vertical2 ;;
    logo6v31)   for a in 16x9 9x16; do cp exports/teasers/POWER-LOGO-REVEAL-6S-$a-v3.mp4 exports/teasers/POWER-LOGO-REVEAL-6S-$a-v3.1.mp4; done ;;   # logo unchanged (client: may stay as is)
    teaser15v31) src/utilities/cut_teaser15_v31.sh ;;
    allv31) for f in preview31 master4k31 vertical31 logo6v31 teaser15v31; do do_one "$f"; done ;;
    # ---------------- v3 "POWER ON" (superseded) ----------------
    preview3)  hfr hero3 /dev/shm/out/hero3-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero3-raw.mp4 exports/preview/POWER-LAUNCH-PREVIEW-v3.mp4 assets/music/power-film-mix-v3.flac web2 ;;
    master4k3) hfr hero3_4k /dev/shm/out/hero3_4k-raw.mp4; src/utilities/finish.sh /dev/shm/out/hero3_4k-raw.mp4 exports/master/POWER-LAUNCH-MASTER-4K-v3.mp4 assets/music/power-film-mix-v3.flac master2 ;;
    vertical3) hfr vertical3 /dev/shm/out/vertical3-raw.mp4; src/utilities/finish.sh /dev/shm/out/vertical3-raw.mp4 exports/vertical/POWER-LAUNCH-VERTICAL-v3.mp4 assets/music/power-film-mix-v3.flac vertical2 ;;
    logo6v3|logo6v3v) hfr "$1" "/dev/shm/out/$1-raw.mp4"; o=exports/teasers/POWER-LOGO-REVEAL-6S-16x9-v3.mp4; [ "$1" = logo6v3v ] && o=exports/teasers/POWER-LOGO-REVEAL-6S-9x16-v3.mp4
               src/utilities/finish.sh "/dev/shm/out/$1-raw.mp4" "$o" assets/music/cut-logo6-v3.m4a social; src/utilities/norm_short.sh "$o" ;;
    teaser15v3) src/utilities/cut_teaser15_v3.sh ;;
    allv3) for f in preview3 master4k3 vertical3 logo6v3 logo6v3v teaser15v3; do do_one "$f"; done ;;
    allv2) for f in preview2 vertical2 logo6v2 logo6v2v day7v2 day7v2v teaser15v2 master4k2; do do_one "$f"; done ;;
    all) for f in preview vertical logo6 logo6v day7 day7v teaser15 master4k; do do_one "$f"; done ;;
    *) echo "unknown target $1"; exit 1 ;;
  esac
}
do_one "${1:-preview}"
python3 src/utilities/build.py hero6 >/dev/null   # leave index.html on the main 16:9 film (v6) for Studio
