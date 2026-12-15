#!/usr/bin/env python3
"""Builds POWER's creator-style demo edits from licensed Mixkit footage.

Each edit is a real cut: segments, punch-in zooms, grades, transitions, burned-in kinetic
captions and motion graphics. Output: <name>.mp4 (H.264) + .webm (VP9) + .jpg poster.
"""
import os, subprocess, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
# Source clips: Mixkit 720p downloads named <id>.mp4 (https://assets.mixkit.co/videos/<id>/<id>-720.mp4).
RAW = os.environ.get("DEMO_RAW", os.path.join(HERE, "raw"))
OUT = os.environ.get("DEMO_OUT", os.path.join(HERE, "out"))
OVL = os.path.join(OUT, "overlays")
os.makedirs(OUT, exist_ok=True)
os.makedirs(OVL, exist_ok=True)
FPS = 30
BLACK = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
XBOLD = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
SEMI = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
MONO = os.path.join(HERE, "..", "..", "node_modules", "geist", "dist", "fonts", "geist-mono", "GeistMono-SemiBold.ttf")
CRIMSON = (227, 23, 55, 255)

GRADES = {
    "yt": "eq=contrast=1.08:saturation=1.14:gamma=0.98,colorbalance=rs=-0.03:bs=0.05:rh=0.05:bh=-0.04,vignette=PI/5.5",
    "game": "eq=contrast=1.16:saturation=1.38:gamma=0.97,colorbalance=bs=0.05:rm=0.03:bh=0.03,vignette=PI/5",
    "food": "eq=contrast=1.07:saturation=1.2:brightness=0.015,colorbalance=rh=0.05:gh=0.01:bh=-0.04,vignette=PI/6",
    "none": "null",
}

# ---------------------------------------------------------------- overlays (PIL)

def caption_states(key, words, size, maxw, hi=CRIMSON, upper=True):
    """One RGBA PNG per reveal step: words appear one by one, the newest highlighted."""
    font = ImageFont.truetype(BLACK, size)
    words = [w.upper() if upper else w for w in words]
    space = font.getlength(" ")
    stroke = max(2, round(size * 0.085))
    # greedy wrap
    lines, cur, curw = [], [], 0
    for i, w in enumerate(words):
        ww = font.getlength(w)
        if cur and curw + space + ww > maxw:
            lines.append(cur)
            cur, curw = [], 0
        cur.append(i)
        curw += (space if len(cur) > 1 else 0) + ww
    if cur:
        lines.append(cur)
    lh = round(size * 1.12)
    padx, pady = round(size * 0.18), round(size * 0.08)
    W = int(max(sum(font.getlength(words[i]) for i in ln) + space * (len(ln) - 1) for ln in lines) + 2 * (padx + stroke) + 8)
    H = int(lh * len(lines) + 2 * (pady + stroke) + 8)
    paths = []
    for n in range(1, len(words) + 1):
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        sd = ImageDraw.Draw(shadow)
        for li, ln in enumerate(lines):
            lw = sum(font.getlength(words[i]) for i in ln) + space * (len(ln) - 1)
            x = (W - lw) / 2
            y = pady + stroke + 4 + li * lh
            for i in ln:
                w = words[i]
                ww = font.getlength(w)
                if i < n:
                    if i == n - 1:
                        d.rounded_rectangle([x - padx, y - pady + size * 0.04, x + ww + padx, y + size * 1.02 + pady], radius=round(size * 0.18), fill=hi)
                        d.text((x, y), w, font=font, fill=(255, 255, 255, 255))
                    else:
                        sd.text((x, y + size * 0.06), w, font=font, fill=(0, 0, 0, 150))
                        d.text((x, y), w, font=font, fill=(255, 255, 255, 255), stroke_width=stroke, stroke_fill=(0, 0, 0, 255))
                x += ww + space
        shadow = shadow.filter(ImageFilter.GaussianBlur(size * 0.08))
        out = Image.alpha_composite(shadow, img)
        p = os.path.join(OVL, f"{key}_{n}.png")
        out.save(p)
        paths.append(p)
    return paths


