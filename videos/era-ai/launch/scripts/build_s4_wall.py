#!/usr/bin/env python3
"""Generates compositions/scenes/s4-wall.html — the tilted 3D card wall (beat 4).

The wall is data-driven so footage slots can be swapped or rearranged in one place:
edit FOOTAGE (slot -> file) or the COLUMNS / FAN lists below, then re-run:
    python3 scripts/build_s4_wall.py
Videos must be static HTML (the renderer pre-extracts their frames), which is why this
is generated at build time rather than created by script at runtime.
"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "compositions", "scenes", "s4-wall.html")

FOOTAGE = {
    "slot01": "assets/footage/slot01-captions-neon.mp4",
    "slot02": "assets/footage/slot02-captions-blue.mp4",
    "slot03": "assets/footage/slot03-captions-yellow.mp4",
    "slot04": "assets/footage/slot04-ugc-edit.mp4",
    "slot05": "assets/footage/slot05-client-video.mp4",
    "slot06": "assets/footage/slot06-caption-template.mp4",
    "slot07": "assets/footage/slot07-output-motion.mp4",
    "slot08": "assets/footage/slot08-output-prompt.mp4",
}
TAGS = {
    "slot01": "CAPTIONS · NEON GLOW", "slot02": "CAPTIONS · VU", "slot03": "FULL MOTION · RECIPE",
    "slot04": "UGC EDIT", "slot05": "CLIENT EDIT", "slot06": "CAPTION TEMPLATE",
    "slot07": "ERA OUTPUT · MOTION", "slot08": "ERA OUTPUT · PROMPT",
}

H = (540, 304)
V = (254, 452)
# phase A: plane columns (top offset, items). "VV" = two vertical cards side by side.
COLUMNS = [
    (150, [("H", "slot05"), ("H", "mg:palette"), ("VV", "mg:sticker", "slot04"), ("H", "mg:timeline")]),
    (-40, [("H", "mg:launch"), ("VV", "slot01", "slot03"), ("H", "mg:stat"), ("H", "slot08")]),
    (90, [("H", "slot07"), ("H", "mg:typeH"), ("VV", "slot02", "mg:typeV"), ("H", "mg:looks")]),
    (-120, [("H", "mg:chart"), ("H", "slot06"), ("VV", "mg:caps", "mg:launchV"), ("H", "mg:split")]),
    (40, [("H", "mg:lower"), ("H", "mg:looks"), ("H", "mg:launch"), ("H", "mg:palette")]),
]
# phase B: fanned arc of tall cards, centre card is the hero
FAN = ["mg:palV", "slot04", "slot02", "slot01", "slot03", "mg:typeV", "mg:sticker"]
A_START, A_DUR = 0.0, 3.0
B_START, B_DUR = 3.0, 3.0


def mg(kind, vertical):
    if kind == "palette" or kind == "palV":
        rows = [("Ember", ["#FF5A1F", "#B8340A", "#F3F0E8"]), ("Signal", ["#E8FF3A", "#12110F", "#FFFFFF"]),
                ("Pastel Pop", ["#F7B6D2", "#B9E4F7", "#FFF1B8"]), ("Night Drive", ["#4F7BFF", "#1B1F3B", "#FF4FA3"]),
                ("Earth", ["#8A6B4A", "#C9B48A", "#3D4A2F"]), ("Mono", ["#F3F0E8", "#8F897E", "#12110F"])]
        if vertical:
            rows_html = "".join(
                f'<div class="pr"><div class="sw">{"".join(f"<i style=background:{c}></i>" for c in cs)}</div><span>{n}</span></div>' for n, cs in rows)
            return f'<div class="mg mg-palv"><div class="lab">BRAND PALETTE</div>{rows_html}</div>'
        rows_html = "".join(
            f'<div class="pc"><div class="sw">{"".join(f"<i style=background:{c}></i>" for c in cs)}</div><span>{n}</span></div>' for n, cs in rows)
        return f'<div class="mg mg-pal"><div class="lab">BRAND PALETTE · 6 + CUSTOM HEX</div><div class="pg">{rows_html}</div></div>'
    if kind == "sticker":
        return '<div class="mg mg-sticker"><div class="lab">POP-UPS · STICKER</div><div class="stk">ADD UP</div><div class="stk2">+1</div><div class="cap"><b>GAME</b> ON</div></div>'
    if kind == "timeline":
        rows = [("00:00:01:05", "#FF5A1F", "POP-UPS · STICKER", 0.10, 0.34), ("00:00:03:18", "#E5484D", "FULL MOTION · KINETIC", 0.30, 0.62),
                ("00:00:06:02", "#4F7BFF", "HYBRID · SPLIT", 0.52, 0.86), ("00:00:08:11", "#FF5A1F", "CAPTIONS · NEON", 0.06, 0.95)]
        rh = "".join(f'<div class="tr"><em>{tc}</em><i style="background:{c}"></i><div class="bar"><b style="left:{a*100:.0f}%;width:{(b-a)*100:.0f}%;background:{c}"></b></div><span>{tag}</span></div>' for tc, c, tag, a, b in rows)
        return f'<div class="mg mg-tl"><div class="lab">EDIT ASSEMBLY · AI DIRECTOR</div>{rh}<div class="ph"></div></div>'
    if kind in ("launch", "launchV"):
        return f'<div class="mg mg-launch{" v" if vertical else ""}"><div class="lab dark">FULL MOTION · LOGO REVEAL</div><div class="big">Launch day</div></div>'
    if kind == "stat":
        return '<div class="mg mg-stat"><div class="n">208</div><div class="lab">MOTION STYLES · 25 FIELDS</div></div>'
    if kind in ("typeH", "typeV"):
        return f'<div class="mg mg-type{" v" if vertical else ""}"><div class="lab">CAPTIONS · KINETIC</div><div class="sub"></div><div class="pov"><span class="hl">POV:</span> YOU FINALLY LANDED IT</div></div>'
    if kind == "looks":
        tags = ["Speed ramp", "Film burn", "Glitch", "VHS", "Whip pan", "Text behind"]
        return '<div class="mg mg-looks"><div class="n">16</div><div class="lab">EDITING LOOKS</div><div class="tg">' + "".join(f"<span>{t}</span>" for t in tags) + "</div></div>"
    if kind == "chart":
        bars = [0.32, 0.45, 0.4, 0.62, 0.7, 0.93]
        return '<div class="mg mg-chart"><div class="lab">FULL MOTION · CHART</div><div class="kp">+212%<span>reach</span></div><div class="bars">' + "".join(f'<i style="height:{b*100:.0f}%"></i>' for b in bars) + "</div></div>"
    if kind == "caps":
        return '<div class="mg mg-caps"><div class="n">13</div><div class="lab">CAPTION STYLES</div><div class="c1">PEOPLE</div><div class="c2">ACTUALLY</div><div class="c3">READ.</div></div>'
    if kind == "split":
        return '<div class="mg mg-split"><div class="l"><span>BEFORE</span></div><div class="r"><span>AFTER</span></div><div class="lab">HYBRID · SPLIT SCREEN</div></div>'
    if kind == "lower":
        return '<div class="mg mg-lower"><div class="lab">POP-UPS · LOWER THIRD</div><div class="lt"><b></b><div><strong>Hannah Lee</strong><span>Creator · 1.2M</span></div></div></div>'
    raise ValueError(kind)


vid_n = [0]


def card(content, x, y, w, h, phase, extra_style=""):
    vertical = h > w
    if content.startswith("slot"):
        vid_n[0] += 1
        start, dur = (A_START, A_DUR) if phase == "a" else (B_START, B_DUR)
        mstart = 0.3 if phase == "a" else 3.3
        inner = (f'<video id="s4-v{vid_n[0]}" class="clip" src="{FOOTAGE[content]}" muted playsinline '
                 f'data-start="{start}" data-duration="{dur}" data-media-start="{mstart}" data-track-index="{2 + vid_n[0] % 6}" data-slot="{content}"></video>'
                 f'<div class="vtag">{TAGS[content]}</div>')
    else:
        inner = mg(content[3:], vertical)
    return f'<div class="s4-card {phase}card" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{extra_style}">{inner}</div>'


def build_plane():
    out = []
    for c, (top, items) in enumerate(COLUMNS):
        x = 60 + c * 590
        y = top
        for it in items:
            if it[0] == "H":
                out.append(card(it[1], x, y, *H, "a"))
                y += H[1] + 36
            else:
                out.append(card(it[1], x, y, *V, "a"))
                out.append(card(it[2], x + V[0] + 32, y, *V, "a"))
                y += V[1] + 36
    return "\n".join(out)


def build_fan():
    out = []
    n = len(FAN)
    for i, c in enumerate(FAN):
        a = (i - (n - 1) / 2) * 22
        # static 3D placement lives on a wrapper so GSAP can animate the card itself
        out.append(f'<div class="s4-fslot" style="transform: rotateY({a}deg) translateZ(1150px);">'
                   + card(c, 0, 0, 340, 604, "b") + "</div>")
    return "\n".join(out)


CSS = r"""
    @font-face { font-family: "Bricolage Grotesque"; src: url("assets/fonts/bricolage.woff2") format("woff2"); font-weight: 200 800; }
    @font-face { font-family: "Inter"; src: url("assets/fonts/inter.woff2") format("woff2"); font-weight: 100 900; }
    @font-face { font-family: "JetBrains Mono"; src: url("assets/fonts/jetbrains-mono.woff2") format("woff2"); font-weight: 100 800; }
    #root { position: absolute; inset: 0; overflow: hidden; color: #fff; font-family: "Inter", sans-serif; }
    #s4-bg { position: absolute; inset: 0; background: radial-gradient(ellipse 80% 70% at 50% 55%, #1E1814 0%, #0B0A09 60%, #050505 100%); }
    #s4-glow { position: absolute; left: 260px; top: 180px; width: 1400px; height: 800px; background: radial-gradient(ellipse, rgba(255,90,31,0.30), rgba(255,90,31,0) 65%); }
    #s4-scene { position: absolute; inset: 0; }
    #s4-persp-a { position: absolute; inset: 0; perspective: 1700px; perspective-origin: 50% 40%; }
    #s4-plane { position: absolute; left: -540px; top: -420px; width: 3000px; height: 1900px; transform-style: preserve-3d; }
    #s4-persp-b { position: absolute; inset: 0; perspective: 1500px; perspective-origin: 50% 45%; }
    #s4-ring { position: absolute; left: 960px; top: 560px; width: 0; height: 0; transform-style: preserve-3d; }
    .s4-fslot { position: absolute; left: -170px; top: -302px; width: 340px; height: 604px; transform-style: preserve-3d; }
    .s4-card { position: absolute; border-radius: 22px; overflow: hidden; background: #161412;
      box-shadow: 0 0 0 1.5px rgba(255,90,31,0.55), 0 0 46px rgba(255,90,31,0.28), 0 40px 80px rgba(0,0,0,0.65); backface-visibility: hidden; }
    .s4-card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .vtag { position: absolute; left: 14px; bottom: 14px; padding: 7px 12px; border-radius: 999px; background: rgba(10,10,10,0.72); border: 1px solid rgba(255,90,31,0.5);
      font-family: "JetBrains Mono", monospace; font-size: 14px; letter-spacing: 0.12em; color: #F3F0E8; }
    .mg { position: absolute; inset: 0; padding: 26px; background: linear-gradient(160deg, #221E1A, #121110); }
    .lab { font-family: "JetBrains Mono", monospace; font-size: 15px; letter-spacing: 0.14em; color: #A39E94; }
    .lab.dark { color: rgba(18,17,15,0.75); }
    .mg-pal .pg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px 20px; margin-top: 26px; }
    .pc .sw, .pr .sw { display: flex; height: 52px; border-radius: 12px; overflow: hidden; }
    .pc .sw i, .pr .sw i { display: block; flex: 1; }
    .pc span, .pr span { display: block; margin-top: 8px; font-size: 17px; font-weight: 600; color: #F3F0E8; }
    .mg-palv .pr { margin-top: 14px; display: flex; align-items: center; gap: 14px; }
    .mg-palv .pr .sw { width: 120px; height: 44px; }
    .mg-palv .pr span { margin: 0; font-size: 19px; }
    .mg-sticker .stk { position: absolute; left: 40px; top: 110px; padding: 14px 26px; border-radius: 16px; background: #FF5A1F; color: #12110F; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 46px; transform: rotate(-8deg); box-shadow: 0 10px 0 #B8340A; }
    .mg-sticker .stk2 { position: absolute; right: 34px; top: 230px; width: 96px; height: 96px; border-radius: 50%; background: #F3F0E8; color: #12110F; display: flex; align-items: center; justify-content: center; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 44px; transform: rotate(10deg); }
    .mg-sticker .cap { position: absolute; left: 0; right: 0; bottom: 46px; text-align: center; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 50px; letter-spacing: -0.03em; }
    .mg-sticker .cap b { color: #FF5A1F; }
    .s4-card.bcard .mg-sticker .stk { top: 150px; font-size: 60px; } .s4-card.bcard .mg-sticker .stk2 { top: 300px; width: 120px; height: 120px; font-size: 54px; } .s4-card.bcard .mg-sticker .cap { font-size: 64px; bottom: 70px; }
    .mg-tl .tr { display: flex; align-items: center; gap: 12px; margin-top: 18px; }
    .mg-tl em { font-style: normal; font-family: "JetBrains Mono", monospace; font-size: 13px; color: #8F897E; width: 104px; }
    .mg-tl i { display: block; width: 10px; height: 10px; border-radius: 50%; flex: none; }
    .mg-tl .bar { position: relative; flex: 1; height: 22px; border-radius: 6px; background: rgba(255,255,255,0.05); }
    .mg-tl .bar b { position: absolute; top: 0; bottom: 0; border-radius: 6px; opacity: 0.85; }
    .mg-tl span { font-family: "JetBrains Mono", monospace; font-size: 11px; color: #A39E94; width: 150px; }
    .mg-tl .ph { position: absolute; left: 330px; top: 60px; bottom: 22px; width: 2px; background: #FF5A1F; box-shadow: 0 0 10px #FF5A1F; }
    .mg-launch { background: radial-gradient(ellipse at 30% 80%, #FF8A55, #FF5A1F 45%, #B8340A 100%); }
    .mg-launch .big { position: absolute; left: 26px; bottom: 22px; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 82px; letter-spacing: -0.05em; color: #fff; line-height: 0.9; }
    .mg-launch.v .big { font-size: 72px; width: 200px; }
    .mg-stat .n { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 170px; letter-spacing: -0.05em; line-height: 1; color: #FF5A1F; margin-top: 4px; text-shadow: 0 0 40px rgba(255,90,31,0.4); }
    .mg-type { background: linear-gradient(180deg, #3A3731 0%, #1A1816 60%, #0E0D0C 100%); }
    .mg-type .sub { position: absolute; left: 50%; bottom: 0; width: 220px; height: 210px; margin-left: -110px; border-radius: 110px 110px 0 0; background: linear-gradient(180deg, #5E5A52, #2A2723); }
    .mg-type.v .sub { width: 200px; height: 300px; margin-left: -100px; }
    .mg-type .pov { position: absolute; left: 20px; right: 20px; bottom: 34px; text-align: center; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 40px; line-height: 1.05; letter-spacing: -0.02em; text-shadow: 0 4px 20px rgba(0,0,0,0.7); }
    .mg-type.v .pov { font-size: 44px; bottom: 120px; }
    .s4-card.bcard .mg-type.v .pov { font-size: 56px; }
    .mg-type .hl { background: #FF5A1F; color: #12110F; padding: 0 10px; border-radius: 8px; }
    .mg-looks .n, .mg-caps .n { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 120px; letter-spacing: -0.05em; line-height: 1; color: #F3F0E8; }
    .mg-looks .tg { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
    .mg-looks .tg span { padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255,90,31,0.6); font-size: 15px; font-weight: 600; color: #F3F0E8; }
    .mg-chart .kp { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 64px; letter-spacing: -0.04em; margin-top: 6px; }
    .mg-chart .kp span { font-family: "Inter", sans-serif; font-weight: 500; font-size: 20px; color: #A39E94; margin-left: 10px; letter-spacing: 0; }
    .mg-chart .bars { position: absolute; left: 290px; right: 26px; bottom: 26px; top: 40px; display: flex; align-items: flex-end; gap: 12px; }
    .mg-chart .bars i { display: block; flex: 1; border-radius: 6px 6px 0 0; background: linear-gradient(180deg, #FF8A55, #B8340A); }
    .mg-caps .c1, .mg-caps .c2, .mg-caps .c3 { margin-top: 12px; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 40px; letter-spacing: -0.02em; }
    .mg-caps .c2 { color: #12110F; background: #FF5A1F; display: inline-block; padding: 0 10px; border-radius: 8px; }
    .mg-split .l, .mg-split .r { position: absolute; top: 0; bottom: 0; width: 50%; display: flex; align-items: flex-end; padding: 22px; }
    .mg-split .l { left: 0; background: linear-gradient(160deg, #5E5A52, #2A2723); }
    .mg-split .r { right: 0; background: linear-gradient(160deg, #FF7A45, #B8340A); }
    .mg-split .l span, .mg-split .r span { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 40px; letter-spacing: -0.03em; }
    .mg-split .lab { position: absolute; left: 22px; top: 22px; color: #F3F0E8; }
    .mg-lower { background: linear-gradient(160deg, #3A3731, #1A1816); }
    .mg-lower .lt { position: absolute; left: 26px; bottom: 30px; display: flex; align-items: center; gap: 14px; padding: 14px 22px 14px 14px; border-radius: 16px; background: rgba(18,17,15,0.85); border-left: 6px solid #FF5A1F; }
    .mg-lower .lt b { display: block; width: 54px; height: 54px; border-radius: 50%; background: linear-gradient(160deg, #FFB08F, #FF5A1F); }
    .mg-lower strong { display: block; font-size: 28px; font-weight: 700; }
    .mg-lower span { display: block; font-size: 17px; color: #A39E94; margin-top: 2px; }
    #s4-scrim { position: absolute; inset: 0; background: linear-gradient(0deg, rgba(5,5,5,0.96) 0%, rgba(5,5,5,0.85) 16%, rgba(5,5,5,0) 42%), linear-gradient(180deg, rgba(5,5,5,0.7) 0%, rgba(5,5,5,0) 26%); }
    #s4-head { position: absolute; left: 110px; bottom: 96px; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 104px; letter-spacing: -0.045em; line-height: 1; display: flex; gap: 28px; white-space: nowrap; }
    #s4-head span { display: block; }
    #s4-head .or { color: #FF5A1F; text-shadow: 0 0 40px rgba(255,90,31,0.45); }
    .s4-pill { position: absolute; display: flex; align-items: center; gap: 14px; height: 70px; padding: 0 30px 0 18px; border-radius: 999px;
      background: linear-gradient(180deg, rgba(44,40,36,0.96), rgba(22,20,18,0.96)); border: 1.5px solid rgba(255,255,255,0.14);
      box-shadow: 0 16px 44px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.18); font-weight: 600; font-size: 30px; color: #F3F0E8; white-space: nowrap; }
    .s4-pill i { display: block; width: 30px; height: 30px; border-radius: 50%; }
    #s4-pa1 { left: 120px; top: 96px; } #s4-pa2 { left: 420px; top: 96px; } #s4-pa3 { left: 790px; top: 96px; }
    #s4-orbit { position: absolute; inset: 0; }
    #s4-orbit .s4-pill { left: 0; top: 0; }
    #s4-label { position: absolute; right: 110px; top: 106px; padding: 12px 20px; border-radius: 999px; background: rgba(10,10,10,0.82); border: 1px solid rgba(255,255,255,0.12); font-family: "JetBrains Mono", monospace; font-size: 20px; letter-spacing: 0.16em; color: #E6E2DA; }
    #s4-label b { color: #FF5A1F; font-weight: 500; }
"""

JS = r"""
    (function () {
      const tl = gsap.timeline({ paused: true });
      // ---------- phase A: tilted wall (0 - 3) ----------
      tl.set("#s4-a", { opacity: 1 }, 0);
      tl.fromTo("#s4-plane", { rotationX: 52, rotation: -24, x: 760, y: 120, z: -200 }, { x: 260, y: 40, z: 0, duration: 0.5, ease: "expo.out" }, 0);
      tl.fromTo("#s4-persp-a", { filter: "blur(16px)" }, { filter: "blur(0px)", duration: 0.32, ease: "power2.out" }, 0);
      tl.set("#s4-persp-a", { filter: "none" }, 0.33);
      tl.to("#s4-plane", { x: -140, y: -60, duration: 2.25, ease: "none" }, 0.5);
      tl.to("#s4-plane", { x: -1300, duration: 0.25, ease: "power3.in" }, 2.75);
      tl.fromTo("#s4-persp-a", { filter: "blur(0px)" }, { filter: "blur(30px)", duration: 0.25, ease: "power3.in", immediateRender: false }, 2.75);
      tl.fromTo("#s4-plane .acard", { z: -420, opacity: 0.35 }, { z: 0, opacity: 1, duration: 0.6, ease: "back.out(1.6)", stagger: { each: 0.018, from: "center" } }, 0.05);
      tl.fromTo("#s4-head span", { opacity: 0, y: 60, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.5, ease: "back.out(1.8)", stagger: 0.5 }, 0.5);
      [["#s4-pa1", 0.5], ["#s4-pa2", 1.0], ["#s4-pa3", 1.5]].forEach(([s, at]) => {
        tl.fromTo(s, { opacity: 0, scale: 0.3, y: 20 }, { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: "back.out(2.6)" }, at);
      });
      tl.fromTo("#s4-label", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3);
      tl.to(["#s4-head", "#s4-pa1", "#s4-pa2", "#s4-pa3", "#s4-label"], { x: -500, opacity: 0, filter: "blur(16px)", duration: 0.25, ease: "power3.in" }, 2.75);
      tl.set("#s4-a", { opacity: 0 }, 3.0);
      // ---------- phase B: fanned arc + orbiting pills (3 - 6) ----------
      gsap.set("#s4-b", { opacity: 0 });
      tl.set("#s4-b", { opacity: 1 }, 3.0);
      tl.fromTo("#s4-ring", { rotationY: 46, z: -1150, x: 420 }, { rotationY: 14, x: 0, duration: 0.55, ease: "expo.out" }, 3.0);
      tl.fromTo("#s4-persp-b", { filter: "blur(12px)" }, { filter: "blur(0px)", duration: 0.3, ease: "power2.out" }, 3.0);
      tl.set("#s4-persp-b", { filter: "none" }, 3.31);
      tl.to("#s4-ring", { rotationY: -10, duration: 2.2, ease: "sine.inOut" }, 3.55);
      tl.to("#s4-ring", { x: -1300, duration: 0.25, ease: "power3.in" }, 5.75);
      tl.fromTo("#s4-persp-b", { filter: "blur(0px)" }, { filter: "blur(30px)", duration: 0.25, ease: "power3.in", immediateRender: false }, 5.75);
      tl.fromTo("#s4-ring .bcard", { y: 120, opacity: 0.45 }, { y: 0, opacity: 1, duration: 0.55, ease: "back.out(1.7)", stagger: { each: 0.04, from: "center" } }, 3.02);
      // orbit: pills ride an ellipse; depth drives scale / opacity (seek-safe, pure function of time)
      const pills = Array.from(document.querySelectorAll("#s4-orbit .s4-pill"));
      const pops = [3.5, 4.0, 4.5, 5.0];
      const ob = { t: 0 };
      function orbit() {
        const t = ob.t;
        pills.forEach((el, i) => {
          const a = (i / pills.length) * Math.PI * 2 + (t - 3) * 0.9 + 0.5;
          const dz = Math.sin(a);
          const x = 960 + Math.cos(a) * 760;
          const y = 560 + dz * 300 - 35;
          const pop = Math.min(1, Math.max(0, (t - pops[i]) / 0.35));
          const ps = pop <= 0 ? 0 : 1 + 0.25 * Math.sin(pop * Math.PI) ;
          const depth = 0.72 + 0.28 * (dz + 1) / 2;
          el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translateX(-50%) scale(" + (ps * depth).toFixed(3) + ")";
          el.style.opacity = (t < 5.75 ? 1 : Math.max(0, 1 - (t - 5.75) / 0.2)) * (pop > 0 ? (0.55 + 0.45 * (dz + 1) / 2) : 0);
          el.style.zIndex = dz > 0 ? 3 : 1;
        });
      }
      tl.fromTo(ob, { t: 0 }, { t: 6, duration: 6, ease: "none", onUpdate: orbit }, 0);
      orbit();
      tl.fromTo("#s4-glow", { opacity: 0.6, scale: 0.9 }, { opacity: 1, scale: 1.1, duration: 6, ease: "sine.inOut" }, 0);
      window.__timelines["s4-wall"] = tl;
    })();
"""

html = f"""<!doctype html>
<html>
<head><meta charset="UTF-8" /></head>
<body>
<!-- GENERATED by scripts/build_s4_wall.py — edit the generator, not this file -->
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>{CSS}  </style>

  <div id="root" data-composition-id="s4-wall" data-width="1920" data-height="1080">
    <div id="s4-bgl" class="clip" data-start="0" data-duration="6" data-track-index="0" style="position:absolute;inset:0;">
      <div id="s4-bg"></div><div id="s4-glow"></div>
    </div>
    <div id="s4-scene">
      <div id="s4-a" style="position:absolute;inset:0;">
        <div id="s4-persp-a"><div id="s4-plane" data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow>
{build_plane()}
        </div></div>
        <div id="s4-scrim"></div>
        <div id="s4-head"><span>Every motion type.</span><span class="or">One edit.</span></div>
        <div class="s4-pill" id="s4-pa1"><i style="background:#FF5A1F;box-shadow:0 0 14px #FF5A1F"></i>Pop-ups</div>
        <div class="s4-pill" id="s4-pa2"><i style="background:#E5484D;box-shadow:0 0 14px #E5484D"></i>Full motion</div>
        <div class="s4-pill" id="s4-pa3"><i style="background:#4F7BFF;box-shadow:0 0 14px #4F7BFF"></i>Hybrid</div>
        <div id="s4-label"><b>●</b> REAL ERA RENDERS</div>
      </div>
      <div id="s4-b" style="position:absolute;inset:0;">
        <div id="s4-persp-b"><div id="s4-ring" data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow>
{build_fan()}
        </div></div>
        <div id="s4-orbit">
          <div class="s4-pill"><i style="background:#FF5A1F"></i>16 looks</div>
          <div class="s4-pill"><i style="background:#FF5A1F"></i>13 caption styles</div>
          <div class="s4-pill"><i style="background:#FF5A1F"></i>208 motion styles</div>
          <div class="s4-pill"><i style="background:#FF5A1F"></i>16:9 · 9:16 · 1:1</div>
        </div>
      </div>
    </div>
  </div>

  <script>{JS}  </script>
</template>
</body>
</html>
"""
with open(OUT, "w") as f:
    f.write(html)
print("wrote", OUT, "videos:", vid_n[0])
