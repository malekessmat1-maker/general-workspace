#!/usr/bin/env python3
"""LEVEL ONE v3 — bake the return 'light wrap': ERA-orange light spilling from the real knuckles.
Tracks 4 knuckle points through assets/stock3/r8-hand.mp4 with pyramidal Lucas-Kanade optical flow (forward + backward from a
hand-placed seed frame), then adds an additive orange falloff weighted by a skin mask, a faint spill on the nearby keys, a soft
strip across the knuckle ridge, gentle flicker and matching grain. Writes assets/stock3/r8-hand-glow.mp4 (+ tracked points JSON)."""
import json, subprocess
import numpy as np, cv2
SRC, OUT = "assets/stock3/r8-hand.mp4", "assets/stock3/r8-hand-glow.mp4"
cap = cv2.VideoCapture(SRC); frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(f)
n = len(frames); fps = 24.0
seed_i = int(round(0.3 * fps))
seed = np.array([[1334, 497], [1377, 619], [1420, 763], [1449, 922]], np.float32).reshape(-1, 1, 2)
gray = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in frames]
lk = dict(winSize=(41, 41), maxLevel=4, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 0.01))
# robust: track many corner features on the back of the hand, fit a partial-affine (similarity) per frame step,
# and carry the 4 seed knuckles through the chained transforms
mask = np.zeros_like(gray[seed_i]); cv2.fillConvexPoly(mask, np.array([[1100, 380], [1700, 360], [1800, 1060], [1150, 1070]], np.int32), 255)
def step(a, b, pa):
    feats = cv2.goodFeaturesToTrack(gray[a], 300, 0.01, 8, mask=mask)
    q, st, _ = cv2.calcOpticalFlowPyrLK(gray[a], gray[b], feats, None, **lk)
    good = st.reshape(-1) == 1
    M, inl = cv2.estimateAffinePartial2D(feats[good], q[good], method=cv2.RANSAC, ransacReprojThreshold=3.0)
    return cv2.transform(pa, M)
pts = [None] * n; pts[seed_i] = seed.copy()
for i in range(seed_i + 1, n): pts[i] = step(i - 1, i, pts[i - 1])
for i in range(seed_i - 1, -1, -1): pts[i] = step(i + 1, i, pts[i + 1])
P = np.array([p.reshape(-1, 2) for p in pts])
# temporal smoothing (keeps the glow from jittering)
k = np.array([1, 2, 3, 2, 1], float); k /= k.sum()
Ps = np.stack([np.stack([np.convolve(np.pad(P[:, j, c], 2, mode="edge"), k, mode="valid") for c in range(2)], 1) for j in range(4)], 1)
json.dump({"fps": fps, "points": Ps.round(1).tolist()}, open("assets/stock3/r8-knuckles.json", "w"))
H, W = frames[0].shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
orange = np.array([0.15, 0.42, 1.0], np.float32)  # BGR
rng = np.random.default_rng(5)
p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "24", "-i", "-",
                      "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
for i, f in enumerate(frames):
    t = i / fps; on = np.clip((t - 0.2) / 0.55, 0, 1) ** 2 * (0.9 + 0.1 * np.sin(t * 9.0))
    img = f.astype(np.float32) / 255.0
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV).astype(np.float32)
    skin = ((hsv[:, :, 0] < 25) | (hsv[:, :, 0] > 165)) & (hsv[:, :, 1] > 50) & (hsv[:, :, 2] > 40)
    skin = cv2.GaussianBlur(skin.astype(np.float32), (0, 0), 6)
    L = np.zeros((H, W), np.float32); S = np.zeros((H, W), np.float32)
    q = Ps[i] + np.array([14, 0])  # sit on the ridge, just behind the knuckle joints
    for (x, y) in q:
        d2 = (xx - x) ** 2 + (yy - y) ** 2
        L += np.exp(-d2 / (2 * 75 ** 2)); S += np.exp(-d2 / (2 * 220 ** 2))
    # soft strip along the knuckle polyline
    strip = np.zeros((H, W), np.uint8); cv2.polylines(strip, [q.astype(np.int32).reshape(-1, 1, 2)], False, 255, 22, cv2.LINE_AA)
    strip = cv2.GaussianBlur(strip.astype(np.float32) / 255.0, (0, 0), 16)
    light = (L * 0.6 + strip * 0.3) * (0.2 + 0.8 * skin) + S * 0.07 * (1 - skin)  # wraps the skin, faint spill on keys
    glow = light[:, :, None] * orange[None, None, :] * on
    noise = rng.normal(0, 0.035, (H, W)).astype(np.float32)[:, :, None] * np.clip(light, 0, 1)[:, :, None] * on
    out = 1 - (1 - img) * (1 - np.clip(glow * 0.85 + noise, 0, 1))  # screen blend
    p.stdin.write((np.clip(out, 0, 1) * 255).astype(np.uint8).tobytes())
p.stdin.close(); p.wait(); print("baked", n, "frames; seed", seed_i, "first", Ps[0].tolist(), "last", Ps[-1].tolist())