def pill(key, text, size, fill=CRIMSON, color=(255, 255, 255, 255), font=XBOLD, dot=False, padding=0.55):
    f = ImageFont.truetype(font, size)
    tw = f.getlength(text)
    px = round(size * padding * 1.4)
    dotw = round(size * 0.9) if dot else 0
    W, H = int(tw + 2 * px + dotw), round(size * 1.9)
    img = Image.new("RGBA", (W + 8, H + 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([4, 4, W + 4, H + 4], radius=H // 2, fill=fill)
    x = 4 + px
    if dot:
        r = size * 0.28
        cy = 4 + H / 2
        d.ellipse([x, cy - r, x + 2 * r, cy + r], fill=color)
        x += dotw
    d.text((x, 4 + (H - size * 1.2) / 2), text, font=f, fill=color)
    p = os.path.join(OVL, f"{key}.png")
    img.save(p)
    return p


def subscribe_card(key, scale=1.0):
    """Avatar + channel name + red SUBSCRIBE button — the classic end-of-hook moment."""
    s = scale
    W, H = round(560 * s), round(120 * s)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=round(28 * s), fill=(14, 14, 18, 225))
    r = round(38 * s)
    cx, cy = round(22 * s) + r, H // 2
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(227, 23, 55, 255))
    fP = ImageFont.truetype(BLACK, round(40 * s))
    d.text((cx - fP.getlength("P") / 2, cy - 26 * s), "P", font=fP, fill="white")
    f1 = ImageFont.truetype(XBOLD, round(27 * s))
    f2 = ImageFont.truetype(SEMI, round(19 * s))
    tx = cx + r + round(18 * s)
    d.text((tx, cy - 33 * s), "Your Channel", font=f1, fill="white")
    d.text((tx, cy + 4 * s), "New video every Friday", font=f2, fill=(255, 255, 255, 170))
    bw, bh = round(170 * s), round(56 * s)
    bx, by = W - bw - round(22 * s), (H - bh) // 2
    d.rounded_rectangle([bx, by, bx + bw, by + bh], radius=round(14 * s), fill=(227, 23, 55, 255))
    fb = ImageFont.truetype(BLACK, round(21 * s))
    tw = fb.getlength("SUBSCRIBE")
    d.text((bx + (bw - tw) / 2, by + (bh - 26 * s) / 2), "SUBSCRIBE", font=fb, fill="white")
    p = os.path.join(OVL, f"{key}.png")
    img.save(p)
    return p


def lower_third(key, title, sub, scale=1.0):
    s = scale
    f1 = ImageFont.truetype(XBOLD, round(30 * s))
    f2 = ImageFont.truetype(MONO, round(15 * s))
    W = int(max(f1.getlength(title), f2.getlength(sub)) + 60 * s)
    H = round(86 * s)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, round(7 * s), H - 1], radius=round(3 * s), fill=CRIMSON)
    d.rounded_rectangle([round(14 * s), 0, W - 1, H - 1], radius=round(10 * s), fill=(10, 10, 14, 200))
    d.text((round(30 * s), round(12 * s)), title, font=f1, fill="white")
    d.text((round(30 * s), round(52 * s)), sub, font=f2, fill=(255, 255, 255, 175))
    p = os.path.join(OVL, f"{key}.png")
    img.save(p)
    return p


def facecam_frame(key, w, h, label):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w - 1, 5], fill=CRIMSON)
    f = ImageFont.truetype(XBOLD, 26)
    tw = f.getlength(label)
    d.rounded_rectangle([24, 30, 24 + tw + 74, 80], radius=25, fill=(10, 10, 14, 190))
    d.ellipse([40, 47, 56, 63], fill=(255, 59, 48, 255))
    d.text((66, 40), label, font=f, fill="white")
    p = os.path.join(OVL, f"{key}.png")
    img.save(p)
    return p

