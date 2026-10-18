# Trim, speed-ramp, reframe, grade and transcode every shot into assets/footage/ (H.264, 24 fps, muted, GOP 6).
# The grade is one family: teal shadows, magenta mids, sunset highlights. GOLD = golden hour, NIGHT = neon night,
# DUSK = day footage pushed to a pink-violet dusk. "hal" adds halation (blurred highlights screened back, red-biased),
# "ca" bakes chromatic aberration (R/B channel split) for the chaos beat.
# Usage: python3 scripts/cut_footage.py [shot ...]
import subprocess, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = f"{ROOT}/_src/mixkit"; OUT = f"{ROOT}/assets/footage"; os.makedirs(OUT, exist_ok=True)
HANDLE = 0.30  # extra tail on every shot so whips / overlaps never run out of picture

# Each grade = (YUV stage applied before format=gbrp, RGB stage applied after). eq only works on YUV planes.
GRADES = {
  "GOLD":  ("eq=contrast=1.08:saturation=1.18:gamma=0.97",
            "colorbalance=rs=-0.07:gs=-0.01:bs=0.09:rm=0.05:gm=-0.03:bm=0.03:rh=0.07:gh=0.01:bh=-0.05"),
  "NIGHT": ("eq=contrast=1.07:saturation=1.22:gamma=0.97",
            "curves=r='0/0 0.25/0.21 0.6/0.64 1/1':g='0/0 0.25/0.25 0.6/0.57 1/0.96':b='0/0.025 0.25/0.31 0.6/0.6 1/0.93'"),
  "DUSK":  ("eq=brightness=-0.10:contrast=1.3:gamma=0.80:saturation=1.05",
            "curves=r='0/0 0.4/0.47 1/1':g='0/0 0.4/0.33 1/0.9':b='0/0.03 0.4/0.45 1/0.92'"),
  "SEA":   ("eq=brightness=-0.06:contrast=1.18:gamma=0.86:saturation=1.15",
            "colorbalance=rs=-0.10:gs=0.02:bs=0.10:rm=0.10:gm=-0.06:bm=0.04:rh=0.12:gh=0.0:bh=-0.04"),
}
HAL = "split[a][b];[b]curves=all='0/0 0.70/0 1/1',gblur=sigma=22,colorchannelmixer=rr=1:gg=0.42:bb=0.38[h];[a][h]blend=all_mode=screen:all_opacity={o}"

