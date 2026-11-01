"""npm run vo:sync — pick the best available narration for every line and re-time the film.

For each VO line (01…08, 06f):
  1. production/voiceover/final/VO_<part>_FINAL.wav  (e.g. VO_01a_FINAL.wav)  → used per phrase, or
  2. production/voiceover/final/VO_<line>_FINAL.wav  (e.g. VO_01_FINAL.wav) → processed, then split into
     phrases on its natural pauses (silencedetect). If the pause count doesn't match the script, it is split
     proportionally by word count and the mismatch is logged, or
  3. the TEMP placeholder (production/voiceover/temp/).
Real takes get light processing (high-pass, gentle compression, de-ess, loudness −16 LUFS).
Durations are measured with ffprobe and written to production/voiceover/vo-map.json and src/data/vo-map.json.
Scene lengths in Remotion are computed from that map (src/timeline.ts) — nothing is hardcoded.
"""
import json, os, re, shutil, subprocess, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VO = os.path.join(ROOT, 'production/voiceover')
PUB = os.path.join(ROOT, 'public/vo')


def dur(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip()
    try:
        return round(float(out), 3)
    except ValueError:
        return 0.0


def process_real(src, dst):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-af',
                    'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.25,areverse,highpass=f=75,afftdn=nf=-30,deesser=i=0.3,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,loudnorm=I=-16:TP=-1.5:LRA=8',
                    '-ar', '48000', '-c:a', 'pcm_s24le', dst], check=True)


def trim(src, dst, start=None, end=None):
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', src]
    if start is not None: cmd += ['-ss', f'{start:.3f}']
    if end is not None: cmd += ['-to', f'{end:.3f}']
    cmd += ['-af', 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.12,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.2,areverse', '-c:a', 'pcm_s24le', dst]
    subprocess.run(cmd, check=True)


def split_points(path, n, words):
    """Return n-1 cut times at the longest pauses; fallback proportional to word counts."""
    out = subprocess.run(['ffmpeg', '-i', path, '-af', 'silencedetect=noise=-38dB:d=0.35', '-f', 'null', '-'], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', out)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', out)]
    total = dur(path)
    # only pauses BETWEEN phrases: drop silence that touches the start or end of the take
    pauses = [((s + e) / 2, e - s) for s, e in zip(starts, ends) if s > 0.05 and e < total - 0.05]
    if len(pauses) >= n - 1:
        best = sorted(sorted(pauses, key=lambda p: -p[1])[:n - 1])
        return [p[0] for p in best], 'pauses'
    tot = sum(words); acc = 0; cuts = []
    for w in words[:-1]:
        acc += w; cuts.append(total * acc / tot)
    return cuts, 'proportional (pause count did not match script)'


def main():
    lines = json.load(open(os.path.join(VO, 'vo-lines.json')))['lines']
    os.makedirs(PUB, exist_ok=True)
    os.makedirs(os.path.join(VO, 'processed'), exist_ok=True)
    prev = {}
    mp = os.path.join(VO, 'vo-map.json')
    if os.path.exists(mp):
        prev = {p['id']: p for p in json.load(open(mp))['parts']}
    parts_out, log = [], []
    for line in lines:
        final_line = os.path.join(VO, 'final', f"VO_{line['id']}_FINAL.wav")
        part_files = {}
        if os.path.exists(final_line) and not all(os.path.exists(os.path.join(VO, 'final', f"VO_{p['id']}_FINAL.wav")) for p in line['parts']):
            proc = os.path.join(VO, 'processed', f"VO_{line['id']}_PROC.wav")
            process_real(final_line, proc)
            if len(line['parts']) == 1:
                part_files[line['parts'][0]['id']] = (proc, 'FINAL')
            else:
                cuts, how = split_points(proc, len(line['parts']), [len(p['text'].split()) for p in line['parts']])
                bounds = [None] + cuts + [None]
                for i, p in enumerate(line['parts']):
                    dst = os.path.join(VO, 'processed', f"VO_{p['id']}_FINAL.wav")
                    trim(proc, dst, bounds[i], bounds[i + 1])
                    part_files[p['id']] = (dst, 'FINAL')
                if any(os.path.getsize(part_files[p['id']][0]) < 4800 for p in line['parts']):  # an empty phrase → split proportionally
                    tot = sum(len(p['text'].split()) for p in line['parts']); T = dur(proc); acc = 0; cuts = []
                    for p in line['parts'][:-1]:
                        acc += len(p['text'].split()); cuts.append(T * acc / tot)
                    bounds = [None] + cuts + [None]
                    for i, p in enumerate(line['parts']):
                        trim(proc, part_files[p['id']][0], bounds[i], bounds[i + 1])
                    log.append(f"VO_{line['id']}: pause split gave an empty phrase; used proportional split — check timing")
                log.append(f"VO_{line['id']}: split into {len(line['parts'])} phrases by {how}")
        for p in line['parts']:
            fp = os.path.join(VO, 'final', f"VO_{p['id']}_FINAL.wav")
            if os.path.exists(fp):
                dst = os.path.join(VO, 'processed', f"VO_{p['id']}_FINAL.wav")
                process_real(fp, dst)
                part_files[p['id']] = (dst, 'FINAL')
            if p['id'] not in part_files:
                tp = os.path.join(VO, 'temp', f"VO_{p['id']}_TEMP.wav")
                if not os.path.exists(tp):
                    raise SystemExit(f'Missing temp VO for {p["id"]} — run npm run vo:temp first')
                part_files[p['id']] = (tp, 'TEMP')
            src, status = part_files[p['id']]
            shutil.copyfile(src, os.path.join(PUB, f"{p['id']}.wav"))
            d = dur(src)
            rec = {'id': p['id'], 'line': line['id'], 'scene': line['scene'], 'text': p['text'], 'status': status,
                   'file': os.path.relpath(src, ROOT), 'public': f"vo/{p['id']}.wav", 'duration': d, 'in_offset': 0.0, 'out_offset': 0.0}
            old = prev.get(p['id'])
            if old and (old['status'] != status or abs(old['duration'] - d) > 0.01):
                log.append(f"{p['id']}: {old['status']} {old['duration']}s → {status} {d}s")
            parts_out.append(rec)
    data = {'generated': datetime.datetime.now().isoformat(timespec='seconds'), 'all_final': all(p['status'] == 'FINAL' for p in parts_out), 'parts': parts_out}
    json.dump(data, open(mp, 'w'), indent=1)
    os.makedirs(os.path.join(ROOT, 'src/data'), exist_ok=True)
    json.dump(data, open(os.path.join(ROOT, 'src/data/vo-map.json'), 'w'), indent=1)
    with open(os.path.join(VO, 'sync-log.md'), 'a') as fh:
        fh.write(f"\n## vo:sync {data['generated']}\n" + ('\n'.join('- ' + l for l in log) if log else '- no changes') + '\n')
    n_final = sum(p['status'] == 'FINAL' for p in parts_out)
    print(f"vo-map: {len(parts_out)} phrases, {n_final} real / {len(parts_out) - n_final} temp")
    for l in log: print(' ', l)


if __name__ == '__main__':
    main()