# ---------------------------------------------------------------- video graph helpers

def seg_filter(idx, start, dur, W, H, z0=1.0, z1=1.0, fx=0.5, fy=0.5, grade="none", shake=None, crop=None, speed=1.0):
    """Trim → (optional source crop) → cover to 2× → smooth zoompan → grade. Returns filter string producing [s{idx}]."""
    N = max(1, round(dur * FPS))
    src_dur = dur * speed
    f = f"[{idx}:v]trim=start={start}:duration={src_dur:.3f},setpts=(PTS-STARTPTS)/{speed},fps={FPS}"
    if crop:  # crop=(x,y,w,h) in source pixels
        f += f",crop={crop[2]}:{crop[3]}:{crop[0]}:{crop[1]}"
    f += f",scale={2*W}:{2*H}:force_original_aspect_ratio=increase,crop={2*W}:{2*H}"
    zx = f"(iw-iw/zoom)*{fx}"
    zy = f"(ih-ih/zoom)*{fy}"
    if shake:
        a, b, amp = shake
        zx += f"+if(between(on,{round(a*FPS)},{round(b*FPS)}),{amp}*sin(on*2.3),0)"
        zy += f"+if(between(on,{round(a*FPS)},{round(b*FPS)}),{amp*0.7}*cos(on*2.9),0)"
    # ease-out push
    z = f"{z0}+({z1}-{z0})*(1-pow(1-on/{N},2))"
    f += f",zoompan=z='{z}':x='{zx}':y='{zy}':d=1:s={W}x{H}:fps={FPS}"
    f += f",{GRADES[grade]},setsar=1,format=yuv420p[s{idx}]"
    return f


def chain(labels, durs, transitions, out):
    """xfade chain; transitions[i] = (name, duration) between segment i and i+1."""
    parts = []
    acc = durs[0]
    cur = labels[0]
    for i in range(1, len(labels)):
        name, td = transitions[i - 1]
        nxt = f"x{i}" if i < len(labels) - 1 else out
        off = acc - td
        parts.append(f"[{cur}][{labels[i]}]xfade=transition={name}:duration={td}:offset={off:.3f}[{nxt}]")
        acc = off + durs[i]
        cur = nxt
    return parts, acc


def overlay_timed(base, items, out):
    """items: (input_index, x_expr, y_expr, t0, t1). Returns filter parts."""
    parts = []
    cur = base
    for k, (ii, x, y, t0, t1) in enumerate(items):
        nxt = f"o{k}" if k < len(items) - 1 else out
        parts.append(f"[{cur}][{ii}:v]overlay=x='{x}':y='{y}':enable='between(t,{t0:.3f},{t1:.3f})':eval=frame[{nxt}]")
        cur = nxt
    return parts


def caption_items(base_index, paths, t0, t1, x, y):
    """Spread word-reveal states across [t0, t1): returns overlay items."""
    n = len(paths)
    step = min(0.24, (t1 - t0) * 0.6 / max(1, n - 1)) if n > 1 else 0
    items = []
    for k in range(n):
        a = t0 + k * step
        b = t0 + (k + 1) * step if k < n - 1 else t1
        items.append((base_index + k, x, y, a, b - 0.001))
    return items


def run(inputs, graph, out_name, dur, size):
    args = ["ffmpeg", "-v", "error", "-y"]
    for inp in inputs:
        if inp.endswith(".png"):
            args += ["-loop", "1", "-t", f"{dur + 0.5}", "-i", inp]
        else:
            args += ["-i", inp]
    mp4 = os.path.join(OUT, out_name + ".mp4")
    args += ["-filter_complex", ";".join(graph), "-map", "[vout]", "-t", f"{dur:.3f}", "-an",
             "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p",
             "-movflags", "+faststart", "-g", "60", mp4]
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stderr[-3000:])
        sys.exit(1)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp4, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "36", "-row-mt", "1", "-an",
                    os.path.join(OUT, out_name + ".webm")], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "0.05", "-i", mp4, "-frames:v", "1", "-q:v", "3", os.path.join(OUT, out_name + ".jpg")], check=True)
    print(out_name, f"{os.path.getsize(mp4)//1024}KB", f"{dur:.2f}s", size)


