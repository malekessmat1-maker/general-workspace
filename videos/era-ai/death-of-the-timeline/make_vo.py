import json, subprocess, os
V='/tmp/voices'
lines=json.load(open('vo_lines.json'))
out=[]
for l in lines:
    raw=f'vo/{l["id"]}_raw.wav'; fin=f'vo/{l["id"]}.wav'
    if l['who']=='narr':
        model=f'{V}/en_US-ryan-high.onnx'; ls='1.08'
        # deeper: lower pitch ~10%, keep tempo
        af='asetrate=22050*0.89,aresample=48000,atempo=1.1236,bass=g=4,aecho=0.8:0.5:40:0.12,loudnorm=I=-16'
    else:
        model=f'{V}/en_GB-cori-high.onnx'; ls='1.12'
        af='aresample=48000,bass=g=2,aecho=0.8:0.4:30:0.08,loudnorm=I=-17'
    subprocess.run(['python3','-m','piper','-m',model,'-f',raw,'--length-scale',ls,'--sentence-silence','0.18','--noise-scale','0.6'],input=l['text'].encode(),check=True,capture_output=True)
    subprocess.run(['ffmpeg','-y','-v','error','-i',raw,'-af',af,'-ac','1','-ar','48000',fin],check=True)
    d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',fin]))
    l['dur']=round(d,3); out.append(l); print(l['id'],l['at'],round(d,2),'end',round(l['at']+d,2))
# stutter take for Act I
subprocess.run(['python3','-m','piper','-m',f'{V}/en_US-lessac-high.onnx','-f','vo/stutter_raw.wav','--length-scale','1.0'],input=b"Hey guys. Uh. Wait. Hey guys. Um.",check=True,capture_output=True)
subprocess.run(['ffmpeg','-y','-v','error','-i','vo/stutter_raw.wav','-af','aresample=48000,highpass=f=300,aecho=0.8:0.7:300|620:0.5|0.35,volume=0.5','vo/stutter.wav'],check=True)
json.dump(out,open('build/cues.json','w'),indent=1)
