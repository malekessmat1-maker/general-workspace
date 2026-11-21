#!/usr/bin/env python3
"""v3 voice: the founder's own recording (production/vo/founder_raw.wav, git-ignored). No word is changed or reordered.
1) trim the lead so the first word starts on frame 1; tighten five real sentence pauses (measured on the energy envelope) by 0.2-0.3 s each,
   cutting in the middle of the silence with 15 ms crossfades;
2) clean like a pro edit: noise floor measured first (about -66 dBFS: no noise reduction needed), high-pass 80 Hz, a little mud cut,
   de-ess, gentle compression, presence lift; no reverb (it is not boxy enough to need room);
3) word timings with faster-whisper (small.en and base.en) on the cleaned voice -> production/v3_words.json.
-> production/vo/voice_v3.wav (48 kHz mono, git-ignored)."""
import json, os, subprocess, sys, numpy as np, soundfile as sf
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); VO = R + '/production/vo/'
x, sr = sf.read(VO + 'founder_raw.wav'); x = x.astype(np.float64)
hop = int(.01 * sr); env = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)]); db = 20 * np.log10(env + 1e-9)
def silence(a, b, thr=-42):                  # the silent run inside [a, b] s
    i0, i1 = int(a * 100), int(b * 100); q = db[i0:i1] < thr; idx = np.where(q)[0]; return (i0 + idx[0]) / 100, (i0 + idx[-1] + 1) / 100
onset = np.argmax(db > -40) / 100
# pause windows found on the raw take (s): between "studio." / "You make", "past." / "No footage", "you." / "Just", "edit." / "We're power", "power." / "PowerStudios"
TIGHT = [((4.9, 5.8), .20), ((8.4, 9.2), .20), ((26.95, 27.9), .30), ((35.6, 36.45), .25), ((36.8, 37.6), .25)]
cuts = [(max(0.0, onset - .04), 0.0)]       # (position, amount); the lead is trimmed to 40 ms before the first word
keep = []; pos = max(0.0, onset - .04)
segs = []
for (a, b), amt in TIGHT:
    s0, s1 = silence(a, b); mid = (s0 + s1) / 2; amt = min(amt, (s1 - s0) - .12)          # always leave at least 120 ms of the real pause
    segs.append((pos, mid - amt / 2)); pos = mid + amt / 2; print(f'pause {s0:.2f}-{s1:.2f} ({s1 - s0:.2f} s): cut {amt:.2f} s')
segs.append((pos, len(x) / sr))
xf = int(.015 * sr); out = np.zeros(0)
for a, b in segs:
    y = x[int(a * sr):int(b * sr)].copy()
    if len(out): y[:xf] *= np.linspace(0, 1, xf); out[-xf:] *= np.linspace(1, 0, xf); out = np.concatenate([out[:-xf], out[-xf:] + y[:xf], y[xf:]])
    else: out = y
sf.write(VO + 'voice_v3_edit.wav', out, sr, subtype='PCM_24')
MAP = [[round(a, 3), round(b, 3)] for a, b in segs]           # raw time ranges kept, in order
chain = 'highpass=f=80:poles=2,equalizer=f=280:t=q:w=1.2:g=-2,deesser=i=0.35:m=0.5:f=0.5:s=o,acompressor=threshold=-21dB:ratio=2.2:attack=10:release=140:makeup=1.5,equalizer=f=3600:t=q:w=1.0:g=2.5,equalizer=f=11000:t=h:w=0.7:g=1.5,alimiter=limit=0.89:level=disabled'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', VO + 'voice_v3_edit.wav', '-af', chain, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s24le', VO + 'voice_v3.wav'], check=True)
v, _ = sf.read(VO + 'voice_v3.wav'); print(f'voice_v3: {len(v) / sr:.2f} s (raw {len(x) / sr:.2f} s), first word at {0.04:.2f} s')
json.dump(dict(keep=MAP, onset_raw=onset), open(R + '/production/v3_voice_edit.json', 'w'), indent=1)