def R(i):
    return os.path.join(RAW, f"{i}.mp4")

# ================================================================ EDITS

def yt_edit(with_text=True):
    """YouTube talking-head video: hook, B-roll on the beat, punch-in, kinetic captions, subscribe moment."""
    W, H = 1280, 720
    segs = [  # (file, start, dur, z0, z1, fx, fy)
        ("41272", 0.6, 2.6, 1.0, 1.07, 0.42, 0.3),
        ("41269", 0.4, 1.5, 1.06, 1.16, 0.5, 0.5),
        ("41272", 3.0, 2.0, 1.34, 1.4, 0.36, 0.22),
        ("41282", 0.8, 1.4, 1.0, 1.12, 0.5, 0.5),
        ("41274", 2.6, 2.3, 1.0, 1.1, 0.5, 0.45),
    ]
    trans = [("smoothleft", 0.3), ("fadewhite", 0.14), ("zoomin", 0.32), ("slideup", 0.3)]
    inputs = [R(s[0]) for s in segs]
    graph = [seg_filter(i, s[1], s[2], W, H, s[3], s[4], s[5], s[6], "yt") for i, s in enumerate(segs)]
    parts, total = chain([f"s{i}" for i in range(len(segs))], [s[2] for s in segs], trans, "cut" if with_text else "vout")
    graph += parts
    if with_text:
        items = []
        caps = [
            (["Every", "video", "starts"], 0.15, 1.25),
            (["with", "a", "hook."], 1.25, 2.3),
            (["Then", "we", "cut"], 2.45, 3.55),
            (["every", "second"], 3.7, 4.55),
            (["that", "doesn't", "earn"], 4.6, 5.45),
            (["attention."], 5.5, 6.35),
        ]
        for ci, (words, a, b) in enumerate(caps):
            paths = caption_states(f"yt{ci}", words, 64, 1000)
            base = len(inputs)
            inputs += paths
            items += caption_items(base, paths, a, b, "(main_w-overlay_w)/2", "main_h*0.76-overlay_h/2")
        lt = lower_third("yt_lt", "Your Channel", "NEW VIDEO EVERY FRIDAY", 1.45)
        inputs.append(lt)
        li = len(inputs) - 1
        items.append((li, "if(lt(t,0.75),-overlay_w+(t-0.45)*overlay_w/0.3,48)", "48", 0.45, 2.25))
        sc = subscribe_card("yt_sub", 1.35)
        inputs.append(sc)
        si = len(inputs) - 1
        items.append((si, "(main_w-overlay_w)/2", f"max(main_h-overlay_h-56,main_h-(t-6.45)*1400)", 6.45, total))
        graph += overlay_timed("cut", items, "vout")
    run(inputs, graph, "yt-edit" if with_text else "yt-clean", total, f"{W}x{H}")
    return total


