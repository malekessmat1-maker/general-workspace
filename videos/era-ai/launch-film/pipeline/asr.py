import json, sys
from pathlib import Path
from epoch.analysis.asr import Transcriber
tr = Transcriber(model='large-v3-turbo', device='cpu', compute_type='int8')
for film in sys.argv[1:]:
    r = tr.transcribe_file(Path(f'/home/user/launch/vo/{film}_vo.wav'), language='en')
    words = [dict(text=w.text, start=float(w.start), end=float(w.end), p=getattr(w, 'confidence', None)) for s in r.transcript.segments for w in s.words]
    json.dump(words, open(f'/home/user/launch/vo/{film}_words.json', 'w'), indent=0)
    print(film, 'rtf', round(r.realtime_factor, 2), 'words', len(words)); print(' '.join(w['text'] for w in words))
