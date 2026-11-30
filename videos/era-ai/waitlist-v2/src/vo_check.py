#!/usr/bin/env python3
"""Verify every VoiceStudio/Kokoro take of film F with faster-whisper (transcript vs script) and pick one take per line.
Writes WORK/F/vo/takes.json, pick.json and notes/vo-takes-F.txt. usage (venv-vs python): vo_check.py F"""
import json, os, re, sys, subprocess, unicodedata, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from config import *
os.environ['HF_HOME'] = WHISPER_HF
from faster_whisper import WhisperModel
F = sys.argv[1]; T = f'{WORK}/{F}/vo/takes'; LINES = lines(F)
NUM = {'1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten', '20': 'twenty', '0': 'nil'}
def norm(s):
    s = unicodedata.normalize('NFKC', s.lower()).replace('a.m.', 'am').replace('a. m.', 'am').replace("'", '')
    s = re.sub(r'(\d+)[.:](\d+)', lambda m: f'{m.group(1)} {m.group(2)}', s)
    s = s.replace('wait list', 'waitlist').replace('wait-list', 'waitlist')
    s = s.replace('two-oh-seven', 'two oh seven').replace('two-oh-nine', 'two oh nine')
    out = []
    for w in re.sub(r'[^\w\s]', ' ', s).split():
        if w in ('07', '09'): out += ['oh', NUM.get(w[1], w[1])]; continue
        if w in ('207', '209'): out += ['two', NUM[w[2]]]; continue
        if w in ('to', 'too', '2'): out.append('two'); continue          # homophones: whisper's spelling, not the voice
        out.append(NUM.get(w, w))
    return [w for w in out if w not in ('oh', 'nil', 'zero')]        # "2.07" / "seven nil" / "7-0": spelling of the digits, not a mistake
def wer(ref, hyp):
    r, h = norm(ref), norm(hyp); d = np.arange(len(h) + 1)
    for i in range(1, len(r) + 1):
        nd = d.copy(); nd[0] = i
        for j in range(1, len(h) + 1): nd[j] = min(d[j] + 1, nd[j - 1] + 1, d[j - 1] + (r[i - 1] != h[j - 1]))
        d = nd
    return d[-1] / max(1, len(r))
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4)
fn = f'{WORK}/{F}/vo/takes.json'; res = json.load(open(fn)) if os.path.exists(fn) else {}
for lid, lang, voice, speed, text in LINES:
    for f in sorted(x for x in os.listdir(T) if re.fullmatch(re.escape(lid) + r'_\d+\.wav', x)):
        if f in res and res[f]['text'] == text: continue
        a = load(f'{T}/{f}'); segs, _ = m.transcribe(a, language=lang, word_timestamps=True, beam_size=5, initial_prompt='Era AI.' if lang == 'en' else None)
        segs = list(segs); hyp = ' '.join(s.text.strip() for s in segs); words = [[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in segs for w in s.words]
        act = np.where(np.abs(a) > 10 ** (-40 / 20))[0]
        res[f] = dict(line=lid, lang=lang, voice=voice, text=text, hyp=hyp, wer=round(wer(text, hyp), 3), dur=round(len(a) / 16000, 2),
                      speech=[round(act[0] / 16000, 3), round(act[-1] / 16000, 3)] if len(act) else None, words=words,
                      rms_db=round(float(20 * np.log10(np.sqrt((a ** 2).mean()) + 1e-9)), 1))
        print(f'{f:10s} wer={res[f]["wer"]:.2f} dur={res[f]["dur"]:.2f}  "{hyp}"', flush=True)
res = {k: v for k, v in res.items() if os.path.exists(f'{T}/{k}')}
for v in res.values(): v['wer'] = round(wer(v['text'], v['hyp']), 3)
json.dump(res, open(fn, 'w'), ensure_ascii=False, indent=1)
pick = {}
for lid, *_ in LINES:
    c = sorted((v['wer'], k) for k, v in res.items() if v['line'] == lid)
    if c: pick[lid] = c[0][1]
json.dump(pick, open(f'{WORK}/{F}/vo/pick.json', 'w'), indent=1)
os.makedirs(NOTES, exist_ok=True)
open(f'{NOTES}/vo-takes-{F}.txt', 'w').write('\n'.join(f'{k:10s} {v["voice"]:11s} wer={v["wer"]:.2f} speech={v["speech"]} | script: {v["text"]} | whisper: {v["hyp"]}' for k, v in sorted(res.items())) + '\n')
bad = [l for l, k in pick.items() if res[k]['wer'] > 0]
print('pick', pick); print('LINES WITH WER>0:', bad or 'none')