def stream_short():
    """Twitch/YouTube stream moment → vertical short: gameplay on top, facecam below, hype captions."""
    W, H = 720, 1280
    TH, BH = 576, 704
    top = [  # (file, start, dur, crop, z0, z1)
        ("43532", 1.0, 2.9, (0, 290, 360, 288), 1.0, 1.08),
        ("43599", 0.3, 2.5, (730, 100, 420, 336), 1.06, 1.18),
        ("43532", 5.6, 3.0, (0, 300, 340, 272), 1.1, 1.2),
    ]
    inputs = [R(t[0]) for t in top]
    graph = []
    for i, t in enumerate(top):
        graph.append(seg_filter(i, t[1], t[2], W, TH, t[4], t[5], 0.5, 0.5, "game", crop=t[3]))
    tparts, ttotal = chain(["s0", "s1", "s2"], [t[2] for t in top], [("pixelize", 0.22), ("hblur", 0.2)], "topv")
    graph += tparts
    # facecam: one continuous take, punch-in + shake on the hype beat
    fi = len(inputs)
    inputs.append(R("43598"))
    face_dur = ttotal
    graph.append(
        f"[{fi}:v]trim=start=0.2:duration={face_dur:.3f},setpts=PTS-STARTPTS,fps={FPS},crop=736:720:300:0,scale={2*W}:{2*BH},"
        f"zoompan=z='if(lt(on,{round(2.75*FPS)}),1.0+0.04*on/{round(2.75*FPS)},if(lt(on,{round(3.1*FPS)}),1.04+0.28*(on-{round(2.75*FPS)})/{round(0.35*FPS)},1.32-0.12*min(1,(on-{round(3.1*FPS)})/{round(2.2*FPS)})))'"
        f":x='(iw-iw/zoom)*0.46+if(between(on,{round(2.8*FPS)},{round(3.7*FPS)}),14*sin(on*2.3),0)':y='(ih-ih/zoom)*0.3+if(between(on,{round(2.8*FPS)},{round(3.7*FPS)}),10*cos(on*2.9),0)':d=1:s={W}x{BH}:fps={FPS},"
        f"{GRADES['game']},setsar=1,format=yuv420p[face]"
    )
    graph.append(f"[topv][face]vstack=inputs=2,drawbox=x=0:y={TH-2}:w=iw:h=4:color=0xe31737@1:t=fill[stack]")
    # white flash on the hype beat
    graph.append(f"[stack]drawbox=x=0:y=0:w=iw:h=ih:color=white@0.55:t=fill:enable='between(t,2.98,3.06)'[stk]")
    items = []
    cam = facecam_frame("st_cam", W, BH, "LIVE  ·  @yourchannel")
    inputs.append(cam)
    items.append((len(inputs) - 1, "0", f"{TH}", 0, ttotal))
    tag = pill("st_tag", "STREAM HIGHLIGHT", 20, fill=(10, 10, 14, 200), font=MONO)
    inputs.append(tag)
    items.append((len(inputs) - 1, "24", "28", 0, ttotal))
    caps = [
        (["Wait", "for", "it..."], 0.2, 2.85, 66),
        (["NO", "WAY"], 3.0, 4.45, 96),
        (["1v3", "clutch"], 4.55, 6.15, 80),
        (["Follow", "for", "part", "2"], 6.3, ttotal, 56),
    ]
    for ci, (words, a, b, size) in enumerate(caps):
        paths = caption_states(f"st{ci}", words, size, 680)
        base = len(inputs)
        inputs += paths
        items += caption_items(base, paths, a, b, "(main_w-overlay_w)/2", f"{TH}-overlay_h/2")
    graph += overlay_timed("stk", items, "ov")
    graph.append(f"[ov]drawbox=x=0:y=ih-6:w='iw*t/{ttotal:.3f}':h=6:color=white@0.9:t=fill[vout]")
    run(inputs, graph, "stream-short", ttotal, f"{W}x{H}")


