import sys, json
kind = sys.argv[1]
W, H = {"thumb": (2560, 1440), "v": (2160, 3840), "s": (2160, 2160)}[kind]
mark = '''<svg viewBox="0 0 240 200" class="mk"><rect x="10" y="30" width="150" height="34" rx="17" fill="#F3F0E8"/><rect x="10" y="83" width="110" height="34" rx="17" fill="#F3F0E8"/><rect x="10" y="136" width="150" height="34" rx="17" fill="#F3F0E8"/><rect x="176" y="26" width="12" height="168" rx="6" fill="#FF5A1F"/><polygon points="160,6 204,6 186,32 178,32" fill="#FF5A1F"/></svg>'''
vert = kind == "v"
css = f"""
@font-face {{ font-family: "Bricolage Grotesque"; src: url("assets/fonts/bricolage.woff2") format("woff2"); font-weight: 200 800; }}
@font-face {{ font-family: "Instrument Serif"; src: url("assets/fonts/instrument-serif-italic.woff2") format("woff2"); font-style: italic; }}
@font-face {{ font-family: "Inter"; src: url("assets/fonts/inter.woff2") format("woff2"); font-weight: 100 900; }}
@font-face {{ font-family: "JetBrains Mono"; src: url("assets/fonts/jetbrains-mono.woff2") format("woff2"); font-weight: 100 800; }}
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:#0A0908; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:#0A0908; color:#F7F4EE; }}
.half {{ position:absolute; overflow:hidden; }}
.half img {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }}
.a {{ {"left:0;top:0;width:100%;height:50%;" if vert else "left:0;top:0;width:50%;height:100%;"} }}
.b {{ {"left:0;top:50%;width:100%;height:50%;" if vert else "left:50%;top:0;width:50%;height:100%;"} }}
.a img {{ filter: sepia(0.2) contrast(0.94) brightness(0.96); object-position: {"60% 62%" if vert else "72% 62%"}; }}
.b img {{ object-position: {"50% 60%" if vert else "45% 50%"}; }}
.ln {{ position:absolute; background:#FFC2A6; box-shadow:0 0 30px #FF5A1F, 0 0 90px #FF5A1F; {"left:0;right:0;top:50%;height:10px;margin-top:-5px;" if vert else "top:0;bottom:0;left:50%;width:10px;margin-left:-5px;"} }}
.hd {{ position:absolute; {"left:120px;top:50%;width:70px;height:150px;margin-top:-75px;transform:rotate(-90deg);" if vert else "left:50%;top:0;width:70px;height:150px;margin-left:-35px;"} }}
.grad {{ position:absolute; inset:0; background: {"linear-gradient(to bottom, rgba(6,5,4,0) 28%, rgba(6,5,4,0.78) 44%, rgba(6,5,4,0.78) 58%, rgba(6,5,4,0) 74%)" if vert else "linear-gradient(to top, rgba(6,5,4,0.92) 0%, rgba(6,5,4,0.7) 36%, rgba(6,5,4,0) 66%)"}; }}
.tgrad {{ position:absolute; left:0; right:0; top:0; height:30%; background:linear-gradient(to bottom, rgba(6,5,4,0.6), rgba(6,5,4,0)); }}
.chip {{ position:absolute; display:flex; align-items:center; gap:18px; height:{86 if not vert else 96}px; padding:0 34px; border-radius:999px; background:rgba(12,11,10,0.82); border:2px solid rgba(255,255,255,0.18);
  font-family:"JetBrains Mono",monospace; font-size:{36 if not vert else 40}px; letter-spacing:0.12em; color:#F3F0E8; white-space:nowrap; }}
.chip i {{ display:block; width:20px; height:20px; border-radius:50%; background:#FF5A1F; box-shadow:0 0 16px #FF5A1F; }}
.h {{ position:absolute; {"left:110px;right:110px;top:50%;transform:translateY(-50%);text-align:center;" if vert else ("left:110px;bottom:100px;" if kind=="thumb" else "left:100px;right:100px;bottom:110px;")} }}
.h .l1 {{ font-family:"Bricolage Grotesque",sans-serif; font-weight:800; letter-spacing:-0.05em; line-height:0.95; font-size:{170 if kind=="thumb" else (190 if vert else 170)}px; text-shadow:0 10px 50px rgba(0,0,0,0.6); }}
.h .l2 {{ font-family:"Instrument Serif",serif; font-style:italic; color:#FF5A1F; letter-spacing:-0.01em; line-height:0.95; font-size:{260 if kind=="thumb" else (300 if vert else 270)}px; text-shadow:0 10px 50px rgba(0,0,0,0.5); }}
.logo {{ position:absolute; display:flex; align-items:center; gap:26px; {"right:100px;top:90px;" if not vert else "left:0;right:0;bottom:250px;justify-content:center;"} }}
.logo .mk {{ width:{120 if not vert else 150}px; height:{100 if not vert else 125}px; }}
.logo .wm {{ position:relative; font-family:"Bricolage Grotesque",sans-serif; font-weight:700; font-size:{120 if not vert else 150}px; letter-spacing:-0.05em; line-height:1; margin-top:-24px; margin-right:40px; }}
.logo .wm sup {{ position:absolute; right:-40px; top:10px; font-family:"Inter",sans-serif; font-size:{32 if not vert else 40}px; font-weight:700; color:#FF5A1F; }}
.url {{ position:absolute; left:0; right:0; bottom:150px; text-align:center; font-family:"JetBrains Mono",monospace; font-size:46px; letter-spacing:0.04em; color:#F3F0E8; }}
.pb {{ position:absolute; display:flex; align-items:center; gap:22px; height:110px; padding:0 22px 0 40px; border-radius:30px; background:rgba(18,17,15,0.86); border:2px solid rgba(255,255,255,0.16); box-shadow:0 30px 80px rgba(0,0,0,0.5);
  font-family:"Inter",sans-serif; font-weight:500; font-size:48px; color:#F7F4EE; white-space:nowrap; }}
.pb b {{ display:block; width:70px; height:70px; border-radius:50%; background:#FF5A1F; position:relative; box-shadow:0 0 24px rgba(255,90,31,0.6); }}
.pb b svg {{ position:absolute; left:22%; top:22%; width:56%; height:56%; }}
"""
arrow = '<b><svg viewBox="0 0 24 24" fill="none" stroke="#12110F" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg></b>'
if kind == "thumb":
    chips = '<div class="chip" style="left:90px;top:90px"><i style="background:#c9b48a;box-shadow:none"></i>1888</div><div class="chip" style="left:1370px;top:90px"><i></i>NOW · EDITED BY ERA</div>'
    pb = f'<div class="pb" style="left:1500px;top:640px">make it cinematic {arrow}</div>'
    url = ""
