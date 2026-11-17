# Beat grid of the music track: comb fit on the low-band onset envelope. Writes production/beats.json
import librosa, numpy as np, json, os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
y,sr=librosa.load(ROOT+'/production/audio/music/memory-cache-reset.mp3',sr=44100,mono=True)
H=128
oe=librosa.onset.onset_strength(y=y,sr=sr,hop_length=H,fmax=200,n_mels=32)
fps=sr/H
def score(p,ph,t0,t1):
    ts=np.arange(t0+ph,t1,p); idx=(ts*fps).astype(int); return oe[idx].sum()
best=None
for p in np.arange(0.38,0.62,0.0002):
    for ph in np.arange(0,p,0.004):
        s=score(p,ph,4.0,70.0)
        if best is None or s>best[0]: best=(s,p,ph)
_,p,ph=best
# refine phase finely
phs=np.arange(ph-0.01,ph+0.01,0.0005); sc=[score(p,x,4.0,70.0) for x in phs]; ph=phs[int(np.argmax(sc))]
grid=4.0+ph+p*np.arange(-40,300); grid=grid[(grid>0)&(grid<len(y)/sr)]
# per-beat offsets to nearest onset peak for a sanity check
pk=librosa.util.peak_pick(oe,pre_max=8,post_max=8,pre_avg=16,post_avg=16,delta=oe.max()*0.1,wait=16)/fps
off=[float(pk[np.argmin(abs(pk-g))]-g) for g in grid if 5<g<70]
S=np.abs(librosa.stft(y,n_fft=4096,hop_length=512)); fr=librosa.fft_frequencies(sr=sr,n_fft=4096); tt=librosa.frames_to_time(np.arange(S.shape[1]),sr=sr,hop_length=512)
low=S[fr<150].sum(0)
lowdb=[float(20*np.log10(low[(tt>=g)&(tt<g+p)].mean()+1e-9)) for g in grid]
json.dump({'period':float(p),'bpm':60/float(p),'grid':[float(g) for g in grid],'low':lowdb},open(ROOT+'/production/beats.json','w'))
print('period',p,'bpm',60/p,'first',grid[:3], 'offsets median',np.median(off),'p90 abs',np.percentile(np.abs(off),90))
for i,(g,l) in enumerate(zip(grid,lowdb)):
    if g<40: print(i,f'{g:.3f}',f'{l:.0f}','#'*max(0,int((l-20)/2)))