def food_short():
    """TikTok food creator: hook first, fast cuts, word-by-word captions."""
    W, H = 720, 1280
    segs = [
        ("51257", 4.2, 2.1, 1.12, 1.25, 0.55, 0.3),
        ("51252", 0.4, 1.9, 1.0, 1.1, 0.6, 0.3),
        ("51257", 8.2, 2.0, 1.0, 1.08, 0.55, 0.3),
        ("51252", 5.4, 2.0, 1.08, 1.18, 0.65, 0.3),
    ]
    trans = [("smoothup", 0.22), ("zoomin", 0.25), ("smoothleft", 0.22)]
    inputs = [R(s[0]) for s in segs]
    graph = [seg_filter(i, s[1], s[2], W, H, s[3], s[4], s[5], s[6], "food") for i, s in enumerate(segs)]
    parts, total = chain([f"s{i}" for i in range(len(segs))], [s[2] for s in segs], trans, "cut")
    graph += parts
    items = []
    caps = [
        (["I", "tried", "the", "most", "viral", "ramen"], 0.1, 1.95, 58),
        (["first", "bite..."], 2.0, 3.6, 66),
        (["ok", "this", "is", "insane"], 3.7, 5.55, 66),
        (["worth", "the", "hype?"], 5.65, total, 66),
    ]
    for ci, (words, a, b, size) in enumerate(caps):
        paths = caption_states(f"fd{ci}", words, size, 600)
        base = len(inputs)
        inputs += paths
        items += caption_items(base, paths, a, b, "(main_w-overlay_w)/2", "main_h*0.6-overlay_h/2")
    graph += overlay_timed("cut", items, "ov")
    graph.append(f"[ov]drawbox=x=0:y=ih-6:w='iw*t/{total:.3f}':h=6:color=white@0.9:t=fill[vout]")
    run(inputs, graph, "food-short", total, f"{W}x{H}")


def gaming_montage():
    """Stream VOD → montage: glitch transitions, beat zooms, punchy grade, title card."""
    W, H = 1280, 720
    segs = [
        ("43524", 5.0, 2.2, 1.0, 1.1, 0.35, 0.4),
        ("43527", 0.6, 1.3, 1.1, 1.25, 0.5, 0.5),
        ("43538", 1.5, 1.8, 1.0, 1.08, 0.6, 0.4),
        ("43599", 0.5, 1.6, 1.0, 1.16, 0.7, 0.35),
        ("43526", 6.0, 2.0, 1.15, 1.25, 0.45, 0.3),
    ]
    trans = [("pixelize", 0.2), ("hblur", 0.18), ("zoomin", 0.22), ("pixelize", 0.2)]
    inputs = [R(s[0]) for s in segs]
    graph = [seg_filter(i, s[1], s[2], W, H, s[3], s[4], s[5], s[6], "game") for i, s in enumerate(segs)]
    parts, total = chain([f"s{i}" for i in range(len(segs))], [s[2] for s in segs], trans, "cut")
    graph += parts
    items = []
    t1 = caption_states("gm0", ["Ranked", "night"], 70, 1000)
    base = len(inputs)
    inputs += t1
    items += caption_items(base, t1, 0.2, 2.0, "64", "main_h-overlay_h-70")
    lt = lower_third("gm_lt", "Episode 12", "STREAM HIGHLIGHTS · MONTAGE", 1.45)
    inputs.append(lt)
    items.append((len(inputs) - 1, "if(lt(t,4.25),-overlay_w+(t-3.95)*overlay_w/0.3,48)", "48", 3.95, 6.2))
    graph += overlay_timed("cut", items, "vout")
    run(inputs, graph, "gaming-montage", total, f"{W}x{H}")


def plain(name, file, start, dur, W, H, grade="none", fx=0.5, fy=0.5, z0=1.0, z1=1.0):
    """A single take (used for raw/graded comparisons and the raw side of the before/after)."""
    inputs = [R(file)]
    graph = [seg_filter(0, start, dur, W, H, z0, z1, fx, fy, grade).replace("[s0]", "[vout]")]
    run(inputs, graph, name, dur, f"{W}x{H}")


if __name__ == "__main__":
    which = sys.argv[1:] or ["yt", "ytc", "stream", "food", "gaming", "vlog", "raw"]
    if "yt" in which: yt_edit(True)
    if "ytc" in which: yt_edit(False)
    if "stream" in which: stream_short()
    if "food" in which: food_short()
    if "gaming" in which: gaming_montage()
    if "vlog" in which: plain("vlog-street", "34468", 0.3, 8.0, 1280, 720, "none", 0.5, 0.4)
    if "raw" in which: plain("yt-raw", "41272", 0.6, 8.74, 1280, 720, "none", 0.42, 0.3)
