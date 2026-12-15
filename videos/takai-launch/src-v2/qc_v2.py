"""QC for the v2 master: 1 fps contact sheet, flash count, loudness and true peak, bitrate.
python3 qc_v2.py VIDEO OUTDIR"""
import sys, os, subprocess, json
import numpy as np, cv2
import pyloudnorm as pyln

src, od = sys.argv[1], sys.argv[2]
os.makedirs(od, exist_ok=True)

# --- contact sheet, 1 fps, 8 columns
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-vf', 'fps=1,scale=320:180', '-f', 'rawvideo',
                      '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
tiles = []
while True:
    b = p.stdout.read(320 * 180 * 3)
    if len(b) < 320 * 180 * 3:
        break
    t = np.frombuffer(b, np.uint8).reshape(180, 320, 3).copy()
    cv2.putText(t, f'{len(tiles):02d}s', (6, 172), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 200, 255), 1, cv2.LINE_AA)
    tiles.append(t)
cols = 8
while len(tiles) % cols:
    tiles.append(np.zeros_like(tiles[0]))
rows = [np.hstack(tiles[i:i + cols]) for i in range(0, len(tiles), cols)]
cv2.imwrite(od + '/contact_1fps.jpg', np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])

# --- flashes (same method as src/qc_flash.py)
print(subprocess.run(['python3', os.path.join(os.path.dirname(__file__), '..', 'src', 'qc_flash.py'), src],
                     capture_output=True, text=True).stdout.splitlines()[0])

# --- loudness / true peak
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vn', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'],
                     capture_output=True).stdout
a = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
L = pyln.Meter(48000).integrated_loudness(a)
import scipy.signal as ss
tp = 20 * np.log10(np.abs(ss.resample_poly(a, 4, 1, axis=0)).max() + 1e-12)
print(f'loudness {L:.2f} LUFS, true peak {tp:.2f} dBTP')

# --- stream info
info = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                                  'format=duration,size,bit_rate:stream=codec_name,width,height,r_frame_rate,bit_rate,pix_fmt',
                                  '-of', 'json', src], capture_output=True, text=True).stdout)
f = info['format']
print(f"duration {float(f['duration']):.2f} s, size {int(f['size']) / 1e6:.1f} MB, total {int(f['bit_rate']) / 1e6:.2f} Mbps")
for s in info['streams']:
    print(' ', {k: s[k] for k in s if k in ('codec_name', 'width', 'height', 'r_frame_rate', 'bit_rate', 'pix_fmt')})