elif kind == "s":
    chips = '<div class="chip" style="left:80px;top:80px"><i style="background:#c9b48a;box-shadow:none"></i>1888</div><div class="chip" style="left:1160px;top:80px"><i></i>NOW</div>'
    pb = f'<div class="pb" style="left:1170px;top:820px">make it cinematic {arrow}</div>'
    url = ""
else:
    chips = '<div class="chip" style="left:100px;top:180px"><i style="background:#c9b48a;box-shadow:none"></i>1888</div><div class="chip" style="left:100px;top:2420px"><i></i>NOW · EDITED BY ERA</div>'
    pb = f'<div class="pb" style="left:440px;top:2620px">make it cinematic {arrow}</div>'
    url = '<div class="url">eraaistudio.vercel.app</div>'
logo = f'<div class="logo">{mark}<div class="wm">era<sup>AI</sup></div></div>'
html = f"""<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width={W}, height={H}"/>
<script src="assets/gsap.min.js"></script><style>{css}</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="1" data-width="{W}" data-height="{H}">
<div class="half a"><img src="assets/img/rh.jpg" alt=""/></div><div class="half b"><img src="assets/img/moto.jpg" alt=""/></div>
<div class="tgrad"></div><div class="grad"></div>
<div class="ln"></div><div class="hd"><svg viewBox="0 0 26 60" width="100%" height="100%"><polygon points="0,0 26,0 17,14 9,14" fill="#FF5A1F"/><rect x="11" y="12" width="4" height="48" rx="2" fill="#FF5A1F"/></svg></div>
{chips}{pb}
<div class="h"><div class="l1">130 years of editing.</div><div class="l2">One prompt.</div></div>
{logo}{url}
</div><script>window.__timelines["main"] = gsap.timeline({{ paused: true }});</script></body></html>"""
open("index.html", "w")  # run inside a scratch HyperFrames project that has assets/fonts, assets/img/rh.jpg (1888 frame) and assets/img/moto.jpg (graded e2 frame); then: npx hyperframes snapshot --at 0.5.write(html)
