"""npm run vo:temp — generate TEMPORARY placeholder narration (timing only, never ships).
Uses Piper (offline neural TTS, voice en_US-ryan-high) from ./.venv. Output 48 kHz/24-bit WAV:
  production/voiceover/temp/VO_<part>_TEMP.wav   (one per phrase, what the timeline uses)
  production/voiceover/temp/VO_<line>_TEMP.wav   (whole line, phrases joined with pauses — matches the brief's naming)
Then runs vo_sync to (re)build vo-map.json.
"""
import json, os, subprocess, sys, wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VO = os.path.join(ROOT, 'production/voiceover')
TEMP = os.path.join(VO, 'temp')
PY = os.path.join(ROOT, '.venv/bin/python')
MODEL = os.path.join(ROOT, '.tts/en_US-ryan-high.onnx')
# slower, calmer read (~140 wpm). Quietest lines get a touch slower.
LENGTH = {'default': 1.18, '06f': 1.32, '07a': 1.35, '07b': 1.25, '02a': 1.25}


def synth(text, out, length):
    raw = out + '.raw.wav'
    subprocess.run([PY, '-m', 'piper', '-m', MODEL, '-f', raw, '--length-scale', str(length), '--sentence-silence', '0.55', '--', text],
                   check=True, capture_output=True)
    # 48k/24-bit, trim lead/tail silence, gentle highpass, normalise to -18 LUFS-ish (placeholder level)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af',
                    'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,highpass=f=80,loudnorm=I=-18:TP=-2:LRA=7',
                    '-ar', '48000', '-c:a', 'pcm_s24le', out], check=True)
    os.remove(raw)


def main():
    lines = json.load(open(os.path.join(VO, 'vo-lines.json')))['lines']
    os.makedirs(TEMP, exist_ok=True)
    for line in lines:
        parts = []
        for p in line['parts']:
            out = os.path.join(TEMP, f"VO_{p['id']}_TEMP.wav")
            synth(p['text'], out, LENGTH.get(p['id'], LENGTH['default']))
            parts.append(out)
            print('temp', p['id'], p['text'])
        # whole-line file: phrases separated by 0.8 s (2 s after "And then there's me.")
        lst = os.path.join(TEMP, 'concat.txt')
        sil = os.path.join(TEMP, 'sil.wav')
        with open(lst, 'w') as fh:
            for i, pth in enumerate(parts):
                fh.write(f"file '{pth}'\n")
                if i < len(parts) - 1:
                    gap = 2.0 if line['parts'][i]['id'] == '02a' else 0.8
                    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', f'anullsrc=r=48000:cl=mono', '-t', str(gap), '-c:a', 'pcm_s24le', sil + f'{i}.wav'], check=True)
                    fh.write(f"file '{sil}{i}.wav'\n")
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c:a', 'pcm_s24le', os.path.join(TEMP, f"VO_{line['id']}_TEMP.wav")], check=True)
        for f in os.listdir(TEMP):
            if f.startswith('sil.wav') or f == 'concat.txt':
                os.remove(os.path.join(TEMP, f))
    subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'scripts/vo_sync.py')], check=True)


if __name__ == '__main__':
    main()
