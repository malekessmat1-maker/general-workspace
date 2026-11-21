#!/usr/bin/env python3
"""Caption timing for v3: the script's words (as recorded) with a safe start time each = the latest of faster-whisper small.en and base.en
word starts on the cleaned voice and, when a word follows a silence, the measured energy onset; plus one frame. -> production/v3_words.json
(input: the two whisper word lists made by src/v3/whisper_words.py)."""
import difflib, json, os, re, numpy as np, soundfile as sf
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WD = '/dev/shm/five-explain/v3/'
SCRIPT = ("We're POWER. And let me tell you exactly what we do. We're a content production studio. You make the content, we make it impossible to scroll past. "
          "No footage yet? We write the idea, the hook, and the script. Got footage? We edit it. Long form for YouTube and podcasts. Short form for reels, TikToks, and shorts. "
          "We add the motion graphics, the captions, and the 3D. We plan what to post, when to post, and we can even post it for you. Just send it raw. "
          "First edit in 24 hours with unlimited revisions, because our mission is simple. No good idea should ever die in the edit. We're POWER. powerstudios.online. Send us your footage.").split()
norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
S = json.load(open(WD + 'w_small.json')); Bw = json.load(open(WD + 'w_base.json'))
def align(ref, hyp):
    a = [norm(w) for w in ref]; b = [norm(h['w']) for h in hyp]; m = {}
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size): m[blk.a + k] = hyp[blk.b + k]
    return m
ms, mb = align(SCRIPT, S), align(SCRIPT, Bw)
ST = json.load(open(WD + 'w_stem.json')) if os.path.exists(WD + 'w_stem.json') else []      # third pass: base.en on the voice stem as placed in the mix
mt = align(SCRIPT, ST)
v, sr = sf.read(R + '/production/vo/voice_v3.wav'); hop = int(.01 * sr); db = 20 * np.log10(np.array([np.sqrt(np.mean(v[i:i + hop] ** 2)) for i in range(0, len(v) - hop, hop)]) + 1e-9)
sil = db < -40; ons = [i / 100 for i in range(8, len(sil)) if not sil[i] and sil[i - 8:i].all()]          # speech after >= 80 ms of silence
out = []; prev_end = 0; prev_s = -1
for i, w in enumerate(SCRIPT):
    hs = [x for x in (ms.get(i), mb.get(i), mt.get(i)) if x]
    if not hs:                                   # not matched (e.g. "powerstudios.online."): each model's first token after the previous word that starts the same way
        for hyp in (S, Bw, ST):
            k = [h for h in hyp if h['s'] > prev_s and norm(h['w'])[:4] == norm(w)[:4]]
            if k: hs.append(k[0])
    c = [x['s'] for x in hs] or [prev_end]
    e = max([x['e'] for x in hs] or [max(c) + .3])
    s = max(c); near = [o for o in ons if s - .3 <= o <= min(s + .35, e - .05)]   # an onset after a silence, inside this word
    if near and near[-1] > s: s = near[-1]
    prev_end = e; prev_s = s
    out.append(dict(w=w, s=round(s, 3), e=round(e, 3), show=round(np.ceil(s * 30 + 1) / 30, 4), src=[round(x, 2) for x in c]))
json.dump(out, open(R + '/production/v3_words.json', 'w'), indent=0)
print(len(SCRIPT), 'script words; matched small', len(ms), 'base', len(mb))
print(' '.join(f"{o['w']}[{o['show']:.2f}]" for o in out))
