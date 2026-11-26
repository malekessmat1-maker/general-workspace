#!/bin/bash
# v5 QC: duration/size, loudness + true peak, freeze/black detection, flash count, the caption-early check (faster-whisper on the voice stem as placed),
# voice-over-music (from mix.py), contact sheets (1 fps whole film; 5 fps of 0-6 s) and proof stills.
cd "$(dirname "$0")/../.."; F=exports/POWER-EXPLAIN-16x9-v5.mp4; P=production/progress; mkdir -p $P
ffprobe -v 0 -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of default=nw=1 $F
ffmpeg -hide_banner -nostats -i $F -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|LRA:|Peak:" | tail -3
ffmpeg -hide_banner -nostats -i $F -vf "freezedetect=n=-55dB:d=0.5,blackdetect=d=0.3:pix_th=0.06" -an -f null - 2>&1 | grep -E "freeze_|black_start" || echo "no freeze >0.5s, no black >0.3s"
python3 src/v5/flashcheck.py $F
if [ -d /dev/shm/py/faster_whisper ]; then
  (cd /tmp && PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf python3 "$OLDPWD/src/v3/whisper_words.py" "$OLDPWD/production/audio/stem_v5_voice.wav" /dev/shm/five-explain5/whisper_v5.json base.en > /dev/null) && python3 src/v5/capcheck.py /dev/shm/five-explain5/whisper_v5.json
fi
cat production/audio/mix_v5_report.txt 2>/dev/null
ffmpeg -v 0 -y -i $F -vf "fps=1,scale=480:-2,tile=6x8" -frames:v 1 $P/v5_sheet_1fps.jpg
ffmpeg -v 0 -y -ss 0 -t 6 -i $F -vf "fps=5,scale=480:-2,tile=6x5" -frames:v 1 $P/v5_sheet_5fps_0-6s.jpg
for t in 0.5 4.0 6.9 9.9 13.3 17.6 20.6 23.6 25.5 28.3 33.2 34.4 39.0; do ffmpeg -v 0 -y -ss $t -i $F -frames:v 1 -q:v 3 $P/v5_proof_${t}s.jpg; done