# name: (mixkit id, source in (s), speed (x, or (A, S1, S2) ramp), timeline duration (s), grade, fx, reframe)
# reframe: None = cover 1920x1080; ("v", y_frac) = vertical source scaled to 1920 wide, crop centred at y_frac;
#          ("z", W, x_off, y_off) = scale to width W and crop 1920x1080 at offset
SHOTS = {
  # ---- 0-3 s  STAR 1  golden calm
  "s01-sunset":   ("2168",  1.0, 0.75, 1.500, "GOLD",  "",          ("z", 2112, 96, 60)),
  "s02-fronds":   ("44504", 3.0, 0.80, 0.750, "GOLD",  "hal:0.35",  None),
  "s03-palm":     ("1191",  4.0, 0.80, 0.750, "GOLD",  "hal:0.30",  ("vx", 2200, 280, 0.40)),
  # ---- 3-6 s  STAR 2  neon night
  "s04-hotel":    ("41154", 2.80, 1.0, 0.750, "NIGHT", "hal:0.55",  ("z", 2304, 0, 120)),
  "s05-headlamp": ("49",    4.40, 1.0, 0.750, "NIGHT", "hal:0.45",  None),
  "s06-vacancy":  ("41155", 1.0, 1.0, 0.750, "NIGHT", "hal:0.55",  None),
  "s07-club":     ("832",   6.2, 1.0, 0.750, "NIGHT", "hal:0.45",  None),
  # ---- 6-9 s  STAR 3  pursuit (quarter-note cuts, speed ramps)
  "s08-trails":   ("4240",  1.0, (0.25, 1.0, 4.0), 0.375, "NIGHT", "hal:0.40",  None),
  "s09-needle":   ("64",    4.0, (0.15, 1.0, 5.0), 0.375, "NIGHT", "hal:0.50",  None),
  "s10-bokeh":    ("44702", 6.0, 1.5, 0.375, "NIGHT", "hal:0.40",  ("v", 0.55)),
  "s11-boat":     ("5006",  5.0, (0.12, 0.7, 4.0), 0.375, "SEA",   "",          ("z", 2200, 140, 60)),
  "s12-cash":     ("18296", 3.0, 1.6, 0.375, "NIGHT", "",          None),
  "s13-sidecar":  ("50992", 1.0, 1.0, 0.375, "NIGHT", "hal:0.40",  None),
  "s14-pov":      ("42039", 2.5, 1.5, 0.375, "NIGHT", "hal:0.45",  None),
  "s15-tunnel":   ("4067",  2.0, 1.5, 0.375, "DUSK",  "hal:0.45",  None),
  # ---- 9-11.25 s  STAR 4  chaos (eighth-note cuts, CA baked)
  "c01-heli":     ("4193",  1.0, 1.0, 0.375, "DUSK",  "ca:6",      ("z", 2600, 340, 200)),
  "c02-rain":     ("4331",  4.0, 1.0, 0.2083, "NIGHT", "hal:0.5,ca:8", None),
  "c03-window":   ("2846",  3.0, 1.0, 0.1667, "NIGHT", "hal:0.5,ca:8", None),
  "c04-drive":    ("50990", 6.0, 1.0, 0.2083, "NIGHT", "hal:0.5,ca:8", None),
  "c05-city":     ("49846", 8.0, 2.0, 0.1667, "NIGHT", "hal:0.4,ca:8", None),
  "c06-burn":     ("18303", 6.0, 1.0, 0.2083, "NIGHT", "hal:0.5,ca:8", None),
  "c07-bridge":   ("40",    4.0, 2.0, 0.1667, "NIGHT", "hal:0.5,ca:8", None),
  "c08-round":    ("50998", 2.0, 1.0, 0.2083, "NIGHT", "hal:0.4,ca:8", None),
  "c09-lips":     ("41157", 2.0, 1.0, 0.1667, "NIGHT", "hal:0.6,ca:10", None),
  "c10-needle":   ("64",    9.0, 2.0, 0.2083, "NIGHT", "hal:0.6,ca:10", None),
  "c11-flare":    ("4246",  2.0, 1.0, 0.1667, "NIGHT", "hal:0.5,ca:12", None),
  # ---- 11.25-11.625  STAR 5  slam: tunnel mouth blows out to white
  "c12-slam":     ("2026", 11.0, 1.4, 0.375, "NIGHT", "hal:0.7,ca:14", None),
}

ENC = "-c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -r 24 -g 6 -keyint_min 6 -sc_threshold 0 -an -movflags +faststart".split()

def build(name):
    mid, t_in, speed, dur, grade, fx, rf = SHOTS[name]
    out_len = dur + HANDLE
    if isinstance(speed, tuple):   # speed ramp: source seconds [0,A) at S1x, the rest at S2x
        A, S1, S2 = speed
        src_len = A + max(0.0, out_len - A / S1) * S2 + 0.1
        pts = f"setpts='if(lt(T,{A}),T/{S1},{A}/{S1}+(T-{A})/{S2})/TB'"
    else:
        src_len = out_len * speed + 0.1
        pts = f"setpts=(PTS-STARTPTS)/{speed}"
    if rf is None:   geo = "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080"
    elif rf[0] == "v": geo = f"scale=1920:-2:flags=lanczos,crop=1920:1080:0:(ih-1080)*{rf[1]}"
    elif rf[0] == "vx": geo = f"scale={rf[1]}:-2:flags=lanczos,crop=1920:1080:{rf[2]}:(ih-1080)*{rf[3]}"
    else:            geo = f"scale={rf[1]}:-2:flags=lanczos,crop=1920:1080:{rf[2]}:{rf[3]}"
    chain = ["setpts=PTS-STARTPTS", pts, "fps=24", geo, GRADES[grade][0], "format=gbrp", GRADES[grade][1]]
    parts = dict(p.split(":") for p in fx.split(",") if p)
    vf = ",".join(chain)
    if "hal" in parts: vf += "," + HAL.format(o=parts["hal"])
    if "ca" in parts:  vf += f",rgbashift=rh=-{parts['ca']}:bh={parts['ca']}:rv=-{int(parts['ca'])//3}:bv={int(parts['ca'])//3}"
    vf += ",vignette=PI/5,format=yuv420p"
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{t_in}", "-t", f"{src_len:.3f}", "-i", f"{SRC}/{mid}.mp4",
           "-filter_complex", vf, "-t", f"{out_len:.4f}"] + ENC + [f"{OUT}/{name}.mp4"]
    subprocess.run(cmd, check=True)
    print("ok", name)

if __name__ == "__main__":
    names = sys.argv[1:] or list(SHOTS)
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(3) as ex: list(ex.map(build, names))
